// Find and replace for Kannada, matching as kannadi's search form does (NORMALIZATION.md in openkannada/kannadi): every
// spelling Unicode treats as the same, as ೊ is also ೆ with ೂ; with ZWNJ, ZWJ and other invisible characters, and the
// nukta, ignored; and old letters found by their modern ones, as ಳ finds ೞ. It can keep to whole aksharas, so ಕ does
// not match inside ಕಾ or ಕ್ಕ.
import type { Node as PmNode } from "prosemirror-model";
import { type Command, type EditorState, Plugin, PluginKey, TextSelection, type Transaction } from "prosemirror-state";
import { Mapping, StepMap } from "prosemirror-transform";
import { Decoration, DecorationSet } from "prosemirror-view";

export interface FindOptions {
  /** Matches only whole aksharas: none inside a conjunct, and none with a sign after it. */
  aksharas: boolean;
  /** Latin letters match only in the same case; Kannada has none. */
  caseSensitive: boolean;
}

/** Zero width space, ZWNJ, ZWJ, soft hyphen, word joiner and byte order mark: rule S2 of the search form. */
const INVISIBLE = "\\u200B-\\u200D\\u00AD\\u2060\\uFEFF";
const NUKTA = "\\u0CBC";
/** What the search form leaves out between 2 letters of a match. */
const GAP = `[${INVISIBLE}${NUKTA}]*`;
/** Signs that join the letter before them into its akshara. */
const SIGNS = "\\u0C81-\\u0C83\\u0CBC\\u0CBE-\\u0CCD\\u0CD5\\u0CD6\\u0CF3";
const VIRAMA = "್";
const CONSONANT = /[\u0C95-\u0CB9\u0CDD\u0CDE]$/u;
const CONSONANTS = "\\u0C95-\\u0CB9\\u0CDD\\u0CDE";

/** Old letters and the modern spelling the search form folds each to: rule S1. */
const OLD_LETTERS: [old: string, modern: string][] = [
  ["ೞ", "ಳ"],
  ["ಱ", "ರ"],
  ["ೝ", "ನ್"],
  ["ೳ", "ಂ"],
  ["\u0CDC", "ಶ್ರೀ"],
];
/** The old letter for each modern letter that is 1 character: ಳ, ರ and ಂ. */
const OLD_OF = new Map(OLD_LETTERS.filter(([, modern]) => [...modern].length === 1).map(([old, modern]) => [modern, old]));
/** The old spellings of more than 1 letter: ನ್ and ಶ್ರೀ. */
const OLD_SEQUENCES = OLD_LETTERS.filter(([, modern]) => [...modern].length > 1);
/** Kannada signs, which NFC can join to the sign before them. */
const KANNADA_SIGNS = Array.from({ length: 0x80 }, (_, i) => String.fromCodePoint(0x0c80 + i)).filter((c) => /\p{M}/u.test(c));

/** Escapes the characters a pattern reads as syntax; in a Unicode pattern no others may be escaped. */
const escape = (s: string) => s.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");

/** `text` in the search form: NFC, with invisible characters and the nukta taken out and old letters made modern. */
export function searchForm(text: string): string {
  let out = text.normalize("NFC").replace(new RegExp(`[${INVISIBLE}${NUKTA}]`, "gu"), "");
  for (const [old, modern] of OLD_LETTERS) out = out.replaceAll(old, modern);
  return out.normalize("NFC");
}

/** Every sequence that NFC turns into `char`: itself, and each way of composing its decomposition. */
function forms(char: string): string[] {
  const decomposed = [...char.normalize("NFD")];
  const out = new Set<string>();
  const walk = (rest: string[], done: string) => {
    if (!rest.length) return void out.add(done);
    for (let n = 1; n <= rest.length; n++) {
      const head = rest.slice(0, n).join("").normalize("NFC");
      if ([...head].length === 1) walk(rest.slice(n), done + head);
    }
  };
  walk(decomposed, "");
  out.add(char);
  return [...out].sort((a, b) => b.length - a.length);
}

const alternatives = (all: string[]) => (all.length > 1 ? `(?:${all.join("|")})` : all[0]!);

/** A pattern for 1 letter or sign of the search form, in each of its spellings, and as its old letter. */
const letter = (c: string) => {
  const old = OLD_OF.get(c);
  return alternatives([...forms(c).map((form) => [...form].map(escape).join(GAP)), ...(old ? [old] : [])]);
};

/** The signs NFC joins to `c` when they come after it, as ೂ after ೆ makes ೊ: a match must not end there. */
const joinsAfter = (c: string) => KANNADA_SIGNS.filter((s) => [...(c + s).normalize("NFC")].length === 1);
/** The signs NFC joins `c` to when they come before it, as ೆ before ೂ: a match must not start there. */
const joinsBefore = (c: string) => KANNADA_SIGNS.filter((s) => [...(s + c).normalize("NFC")].length === 1);

/**
 * A regular expression source for `text` that matches every spelling of it that has the same search form. A match
 * keeps a nukta after its last letter, so replacing it leaves none behind.
 */
export function equivalentPattern(text: string, options: Pick<FindOptions, "aksharas">): string {
  const chars = [...searchForm(text)];
  if (!chars.length) return "";
  const parts: string[] = [];
  for (let i = 0; i < chars.length;) {
    const old = OLD_SEQUENCES.find(([, modern]) => chars.slice(i, i + [...modern].length).join("") === modern);
    const n = old ? [...old[1]].length : 1;
    const spelled = chars
      .slice(i, i + n)
      .map(letter)
      .join(GAP);
    parts.push(old ? `(?:${spelled}|${old[0]})` : spelled);
    i += n;
  }
  const last = chars.at(-1)!;
  // Half of a vowel sign written in 2 parts is not a match: ೆ is not found in ೆ followed by ೂ, which is ೊ.
  const before = joinsBefore(chars[0]!);
  const after = joinsAfter(last);
  const body =
    (before.length ? `(?<![${before.join("")}]${GAP})` : "") +
    parts.join(GAP) +
    (CONSONANT.test(last) ? `${NUKTA}?` : "") +
    (after.length ? `(?!${GAP}[${after.join("")}])` : "");
  if (!options.aksharas) return body;
  // Not after a virama, which would put the first letter inside a conjunct; not before a sign that joins it, nor,
  // after a final virama, before the consonant it would join. Invisible characters between count for nothing.
  const joins = last === VIRAMA ? `${SIGNS}${CONSONANTS}` : SIGNS;
  return `(?<!${VIRAMA}[${INVISIBLE}]*)${body}(?![${INVISIBLE}]*[${joins}])`;
}

/** The pattern for the find bar, or null when `text` has no search form, as ZWNJ alone. */
export function findPattern(text: string, options: FindOptions): RegExp | null {
  const source = equivalentPattern(text, options);
  return source ? new RegExp(source, options.caseSensitive ? "gu" : "giu") : null;
}

export interface Match {
  from: number;
  to: number;
}

type Block = [node: PmNode, pos: number];

interface FindState {
  pattern: RegExp | null;
  /** Each paragraph's matches, by node: a change leaves most paragraphs the same node, so they are not searched again. */
  found: WeakMap<PmNode, [number, number][]>;
  count: number;
  /** The matches drawn: all of them up to the limit, otherwise those in the span from..to around the selection. */
  deco: DecorationSet;
  drawn: number;
  all: boolean;
  from: number;
  to: number;
  /** The matches as drawn, the selected one marked as current. */
  shown: DecorationSet;
}

const key = new PluginKey<FindState>("find");
const MATCH = "find-match";
const CURRENT = "find-current";
/**
 * Most matches drawn at once. ProseMirror builds a set of highlights in time that grows with the paragraphs times the
 * highlights, so a common letter in a long document draws only around the selection.
 */
const DRAW_LIMIT = 2000;

/** A paragraph's matches as offsets in it; a leaf such as an image counts as 1 character, as in its positions. */
function blockMatches(block: PmNode, state: Pick<FindState, "pattern" | "found">): [number, number][] {
  let found = state.found.get(block);
  if (found) return found;
  let text = "";
  block.forEach((child) => (text += child.isText ? child.text! : "\uFFFC"));
  found = state.pattern ? [...text.matchAll(state.pattern)].map((m) => [m.index, m.index + m[0].length] as [number, number]) : [];
  state.found.set(block, found);
  return found;
}

/** The textblocks touching from..to, with the span of document they cover. */
function blocksAround(doc: PmNode, from: number, to: number): { blocks: Block[]; from: number; to: number } {
  const blocks: Block[] = [];
  doc.nodesBetween(Math.max(0, from - 1), Math.min(doc.content.size, to + 1), (node, pos) => {
    if (!node.isTextblock) return true;
    blocks.push([node, pos]);
    return false;
  });
  const first = blocks[0];
  const last = blocks.at(-1);
  return { blocks, from: first ? first[1] : from, to: last ? last[1] + last[0].nodeSize : to };
}

const allBlocks = (doc: PmNode) => blocksAround(doc, 0, doc.content.size).blocks;

const countIn = (blocks: Block[], state: Pick<FindState, "pattern" | "found">) => blocks.reduce((n, [block]) => n + blockMatches(block, state).length, 0);

function decorate(blocks: Block[], state: Pick<FindState, "pattern" | "found">): Decoration[] {
  return blocks.flatMap(([block, pos]) => blockMatches(block, state).map(([a, b]) => Decoration.inline(pos + 1 + a, pos + 1 + b, { class: MATCH })));
}

/** Draws every match, or, past the limit, the paragraphs around `at` until the limit is reached. */
function draw(
  doc: PmNode,
  state: Pick<FindState, "pattern" | "found" | "count">,
  at: number,
  limit: number,
): Pick<FindState, "deco" | "drawn" | "all" | "from" | "to"> {
  let blocks = allBlocks(doc);
  if (state.count > limit) {
    let hi = blocks.findIndex(([node, pos]) => pos + node.nodeSize > at);
    if (hi < 0) hi = blocks.length - 1;
    let lo = hi;
    let n = blockMatches(blocks[hi]![0], state).length;
    while (n < limit && (lo > 0 || hi < blocks.length - 1)) {
      if (hi < blocks.length - 1) n += blockMatches(blocks[++hi]![0], state).length;
      if (lo > 0 && n < limit) n += blockMatches(blocks[--lo]![0], state).length;
    }
    blocks = blocks.slice(lo, hi + 1);
  }
  const fresh = decorate(blocks, state);
  const first = blocks[0];
  const last = blocks.at(-1);
  const all = state.count <= limit;
  return {
    deco: DecorationSet.create(doc, fresh),
    drawn: fresh.length,
    all,
    from: all || !first ? 0 : first[1],
    to: all || !last ? doc.content.size : last[1] + last[0].nodeSize,
  };
}

/** The matches with the selected one marked, when the selection is exactly a match. */
function withCurrent(doc: PmNode, deco: DecorationSet, { from, to }: { from: number; to: number }): DecorationSet {
  const at = from < to && deco.find(from, to).some((d) => d.from === from && d.to === to);
  return at ? deco.add(doc, [Decoration.inline(from, to, { class: CURRENT })]) : deco;
}

/** Searches only the paragraphs a change touched, and moves the other matches with the text around them. */
function afterChange(prev: FindState, tr: Transaction): Omit<FindState, "shown"> {
  const start = tr.before.content.findDiffStart(tr.doc.content);
  if (start === null) return prev;
  let { a: endA, b: endB } = tr.before.content.findDiffEnd(tr.doc.content)!;
  // The same text at both ends of a change can be counted as unchanged twice; both ends move past it together.
  const overlap = start - Math.min(endA, endB);
  if (overlap > 0) [endA, endB] = [endA + overlap, endB + overlap];
  const old = blocksAround(tr.before, start, endA);
  const now = blocksAround(tr.doc, start, endB);
  const count = prev.count - countIn(old.blocks, prev) + countIn(now.blocks, prev);
  // Outside the changed paragraphs nothing changed, so their matches only shift.
  const delta = now.to - now.from - (old.to - old.from);
  const shift = new Mapping([new StepMap([old.from, old.to - old.from, now.to - now.from])]);
  // A position inside the change goes to its start; the span then takes in the changed paragraphs.
  const moved = (pos: number) => (pos <= old.from ? pos : pos >= old.to ? pos + delta : now.from);
  // Matches in the changed paragraphs map to nothing, as their text was replaced.
  let deco = prev.deco.map(shift, tr.doc);
  let drawn = prev.drawn - prev.deco.find(old.from, old.to).length;
  let [from, to] = prev.all ? [0, tr.doc.content.size] : [moved(prev.from), moved(prev.to)];
  // A change inside the drawn span is drawn, and the span takes in the paragraphs it touched.
  if (prev.all || (old.from < prev.to && old.to > prev.from)) {
    const fresh = decorate(now.blocks, prev);
    deco = deco.add(tr.doc, fresh);
    drawn += fresh.length;
    [from, to] = [Math.min(from, now.from), Math.max(to, now.to)];
  }
  return { ...prev, count, deco, drawn, from, to };
}

/** Finds the find bar's pattern in the document and draws its matches, keeping up with every change. */
export function findPlugin({ drawLimit = DRAW_LIMIT } = {}): Plugin<FindState> {
  return new Plugin<FindState>({
    key,
    state: {
      init: () => ({
        pattern: null,
        found: new WeakMap(),
        count: 0,
        deco: DecorationSet.empty,
        drawn: 0,
        all: true,
        from: 0,
        to: 0,
        shown: DecorationSet.empty,
      }),
      apply(tr, prev, _old, state) {
        const set = tr.getMeta(key) as { pattern: RegExp | null } | undefined;
        const head = state.selection.head;
        let next: Omit<FindState, "shown">;
        if (set) {
          const base = { pattern: set.pattern, found: new WeakMap<PmNode, [number, number][]>() };
          const count = set.pattern ? countIn(allBlocks(state.doc), base) : 0;
          next = { ...base, count, ...draw(state.doc, { ...base, count }, head, drawLimit) };
        } else {
          if (!prev.pattern || !(tr.docChanged || tr.selectionSet)) return prev;
          next = tr.docChanged ? afterChange(prev, tr) : prev;
          // Drawn again: all once they fit; once they do not, around the selection when it leaves the span or the span grows too big.
          const fits = next.count <= drawLimit;
          if (fits ? !next.all : next.all || head < next.from || head > next.to || next.drawn > 2 * drawLimit) {
            next = { ...next, ...draw(state.doc, next, head, drawLimit) };
          }
        }
        return { ...next, shown: withCurrent(state.doc, next.deco, state.selection) };
      },
    },
    props: { decorations: (state) => key.getState(state)?.shown },
  });
}

/** Sets the pattern the find bar looks for; null stops finding. */
export const setFind = (tr: Transaction, pattern: RegExp | null) => tr.setMeta(key, { pattern });

/** How many matches there are. */
export const matchCount = (state: EditorState) => key.getState(state)?.count ?? 0;

/** The matches drawn, and the span they are drawn in. */
export function drawnMatches(state: EditorState): { matches: Match[]; from: number; to: number } {
  const s = key.getState(state);
  const matches = (s?.deco.find() ?? []).map(({ from, to }) => ({ from, to })).sort((a, b) => a.from - b.from);
  return { matches, from: s?.from ?? 0, to: s?.to ?? 0 };
}

/** Every match, in order. */
export function matchesIn(state: EditorState): Match[] {
  const s = key.getState(state);
  if (!s?.pattern) return [];
  return allBlocks(state.doc).flatMap(([block, pos]) => blockMatches(block, s).map(([a, b]) => ({ from: pos + 1 + a, to: pos + 1 + b })));
}

/** Which match is selected, counting from 1, or 0 for none. */
export function currentMatch(state: EditorState): number {
  const s = key.getState(state);
  const { from, to } = state.selection;
  // The selection is always in the drawn span, so a match there is drawn.
  if (!s || from === to || !s.deco.find(from, to).some((d) => d.from === from && d.to === to)) return 0;
  let n = 1;
  for (const [block, pos] of allBlocks(state.doc)) {
    if (pos >= from) break;
    n += blockMatches(block, s).filter(([, b]) => pos + 1 + b <= from).length;
  }
  return n;
}

const select = (tr: Transaction, m: Match) => tr.setSelection(TextSelection.create(tr.doc, m.from, m.to));

/** The match after the selection, or before it, going round at the end. */
function step(state: EditorState, backward: boolean, found = matchesIn(state)): Match | undefined {
  const { from, to } = state.selection;
  if (backward) return found.findLast((m) => m.to <= from && !(m.from === from && m.to === to)) ?? found.at(-1);
  return found.find((m) => m.from >= to && !(m.from === from && m.to === to)) ?? found[0];
}

/** Selects the next match, or the one before, and scrolls to it. */
export const stepCommand =
  (backward: boolean): Command =>
  (state, dispatch) => {
    const m = step(state, backward);
    if (!m) return false;
    dispatch?.(select(state.tr, m).scrollIntoView());
    return true;
  };

/** Puts `text` in place of from..to, with the formats of what it replaces; $ and \ are only letters. */
function put(tr: Transaction, m: Match, text: string): Transaction {
  const $from = tr.doc.resolve(m.from);
  const marks = $from.marksAcross(tr.doc.resolve(m.to)) ?? $from.marks();
  return text ? tr.replaceWith(m.from, m.to, tr.doc.type.schema.text(text, marks)) : tr.delete(m.from, m.to);
}

/** Replaces the selected match with `text` and selects the next one; with none selected, only selects the next. */
export const replaceCommand =
  (text: string): Command =>
  (state, dispatch) => {
    const at = currentMatch(state);
    if (!at) return stepCommand(false)(state, dispatch);
    const found = matchesIn(state);
    if (!dispatch) return true;
    const tr = put(state.tr, found[at - 1]!, text.normalize("NFC"));
    const end = tr.mapping.map(found[at - 1]!.to);
    tr.setSelection(TextSelection.create(tr.doc, end));
    // The matches after the change, which the replacement can join or split, decide which one is next.
    const after = state.apply(tr);
    const next = step(after, false);
    dispatch((next ? select(tr, next) : tr).scrollIntoView());
    return true;
  };

/** Replaces every match with `text`, as 1 step; how many it replaced, or 0. */
export function replaceAllWith(state: EditorState, dispatch: (tr: Transaction) => void, text: string): number {
  const found = matchesIn(state);
  if (!found.length) return 0;
  const tr = state.tr;
  for (const m of found.toReversed()) put(tr, m, text.normalize("NFC"));
  dispatch(tr);
  return found.length;
}
