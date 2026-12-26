// Pure text helpers shared by the editor and the importers. No DOM access.
import { count as countOf, S } from "./strings.ts";

/** Every legacy font layout the converter reads, by the converter's own names. */
export const LAYOUTS = ["nudi", "akruti", "kan-eng", "shree-lipi", "shree-lipi-7", "nudi-b"] as const;
export type Layout = (typeof LAYOUTS)[number];
export type TypingMode = "kannada" | "english" | "baraha" | "iso15919";
/** A layout, "auto" for legacy text in an unknown font, or false for text to keep. */
export type SegmentFont = false | Layout | "auto";

export interface Segment {
  text: string;
  legacy: SegmentFont;
  /** The run's format, where the reader keeps formats. */
  format?: RunFormat;
  /** The font of text to keep, where the document names one. */
  font?: string;
  /** The run's font draws Kannada digits at the ASCII digit codes, as Nudi 04 k does. */
  kannadaDigits?: boolean;
}

/** A run's format in a Word file or a document. */
export interface RunFormat {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  href?: string;
}

/** What kind of block a line is: a paragraph, a heading, a quote, and whether it is a list item. */
export interface LineBlock {
  block: "p" | "h1" | "h2" | "h3" | "quote";
  list?: { ordered: boolean; level: number };
}

/** A formatted range of the joined text. */
export interface Span {
  start: number;
  end: number;
  format: RunFormat;
}

/** Joined text with its lines' blocks and its formatted ranges. */
export interface RichJoined extends Joined {
  lines: LineBlock[];
  spans: Span[];
}

/** start..oldEnd of the text before was replaced by start..newEnd of the text after. */
export interface Edit {
  start: number;
  oldEnd: number;
  newEnd: number;
}

export interface Anchor {
  offset: number;
  glyph: string;
}

export interface Converted {
  text: string;
  unknown: number[];
  layout: Layout;
}

/** Converts legacy text in a layout, with Kannada digits at the ASCII digit codes when `kannadaDigits` is true. */
export type Convert = (text: string, layout: Layout | "auto", kannadaDigits?: boolean) => Converted;

export interface Joined {
  text: string;
  unknown: number[];
  converted: number;
  layouts: Layout[];
}

// Windows-1252 characters above ASCII, where Nudi and Baraha fonts draw glyphs.
const LEGACY_CODES = "¡-ÿŒœŠšŸŽžƒˆ˜–—‘-„†-•…‰‹›€™";
const LEGACY_CHAR = new RegExp(`[${LEGACY_CODES}]`, "gu");
const KANNADA_CHAR = /[ಀ-೿]/gu;
const NON_SPACE = /\S/gu;
// Codes side by side, as every few letters of Kannada in an old font are; accented letters seldom touch 2 others.
const LETTER_CODE = `(?![«»‘’“”‚„‹›–—…•])[${LEGACY_CODES}]`;
const GLYPH_CODES = new RegExp(`${LETTER_CODE}[${LEGACY_CODES}]+${LETTER_CODE}`, "gu");
const CODE_LETTER = /[À-ÖØ-öø-ÿ]/;
// Makers of old Kannada fonts, some of which the converter does not know; Shree Devanagari 714 comes with macOS and is Unicode.
const OLD_MAKER = /^(shree|akruti)(?!.*uni)(?! ?devanagari)/i;

const count = (text: string, pattern: RegExp) => (text.match(pattern) ?? []).length;

/**
 * True when text reads like Nudi or Baraha glyph codes. In real Nudi lines at
 * least 59% of the non-space characters are Latin-1 symbols such as À and Ä
 * (10th percentile, 2002 RDPR pages); accented European text stays near 33%.
 */
export function looksLegacy(text: string): boolean {
  const legacy = count(text, LEGACY_CHAR);
  if (legacy < 2) return false;
  if (count(text, KANNADA_CHAR) >= legacy) return false;
  return legacy / count(text, NON_SPACE) >= 0.4;
}

/**
 * What Convert should do with `text`: "empty" when there is nothing but spaces,
 * "unicode" when every line beyond ASCII is Unicode already, as the command-line
 * tool decides for text files, and "convert" otherwise. A line of ASCII alone
 * could be either, so it does not decide.
 */
export function convertPlan(text: string, isUnicode: (line: string) => boolean): "empty" | "unicode" | "convert" {
  if (!text.trim()) return "empty";
  const lines = text.split("\n").filter((line) => /[^\x00-\x7f]/.test(line));
  return lines.length > 0 && lines.every(isUnicode) ? "unicode" : "convert";
}

/** What the converter knows of fonts by their names. */
export interface FontNames {
  /** The layout of a legacy font, or undefined for any other font, or one the converter has no table for. */
  fontLayout: (name: string) => Layout | undefined;
  /** Whether a font stores Kannada as glyph codes, with or without a table. */
  isLegacyFont: (name: string) => boolean;
  /** Whether a font draws Kannada digits at the ASCII digit codes. */
  drawsKannadaDigits: (name: string) => boolean;
}

/** A font a document sets, with its layout when the converter reads it. */
export interface DocFont {
  name: string;
  layout: Layout | null;
  /** Stores Kannada as glyph codes, whether or not the converter has a table for it. */
  legacy: boolean;
  kannadaDigits: boolean;
}

/** Whether a font is known to store Kannada as glyph codes, by the converter or by the name of its maker. */
export const isOldFont = (name: string, { isLegacyFont }: Pick<FontNames, "isLegacyFont">): boolean => isLegacyFont(name) || OLD_MAKER.test(name);

/** Keywords that leave text in the font around it. */
const INHERITS = /^(inherit|unset|revert(-layer)?)$/i;
/** What else a page may give in place of a font's name. */
const NOT_A_NAME = /^(var\(.*|-.*|initial|(ui-)?(sans-)?serif|(ui-)?monospace|cursive|fantasy|system-ui)$/i;

/**
 * The font a font-family list stands for: its first with a layout, then its first legacy one, then its first, "" when
 * that is not a name; null for a list that sets no font.
 */
export function docFont(family: string | null | undefined, names: FontNames): DocFont | null {
  const list = (family ?? "").split(",").map((f) => f.replace(/!\s*important\s*$/i, "").replace(/^[\s'"]+|[\s'"]+$/g, "")).filter((f) => f && !INHERITS.test(f));
  for (const name of list) {
    const layout = names.fontLayout(name);
    if (layout) return { name, layout, legacy: true, kannadaDigits: names.drawsKannadaDigits(name) };
  }
  const legacy = list.find((name) => isOldFont(name, names));
  const name = legacy ?? list[0];
  return name ? { name: NOT_A_NAME.test(name) ? "" : name, layout: null, legacy: legacy !== undefined, kannadaDigits: false } : null;
}

/** Where Word puts a symbol font's characters: this plus the code, for codes 20 to FF. */
export const SYMBOL_CODES = 0xf000;
const SYMBOLS = /[\uF020-\uF0FF]/g;
const windows1252 = new TextDecoder("windows-1252");

/** Text set in a font: glyph codes to convert when the font has a layout, and text to keep otherwise. */
export function fontSegment(text: string, font: DocFont | null): Segment {
  if (!font?.layout) return { text, legacy: false, ...(font?.name ? { font: font.name } : {}) };
  const codes = text.replace(SYMBOLS, (c) => windows1252.decode(Uint8Array.of(c.charCodeAt(0) - SYMBOL_CODES)));
  return { text: codes, legacy: font.layout, ...(font.kannadaDigits ? { kannadaDigits: true } : {}) };
}

/** Text to keep, with each character of a symbol font, which no other font can show, as U+FFFD, and where they are. */
function keptText(text: string): { text: string; unknown: number[] } {
  return { text: text.replace(SYMBOLS, "\uFFFD"), unknown: Array.from(text.matchAll(SYMBOLS), (m) => m.index) };
}

/**
 * The fonts whose text is kept though it reads as the glyph codes of an old font, the one with the most such text
 * first. A font the document does not name is "".
 */
export function unreadFonts(segments: Segment[], names: Pick<FontNames, "isLegacyFont">): string[] {
  // Word splits a line into runs at any letter, so a line in 1 font is judged whole.
  const lines: { font: string; text: string }[] = [];
  let last: string | null = null;
  for (const { font = "", text, legacy } of segments) {
    if (!legacy && font === last) lines.at(-1)!.text += text;
    else if (!legacy) lines.push({ font, text });
    last = legacy ? null : font;
  }
  const codes = new Map<string, string>();
  for (const { font, text } of lines) {
    // A font the converter knows draws glyphs at the codes of plain letters too.
    const unread = (l: string) => (names.isLegacyFont(font) ? /[A-Za-z\u0080-\uFFFF]/.test(l) : looksLegacy(l) && CODE_LETTER.test(l));
    for (const l of text.split("\n")) if (unread(l)) codes.set(font, (codes.get(font) ?? "") + (l.match(GLYPH_CODES) ?? []).join(""));
  }
  return [...codes]
    .filter(([font, c]) => isOldFont(font, names) || readsAsGlyphs(c))
    .sort((a, b) => b[1].length - a[1].length)
    .map(([font]) => font);
}

/** Whether codes that stand side by side are of enough kinds to be Kannada and not words such as "ação". */
const readsAsGlyphs = (codes: string): boolean => new Set(codes.toLowerCase()).size >= 4;

/** Whether 2 segments convert the same way. */
const sameFont = (a: Segment, b: Segment) => a.legacy === b.legacy && !a.kannadaDigits === !b.kannadaDigits;

/** Windows and old Mac line endings as "\n", the only line break the editor knows. */
export function unixLines(text: string): string {
  return text.replace(/\r\n?/g, "\n");
}

/** Whether a file starts with a ZIP signature, as a .docx does whatever its name. */
export function isZip(bytes: Uint8Array): boolean {
  return bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

/** The name of the stream that holds a password-protected Word file, in UTF-16 as its container writes it. */
const ENCRYPTED = Uint8Array.from([..."EncryptedPackage"].flatMap((c) => [c.charCodeAt(0), 0]));

function contains(bytes: Uint8Array, part: Uint8Array): boolean {
  for (let i = bytes.indexOf(part[0]!); i >= 0 && i + part.length <= bytes.length; i = bytes.indexOf(part[0]!, i + 1)) {
    if (part.every((b, j) => bytes[i + j] === b)) return true;
  }
  return false;
}

/** The name of the error readPdf throws when the PDF reader's module could not load, as when offline. */
export const PDF_READER_LOAD = "PdfReaderLoad";

/** What a file that is not text is, from its first bytes or its control characters, or null for text. */
export function notText(bytes: Uint8Array): "doc" | "locked" | "pdf" | "rtf" | "other" | null {
  const starts = (...b: number[]) => b.every((v, i) => bytes[i] === v);
  if (starts(0x25, 0x50, 0x44, 0x46)) return "pdf";
  if (starts(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1)) return contains(bytes, ENCRYPTED) ? "locked" : "doc";
  if (starts(0x7b, 0x5c, 0x72, 0x74, 0x66)) return "rtf";
  if (isZip(bytes)) return "other";
  // UTF-16 text has a NUL in every other byte. Otherwise a NUL, or more than a few stray control bytes, is binary;
  // vertical tab (a Word line break) and Ctrl-Z (an old DOS end of file) turn up in real text files.
  if ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff)) return null;
  const sample = bytes.subarray(0, 4096);
  let control = 0;
  for (const b of sample) {
    if (b === 0) return "other";
    if (b < 0x20 && b !== 0x09 && b !== 0x0a && b !== 0x0b && b !== 0x0c && b !== 0x0d && b !== 0x1a) control++;
  }
  return control >= 4 && control > sample.length / 100 ? "other" : null;
}

/**
 * Decodes a text file: UTF-16 with a byte order mark, UTF-8 when valid, and
 * Windows-1252 otherwise, the encoding of legacy Kannada files.
 */
export function decodeBytes(bytes: Uint8Array, decodeWindows1252: (bytes: Uint8Array) => string): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return decodeWindows1252(bytes);
  }
}

/** Past this length, the layout is judged on evenly spaced slices of the text; judging all of it takes seconds per MB. */
const SAMPLE = 64 * 1024;
const SLICES = 8;

/** Text short enough to judge its layout by: the text itself, or slices from its start, end and between. */
export function layoutSample(text: string): string {
  if (text.length <= SAMPLE) return text;
  const size = SAMPLE / SLICES;
  const step = (text.length - size) / (SLICES - 1);
  return Array.from({ length: SLICES }, (_, i) => text.slice(Math.round(i * step), Math.round(i * step) + size)).join("\n");
}

/**
 * Replaces "auto" in every segment with 1 layout, chosen over all their text
 * together, so a document is not read in 2 layouts by chance.
 */
export function resolveAuto(segments: Segment[], bestLayout: (text: string) => Layout): Segment[] {
  const auto = segments.filter((s) => s.legacy === "auto");
  if (!auto.length) return segments;
  const layout = bestLayout(auto.map((s) => s.text).join("\n"));
  return segments.map((s) => (s.legacy === "auto" ? { ...s, legacy: layout } : s));
}

/** Where a syllable or other character starts in legacy text, ascending; text cut only there converts as it does whole. */
export type SyllableStarts = (text: string, layout: Layout) => ArrayLike<number>;

/** Whether a cut at `at` parts a zero typed for the anusvara from the letters around it. */
function cutsAnusvara(text: string, at: number): boolean {
  const letter = (i: number) => /[^\s\d.,:;()/-]/.test(text.charAt(i));
  return [at - 1, at].some((zero) => text[zero] === "0" && letter(zero - 1) && letter(zero + 1));
}

/**
 * Moves the end of each segment that stops inside a syllable to the end of that syllable, so a word typed in 2 fonts
 * of 1 layout, or with a format on part of it, converts as it would in 1 piece.
 */
export function wholeSyllables(segments: Segment[], syllableStarts: SyllableStarts): Segment[] {
  const out: Segment[] = [];
  for (let from = 0, to = 0; from < segments.length; from = to) {
    const { legacy } = segments[from]!;
    for (to = from + 1; to < segments.length && segments[to]!.legacy === legacy; to++);
    const group = segments.slice(from, to);
    if (!legacy || legacy === "auto" || group.length < 2) {
      for (const s of group) out.push(s);
      continue;
    }
    const text = group.map((s) => s.text).join("");
    const starts = syllableStarts(text, legacy);
    let next = 0;
    let start = 0;
    let typed = 0;
    for (const s of group) {
      typed += s.text.length;
      while (next < starts.length && (starts[next]! < typed || cutsAnusvara(text, starts[next]!))) next++;
      const end = typed === text.length ? typed : (starts[next] ?? text.length);
      out.push({ ...s, text: text.slice(start, end) });
      start = end;
    }
  }
  return out;
}

/**
 * Joins text segments, converting the legacy ones. Adjacent segments of the
 * same kind are merged first, so a syllable split across Word runs converts whole.
 */
export function joinSegments(segments: Segment[], convert: Convert): Joined {
  const merged: Segment[] = [];
  for (const s of segments) {
    if (!s.text) continue;
    const last = merged[merged.length - 1];
    if (last && sameFont(last, s)) last.text += s.text;
    else merged.push({ ...s });
  }
  let text = "";
  const unknown: number[] = [];
  let converted = 0;
  const layouts = new Set<Layout>();
  for (const s of merged) {
    if (s.legacy) {
      const result = convert(s.text, s.legacy, s.kannadaDigits);
      layouts.add(result.layout);
      for (const offset of result.unknown) unknown.push(text.length + offset);
      text += result.text;
      converted += s.text.length;
    } else {
      const kept = keptText(s.text);
      for (const offset of kept.unknown) unknown.push(text.length + offset);
      text += kept.text;
    }
  }
  return { text, unknown, converted, layouts: [...layouts] };
}

const CHUNK = 4096;

/** Length of the common prefix, compared in native chunks so a 1 MB text costs microseconds. */
function commonPrefix(a: string, b: string, limit: number): number {
  let i = 0;
  while (i + CHUNK <= limit && a.substring(i, i + CHUNK) === b.substring(i, i + CHUNK)) i += CHUNK;
  while (i < limit && a.charCodeAt(i) === b.charCodeAt(i)) i++;
  return i;
}

function commonSuffix(a: string, b: string, limit: number): number {
  let i = 0;
  while (
    i + CHUNK <= limit &&
    a.substring(a.length - i - CHUNK, a.length - i) === b.substring(b.length - i - CHUNK, b.length - i)
  )
    i += CHUNK;
  while (i < limit && a.charCodeAt(a.length - 1 - i) === b.charCodeAt(b.length - 1 - i)) i++;
  return i;
}

/**
 * The single edit that turns `before` into `after`. An insertion or deletion
 * inside a run of equal letters fits several places; when `caret` (the
 * collapsed caret after the edit) is given and fits, the edit is put there.
 */
export function diff(rawBefore: string, rawAfter: string, caret = -1): Edit {
  // Browsers swap a space for a no-break space at the end of a line and back; that is not an edit.
  const before = rawBefore.replace(/\u00a0/g, " ");
  const after = rawAfter.replace(/\u00a0/g, " ");
  const start = commonPrefix(before, after, Math.min(before.length, after.length));
  const tail = commonSuffix(before, after, Math.min(before.length, after.length) - start);
  const edit = { start, oldEnd: before.length - tail, newEnd: after.length - tail };
  const inserted = edit.newEnd - edit.start;
  const removed = edit.oldEnd - edit.start;
  if (caret < 0 || (inserted && removed) || caret === edit.newEnd) return edit;
  if (removed === 0) {
    const at = caret - inserted;
    if (at >= 0 && before.slice(0, at) === after.slice(0, at) && before.slice(at) === after.slice(caret)) {
      return { start: at, oldEnd: at, newEnd: caret };
    }
  } else if (inserted === 0) {
    if (before.slice(0, caret) === after.slice(0, caret) && before.slice(caret + removed) === after.slice(caret)) {
      return { start: caret, oldEnd: caret + removed, newEnd: caret };
    }
  }
  return edit;
}

/** Moves anchored glyphs through an edit, dropping those inside it or whose glyph moved away. */
export function shiftAnchors(anchors: Anchor[], edit: Edit, after: string): Anchor[] {
  const delta = edit.newEnd - edit.oldEnd;
  const out: Anchor[] = [];
  for (const a of anchors) {
    let offset = a.offset;
    if (offset >= edit.oldEnd) offset += delta;
    else if (offset + a.glyph.length > edit.start) continue;
    if (after.startsWith(a.glyph, offset)) out.push({ offset, glyph: a.glyph });
  }
  return out;
}

/** Moves flat [start, end, ...] ranges through an edit, dropping those it touches. */
export function shiftRanges(ranges: ArrayLike<number>, edit: Edit): number[] {
  const delta = edit.newEnd - edit.oldEnd;
  const out: number[] = [];
  for (let i = 0; i + 1 < ranges.length; i += 2) {
    const start = ranges[i]!;
    const end = ranges[i + 1]!;
    if (end < edit.start) out.push(start, end);
    else if (start > edit.oldEnd) out.push(start + delta, end + delta);
  }
  return out;
}

const MARKUP: Record<string, string> = { "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" };

/** Escapes text for HTML or XML content and attribute values. */
export function escapeMarkup(text: string): string {
  return text.replace(/[<>&"]/g, (c) => MARKUP[c]!);
}

/**
 * What a Unicode to Nudi conversion could not write, in 1 or 2 sentences.
 * `questionMarks` counts characters a Nudi text file had to write as "?".
 */
export function nudiNotes(unencodable: number, malformed: number, questionMarks = 0): string {
  const kept = unencodable - questionMarks;
  return [
    kept ? countOf(kept, S.nudi.unencodable) : "",
    questionMarks ? countOf(questionMarks, S.nudi.questionMarks) : "",
    malformed ? countOf(malformed, S.nudi.malformed) : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** Words separated by white space. */
export function countWords(text: string): number {
  return count(text, /\S+/gu);
}

/** "U+0CCD U+0C95" for a short string. */
export function codePoints(text: string): string {
  return Array.from(text, (c) => "U+" + c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")).join(" ");
}

const formatKey = (f: RunFormat | undefined) => (f ? `${f.bold ? "b" : ""}${f.italic ? "i" : ""}${f.underline ? "u" : ""}${f.href ? ` ${f.href}` : ""}` : "");

/**
 * Joins segments as joinSegments does, keeping their formats as ranges of the joined text: segments merge only when
 * their font and format are both the same. wholeSyllables keeps a change of either from falling inside a syllable.
 */
export function joinRich(segments: Segment[], lines: LineBlock[], convert: Convert): RichJoined {
  const merged: Segment[] = [];
  for (const s of segments) {
    if (!s.text) continue;
    const last = merged[merged.length - 1];
    if (last && sameFont(last, s) && formatKey(last.format) === formatKey(s.format)) last.text += s.text;
    else merged.push({ ...s });
  }
  let text = "";
  const unknown: number[] = [];
  const spans: Span[] = [];
  let converted = 0;
  const layouts = new Set<Layout>();
  for (const s of merged) {
    const start = text.length;
    if (s.legacy) {
      const result = convert(s.text, s.legacy, s.kannadaDigits);
      layouts.add(result.layout);
      for (const offset of result.unknown) unknown.push(start + offset);
      text += result.text;
      converted += s.text.length;
    } else {
      const kept = keptText(s.text);
      for (const offset of kept.unknown) unknown.push(start + offset);
      text += kept.text;
    }
    if (formatKey(s.format)) spans.push({ start, end: text.length, format: s.format! });
  }
  return { text, unknown, converted, layouts: [...layouts], lines, spans };
}
