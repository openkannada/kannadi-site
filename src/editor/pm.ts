// The editor on ProseMirror, behind ?editor=next, with the same surface as DocEditor, so typing modes, suggestions,
// marks and files work on it unchanged, and formats from rich.ts. Its text is every textblock (paragraph, heading,
// list item line) joined by "\n"; a text offset maps to a document position through an index of the textblocks.
import { baseKeymap, chainCommands, joinBackward, splitBlock } from "prosemirror-commands";
import { closeHistory, history, redo, undo } from "prosemirror-history";
import { keymap } from "prosemirror-keymap";
import { Fragment, type Node as PmNode, Slice } from "prosemirror-model";
import { AllSelection, type Command, EditorState, Selection, TextSelection, type Transaction } from "prosemirror-state";
import { EditorView } from "prosemirror-view";

import type { EditListener, EditorSurface, TextRange } from "./editor.ts";
import { currentMatch, findPattern, type FindOptions, findPlugin, matchCount, replaceAllWith, replaceCommand, setFind, stepCommand } from "./find.ts";
import type { RichLine } from "./docx.ts";
import { docFromLines, safeJson, FORMAT_KEYS, FORMATS, type Format, fromHtml, isActive, linesOf, LIST_KEYS, schema, setLink, shortcuts, toHtml } from "./rich.ts";
import { offsetOfPos, posOf, textOf } from "./textindex.ts";
import { diff, type LineBlock, type Span } from "./text.ts";

/** Typing within this long after the last keystroke undoes as 1 step, as in DocEditor. */
const GROUP_MS = 1500;

/** The document for `text`, 1 paragraph per line. */
function docOf(text: string): PmNode {
  return schema.node("doc", null, text.split("\n").map((line) => schema.node("paragraph", null, line ? schema.text(line) : undefined)));
}

/** The base keymap, its deletions reported as the browser reports its own. */
function withInputTypes(keys: Record<string, Command>): Record<string, Command> {
  return Object.fromEntries(
    Object.entries(keys).map(([key, command]) => {
      // On macOS, Ctrl-Alt-Backspace deletes forward, as Mod-Delete does.
      const forward = /Delete|Ctrl-d|Alt-d|Ctrl-Alt-Backspace/.test(key);
      const back = !forward && /Backspace|Ctrl-h/.test(key);
      return [key, back ? as("deleteContentBackward", command) : forward ? as("deleteContentForward", command) : command];
    }),
  );
}

/** Runs `command` with an inputType on its transaction, so the edit is reported like the browser's own. */
function as(inputType: string, command: Command): Command {
  return (state, dispatch, view) => command(state, dispatch && ((tr) => dispatch(tr.setMeta("inputType", inputType))), view);
}

/** Ends a select-all at the side an arrow points to; Chromium can keep it in ProseMirror, and the next letter replaces everything. */
const collapseAll =
  (end: boolean): Command =>
  (state, dispatch) => {
    if (!(state.selection instanceof AllSelection)) return false;
    dispatch?.(state.tr.setSelection(end ? Selection.atEnd(state.doc) : Selection.atStart(state.doc)).scrollIntoView());
    return true;
  };
const COLLAPSE_ALL = { ArrowLeft: collapseAll(false), ArrowUp: collapseAll(false), ArrowRight: collapseAll(true), ArrowDown: collapseAll(true) };

export class PmEditor implements EditorSurface {
  readonly el: HTMLElement;
  readonly view: EditorView;
  private readonly onEdit: EditListener;
  /** The inputType of the last beforeinput, for the transaction the browser's change turns into. */
  private pending = "";
  private before = "";
  /** Between compositionstart and the report of the composed word. */
  private composed = false;
  /** The pending report of a word whose composition ended. */
  private ending: ReturnType<typeof setTimeout> | undefined;
  /** Text with line breaks that the browser is inserting with spaces in their place. */
  private lines = "";

  /** Handles Backspace before ProseMirror does, as the composer does for the word being typed; true when it did. */
  backspace: () => boolean = () => false;
  /** Runs after every change to the document or the selection. */
  changed: () => void = () => {};

  constructor(el: HTMLElement, onEdit: EditListener) {
    this.el = el;
    this.onEdit = onEdit;
    const state = EditorState.create({
      schema,
      plugins: [
        history({ newGroupDelay: GROUP_MS }),
        findPlugin(),
        keymap({ "Mod-z": as("historyUndo", undo), "Mod-y": as("historyRedo", redo), "Shift-Mod-z": as("historyRedo", redo) }),
        shortcuts(),
        keymap(FORMAT_KEYS),
        keymap({
          Enter: as("insertLineBreak", chainCommands(LIST_KEYS["Enter"]!, splitBlock)),
          "Shift-Enter": as("insertLineBreak", splitBlock),
          // The word being typed takes back a Latin letter first; ProseMirror would otherwise run its own Backspace too.
          Backspace: (state, dispatch, view) =>
            this.backspace() || as("deleteContentBackward", chainCommands(LIST_KEYS["Backspace"]!, joinBackward))(state, dispatch, view),
        }),
        keymap(COLLAPSE_ALL),
        keymap(withInputTypes(baseKeymap)),
      ],
    });
    this.view = new EditorView(
      { mount: el },
      {
        state,
        dispatchTransaction: (tr) => this.apply(tr),
        // Paste, and the legacy-font conversion it needs, is handled by the page; the editor only inserts the result.
        handlePaste: () => true,
        attributes: { spellcheck: "false" },
      },
    );
    // A key the keymap handles has no beforeinput; an earlier one must not lend it its input type.
    el.addEventListener("keydown", () => (this.pending = ""), true);
    el.addEventListener(
      "beforeinput",
      (e) => {
        this.pending = e.inputType;
        // The word being typed takes back a Latin letter. ProseMirror, on Android, would run a Backspace of its own
        // after a Backspace it did not see change the text, so it does not see this one at all.
        if (e.inputType === "deleteContentBackward" && e.cancelable && this.backspace()) {
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        if (!e.data?.includes("\n")) return;
        // Firefox commits text with line breaks as a composition it will not cancel, and puts spaces for the breaks.
        if (!e.cancelable) {
          this.lines = e.data.replace(/\r\n?/g, "\n");
          return;
        }
        // Text with line breaks, as from dictation, goes in as lines, with the caret after it.
        if (e.inputType !== "insertText") return;
        e.preventDefault();
        const sel = this.selection();
        if (sel) this.replace(sel.start, sel.end, e.data.replace(/\r\n?/g, "\n"), "insertText");
      },
      true,
    );
    // A composition counts from its start, before ProseMirror sees it, until its word is reported. ProseMirror applies
    // the last change after compositionend, so the word is reported once it has.
    const ended = () => {
      clearTimeout(this.ending);
      this.ending = undefined;
      this.composed = false;
      this.report("insertCompositionText");
    };
    // A keyboard can start the next word before the last one is reported; that one is reported first.
    el.addEventListener(
      "compositionstart",
      () => {
        if (this.ending !== undefined) ended();
        this.composed = true;
      },
      true,
    );
    el.addEventListener("compositionend", () => (this.ending = setTimeout(ended)), true);
    // A composition the keyboard abandons, with no compositionend, ends when the editor loses focus.
    el.addEventListener("focusout", () => {
      if (!this.composed) return;
      this.composed = false;
      this.report("insertCompositionText");
    });
  }

  /** Reports a change to the text since the last report, as 1 edit. */
  private report(inputType: string): void {
    if (this.composing) return;
    const after = textOf(this.view.state.doc);
    if (after === this.before) return;
    const sel = this.selection();
    const edit = diff(this.before, after, sel && sel.start === sel.end ? sel.start : -1);
    const lines = this.lines;
    this.lines = "";
    // The lines go in place of the spaces, and that change is reported with the insertion, as 1 edit.
    if (lines && after.slice(edit.start, edit.newEnd) === lines.replace(/\n/g, " ")) {
      this.replace(edit.start, edit.newEnd, lines, inputType);
      return;
    }
    this.before = after;
    this.onEdit(edit, after, inputType);
  }

  private apply(tr: Transaction): void {
    const state = this.view.state.apply(tr);
    this.view.updateState(state);
    this.changed();
    if (!tr.docChanged) return;
    const inputType = (tr.getMeta("inputType") as string | undefined) ?? (this.composing ? "insertCompositionText" : this.pending || "insertText");
    this.pending = "";
    // A keyboard composing a word is left alone until it ends, as in DocEditor.
    this.report(inputType);
  }

  focus(): void {
    this.view.focus();
  }

  get text(): string {
    return textOf(this.view.state.doc);
  }

  get composing(): boolean {
    return this.composed || this.view.composing;
  }

  /** The selection as text offsets, or null when it is outside the editor. */
  selection(): TextRange | null {
    const dom = document.getSelection();
    if (!dom?.rangeCount || !this.el.contains(dom.anchorNode)) return null;
    const { from, to } = this.view.state.selection;
    const doc = this.view.state.doc;
    return { start: offsetOfPos(doc, from), end: offsetOfPos(doc, to) };
  }

  select(start: number, end = start): void {
    const doc = this.view.state.doc;
    this.view.dispatch(this.view.state.tr.setSelection(TextSelection.create(doc, posOf(doc, start), posOf(doc, end))));
  }

  offsetOf(node: Node, offset: number): number {
    return offsetOfPos(this.view.state.doc, this.view.posAtDOM(node, offset));
  }

  /** Replaces start..end with `text` as 1 undoable step, and reports the edit. */
  replace(start: number, end: number, text: string, inputType = "insertReplacementText"): void {
    if (!this.view.hasFocus()) this.focus();
    const { doc, storedMarks } = this.view.state;
    const [from, to] = [posOf(doc, start), posOf(doc, end)];
    const $from = doc.resolve(from);
    // The new text takes the formats of what it replaces, or of the place it goes, so words typed and fixed keep them.
    // The formats of the first letter replaced, links too, as a word processor keeps them.
    const first = doc.nodeAt(from);
    const marks = from < to ? (first?.isText ? first.marks : $from.marks()) : (storedMarks ?? $from.marks());
    const lines = text.split("\n");
    const content = Fragment.from(lines.map((line) => schema.node("paragraph", null, line ? schema.text(line, marks) : undefined)));
    const tr = this.view.state.tr.replace(from, to, new Slice(content, 1, 1));
    tr.setSelection(TextSelection.create(tr.doc, posOf(tr.doc, start + text.length)));
    this.view.dispatch(tr.setMeta("inputType", inputType).scrollIntoView());
  }

  /** Replaces the whole text as 1 undoable step. */
  setText(text: string): void {
    this.replace(0, this.text.length, text);
    this.select(0);
  }

  /** Shows saved text, without an undo step. */
  load(text: string): void {
    const state = this.view.state;
    const tr = state.tr.replaceWith(0, state.doc.content.size, docOf(text).content).setMeta("addToHistory", false).setMeta("inputType", "restore");
    this.view.dispatch(tr);
  }

  /** A DOM range over text offsets start..end. */
  private range(start: number, end: number): Range {
    const doc = this.view.state.doc;
    const a = this.view.domAtPos(posOf(doc, start));
    const b = this.view.domAtPos(posOf(doc, end));
    const range = document.createRange();
    range.setStart(a.node, a.offset);
    range.setEnd(b.node, b.offset);
    return range;
  }

  /** Draws the named highlight over [start, end, start, end, ...]. */
  highlight(name: string, ranges: ArrayLike<number>): void {
    if (!globalThis.CSS?.highlights) return;
    const h = new Highlight();
    for (let i = 0; i + 1 < ranges.length; i += 2) h.add(this.range(ranges[i]!, ranges[i + 1]!));
    CSS.highlights.set(name, h);
  }

  /** Screen rectangle of a text range, for placing a popover. */
  rect(start: number, end: number): DOMRect {
    const rects = this.range(start, end).getClientRects();
    if (rects[0]) return rects[0];
    const c = this.view.coordsAtPos(posOf(this.view.state.doc, start));
    return new DOMRect(c.left, c.top, 0, c.bottom - c.top);
  }

  /** Screen box of the caret's line, or null when the caret is outside the editor. */
  caretRect(): DOMRect | null {
    const dom = document.getSelection();
    if (!dom?.rangeCount || !dom.focusNode || !this.el.contains(dom.focusNode)) return null;
    // The browser's caret is what shows; ProseMirror's own selection can trail it just after a click.
    const c = this.view.coordsAtPos(this.view.posAtDOM(dom.focusNode, dom.focusOffset));
    return new DOMRect(c.left, c.top, 0, c.bottom - c.top);
  }

  /** Applies a format to the selection. */
  format(format: Format): boolean {
    this.focus();
    // A format is its own step to undo, apart from the typing around it.
    return FORMATS[format](this.view.state, (tr) => this.view.dispatch(closeHistory(tr).setMeta("inputType", "format")), this.view);
  }

  /** Whether a format applies at the selection. */
  active(format: Format): boolean {
    return isActive(this.view.state, format);
  }

  /** Links the selection to `href`, or removes the link when it is empty. */
  link(href: string): boolean {
    this.focus();
    return setLink(href)(this.view.state, (tr) => this.view.dispatch(closeHistory(tr).setMeta("inputType", "format")));
  }

  /** Finds `text` as kannadi's search form does, and highlights its matches; empty text stops finding. */
  find(text: string, options: FindOptions): void {
    this.view.dispatch(setFind(this.view.state.tr, findPattern(text, options)));
  }

  /** How many matches there are, and which one is selected, counting from 1, or 0. */
  matches(): { count: number; current: number } {
    return { count: matchCount(this.view.state), current: currentMatch(this.view.state) };
  }

  /** The selected text, wherever the focus is. */
  selectedText(): string {
    const { from, to } = this.view.state.selection;
    return this.view.state.doc.textBetween(from, to, "\n");
  }

  /** Selects the next match, or the one before, and scrolls to it; false when there is none. */
  findStep(backward = false): boolean {
    return stepCommand(backward)(this.view.state, (tr) => this.view.dispatch(tr));
  }

  /** Replaces the selected match with `text`, as 1 undo step, and selects the next; with none selected, selects the next. */
  replaceMatch(text: string): boolean {
    return replaceCommand(text)(this.view.state, (tr) => (tr.docChanged ? this.replacing(tr) : this.view.dispatch(tr)));
  }

  /** Replaces every match with `text`, as 1 undo step; how many it replaced. */
  replaceMatches(text: string): number {
    return replaceAllWith(this.view.state, (tr) => this.replacing(tr), text);
  }

  /** Dispatches a replacement of matches as an undo step of its own, which typing right after it does not join. */
  private replacing(tr: Transaction): void {
    this.view.dispatch(closeHistory(tr).setMeta("inputType", "insertReplacementText"));
    this.view.dispatch(closeHistory(this.view.state.tr));
  }

  /** The text offsets of the selection, wherever the focus is. */
  selected(): TextRange {
    const { from, to } = this.view.state.selection;
    const doc = this.view.state.doc;
    return { start: offsetOfPos(doc, from), end: offsetOfPos(doc, to) };
  }

  /** The selection's link, if it has 1. */
  linkAt(): string {
    const { $from } = this.view.state.selection;
    return ($from.marks().find((m) => m.type === schema.marks["link"])?.attrs["href"] as string | undefined) ?? "";
  }

  /** The document as JSON, with its formats, for keeping on this device. */
  toJSON(): unknown {
    return this.view.state.doc.toJSON();
  }

  /** Shows a document kept as JSON, without an undo step; false when it does not fit the schema. */
  loadJSON(json: unknown): boolean {
    let doc: PmNode;
    try {
      doc = schema.nodeFromJSON(safeJson(json));
      doc.check();
    } catch {
      return false;
    }
    this.view.dispatch(this.view.state.tr.replaceWith(0, this.view.state.doc.content.size, doc.content).setMeta("addToHistory", false).setMeta("inputType", "restore"));
    return true;
  }

  /** The document as HTML, with its formats. */
  html(): string {
    return toHtml(this.view.state.doc);
  }

  /** Puts HTML in place of the selection, keeping the formats the editor can hold, as 1 undoable step. */
  insertHtml(html: string): void {
    if (!this.view.hasFocus()) this.focus();
    const doc = fromHtml(html);
    const { from, to } = this.view.state.selection;
    this.view.dispatch(this.view.state.tr.replaceRange(from, to, Slice.maxOpen(doc.content)).setMeta("inputType", "insertFromPaste").scrollIntoView());
  }

  /** Shows an HTML document with its formats, as 1 undoable step. */
  setHtml(html: string): void {
    const doc = fromHtml(html);
    const state = this.view.state;
    this.view.dispatch(state.tr.replaceWith(0, state.doc.content.size, doc.content).setMeta("inputType", "insertReplacementText"));
    this.select(0);
  }

  /** Shows text with the block of each line and formatted ranges, as a Word file reads, as 1 undoable step. */
  loadLines(text: string, lines: LineBlock[], spans: Span[]): void {
    const doc = docFromLines(text, lines, spans);
    const state = this.view.state;
    this.view.dispatch(state.tr.replaceWith(0, state.doc.content.size, doc.content).setMeta("inputType", "insertReplacementText"));
    this.select(0);
  }

  /** The document as lines with their blocks and formatted runs, for a Word file. */
  richLines(): RichLine[] {
    return linesOf(this.view.state.doc);
  }

  /** Scrolls a range into the middle third at once, so a popover can be placed next to it. */
  scrollTo(start: number, end: number): void {
    const r = this.rect(start, end);
    if (r.top < 160 || r.bottom > innerHeight - 80) scrollBy({ top: r.top - innerHeight / 3, behavior: "instant" });
  }
}
