// Spell check: Kannada words the speller does not know, as marks for the problems list. The speller runs in a Web
// Worker (spell-worker.ts), and results are kept by paragraph text, so an edit sends only the paragraph it changed.
import type { Keep } from "./sources.ts";
import type { Edit } from "./text.ts";

/** A word the speller does not know, at start..end in the document's text. */
export interface SpellMark {
  start: number;
  end: number;
  word: string;
}

/** Misspelled words in a paragraph, as [start, end] UTF-16 offsets into it. */
export type Ranges = [number, number][];

/** The speller, wherever it runs. */
export interface SpellBackend {
  check(paragraphs: string[]): Promise<Ranges[]>;
  suggest(word: string, limit: number): Promise<string[]>;
  add(words: string[]): void;
}

/** What spell-worker.ts answers, and how: the subset of the WebAssembly Speller it uses. */
export interface SpellerLike {
  checkText(text: string): { start: number; end: number }[];
  suggest(word: string, limit?: number | null): string[];
  addWords(words: string[]): void;
}

export type SpellCall =
  | { type: "load"; words: string[] }
  | { type: "check"; paragraphs: string[] }
  | { type: "suggest"; word: string; limit: number }
  | { type: "add"; words: string[] };

export type SpellRequest = SpellCall & { id: number };

export type SpellReply = { id: number; ok: true; value: unknown } | { id: number; ok: false; error: string };

/** idle: on, but not loaded yet, since the text has had no Kannada. */
export type SpellState = "idle" | "loading" | "ready" | "failed" | "off";

/** Words added to the dictionary on this device, oldest first. */
export const ADDED = "kannadi.spell.words.v1";
/** Suggestions shown for a word. */
export const SUGGESTIONS = 5;
/** Characters sent to the worker at once, so marks in a long document appear part by part. */
const BATCH = 40_000;

const KANNADA = /[ಀ-೿]/;

/** A speller that can answer no more, such as a worker that crashed. */
export class SpellerStopped extends Error {
  constructor() {
    super("The speller stopped.");
  }
}

/** The worker's answer to a request other than load. */
export function answer(speller: SpellerLike, request: Exclude<SpellCall, { type: "load" }>): unknown {
  switch (request.type) {
    case "check":
      return request.paragraphs.map((p): Ranges => speller.checkText(p).map((m) => [m.start, m.end]));
    case "suggest":
      return speller.suggest(request.word, request.limit);
    case "add":
      speller.addWords(request.words);
      return null;
  }
}

/** The words saved by Add to dictionary, or none. */
export function addedWords(keep: Keep): string[] {
  try {
    const value: unknown = JSON.parse(keep.read(ADDED) ?? "[]");
    return Array.isArray(value) ? value.filter((w): w is string => typeof w === "string" && w !== "") : [];
  } catch {
    return [];
  }
}

/** The speller in `worker`, once it has loaded with `words` added. After a worker error every call rejects at once. */
export function workerBackend(worker: Worker, words: string[]): Promise<SpellBackend> {
  let next = 0;
  let stopped = false;
  const waiting = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();
  const call = <T>(request: SpellCall): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      if (stopped) {
        reject(new SpellerStopped());
        return;
      }
      const id = ++next;
      waiting.set(id, { resolve: resolve as (value: unknown) => void, reject });
      worker.postMessage({ ...request, id });
    });
  worker.addEventListener("message", (e: MessageEvent<SpellReply>) => {
    const reply = e.data;
    const w = waiting.get(reply.id);
    if (!w) return;
    waiting.delete(reply.id);
    if (reply.ok) w.resolve(reply.value);
    else w.reject(new Error(reply.error));
  });
  worker.addEventListener("error", (e) => {
    e.preventDefault();
    stopped = true;
    worker.terminate();
    for (const w of waiting.values()) w.reject(new SpellerStopped());
    waiting.clear();
  });
  return call({ type: "load", words }).then(
    () => ({
      check: (paragraphs) => call<Ranges[]>({ type: "check", paragraphs }),
      suggest: (word, limit) => call<string[]>({ type: "suggest", word, limit }),
      add: (added) => void call({ type: "add", words: added }).catch(() => {}),
    }),
    (e: unknown) => {
      worker.terminate();
      throw e;
    },
  );
}

export interface SpellDeps {
  keep: Keep;
  /** Loads the speller, with the words added on this device. */
  load: (words: string[]) => Promise<SpellBackend>;
  text: () => string;
  onMarks: (marks: SpellMark[]) => void;
  onState?: (state: SpellState) => void;
  /** Runs `run` when the page is idle; loading the speller waits for it. */
  idle?: (run: () => void) => void;
  /** How long after the last edit the changed paragraphs are checked, in ms. */
  delay?: number;
}

const whenIdle = (run: () => void) => {
  if (typeof requestIdleCallback === "function") requestIdleCallback(run, { timeout: 3000 });
  else setTimeout(run, 1000);
};

export class Spelling {
  marks: SpellMark[] = [];
  private enabled = true;
  private backend: SpellBackend | null = null;
  private loading = false;
  private failed = false;
  private readonly cache = new Map<string, Ranges>();
  private readonly added: Set<string>;
  private ignored = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private checking = false;
  private again = false;
  /** Where the last keystroke left the caret; the word there is still being typed, so it is not marked yet. */
  private typing: number | null = null;
  private readonly deps: SpellDeps;

  constructor(deps: SpellDeps) {
    this.deps = deps;
    this.added = new Set(addedWords(deps.keep));
  }

  get on(): boolean {
    return this.enabled;
  }

  /** Turns checking on or off; off takes every mark away and checks nothing. */
  setEnabled(on: boolean): void {
    if (on === this.enabled) return;
    this.enabled = on;
    clearTimeout(this.timer);
    if (on) {
      this.deps.onState?.(this.failed ? "failed" : this.backend ? "ready" : this.loading ? "loading" : "idle");
      this.changed();
      return;
    }
    this.deps.onState?.("off");
    this.publish();
  }

  /**
   * After any change to the text. `typedAt` is where a keystroke left the caret, so the word being typed is not
   * marked until the caret leaves it; other changes, such as a paste or a fix, pass null. `edit` moves the marks with
   * the text, so a paragraph keeps them until it is checked again.
   */
  changed(typedAt: number | null = null, edit?: Edit): void {
    this.typing = typedAt;
    if (edit) {
      const delta = edit.newEnd - edit.oldEnd;
      this.marks = this.marks.flatMap((m) =>
        m.end < edit.start ? [m] : m.start > edit.oldEnd ? [{ ...m, start: m.start + delta, end: m.end + delta }] : [],
      );
    }
    if (!this.enabled || this.failed) return;
    if (!this.backend) {
      this.start();
      return;
    }
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.check(), this.deps.delay ?? 400);
  }

  /** The caret moved; leaving the word being typed lets it be marked. */
  caretMoved(at: number | null): void {
    if (this.typing === null || at === this.typing) return;
    this.typing = null;
    if (this.backend && this.enabled) this.publish();
  }

  /** Accepts `word` from now on, on this device. */
  add(word: string): void {
    this.added.add(word);
    this.deps.keep.write(ADDED, JSON.stringify([...this.added]));
    this.backend?.add([word]);
    this.publish();
  }

  /** Stops marking `word` in this document. */
  ignore(word: string): void {
    this.ignored.add(word);
    this.publish();
  }

  /** The words ignored in this document, to save with it. */
  get ignoredWords(): string[] {
    return [...this.ignored];
  }

  /** The words ignored in a document that opened. */
  setIgnored(words: unknown): void {
    this.ignored = new Set(Array.isArray(words) ? words.filter((w): w is string => typeof w === "string") : []);
  }

  /** Tries the speller again after it stopped, as when a page stopped it on leaving and comes back from the back-forward cache. */
  retry(): void {
    if (!this.failed) return;
    this.failed = false;
    this.loading = false;
    this.changed();
  }

  /** Up to SUGGESTIONS spellings for `word`, best first; none when the speller is not there. */
  async suggest(word: string): Promise<string[]> {
    if (!this.backend) return [];
    try {
      return await this.backend.suggest(word, SUGGESTIONS);
    } catch (e) {
      if (e instanceof SpellerStopped) this.stop();
      return [];
    }
  }

  /** Loads the speller once the page is idle, and only once the text has Kannada in it. */
  private start(): void {
    if (this.loading || !KANNADA.test(this.deps.text())) return;
    this.loading = true;
    this.deps.onState?.("loading");
    (this.deps.idle ?? whenIdle)(() => {
      // A loader that throws, such as new Worker under a strict policy, fails like one that rejects.
      new Promise<SpellBackend>((resolve) => resolve(this.deps.load([...this.added]))).then(
        (backend) => {
          this.backend = backend;
          if (this.enabled) this.deps.onState?.("ready");
          void this.check();
        },
        () => this.stop(),
      );
    });
  }

  /** Spell check is an extra: without a speller the editor works as before, with no spelling marks, and says nothing. */
  private stop(): void {
    if (this.failed) return;
    this.failed = true;
    this.backend = null;
    this.cache.clear();
    clearTimeout(this.timer);
    this.deps.onState?.("failed");
    if (this.marks.length) this.publish();
  }

  /** Checks the paragraphs not seen yet, a batch at a time, then marks the whole text. */
  async check(): Promise<void> {
    const backend = this.backend;
    if (!backend || !this.enabled) return;
    if (this.checking) {
      this.again = true;
      return;
    }
    this.checking = true;
    try {
      const paragraphs = new Set(this.deps.text().split("\n"));
      // Results for paragraphs no longer in the text go, so the cache is as large as the document and no larger.
      for (const p of this.cache.keys()) if (!paragraphs.has(p)) this.cache.delete(p);
      const missing = [...paragraphs].filter((p) => KANNADA.test(p) && !this.cache.has(p));
      while (missing.length) {
        const batch: string[] = [];
        for (let size = 0; missing.length && (size < BATCH || !batch.length); ) {
          const p = missing.shift()!;
          batch.push(p);
          size += p.length;
        }
        const results = await backend.check(batch);
        batch.forEach((p, i) => this.cache.set(p, results[i] ?? []));
        if (!this.enabled || this.failed) return;
        if (missing.length) this.publish();
      }
    } catch (e) {
      // A failed check leaves the marks as they were and the next edit checks again, unless the speller is gone.
      if (e instanceof SpellerStopped) {
        this.stop();
        return;
      }
    } finally {
      this.checking = false;
    }
    this.publish();
    if (this.again) {
      this.again = false;
      await this.check();
    }
  }

  /** Marks every word of the text the speller knows to be wrong, except added, ignored and half-typed ones. */
  private publish(): void {
    const out: SpellMark[] = [];
    if (this.enabled && !this.failed) {
      // A paragraph not checked since it changed keeps its marks, moved with the text, so they do not blink off.
      const before = this.marks;
      let i = 0;
      let offset = 0;
      for (const p of this.deps.text().split("\n")) {
        const end = offset + p.length;
        while (i < before.length && before[i]!.start < offset) i++;
        const found = this.cache.get(p);
        const marks: SpellMark[] = [];
        if (found) for (const [s, e] of found) marks.push({ start: offset + s, end: offset + e, word: p.slice(s, e) });
        else {
          for (let j = i; j < before.length && before[j]!.end <= end; j++) {
            const m = before[j]!;
            // A composition changes the text before its edit is reported, so a mark stays only on its own word.
            if (p.slice(m.start - offset, m.end - offset) === m.word) marks.push(m);
          }
        }
        for (const m of marks) {
          if (this.added.has(m.word) || this.ignored.has(m.word)) continue;
          if (this.typing !== null && m.start <= this.typing && this.typing <= m.end) continue;
          out.push(m);
        }
        offset = end + 1;
      }
    }
    this.marks = out;
    this.deps.onMarks(out);
  }
}
