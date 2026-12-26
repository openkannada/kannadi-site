// What a converter page's boxes show for a text: the result, the offsets to mark in it, and the line under them.
// Kept apart from the page script so tests can run it with the real converter.
import type { ConverterBoxes } from "../content/pages.ts";
import type { Convert, Converted, Joined, Layout } from "../editor/text.ts";
import { type Lang, plural } from "../i18n/core.ts";
import type { ConverterStrings } from "../i18n/converter.ts";

/** The parts of the converter and the file reader the boxes use. */
export interface BoxConverter {
  convertLegacy(text: string, options: { layout: Layout | "auto"; kannadaDigits?: boolean }): Converted;
  bestLayout(text: string): Layout;
  toNudi(text: string): { text: string; unencodable: number[]; malformed: number[] };
  pasted(html: string, plain: string, io: { convert: Convert; bestLayout: (text: string) => Layout }): Joined;
  nudiNotes(unencodable: number, malformed: number): string;
}

export interface BoxResult {
  text: string;
  /** UTF-16 offsets in `text` of glyphs with no Kannada letter. */
  unknown: number[];
  status: string;
}

/**
 * The input box's text converted the way the page goes. `html` is the clipboard's HTML when the box holds just what
 * was pasted, so each run converts by its font; `opened` is a file's text, already converted.
 */
export function convertBox(
  direction: ConverterBoxes["direction"],
  text: string,
  k: BoxConverter,
  S: ConverterStrings,
  lang: Lang,
  { html = "", opened }: { html?: string; opened?: Joined } = {},
): BoxResult {
  if (direction === "to-nudi") {
    const encoded = k.toNudi(text);
    return { text: encoded.text, unknown: [], status: k.nudiNotes(encoded.unencodable.length, encoded.malformed.length / 2) };
  }
  const convert: Convert = (t, layout, kannadaDigits = false) => k.convertLegacy(t, { layout, kannadaDigits });
  const joined = opened ?? k.pasted(html, text, { convert, bestLayout: k.bestLayout });
  const status = joined.unknown.length
    ? plural(joined.unknown.length, S.marked, lang)
    : joined.converted === 0 && /[\u0C80-\u0CFF]/.test(text)
      ? S.unicode
      : "";
  return { text: joined.text, unknown: joined.unknown, status };
}

/** Which way the boxes convert, and what they are called. */
export type Way = Pick<ConverterBoxes, "direction" | "from" | "to">;

/** The other way round, for a page that converts both ways. */
export function turned({ direction, from, to }: Way): Way {
  return { direction: direction === "to-nudi" ? "to-unicode" : "to-nudi", from: to, to: from };
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ESCAPES[c]!);

/** The result as HTML, with each unknown glyph in a mark. */
export function markedHtml(text: string, unknown: readonly number[]): string {
  let html = "";
  let at = 0;
  for (const offset of [...new Set(unknown)].filter((o) => o >= 0 && o < text.length).sort((a, b) => a - b)) {
    if (offset < at) continue;
    const end = offset + (text.codePointAt(offset)! > 0xffff ? 2 : 1);
    html += `${escape(text.slice(at, offset))}<mark class="conv-unknown">${escape(text.slice(offset, end))}</mark>`;
    at = end;
  }
  return html + escape(text.slice(at));
}

/** The name to download the result as: after the file it came from, if any, and in Word for Unicode. */
export function downloadName(direction: ConverterBoxes["direction"], source: string | null): string {
  const base = (source?.replace(/\.[^.]*$/, "").trim() || "kannada").replace(/[\\/:*?"<>|]+/g, "-");
  return direction === "to-nudi" ? `${base}-nudi.txt` : `${base}-unicode.docx`;
}
