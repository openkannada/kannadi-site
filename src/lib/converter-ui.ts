// The 2 boxes on a converter page: converts as you type or paste, opens files, copies, downloads, and hands the
// text to the editor. The converter loads on the first touch of the boxes; the sample is in the page already.
import type { ConverterBoxes } from "../content/pages.ts";
import type { Convert, Joined, Segment } from "../editor/text.ts";
import { fmt, type Lang, pageLang } from "../i18n/core.ts";
import type { ConverterStrings } from "../i18n/converter.ts";
import { type BoxConverter, convertBox, downloadName, markedHtml } from "./convert-box.ts";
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

type Opened = { name: string; joined: Joined };

function wire(root: HTMLElement): void {
  const direction = root.dataset.direction as ConverterBoxes["direction"];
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

  const say = (message: string) => {
    status.textContent = message;
  };

  /** Whether the output shows the box's text converted; on a failed load the output is emptied, so nothing stale is copied. */
  async function run(note = ""): Promise<boolean> {
    let m: Loaded;
    try {
      m = await load();
    } catch {
      result = "";
      output.textContent = "";
      say(S.loadFailed);
      return false;
    }
    const k: BoxConverter = { ...m.k, pasted: m.files.pasted, nudiNotes: m.text.nudiNotes };
    const html = htmlFor(input.value, clip);
    const r = convertBox(direction, input.value, k, S, lang, { html, ...(opened ? { opened: opened.joined } : {}) });
    result = r.text;
    output.innerHTML = markedHtml(r.text, r.unknown);
    input.readOnly = r.fonts;
    locked.hidden = !r.fonts;
    say([opened ? fmt(S.opened, { name: opened.name }) : "", note, r.status].filter(Boolean).join(" "));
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
  /** What the box held before the last Paste or Clear, with the clipboard and file it converted by, while the box still holds `after`. */
  type Step = { before: string; clip: typeof clip; opened: Opened | null };
  let replaced: (Step & { after: string }) | null = null;
  /** What undo took away, while the box still holds what undo put back. */
  let undone: (Step & { after: string }) | null = null;
  let replacing = false;
  /** The text as the page last put it in, which the browser's history does not know. */
  let direct: string | null = null;
  const earlier = (): Step => ({ before: input.value, clip, opened });

  /**
   * Puts text in place of the whole box, or of the selection, and fires the input event that converts it. It goes in
   * directly, since the browser's own editing command takes seconds on a few thousand lines, so undo is the page's.
   */
  const put = (text: string, whole: boolean) => {
    input.readOnly = false;
    input.focus();
    if (whole) input.select();
    input.setRangeText(text, input.selectionStart, input.selectionEnd, "end");
    direct = input.value;
    replacing = true;
    input.dispatchEvent(new Event("input"));
    replacing = false;
  };
  const replace = (text: string, step: Step, whole = true) => {
    put(text, whole);
    replaced = { ...step, after: input.value };
  };
  /** Puts back what a step took away, and returns the step that takes it away again. */
  const restore = (step: Step): Step => {
    const now = earlier();
    clip = step.clip;
    put(step.before, true);
    opened = step.opened;
    if (opened) soon();
    return now;
  };
  const undo = (): boolean => {
    if (!replaced || input.value !== replaced.after) return false;
    const step = replaced;
    replaced = null;
    undone = { ...restore(step), after: input.value };
    return true;
  };
  const redo = (): boolean => {
    if (!undone || input.value !== undone.after) return false;
    const step = undone;
    undone = null;
    replaced = { ...restore(step), after: input.value };
    return true;
  };

  // Older steps in the browser's history would land in the wrong place in text the page put in.
  const stale = () => input.value === direct;
  input.addEventListener("beforeinput", (event) => {
    if (event.inputType === "historyUndo" && (undo() || stale())) event.preventDefault();
    if (event.inputType === "historyRedo" && (redo() || stale())) event.preventDefault();
  });
  // The keys too, for a browser that sends no history event, and since Safari can merge a Paste into the typing before it.
  input.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    const mod = (event.ctrlKey || event.metaKey) && !event.altKey;
    if (mod && !event.shiftKey && key === "z") {
      if (undo() || stale()) event.preventDefault();
    } else if ((mod && event.shiftKey && key === "z") || (event.ctrlKey && !event.altKey && key === "y")) {
      if (redo() || stale()) event.preventDefault();
    }
  });

  /** What the box held before a paste the browser makes itself, so undo still works once the paste locks the box. */
  let pasting: Step | null = null;

  input.addEventListener("paste", (event) => {
    const data = event.clipboardData;
    const plain = data?.getData("text/plain") ?? "";
    // A picture or a file has no text to convert, and the box keeps what it has.
    if (!plain) return;
    const step = earlier();
    clip = { html: data?.getData("text/html") ?? "", plain };
    // A box that converted by its fonts takes a paste as new text in place of the old.
    if (input.readOnly) {
      event.preventDefault();
      opened = null;
      replace(plain, step);
    } else {
      pasting = step;
      setTimeout(() => (pasting = null));
    }
  });
  input.addEventListener("input", () => {
    if (!replacing) replaced = undone = null;
    if (pasting !== null) {
      replaced = { ...pasting, after: input.value };
      pasting = null;
    }
    pristine = false;
    opened = null;
    soon();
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
    const step = earlier();
    clip = read;
    opened = null;
    replace(read.plain, step);
  }

  async function upload(file: File): Promise<void> {
    let m: Loaded;
    try {
      m = await load();
    } catch {
      say(S.loadFailed);
      return;
    }
    const io = {
      bestLayout: m.k.bestLayout,
      decodeWindows1252: m.k.decodeWindows1252,
      readWord: m.k.readWord,
      readPdf: m.k.readPdf,
    };
    try {
      const { segments, unread } = await m.files.fileSegments(file, io);
      const raw = segments.map((s: Segment) => s.text).join("");
      const convert: Convert = (t, layout, kannadaDigits = false) => m.k.convertLegacy(t, { layout, kannadaDigits });
      opened = direction === "to-unicode" ? { name: file.name, joined: m.text.joinSegments(segments, convert) } : null;
      source = file.name;
      clip = { html: "", plain: "" };
      pristine = false;
      input.value = raw;
      await run(unread ? m.S.files.unread : "");
      if (!opened) say([fmt(S.opened, { name: file.name }), unread ? m.S.files.unread : ""].filter(Boolean).join(" "));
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
      const step = earlier();
      opened = null;
      source = null;
      clip = { html: "", plain: "" };
      replace("", step);
      input.focus();
    } else if (act === "copy") void copy();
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
