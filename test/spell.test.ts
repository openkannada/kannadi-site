// Tests for spell check, with the real speller from kannada-spell-rs, and its marks in the problems list: npm test
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { gunzipSync } from "node:zlib";

import { parseHTML } from "linkedom";

import { LETTER_TEMPLATES } from "../src/content/letter-templates.ts";
import { Issues } from "../src/editor/issues.ts";
import { fixes, malformed, transliterate, typos } from "../src/editor/kannadi.ts";
import type { Keep } from "../src/editor/sources.ts";
import { ADDED, addedWords, answer, type SpellBackend, type SpellMark, type SpellRequest, SpellerStopped, Spelling, type SpellState, workerBackend } from "../src/editor/spell.ts";
import type { Edit } from "../src/editor/text.ts";
import { initSync as initKannadi } from "../src/editor/wasm/kannadi_wasm.js";
import { initSync, Speller } from "../src/editor/spell/kannada_spell_wasm.js";

const SPELL = new URL("../src/editor/spell/", import.meta.url);
initSync({ module: readFileSync(new URL("kannada_spell_wasm_bg.wasm", SPELL)) });
initKannadi({ module: readFileSync(new URL("../src/editor/wasm/kannadi_wasm_bg.wasm", import.meta.url)) });
const file = readdirSync(SPELL).find((f) => f === `kn_IN-web.v${Speller.formatVersion()}.kspell.gz`);
assert.ok(file, "npm run wasm writes the speller file named by the module's format version");
const speller = Speller.load(gunzipSync(readFileSync(new URL(file, SPELL))));

const { document, Event: DomEvent } = parseHTML("<html><body><ul id=list></ul><p id=more></p><div id=pop hidden></div></body></html>");
Object.assign(globalThis, { document, matchMedia: () => ({ matches: false }), innerWidth: 1024, innerHeight: 768 });

/** A Keep in memory, as localStorage would be. */
function memory(): Keep & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return { values, read: (k) => values.get(k) ?? null, write: (k, v) => void values.set(k, v) };
}

/** The real speller behind the backend interface the worker gives, counting the paragraphs it is asked to check. */
function backend(): SpellBackend & { checked: string[]; added: string[] } {
  const checked: string[] = [];
  const added: string[] = [];
  return {
    checked,
    added,
    check: async (paragraphs) => {
      checked.push(...paragraphs);
      return answer(speller, { type: "check", paragraphs }) as [number, number][][];
    },
    suggest: async (word, limit) => answer(speller, { type: "suggest", word, limit }) as string[],
    add: (words) => void added.push(...words),
  };
}

function setup(initial: string, options: { keep?: Keep; load?: (words: string[]) => Promise<SpellBackend> } = {}) {
  const doc = { text: initial };
  const marks: SpellMark[][] = [];
  const states: SpellState[] = [];
  const loads: string[][] = [];
  const be = backend();
  const spelling = new Spelling({
    keep: options.keep ?? memory(),
    load: options.load ?? (async (words) => (loads.push(words), be)),
    text: () => doc.text,
    onMarks: (m) => marks.push(m),
    onState: (s) => states.push(s),
    idle: (run) => run(),
    delay: 0,
  });
  /** Waits for the load and the checks it started. */
  const settle = () => new Promise((done) => setTimeout(done, 20));
  return { doc, spelling, marks, states, loads, be, settle, words: () => spelling.marks.map((m) => m.word) };
}

test("the worker's answers: misspelled words as UTF-16 ranges, and suggestions best first", () => {
  assert.deepEqual(answer(speller, { type: "check", paragraphs: ["ಇದು ಮರಗಳಲ್ಲಿ ಇದೆ", "ಇದು ಮರಗಳಲ್ಲೀ ಇದೆ"] }), [[], [[4, 12]]]);
  assert.equal((answer(speller, { type: "suggest", word: "ಕನನಡ", limit: 5 }) as string[])[0], "ಕನ್ನಡ");
  assert.equal(answer(speller, { type: "check", paragraphs: ["2020ರ ಮರabc"] }).toString(), "", "Kannada joined to digits or Latin letters is skipped");
});

test("everyday verb, family, government and joined words are correct, and their malformed forms are not", () => {
  for (const word of ["ಹೊರಟು", "ಮಾಡುವಂತಿಲ್ಲ", "ಬಿಟ್ಟುಕೊಟ್ಟಿದೆ", "ಅಣ್ಣಂದಿರ", "ತಹಶೀಲ್ದಾರ್", "ಶಿಕ್ಷಣಾಧಿಕಾರಿಗಳು", "ಶಾಸನವೊಂದರಿಂದ", "ಹಾನಿಯನ್ನುಂಟುಮಾಡದೆ", "ಎನಿಸುವುದಿಲ್ಲ"]) assert.equal(speller.check(word), true, word);
  for (const word of ["ಹೊರಡಿದ", "ಅಣ್ಣಂದಿರಿನ", "ಸ೦ಗೀತ"]) assert.equal(speller.check(word), false, word);
  assert.equal((answer(speller, { type: "suggest", word: "ಸ೦ಗೀತ", limit: 5 }) as string[])[0], "ಸಂಗೀತ", "a zero typed for an anusvara");
});

test("ಮಾನ್ಯರೆ is marked, and the greeting ಮಾನ್ಯರೇ is offered", () => {
  assert.equal(speller.check("ಮಾನ್ಯರೆ"), false);
  assert.ok((answer(speller, { type: "suggest", word: "ಮಾನ್ಯರೆ", limit: 5 }) as string[]).includes("ಮಾನ್ಯರೇ"));
});

test("no letter template has a word the spell checker marks", () => {
  for (const { id, text } of LETTER_TEMPLATES) {
    const paragraphs = text.split("\n");
    const marked = answer(speller, { type: "check", paragraphs }) as [number, number][][];
    assert.deepEqual(marked.flatMap((ranges, i) => ranges.map(([start, end]) => paragraphs[i]!.slice(start, end))), [], id);
  }
});

test("a misspelled word is marked at its place in the document, in any paragraph", async () => {
  const { doc, spelling, settle } = setup("ಕನ್ನಡ ಭಾಷೆ\nಇದು ಕನನಡ ಪದ");
  spelling.changed();
  await settle();
  assert.deepEqual(spelling.marks, [{ start: 15, end: 19, word: "ಕನನಡ" }]);
  assert.equal(doc.text.slice(15, 19), "ಕನನಡ");
});

test("the speller loads only once the text has Kannada, and an edit checks only the paragraph it changed", async () => {
  const { doc, spelling, loads, be, settle, words } = setup("English only");
  spelling.changed();
  await settle();
  assert.equal(loads.length, 0, "no Kannada, no download");
  doc.text = "ಇದು ಕನನಡ ಪದ\nಮರಗಳಲ್ಲಿ ಇದೆ\nEnglish";
  spelling.changed();
  await settle();
  assert.equal(loads.length, 1);
  assert.deepEqual(be.checked, ["ಇದು ಕನನಡ ಪದ", "ಮರಗಳಲ್ಲಿ ಇದೆ"], "paragraphs with no Kannada are not sent");
  doc.text = "ಇದು ಕನನಡ ಪದ\nಮರಗಳಲ್ಲೀ ಇದೆ\nEnglish";
  spelling.changed();
  await settle();
  assert.deepEqual(be.checked.slice(2), ["ಮರಗಳಲ್ಲೀ ಇದೆ"]);
  assert.deepEqual(words(), ["ಕನನಡ", "ಮರಗಳಲ್ಲೀ"]);
});

test("the word being typed is marked only once the caret leaves it", async () => {
  const { doc, spelling, settle, words } = setup("ಇದು ಕನನಡ");
  spelling.changed();
  await settle();
  doc.text = "ಇದು ಕನನಡ ಮರಗಳಲ್ಲೀ";
  spelling.changed(doc.text.length);
  await settle();
  assert.deepEqual(words(), ["ಕನನಡ"]);
  spelling.caretMoved(0);
  assert.deepEqual(words(), ["ಕನನಡ", "ಮರಗಳಲ್ಲೀ"]);
});

test("an edit moves the marks with the text, and the paragraph keeps them until the speller checks it again", async () => {
  const { doc, spelling, settle } = setup("ಇದು ಕನನಡ ಮರಗಳಲ್ಲೀ ಇವೆ");
  spelling.changed();
  await settle();
  assert.deepEqual(spelling.marks.map((m) => [m.start, m.word]), [[4, "ಕನನಡ"], [9, "ಮರಗಳಲ್ಲೀ"]]);
  /** Puts `insert` in place of start..end, as an editor reports it, and moves the caret off, as Safari can before the check. */
  const edit = (start: number, end: number, insert: string) => {
    doc.text = doc.text.slice(0, start) + insert + doc.text.slice(end);
    spelling.changed(start + insert.length, { start, oldEnd: end, newEnd: start + insert.length });
    spelling.caretMoved(0);
  };
  edit(0, 0, "ಹೊಸ ");
  assert.deepEqual(spelling.marks.map((m) => [m.start, m.word]), [[8, "ಕನನಡ"], [13, "ಮರಗಳಲ್ಲೀ"]], "the paragraph is not checked yet, and keeps its marks");
  edit(8, 12, "ಕನ್ನಡ");
  assert.deepEqual(spelling.marks.map((m) => [m.start, m.word]), [[14, "ಮರಗಳಲ್ಲೀ"]], "the word the edit touched waits for the check");
  await settle();
  assert.deepEqual(spelling.marks.map((m) => [m.start, m.word]), [[14, "ಮರಗಳಲ್ಲೀ"]]);
  assert.equal(doc.text.slice(14, 22), "ಮರಗಳಲ್ಲೀ");
});

test("a mark whose word changed before its edit was reported, as in a composition, is not kept", async () => {
  const { doc, spelling, settle, words } = setup("ಇದು ಕನನಡ ಮರಗಳಲ್ಲೀ ಇವೆ");
  spelling.changed();
  await settle();
  doc.text = "ಇದು ಕನಡ ಮರಗಳಲ್ಲೀ ಇವೆ";
  spelling.ignore("ಇವೆ");
  assert.deepEqual(words(), [], "neither mark is on its word any more");
});

test("Add to dictionary keeps the word on this device, and a new page loads it with the speller", async () => {
  const keep = memory();
  const first = setup("ಇದು ಕನನಡ ಪದ", { keep });
  first.spelling.changed();
  await first.settle();
  first.spelling.add("ಕನನಡ");
  assert.deepEqual(first.words(), []);
  assert.deepEqual(first.be.added, ["ಕನನಡ"]);
  assert.deepEqual(JSON.parse(keep.values.get(ADDED)!), ["ಕನನಡ"]);
  const second = setup("ಇದು ಕನನಡ ಪದ", { keep });
  second.spelling.changed();
  await second.settle();
  assert.deepEqual(second.loads, [["ಕನನಡ"]]);
  assert.deepEqual(second.words(), []);
});

test("bad saved words are ignored", () => {
  const keep = memory();
  keep.write(ADDED, "not json");
  assert.deepEqual(addedWords(keep), []);
  keep.write(ADDED, JSON.stringify(["ಪದ", 3, "", null]));
  assert.deepEqual(addedWords(keep), ["ಪದ"]);
});

test("Ignore stops marking the word in this document only", async () => {
  const { spelling, settle, words } = setup("ಕನನಡ ಮತ್ತು ಕನನಡ");
  spelling.changed();
  await settle();
  assert.deepEqual(words(), ["ಕನನಡ", "ಕನನಡ"]);
  spelling.ignore("ಕನನಡ");
  assert.deepEqual(words(), []);
  assert.deepEqual(spelling.ignoredWords, ["ಕನನಡ"]);
  spelling.setIgnored([]);
  await spelling.check();
  assert.deepEqual(words(), ["ಕನನಡ", "ಕನನಡ"]);
});

test("turned off, spell check takes its marks away, and when off from the start it never loads", async () => {
  const on = setup("ಇದು ಕನನಡ");
  on.spelling.changed();
  await on.settle();
  on.spelling.setEnabled(false);
  assert.deepEqual(on.words(), []);
  assert.equal(on.states.at(-1), "off");
  on.spelling.setEnabled(true);
  await on.settle();
  assert.deepEqual(on.words(), ["ಕನನಡ"]);

  const off = setup("ಇದು ಕನನಡ");
  off.spelling.setEnabled(false);
  off.spelling.changed();
  await off.settle();
  assert.equal(off.loads.length, 0);
});

test("a speller that fails to load leaves no marks and says so only in its state", async () => {
  let tries = 0;
  const { spelling, states, marks, settle } = setup("ಇದು ಕನನಡ", {
    load: async () => {
      tries++;
      throw new Error("speller: HTTP 404");
    },
  });
  spelling.changed();
  await settle();
  spelling.changed();
  await settle();
  assert.deepEqual(states, ["loading", "failed"]);
  assert.equal(tries, 1, "it is not fetched again on every edit");
  assert.deepEqual(marks, []);
  assert.deepEqual(await spelling.suggest("ಕನನಡ"), []);
});

test("a document of more than 4000 lines keeps the marks on every line, and an edit checks only the line it changed", async () => {
  const lines = Array.from({ length: 5000 }, (_, i) => `ಇದು ಕನನಡ ${i}`);
  const { doc, spelling, be, settle } = setup(lines.join("\n"));
  spelling.changed();
  await settle();
  assert.equal(spelling.marks.length, 5000);
  assert.equal(spelling.marks[0]!.start, 4, "the first line keeps its mark");
  lines[2500] = "ಇದು ಕನ್ನಡ 2500";
  doc.text = lines.join("\n");
  be.checked.length = 0;
  spelling.changed();
  await settle();
  assert.deepEqual(be.checked, ["ಇದು ಕನ್ನಡ 2500"]);
  assert.equal(spelling.marks.length, 4999);
});

test("results for a paragraph no longer in the text are forgotten", async () => {
  const { doc, spelling, be, settle } = setup("ಇದು ಕನನಡ\nಮರಗಳಲ್ಲೀ");
  spelling.changed();
  await settle();
  doc.text = "ಇದು ಕನ್ನಡ\nಮರಗಳಲ್ಲೀ";
  spelling.changed();
  await settle();
  doc.text = "ಇದು ಕನನಡ\nಮರಗಳಲ್ಲೀ";
  spelling.changed();
  await settle();
  assert.deepEqual(be.checked, ["ಇದು ಕನನಡ", "ಮರಗಳಲ್ಲೀ", "ಇದು ಕನ್ನಡ", "ಇದು ಕನನಡ"], "the first line was checked again");
});

/** A module worker stand-in whose speller loads, then answers checks only when told to. */
class StandInWorker extends EventTarget {
  posted: SpellRequest[] = [];
  terminated = false;
  postMessage(request: SpellRequest) {
    this.posted.push(request);
    if (request.type === "load") this.reply(request.id, null);
  }
  reply(id: number, value: unknown) {
    queueMicrotask(() => this.dispatchEvent(Object.assign(new Event("message"), { data: { id, ok: true, value } })));
  }
  crash() {
    this.dispatchEvent(new Event("error", { cancelable: true }));
  }
  terminate() {
    this.terminated = true;
  }
}

test("a worker that crashes rejects the call it was on and every call after, and spell check stops quietly", async () => {
  const worker = new StandInWorker();
  let backend: SpellBackend | undefined;
  const { doc, spelling, states, settle } = setup("ಇದು ಕನನಡ", {
    load: async (words) => (backend = await workerBackend(worker as unknown as Worker, words)),
  });
  spelling.changed();
  await settle();
  assert.equal(states.at(-1), "ready");
  worker.reply(worker.posted.at(-1)!.id, [[[4, 8]]]);
  await settle();
  assert.deepEqual(spelling.marks.map((m) => m.word), ["ಕನನಡ"]);
  doc.text = "ಇದು ಕನನಡ\nಮರಗಳಲ್ಲೀ";
  spelling.changed();
  await settle();
  assert.equal(worker.posted.at(-1)!.type, "check", "a check is waiting on the worker");
  worker.crash();
  await settle();
  assert.equal(worker.terminated, true);
  assert.equal(states.at(-1), "failed");
  assert.deepEqual(spelling.marks, []);
  await assert.rejects(backend!.check(["ಕನನಡ"]), SpellerStopped, "a later call rejects at once, not never");
  const posted = worker.posted.length;
  doc.text = "ಇದು ಕನನಡ ಪದ\nಮರಗಳಲ್ಲೀ";
  spelling.changed();
  await settle();
  assert.equal(worker.posted.length, posted, "nothing more is sent");
  assert.deepEqual(await spelling.suggest("ಕನನಡ"), []);
  spelling.setEnabled(false);
  spelling.setEnabled(true);
  assert.equal(states.at(-1), "failed", "turned on again, it is still failed, not off");
});

test("a loader that throws, as new Worker can, fails like one that rejects", async () => {
  const { spelling, states, settle } = setup("ಇದು ಕನನಡ", {
    load: () => {
      throw new Error("blocked by policy");
    },
  });
  spelling.changed();
  await settle();
  assert.deepEqual(states, ["loading", "failed"]);
});

test("a speller stopped as the page left loads again when the page comes back", async () => {
  let tries = 0;
  const be = backend();
  const { spelling, states, settle, words } = setup("ಇದು ಕನನಡ", {
    load: async () => {
      if (++tries === 1) throw new SpellerStopped();
      return be;
    },
  });
  spelling.changed();
  await settle();
  assert.equal(states.at(-1), "failed");
  spelling.retry();
  await settle();
  assert.equal(tries, 2);
  assert.equal(states.at(-1), "ready");
  assert.deepEqual(words(), ["ಕನನಡ"]);
});

test("turned on again before any Kannada, spell check is idle, not off", () => {
  const { spelling, states } = setup("English only");
  spelling.setEnabled(false);
  spelling.setEnabled(true);
  assert.deepEqual(states, ["off", "idle"]);
});

class StandInEditor {
  text: string;
  marks: Record<string, number[]> = {};
  el = { focus() {} };
  issues!: Issues;
  constructor(text: string) {
    this.text = text;
  }
  highlight(name: string, ranges: ArrayLike<number>) {
    this.marks[name] = Array.from(ranges);
  }
  select() {}
  focus() {}
  scrollTo() {}
  rect() {
    return { left: 0, top: 0, bottom: 0 };
  }
  replace(start: number, end: number, insert: string) {
    const edit: Edit = { start, oldEnd: end, newEnd: start + insert.length };
    this.text = this.text.slice(0, start) + insert + this.text.slice(end);
    this.issues.edited(edit, this.text);
  }
}

function withIssues(text: string) {
  const editor = new StandInEditor(text);
  const pop = document.getElementById("pop")!;
  const calls: string[] = [];
  const issues = new Issues(
    editor as never,
    { malformed, fixes, typos, transliterate },
    { list: document.getElementById("list")!, more: document.getElementById("more")!, popover: pop, onChange: () => {}, scheme: () => "baraha" },
    {
      suggest: async (word) => answer(speller, { type: "suggest", word, limit: 5 }) as string[],
      add: (word) => calls.push(`add ${word}`),
      ignore: (word) => calls.push(`ignore ${word}`),
    },
  );
  editor.issues = issues;
  issues.check();
  const marks = (text: string) => (answer(speller, { type: "check", paragraphs: [text] }) as [number, number][][])[0]!.map(([start, end]) => ({ start, end, word: text.slice(start, end) }));
  issues.setSpelling(marks(text));
  /** Opens the card of the first problem and waits for its suggestions. */
  const open = async () => {
    issues.popover(issues.items()[0]!, false);
    await new Promise((done) => setTimeout(done, 0));
    return [...pop.querySelectorAll("button")];
  };
  return { editor, issues, pop, calls, open };
}

test("a misspelled word is a problem with its own mark, listed with the others", () => {
  const { editor, issues } = withIssues("ಇದು ಕನನಡ ಪದ");
  assert.deepEqual(issues.items(), [{ kind: "spelling", start: 4, end: 8 }]);
  assert.equal(issues.total, 1);
  assert.deepEqual(editor.marks.spelling, [4, 8]);
  assert.match(document.getElementById("list")!.textContent ?? "", /Not in the dictionary/);
});

test("a screen reader hears the misspelled word in the problems list, not its code points", () => {
  withIssues("ಇದು ಕನನಡ ಪದ");
  const label = document.querySelector("#list .issue-spelling")!.getAttribute("aria-label");
  assert.equal(label, "Line 1: Not in the dictionary: ಕನನಡ");
});

test("a word another problem covers is not marked for spelling as well", () => {
  const { editor, issues } = withIssues("ದಿಕ್ಕು ನೈರೃತ್ಯ");
  assert.ok(issues.spelling.length, "the speller does not know the word");
  assert.deepEqual(
    issues.items().map((i) => i.kind),
    ["typo"],
  );
  assert.deepEqual(editor.marks.spelling, []);
});

test("a likely typo the writer kept is not marked for spelling instead", () => {
  const { issues } = withIssues("ದಿಕ್ಕು ನೈರೃತ್ಯ");
  const typo = issues.items()[0]!;
  assert.equal(typo.kind, "typo");
  issues.keep([typo.start]);
  assert.deepEqual(issues.items(), []);
  assert.equal(issues.total, 0);
});

test("an edit to a marked word takes its mark away until the speller checks again, and moves the others", () => {
  const { editor, issues } = withIssues("ಕನನಡ ಮತ್ತು ಮರಗಳಲ್ಲೀ");
  assert.equal(issues.spelling.length, 2);
  editor.replace(0, 0, "ಆ ");
  assert.deepEqual(issues.spelling.map((m) => [m.start, m.word]), [[13, "ಮರಗಳಲ್ಲೀ"]], "typing next to a word changes it");
});

test("the fix card offers up to 5 spellings, and picking one replaces the word", async () => {
  const { editor, pop, open } = withIssues("ಇದು ಕನನಡ ಪದ");
  const buttons = await open();
  const words = buttons.filter((b) => b.closest(".pop-words")).map((b) => b.textContent);
  assert.ok(words.length > 0 && words.length <= 5);
  assert.equal(words[0], "ಕನ್ನಡ");
  assert.match(pop.textContent ?? "", /Pick a spelling/);
  buttons.find((b) => b.textContent === "ಕನ್ನಡ")!.dispatchEvent(new DomEvent("click"));
  assert.equal(editor.text, "ಇದು ಕನ್ನಡ ಪದ");
  assert.equal(pop.hidden, true);
});

test("Add to dictionary and Ignore reach the spell checker", async () => {
  const { calls, open } = withIssues("ಇದು ಕನನಡ ಪದ");
  (await open()).find((b) => b.textContent === "Add to dictionary")!.dispatchEvent(new DomEvent("click"));
  (await open()).find((b) => b.textContent === "Ignore")!.dispatchEvent(new DomEvent("click"));
  assert.deepEqual(calls, ["add ಕನನಡ", "ignore ಕನನಡ"]);
});

test("suggestions that arrive after an edit open no card", async () => {
  const { editor, issues, pop } = withIssues("ಇದು ಕನನಡ ಪದ");
  pop.hidden = true;
  issues.popover(issues.items()[0]!, false);
  editor.replace(0, 0, "ಆ ");
  await new Promise((done) => setTimeout(done, 0));
  assert.equal(pop.hidden, true);
});
