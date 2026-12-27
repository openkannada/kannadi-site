// The 2 boxes on a converter page: converts as you type or paste, opens files, copies, downloads, and hands the
// text to the editor. The converter loads on the first touch of the boxes; the sample is in the page already.
import type { ConverterBoxes } from "../content/pages.ts";
import type { Unread } from "../editor/files.ts";
import type { Convert, Joined, Segment } from "../editor/text.ts";
import { fmt, type Lang, pageLang } from "../i18n/core.ts";
import type { ConverterStrings } from "../i18n/converter.ts";
import { type BoxConverter, convertBox, downloadName, markedHtml, turned } from "./convert-box.ts";
import { BoxHistory, type Edit, type Snapshot } from "./box-history.ts";
import { handOver, htmlFor, sessionStore } from "./handoff.ts";

interface Loaded {
  k: typeof import("../editor/kannadi.ts");
  files: typeof import("../editor/files.ts");
  text: typeof import("../editor/text.ts");
  S: typeof import("../editor/strings.ts").S;
}

let loading: Promise<Loaded> | null = null;
function load(): Promise<Loaded> {
  loading ??= Promise.all([import("../editor/kannadi.ts"), import("../editor/files.ts"), import("../editor/text.ts"), import("../editor/strings.ts")])
    .then(async ([k, files, text, strings]) => {
      await k.init();
      return { k, files, text, S: strings.S };
    })
    .catch((e: unknown) => {
      loading = null;
      throw e;
    });
  return loading;
}

/** Text longer than this converts once typing pauses, so each key stays quick. */
const LONG = 20_000;

/** A file as opened, with what is said of it. */
type Opened = { line: string; joined: Joined & Unread };

function wire(root: HTMLElement): void {
  let direction = root.dataset.direction as ConverterBoxes["direction"];
  const S = JSON.parse(root.dataset.strings ?? "{}") as ConverterStrings;
  const lang: Lang = pageLang();
  const input = root.querySelector<HTMLTextAreaElement>(".conv-in")!;
  const output = root.querySelector<HTMLElement>(".conv-out")!;
  const status = root.querySelector<HTMLElement>(".conv-status")!;
  const picker = root.querySelector<HTMLInputElement>(".conv-file")!;
  const editorLink = root.querySelector<HTMLAnchorElement>(".conv-editor")!;
  const locked = root.querySelector<HTMLElement>(".conv-locked")!;

  // The sample is replaced whole by the first thing typed or pasted.
  let pristine = true;
  let result = output.textContent ?? "";
  /** The clipboard as last pasted, so text pasted from Word converts by its fonts. */
  let clip = { html: "", plain: "" };
  /** A file's text as opened, until the box is edited. */
  let opened: Opened | null = null;
  let source: string | null = null;
  let timer = 0;

  const label = (end: "from" | "to") => root.querySelector<HTMLElement>(`[data-end="${end}"]`)!;

  /** Switches the boxes' direction: which way they convert, and what they are called. */
  function turn(): void {
    const way = turned({ direction, from: label("from").textContent!, to: label("to").textContent! });
    direction = way.direction;
    root.dataset.direction = direction;
    label("from").textContent = way.from;
    label("to").textContent = way.to;
    root.setAttribute("aria-label", fmt(S.reverse, { from: way.from, to: way.to }));
    const button = root.querySelector<HTMLElement>('[data-act="swap"]')!;
    button.title = fmt(S.reverse, { from: way.to, to: way.from });
    button.setAttribute("aria-label", button.title);
    input.lang = direction === "to-nudi" ? "kn" : "";
    output.lang = direction === "to-nudi" ? "" : "kn";
  }

  const say = (message: string) => {
    status.textContent = message;
  };

  /** Whether the output shows the box's text converted; on a failed load the output is emptied, so nothing stale is copied. */
  async function run(line = opened?.line ?? ""): Promise<boolean> {
    let m: Loaded;
    try {
      m = await load();
    } catch {
      result = "";
      output.textContent = "";
      say(S.loadFailed);
      return false;
    }
    const k: BoxConverter = { ...m.k, pasted: m.files.pasted, unreadNote: (unread) => m.files.unreadNote(unread, m.S.files), nudiNotes: m.text.nudiNotes };
    const html = htmlFor(input.value, clip);
    const r = convertBox(direction, input.value, k, S, lang, { html, ...(opened ? { opened: opened.joined } : {}) });
    result = r.text;
    output.innerHTML = markedHtml(r.text, r.unknown);
    input.readOnly = r.fonts;
    locked.hidden = !r.fonts;
    say([line, r.status].filter(Boolean).join(" "));
    return true;
  }

  /** Converts what the box holds now, for Copy and Download: the sample's result is in the page already. */
  const current = (): Promise<boolean> => {
    clearTimeout(timer);
    return pristine ? Promise.resolve(true) : run();
  };

  const soon = () => {
    clearTimeout(timer);
    if (input.value.length > LONG) timer = window.setTimeout(() => void run(), 300);
    else void run();
  };

  const touch = () => void load().catch(() => say(S.loadFailed));
  root.addEventListener("pointerdown", touch, { once: true });
  root.addEventListener("focusin", touch, { once: true });

  input.addEventListener("focus", () => {
    if (pristine) input.select();
  });
  // Safari places the caret on the mouseup or tap that focused the box, after the focus selected the sample.
  let focusedBefore = false;
  input.addEventListener("pointerdown", (event) => {
    focusedBefore = document.activeElement === input;
    // A tap inside a selection keeps it on Android, so a tap on the selected sample would never place the caret.
    if (focusedBefore && pristine && event.pointerType !== "mouse" && input.selectionStart === 0 && input.selectionEnd === input.value.length) {
      input.setSelectionRange(input.value.length, input.value.length);
    }
  });
  input.addEventListener("click", () => {
    if (pristine && !focusedBefore) {
      setTimeout(() => {
        if (pristine) input.select();
      });
    }
  });

  // Undo and redo are the page's alone; the browser's history would mix older steps into text it did not put in.
  type State = { clip: typeof clip; opened: Opened | null; source: string | null; pristine: boolean; direction: typeof direction };
  const snapshot = (): Snapshot<State> => ({ value: input.value, selection: [input.selectionStart, input.selectionEnd], state: { clip, opened, source, pristine, direction } });
  const history = new BoxHistory<State>({ ...snapshot(), selection: [0, input.value.length] });
  /** Where the selection was before the change in hand, so undo puts the cursor back there. */
  let from: [number, number] | undefined;
  const mark = () => (from = [input.selectionStart, input.selectionEnd]);
  /** Takes the box as it is now, unless nothing in it changed. */
  const keep = (edit?: Edit) => {
    const was = history.current;
    const now = snapshot();
    const same =
      now.value === was.value &&
      now.state.clip.html === was.state.clip.html &&
      now.state.clip.plain === was.state.clip.plain &&
      now.state.opened === was.state.opened &&
      now.state.source === was.state.source &&
      now.state.pristine === was.state.pristine &&
      now.state.direction === was.state.direction;
    if (!same) history.record(now, edit, from);
    from = undefined;
  };

  /** Puts text in place of the whole box as 1 step in the history, with what it converts by; the caller converts it. */
  const take = (text: string, next: Partial<Pick<State, "clip" | "opened" | "source">>) => {
    keep();
    mark();
    if (next.clip) clip = next.clip;
    if ("opened" in next) opened = next.opened ?? null;
    if ("source" in next) source = next.source ?? null;
    pristine = false;
    input.readOnly = false;
    input.focus();
    input.value = text;
    input.setSelectionRange(text.length, text.length);
    keep();
  };

  let swapping = false;
  /** Switches direction and converts the result back, as 1 step in the history. */
  async function swap(): Promise<void> {
    if (swapping) return;
    swapping = true;
    const converted = await current();
    swapping = false;
    if (!converted) return;
    keep();
    mark();
    turn();
    clip = { html: "", plain: "" };
    opened = null;
    const before = input.value;
    input.readOnly = false;
    input.value = result;
    keep();
    // The sample converts back to itself, so its boxes trade places without loading the converter.
    if (pristine) output.textContent = result = before;
    else void run();
  }

  const show = (s: Snapshot<State> | null) => {
    if (!s) return;
    ({ clip, opened, source, pristine } = s.state);
    if (s.state.direction !== direction) turn();
    input.readOnly = false;
    input.value = s.value;
    input.setSelectionRange(...s.selection);
    soon();
  };

  /** Undoes or redoes 1 step, after taking any change not yet in the history, such as text still being composed. */
  const move = (back: boolean) => {
    keep();
    show(back ? history.undo() : history.redo());
  };

  /** Set for the rest of a key press that moved the history, so a history event from the same press does not move it again. */
  let keyed = false;
  input.addEventListener("keydown", (event) => {
    // A Kannada keyboard layout gives a Kannada letter as the key, so the key's place on the keyboard counts then.
    const key = (/^[a-z]$/i.test(event.key) ? event.key : event.code.replace(/^Key/, "")).toLowerCase();
    const mod = (event.ctrlKey || event.metaKey) && !event.altKey;
    const undo = mod && !event.shiftKey && key === "z";
    const redo = (mod && event.shiftKey && key === "z") || (event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey && key === "y");
    if ((!undo && !redo) || event.isComposing) return;
    event.preventDefault();
    keyed = true;
    setTimeout(() => (keyed = false));
    move(undo);
  });
  /** Where the last edit left the caret, so an edit somewhere else starts a new step. */
  let caret: number | null = null;
  /** Set while text dragged from this box is moving, so its delete and drop go in as 1 step when the drag ends. */
  let dragging = false;
  input.addEventListener("beforeinput", (event) => {
    if (event.inputType === "historyUndo" || event.inputType === "historyRedo") {
      event.preventDefault();
      if (!keyed) move(event.inputType === "historyUndo");
    } else if (!event.isComposing && !dragging) {
      mark();
      if (input.selectionStart !== input.selectionEnd || input.selectionStart !== caret) history.pause();
    }
  });
  input.addEventListener("dragstart", () => {
    keep();
    mark();
    dragging = true;
  });
  input.addEventListener("dragend", () => {
    if (!dragging) return;
    dragging = false;
    keep();
    caret = input.selectionEnd;
  });

  /** How the browser changed the box, so typing groups into words and deleting into runs. */
  const editOf = (event: InputEvent): Edit => {
    const type = event.inputType;
    if (type === "insertText") return { kind: "insert", text: event.data ?? "", time: event.timeStamp };
    if (type === "insertLineBreak" || type === "insertParagraph") return { kind: "insert", text: "\n", time: event.timeStamp };
    if (/^delete(Content|Word|SoftLine|HardLine)/.test(type)) return { kind: "delete", time: event.timeStamp };
    return { kind: "other" };
  };

  input.addEventListener("paste", (event) => {
    const data = event.clipboardData;
    const plain = data?.getData("text/plain") ?? "";
    // A picture or a file has no text to convert, and the box keeps what it has.
    if (!plain) return;
    const pasted = { html: data?.getData("text/html") ?? "", plain };
    // A box that converted by its fonts, or still holds the sample, takes a paste as new text in place of the old.
    if (input.readOnly || pristine) {
      event.preventDefault();
      take(plain, { clip: pasted, opened: null });
      soon();
    } else clip = pasted;
  });
  input.addEventListener("input", (event) => {
    pristine = false;
    opened = null;
    // The text being composed goes in as 1 step when it is done.
    if (!(event as InputEvent).isComposing && !dragging) {
      keep(event instanceof InputEvent ? editOf(event) : undefined);
      caret = input.selectionEnd;
    }
    soon();
  });
  input.addEventListener("compositionstart", mark);
  input.addEventListener("compositionend", () => {
    // Firefox ends the composition before its input event, so the box is marked edited here too.
    if (input.value !== history.current.value) {
      pristine = false;
      opened = null;
    }
    history.pause();
    keep();
    caret = input.selectionEnd;
  });

  async function paste(): Promise<void> {
    let read: typeof clip;
    try {
      if (navigator.clipboard.read) {
        const items = await navigator.clipboard.read();
        const text = async (type: string) => {
          const item = items.find((i) => i.types.includes(type));
          return item ? (await item.getType(type)).text() : "";
        };
        read = { html: await text("text/html"), plain: await text("text/plain") };
      } else {
        read = { html: "", plain: await navigator.clipboard.readText() };
      }
    } catch {
      input.focus();
      say(S.pasteHere);
      return;
    }
    // A picture or a file has no text to convert, and the box keeps what it has.
    if (!read.plain) {
      input.focus();
      return;
    }
    take(read.plain, { clip: read, opened: null });
    soon();
  }

  async function upload(file: File): Promise<void> {
    let m: Loaded;
    try {
      m = await load();
    } catch {
      say(S.loadFailed);
      return;
    }
    try {
      const convert: Convert = (t, layout, kannadaDigits = false) => m.k.convertLegacy(t, { layout, kannadaDigits });
      const { segments, ...unread } = await m.files.fileSegments(file, { ...m.k, convert });
      const line = fmt(S.opened, { name: file.name });
      const raw = segments.map((s: Segment) => s.text).join("");
      take(raw, {
        clip: { html: "", plain: "" },
        opened: direction === "to-unicode" ? { line, joined: { ...m.text.joinSegments(segments, convert), ...unread } } : null,
        source: file.name,
      });
      clearTimeout(timer);
      // The converter's own line names the fonts of a file it converts.
      await run(opened ? line : [line, m.files.unreadNote(unread, m.S.files)].filter(Boolean).join(" "));
    } catch (e) {
      const notText = e instanceof m.files.NotText ? m.S.files.notText[e.kind] : undefined;
      say(notText ? fmt(notText, { name: file.name }) : fmt(m.S.files.openFailed, { name: file.name, error: e instanceof Error ? e.message : String(e) }));
    }
  }

  async function copy(): Promise<void> {
    if (!(await current()) || !result) return;
    try {
      await navigator.clipboard.writeText(result);
      say(S.copied);
    } catch {
      say(S.copyFailed);
    }
  }

  async function download(): Promise<void> {
    if (!(await current())) return;
    const name = downloadName(direction, source);
    let blob: Blob;
    if (direction === "to-nudi") {
      const m = await load();
      blob = new Blob([m.k.encodeWindows1252(result) as Uint8Array<ArrayBuffer>], { type: "text/plain;charset=windows-1252" });
    } else {
      const { writeDocx } = await import("../editor/docx.ts");
      blob = new Blob([(await writeDocx(result)) as Uint8Array<ArrayBuffer>], {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    say(fmt(S.saved, { name }));
  }

  root.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>("button[data-act]");
    if (!button) return;
    const act = button.dataset.act;
    if (act === "paste") void paste();
    else if (act === "upload") picker.click();
    else if (act === "clear") {
      take("", { clip: { html: "", plain: "" }, opened: null, source: null });
      soon();
    } else if (act === "swap") void swap();
    else if (act === "copy") void copy();
    else if (act === "download") void download();
  });
  picker.addEventListener("change", () => {
    const file = picker.files?.[0];
    picker.value = "";
    if (file) void upload(file);
  });

  // A file's converted text goes to the editor as it is; typed or pasted text goes as given, with the clipboard's fonts.
  editorLink.addEventListener("click", (event) => {
    const text = opened ? result : input.value;
    if (!text.trim()) return;
    if (handOver(sessionStore(), text, opened ? "" : htmlFor(input.value, clip))) return;
    event.preventDefault();
    say(S.handoffFailed);
  });
}

for (const root of document.querySelectorAll<HTMLElement>(".conv[data-direction]")) wire(root);
