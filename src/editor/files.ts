// Opening TXT, HTML, MHT, DOCX, ODT, DOC, RTF and PDF files as editor text, and saving the editor text
// as TXT, HTML or DOCX.
import { readDocx, readDocxRich, type RichLine, writeDocx, writeRichDocx } from "./docx.ts";
import { headerText } from "./headers.ts";
import { parseHtml, STYLE } from "./html.ts";
import type { WordText } from "./kannadi.ts";
import { mhtPages } from "./mht.ts";
import { isOdt, readOdt } from "./odt.ts";
import { fmt, S } from "./strings.ts";
import {
  type Convert,
  decodeBytes,
  type DocFont,
  docFont,
  type FontNames,
  fontSegment,
  isZip,
  joinRich,
  type RichJoined,
  notText,
  PDF_READER_LOAD,
  unixLines,
  escapeMarkup,
  isOldFont,
  type Joined,
  joinSegments,
  type Layout,
  looksLegacy,
  resolveAuto,
  type Segment,
  type SegmentFont,
  type SyllableStarts,
  unreadFonts,
  wholeSyllables,
} from "./text.ts";

export interface Converter extends FontNames {
  convert: Convert;
  bestLayout: (text: string) => Layout;
  decodeWindows1252: (bytes: Uint8Array) => string;
  syllableStarts: SyllableStarts;
  /** A .doc or RTF file as segments, with its headers apart; throws the reader's error for a file it cannot read. */
  readWord: (bytes: Uint8Array) => WordText;
  /** A PDF as segments, and what was left out of it; throws the reader's error for a PDF it cannot open. */
  readPdf: (bytes: Uint8Array) => Promise<{ segments: Segment[] } & Unread>;
}

/** Text of a file that could not be read. */
export interface Unread {
  /** Some text could not be read, for another reason than its font, or in a font the file does not name. */
  unread?: boolean;
  /** Fonts whose text is in the result as it was. */
  keptFonts?: string[];
  /** Fonts whose text was left out. */
  skippedFonts?: string[];
}

/** The most fonts named in 1 message. */
const NAMED_FONTS = 3;

/** What a person is told of the text in a file that could not be read; "" when all of it was. */
export function unreadNote({ unread, keptFonts = [], skippedFonts = [] }: Unread, words: Pick<typeof S.files, "unread" | "keptFonts" | "skippedFonts">): string {
  const list = (fonts: string[]) => fonts.slice(0, NAMED_FONTS).join(", ") + (fonts.length > NAMED_FONTS ? ", ..." : "");
  return [
    keptFonts.length ? fmt(words.keptFonts, { fonts: list(keptFonts) }) : "",
    skippedFonts.length ? fmt(words.skippedFonts, { fonts: list(skippedFonts) }) : "",
    unread ? words.unread : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** What of the segments' kept text the converter could not read. */
function kept(segments: Segment[], names: FontNames): Unread {
  const fonts = unreadFonts(segments, names);
  const keptFonts = fonts.filter(Boolean);
  return { ...(keptFonts.length ? { keptFonts } : {}), ...(keptFonts.length < fonts.length ? { unread: true } : {}) };
}

/** What converts text already read, such as a paste. */
export type TextConverter = Pick<Converter, "convert" | "bestLayout" | "syllableStarts" | keyof FontNames>;

/** Segments ready to convert: each legacy one in a layout, and none that ends inside a syllable. */
const ready = (segments: Segment[], { bestLayout, syllableStarts }: Pick<Converter, "bestLayout" | "syllableStarts">) =>
  wholeSyllables(resolveAuto(segments, bestLayout), syllableStarts);

interface Rule {
  font: DocFont | null;
  /** The rule's place in the page; a later one wins. */
  order: number;
}

const BLOCK = new Set([
  "ADDRESS", "ARTICLE", "ASIDE", "BLOCKQUOTE", "DD", "DIV", "DL", "DT", "FIGCAPTION", "FIGURE", "FOOTER",
  "H1", "H2", "H3", "H4", "H5", "H6", "HEADER", "HR", "LI", "MAIN", "NAV", "OL", "P", "PRE", "SECTION",
  "TABLE", "TR", "UL",
]);
const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "HEAD", "TITLE", "TEXTAREA"]);
// The fonts in the font shorthand come after its size, the only number with a unit.
const FONT_SIZE = String.raw`(?:[\d.]{1,9}(?:[a-z]+|%)|(?:x{1,3}-)?(?:small|large)|medium|smaller|larger)(?:\s*/\s*[\w.%]+)?`;
const FONT_FAMILY = new RegExp(String.raw`(?:^|[^\w-])font(?:-family\s*:|\s*:[^;}]{0,99}?${FONT_SIZE}\s)\s*([^;}]+)`, "gi");

/** The fonts a style's declarations set, by the last that sets any, as in CSS. */
const familyOf = (css: string): string | undefined => [...css.matchAll(FONT_FAMILY)].at(-1)?.[1];

/**
 * The font that style rules in the page give class names and tag names. Tag rules count only for legacy fonts, so a page-wide rule
 * such as body{font-family:Arial} leaves text with no other font to be judged
 * by how it looks.
 */
function legacySelectors(doc: Document, names: FontNames): { classes: Map<string, Rule>; tags: Map<string, Rule> } {
  const classes = new Map<string, Rule>();
  const tags = new Map<string, Rule>();
  let order = 0;
  for (const style of doc.querySelectorAll(`textarea[${STYLE}]`)) {
    const css = (style.textContent ?? "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/<!--|-->/g, "");
    for (const [, selectors = "", body = ""] of css.matchAll(/([^{}@]+)\{([^}]*)\}/g)) {
      const family = familyOf(body);
      if (!family) continue;
      const rule: Rule = { font: docFont(family, names), order: order++ };
      for (const selector of selectors.split(",")) {
        const [, tag, cls] = selector.trim().match(/^([a-z0-9]*)(?:\.([\w-]+))?$/i) ?? [];
        if (cls) classes.set(cls, rule);
        else if (tag && rule.font?.legacy) tags.set(tag.toUpperCase(), rule);
      }
    }
  }
  return { classes, tags };
}

/** The font an element sets, or null for none. */
function elementFont(el: Element, selectors: ReturnType<typeof legacySelectors>, names: FontNames): DocFont | null {
  if (el.tagName === "FONT" && el.hasAttribute("face")) return docFont(el.getAttribute("face"), names);
  const family = familyOf(el.getAttribute(STYLE) ?? "");
  if (family) return docFont(family, names);
  const byClass = [...el.classList]
    .map((c) => selectors.classes.get(c))
    .filter((r): r is Rule => r !== undefined)
    .sort((a, b) => b.order - a.order)[0];
  return (byClass ?? selectors.tags.get(el.tagName))?.font ?? null;
}

/** "auto" for text that looks like legacy glyph codes in an unknown font, else false. */
const byLooks = (text: string): SegmentFont => (looksLegacy(text) ? "auto" : false);

/**
 * Plain text as segments: whole when it looks like legacy glyph codes, else judged line by line, so Nudi lines in
 * a mostly Unicode file still convert.
 */
function plainSegments(text: string): Segment[] {
  return looksLegacy(text) ? [{ text, legacy: "auto" }] : lineSegments(text);
}

/** Text as segments of 1 line each, every line judged by its looks. */
function lineSegments(text: string): Segment[] {
  return text.split("\n").flatMap((line, i): Segment[] => [...(i ? [{ text: "\n", legacy: false as const }] : []), { text: line, legacy: byLooks(line) }]);
}

/**
 * Reads an HTML document as segments, 1 block per line, with white space
 * collapsed as a browser shows it. Text inherits the nearest font that an
 * element sets. Text with no font, or a whole page with no font information,
 * is judged by whether it looks like legacy glyph codes.
 */
export function htmlSegments(doc: Document, names: FontNames): Segment[] {
  const selectors = legacySelectors(doc, names);
  const segments: { text: string; font: DocFont | null }[] = [];
  let fontsSeen = false;
  const last = () => segments[segments.length - 1];
  const atLineStart = () => last()?.text.endsWith("\n") ?? true;
  const lineBreak = (always: boolean) => {
    const l = last();
    if (!l || (!always && atLineStart())) return;
    l.text = l.text.replace(/ +$/, "");
    segments.push({ text: "\n", font: null });
  };
  const walk = (node: Node, inherited: DocFont | null): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      let text = (node as Text).data.replace(/\s+/g, " ");
      if (atLineStart() || last()?.text.endsWith(" ")) text = text.replace(/^ /, "");
      if (text) segments.push({ text, font: inherited });
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    if (SKIP.has(el.tagName)) return;
    if (el.tagName === "BR") {
      lineBreak(true);
      return;
    }
    const own = elementFont(el, selectors, names);
    if (own !== null) fontsSeen = true;
    const font = own ?? inherited;
    const block = BLOCK.has(el.tagName);
    if (block) lineBreak(false);
    for (const child of el.childNodes) walk(child, font);
    if (block) lineBreak(false);
  };
  walk(doc.body ?? doc.documentElement, null);
  while (last()?.text === "\n") segments.pop();
  const end = last();
  if (end) end.text = end.text.replace(/ +$/, "");

  if (!fontsSeen) return lineSegments(segments.map((s) => s.text).join(""));
  return segments.map(({ text, font }): Segment => (font === null ? { text, legacy: byLooks(text) } : fontSegment(text, font)));
}

export type NotTextKind = "oldWord" | "webArchive" | "locked" | "pdfLocked" | "pdfScanned" | "pdfFonts" | "pdfNoKannada" | "other" | "empty" | "large";

/**
 * A file the editor does not open: a Word 6 or 95 file, a password-protected Word file or PDF, a web archive with no page, a PDF with no text or
 * none it can read, binary, empty or too long.
 */
export class NotText extends Error {
  readonly kind: NotTextKind;
  constructor(kind: NotTextKind) {
    super(kind);
    this.kind = kind;
  }
}

/** The most text a file may hold; the editor in 1 text node takes about a second per key past it. */
export const MAX_TEXT = 2_000_000;

/** Segments, refusing them when their text is longer than the editor holds, before it is converted or shown. */
function fits(segments: Segment[]): Segment[] {
  if (segments.reduce((n, s) => n + s.text.length, 0) > MAX_TEXT) throw new NotText("large");
  return segments;
}

/** A file's bytes, refusing an empty file, which would otherwise replace the document with nothing. */
async function contents(file: File): Promise<Uint8Array> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!bytes.length) throw new NotText("empty");
  return bytes;
}

/** Whether a file is read as a .docx: by its contents, so a renamed .docx opens and a renamed .doc goes to the .doc reader. */
const isWord = (bytes: Uint8Array, name: string) => isZip(bytes) && (name.endsWith(".docx") || !name.includes(".") || /\.(doc|txt)$/.test(name));

/**
 * A .doc or RTF file's segments and headers. The reader's errors name what is wrong in English; they become the
 * editor's own messages here, with anything else reported as a damaged file.
 */
function wordFile(bytes: Uint8Array, readWord: Converter["readWord"]): WordText {
  try {
    return readWord(bytes);
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    if (/password-protected/.test(error)) throw new NotText("locked");
    if (/Word 6 or Word 95/.test(error)) throw new NotText("oldWord");
    // An Excel, PowerPoint or Outlook file shares the .doc container, with no WordDocument stream in it.
    if (/no WordDocument stream/.test(error)) throw new NotText("other");
    throw new Error(S.files.errors.damaged);
  }
}

/** A PDF's segments, with the reader's errors made the editor's own messages, as for wordFile. */
async function pdfSegments(bytes: Uint8Array, readPdf: Converter["readPdf"]): Promise<{ segments: Segment[] } & Unread> {
  try {
    return await readPdf(bytes);
  } catch (e) {
    if (e instanceof Error && e.name === PDF_READER_LOAD) throw new Error(S.files.errors.pdfReader);
    const error = e instanceof Error ? e.message : String(e);
    if (/needs a password/.test(error)) throw new NotText("pdfLocked");
    if (/no text layer/.test(error)) throw new NotText("pdfScanned");
    if (/fonts that cannot be read|no character map/.test(error)) throw new NotText("pdfFonts");
    if (/no Kannada text/.test(error)) throw new NotText("pdfNoKannada");
    throw new Error(S.files.errors.damaged);
  }
}

/**
 * Opens a TXT, HTML, MHT, DOCX, ODT, DOC, RTF or PDF file as editor text, converting its legacy font text. Throws
 * NotText for anything else.
 */
export async function openFile(file: File, io: Converter): Promise<Joined & Unread> {
  const { segments, ...unread } = await fileSegments(file, io);
  return { ...joinSegments(segments, io.convert), ...unread };
}

/**
 * A TXT, HTML, MHT, DOCX, ODT, DOC, RTF or PDF file as segments, each legacy one in the layout it reads best in,
 * before any is converted. Throws NotText for anything else.
 */
export async function fileSegments(file: File, io: Converter): Promise<{ segments: Segment[] } & Unread> {
  const { decodeWindows1252, readWord, readPdf } = io;
  const read = (segments: Segment[]) => ({ segments: ready(fits(segments), io), ...kept(segments, io) });
  const bytes = await contents(file);
  const name = file.name.toLowerCase();
  if (isZip(bytes) && (name.endsWith(".odt") || (await isOdt(bytes)))) {
    const segments = await readOdt(bytes, io);
    if (!segments) throw new NotText("locked");
    return read(segments);
  }
  if (isWord(bytes, name)) return read(await readDocx(bytes, io));
  const kind = notText(bytes);
  if (kind === "doc" || kind === "rtf") {
    const { segments, headers } = wordFile(bytes, readWord);
    // Before the headers are converted 1 by 1 to compare them.
    fits([...segments, ...headers.flatMap((header) => header.segments)]);
    return read([...segments, ...headerText(headers, io.convert).segments]);
  }
  if (kind === "pdf") {
    const { segments, unread, skippedFonts } = await pdfSegments(bytes, readPdf);
    return { ...read(segments), ...(unread ? { unread } : {}), ...(skippedFonts?.length ? { skippedFonts } : {}) };
  }
  if (kind) throw new NotText(kind);
  const pages = mhtPages(bytes);
  if (pages || /\.mht(ml)?$/.test(name)) {
    const html = (page: Uint8Array) => htmlSegments(parseHtml(unixLines(decodeBytes(page, decodeWindows1252))), io);
    const segments = (pages ?? []).flatMap((page, i): Segment[] => [...(i ? [{ text: "\n", legacy: false as const }] : []), ...html(page)]);
    if (!segments.some((s) => s.text.trim())) throw new NotText("webArchive");
    return read(segments);
  }
  const text = unixLines(decodeBytes(bytes, decodeWindows1252));
  const own = ours(text) ? ownText(text) : null;
  if (own !== null) return read([{ text: own, legacy: false }]);
  if (name.endsWith(".html") || name.endsWith(".htm") || /^\s*<(!doctype|html)/i.test(text)) {
    return read(htmlSegments(parseHtml(text), io));
  }
  return read(plainSegments(text));
}

/**
 * A Word file as text with its lines' blocks and formatted ranges, converting its legacy font runs; null for any
 * other file, which openFile reads.
 */
export async function openRich(file: File, io: TextConverter): Promise<(RichJoined & Unread) | null> {
  const bytes = await contents(file);
  const name = file.name.toLowerCase();
  if (!isWord(bytes, name) || (await isOdt(bytes))) return null;
  const { segments, lines } = await readDocxRich(bytes, io);
  return { ...joinRich(ready(fits(segments), io), lines, io.convert), ...kept(segments, io) };
}

/** A file's text, decoded as openFile decodes it: UTF-16 with a byte order mark, UTF-8, or else Windows-1252. */
export async function readText(file: File, decodeWindows1252: (bytes: Uint8Array) => string): Promise<string> {
  return unixLines(decodeBytes(new Uint8Array(await file.arrayBuffer()), decodeWindows1252));
}

/** Pasted clipboard data as editor text, converting its legacy font text. */
export function pasted(html: string, rawPlain: string, io: TextConverter): Joined & Unread {
  const join = (segments: Segment[]) => ({ ...joinSegments(ready(segments, io), io.convert), ...kept(segments, io) });
  const plain = unixLines(rawPlain);
  if (html) {
    const segments = htmlSegments(parseHtml(html), io);
    if (segments.some((s) => s.legacy)) return join(segments);
    const unread = kept(segments, io);
    const old = (name = "") => isOldFont(name, io);
    if (unread.keptFonts?.some(old)) {
      // Old text is often left in an ordinary font such as Times, so it converts by its looks, a word split into runs as 1.
      const texts: Segment[] = [];
      for (const s of segments) {
        const before = texts.at(-1);
        if (old(s.font)) texts.push(s);
        else if (before && before.font === s.font && !/\s$/.test(before.text) && !/^\s/.test(s.text)) before.text += s.text;
        else texts.push({ ...s });
      }
      return join(texts.flatMap((s) => (old(s.font) ? [s] : lineSegments(s.text))));
    }
    const guessed = join(plainSegments(plain));
    return guessed.converted ? guessed : { ...guessed, ...unread };
  }
  return join(plainSegments(plain));
}

const GENERATOR = "kannadi";

/** Whether HTML was saved by this editor, which writes 1 paragraph per line. */
function ours(html: string): boolean {
  return /^\s*<!doctype html>/i.test(html) && new RegExp(`<meta name="generator" content="${GENERATOR}">`).test(html);
}

/**
 * The text of HTML this editor saved, each paragraph 1 line kept exactly; null when the body holds anything else,
 * such as an edit made in another program, so the file is read like any other page.
 */
function ownText(html: string): string | null {
  const doc = parseHtml(html);
  // The parser moves the renamed <style>, a textarea, out of <head> into the body; it and comments hold no text of ours.
  const blocks = [...doc.body.childNodes].filter((n) =>
    n.nodeType === Node.TEXT_NODE ? (n as Text).data.trim() : n.nodeType === Node.ELEMENT_NODE && !(n as Element).hasAttribute(STYLE),
  );
  const plain = (p: Element) => p.tagName === "P" && [...p.childNodes].every((n) => n.nodeType === Node.TEXT_NODE);
  if (!blocks.every((n) => n.nodeType === Node.ELEMENT_NODE && plain(n as Element))) return null;
  return blocks.map((p) => p.textContent ?? "").join("\n");
}

const HTML_TEMPLATE = (title: string, body: string) => `<!doctype html>
<html lang="kn">
<head>
<meta charset="utf-8">
<meta name="generator" content="${GENERATOR}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>body{max-width:42rem;margin:2rem auto;padding:0 1rem;font:1.125rem/1.9 "Noto Sans Kannada","Nirmala UI","Tunga",sans-serif}p{margin:0;min-height:1.9em;white-space:pre-wrap}</style>
</head>
<body>
${body}
</body>
</html>
`;

export type ExportFormat = "docx" | "html" | "txt";

/** The editor text as a Blob in the given format. */
/** The editor text with its formats, where the editor keeps them: an HTML body, and lines for a Word file. */
export interface Formatted {
  html?: string | undefined;
  lines?: RichLine[] | undefined;
}

/** The editor text as a Blob in the given format, with its formats when given. */
export async function exportBlob(text: string, format: ExportFormat, title: string, { html, lines }: Formatted = {}): Promise<Blob> {
  if (format === "docx") {
    return new Blob([(await (lines ? writeRichDocx(lines) : writeDocx(text))) as Uint8Array<ArrayBuffer>], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
  }
  if (format === "html") {
    // 1 paragraph per line, with spaces kept, so the file reads as typed and reopens the same.
    const body = html ?? text
      .split("\n")
      .map((line) => `<p>${escapeMarkup(line)}</p>`)
      .join("\n");
    return new Blob([HTML_TEMPLATE(escapeMarkup(title), body)], { type: "text/html;charset=utf-8" });
  }
  // The byte order mark lets older Windows editors detect UTF-8.
  return new Blob(["﻿", text], { type: "text/plain;charset=utf-8" });
}
