// The headers and footers of a Word, RTF or OpenDocument file, as lines to put after its text.
import { S } from "./strings.ts";
import { type Convert, type FontNames, joinSegments, type LineBlock, type Segment } from "./text.ts";

/** Text read from a part of a file, with the block of each of its lines where the reader gives them. */
export interface PartText {
  segments: Segment[];
  lines: LineBlock[];
}

export interface HeaderPart extends PartText {
  kind: "header" | "footer";
}

/** What reads a file with headers: its fonts, and the conversion that tells a page label typed in an old font. */
export interface HeaderReader extends FontNames {
  convert: Convert;
}

// "P a g e" is how Word's own footers space it; numerals go up to 99.
const PAGE_WORDS =
  /(?:(?:p ?a ?g ?e|pg)(?:\.? no)?|of|ಪುಟ(?: ಸಂಖ್ಯೆ)?|(?=[ivxl])(?:x[cl]|l?x{0,3})(?:i[xv]|v?i{0,3}))(?![\p{L}\p{M}])/giu;

/** The part without the blank lines and tabs around its text. */
function trimmed({ segments, lines }: PartText): PartText {
  const text = [...segments];
  const blocks = [...lines];
  while (text[0] && !text[0].text.trim()) if (text.shift()!.text === "\n") blocks.shift();
  while (text.length && !text.at(-1)!.text.trim()) if (text.pop()!.text === "\n") blocks.pop();
  return { segments: text, lines: blocks };
}

/**
 * The headers, then the footers, after a blank line and each marked as what it is. One that repeats another, as each
 * section of a file may, or holds only a page number is left out.
 */
export function headerText(parts: HeaderPart[], convert: Convert): PartText {
  const out: PartText = { segments: [], lines: [] };
  const seen = new Set<string>();
  for (const kind of ["header", "footer"] as const) {
    for (const part of parts) {
      if (part.kind !== kind) continue;
      const { segments, lines } = trimmed(part);
      const { text } = joinSegments(segments, convert);
      if (seen.has(kind + text) || !/\p{L}/u.test(text.replace(PAGE_WORDS, ""))) continue;
      seen.add(kind + text);
      if (!out.segments.length) {
        out.segments.push({ text: "\n", legacy: false });
        out.lines.push({ block: "p" });
      }
      out.segments.push({ text: `\n${S.files[kind]} `, legacy: false }, ...segments);
      out.lines.push(...lines);
    }
  }
  return out;
}
