// Thin wrapper over the WebAssembly bindings: plain values in and out, and
// every wasm object freed before returning.
import init, * as wasm from "./wasm/kannadi_wasm.js";
import { type Converted, fontSegment, type Layout, layoutSample, PDF_READER_LOAD, type Segment } from "./text.ts";

export { init };

export interface ConvertOptions {
  kannadaDigits?: boolean;
  zeroAsAnusvara?: boolean;
  layout?: Layout | "auto";
}

/** A legacy conversion with the converter's own report of malformed output ranges. */
export interface LegacyConversion extends Converted {
  malformed: number[];
}

export interface Encoded {
  text: string;
  unencodable: number[];
  malformed: number[];
}

export interface Fix {
  start: number;
  end: number;
  replacement: string;
  kind: string;
}

/** A likely typing mistake: replace start..end with `replacement`. `rule` names the check, such as "ra-vocalic-r". */
export interface Typo {
  start: number;
  end: number;
  replacement: string;
  rule: string;
}

export type Scheme = "kannada" | "baraha" | "iso15919" | "iast";

/** The layout the text reads best in, with the fewest problems. */
export function bestLayout(text: string): Layout {
  return wasm.bestLayout(layoutSample(text)) as Layout;
}

// Pages also ask for the fonts by the name of their program, which the converter's list of fonts leaves out.
const PROGRAM_NAME = /^nudi$/i;
// Baraha's fonts from before BRH Kannada, whose codes are not Nudi's.
const OLD_BARAHA = /^(baraha[\s_-]*(kan|vijay)|kai[\s_-]*baraha)(?!.*uni)/i;
// Baraha's fonts for other scripts, some of which the converter's list takes for Kannada.
const OTHER_SCRIPT = /^(brh|baraha)[\s_-]*(latin|kalidasa|braille|devanagari|sanskrit|hindi|marathi|tamil|telugu|malayalam|bengali|assamese|gujarati|gur[mu]+khi|punjabi|oriya|odia)/i;

/** The layout of the font named `name`, or undefined for a font the converter has no table for. */
export function fontLayout(name: string): Layout | undefined {
  if (OTHER_SCRIPT.test(name)) return undefined;
  return (wasm.fontLayout(name) as Layout | undefined) ?? (PROGRAM_NAME.test(name) ? "nudi" : undefined);
}

/** Whether a font stores Kannada as glyph codes, with or without a table. */
export const isLegacyFont = (name: string): boolean => fontLayout(name) !== undefined || OLD_BARAHA.test(name) || (wasm.isLegacyFont(name) && !OTHER_SCRIPT.test(name));

/** Whether a font draws Kannada digits at the ASCII digit codes, as Nudi 04 k does. */
export const drawsKannadaDigits = (name: string): boolean => wasm.drawsKannadaDigits(name);

/** Where a syllable or other character starts in legacy text, as UTF-16 offsets. */
export const syllableStarts = (text: string, layout: Layout): Uint32Array => wasm.syllableStarts(text, layout);

/** True if `text` is already Unicode Kannada, with nothing to convert from `layout` or the layout it reads best in. */
export function isUnicode(text: string, layout: Layout | "auto" = "auto"): boolean {
  return wasm.isUnicode(text, layout === "auto" ? bestLayout(text) : layout);
}

/**
 * Converts legacy font text in `layout`, or in the layout it reads best in.
 * Unknown glyph offsets are UTF-16 code units in the output.
 */
export function convertLegacy(text: string, { kannadaDigits = false, zeroAsAnusvara = true, layout = "auto" }: ConvertOptions = {}): LegacyConversion {
  const used = layout === "auto" ? bestLayout(text) : layout;
  const options = new wasm.NudiOptions();
  options.kannadaDigits = kannadaDigits;
  options.zeroAsAnusvara = zeroAsAnusvara;
  let result: wasm.Conversion;
  try {
    result = wasm.toUnicode(text, used, options);
  } finally {
    options.free();
  }
  const out = { text: result.text, unknown: Array.from(result.unknownInText), malformed: Array.from(result.malformed), layout: used };
  result.free();
  return out;
}

/** The runs a reader of the library gives, as segments: "" is the layout of text to keep. */
function segmentsOf(texts: string[], layouts: string[], kannadaDigits: Uint8Array): Segment[] {
  return texts.map((text, i) => fontSegment(text, layouts[i] ? { name: "", layout: layouts[i] as Layout, legacy: true, kannadaDigits: !!kannadaDigits[i] } : null));
}

/**
 * A Word 97-2003 .doc or RTF file as segments: glyph codes in the layout of their legacy font, and text to keep,
 * with a line per paragraph. Throws the reader's error for a file it cannot read.
 */
export function readWord(bytes: Uint8Array): Segment[] {
  const word = wasm.readWord(bytes);
  try {
    const { texts, layouts, kannadaDigits } = word;
    return segmentsOf(texts, layouts, kannadaDigits);
  } finally {
    word.free();
  }
}

/** A PDF's segments, and whether it had other text the reader could not read, left out or shown as U+FFFD. */
export interface PdfText {
  segments: Segment[];
  unread: boolean;
  /** Legacy fonts with no table, whose text was left out. */
  skippedFonts: string[];
}

type PdfModule = typeof import("./pdf/kannadi_wasm.js");
let pdfModule: Promise<PdfModule> | undefined;

/** The PDF reader's build of the module, loaded the first time a PDF is opened, and tried again after a failure. */
function pdfWasm(): Promise<PdfModule> {
  pdfModule ??= import("./pdf/kannadi_wasm.js")
    .then(async (m) => {
      await m.default();
      return m;
    })
    .catch((e: unknown) => {
      pdfModule = undefined;
      const error = new Error(e instanceof Error ? e.message : String(e));
      error.name = PDF_READER_LOAD;
      throw error;
    });
  return pdfModule;
}

/**
 * A PDF as segments, as readWord gives them, with an empty line between paragraphs and pages. Throws the reader's
 * error for a PDF with nothing it can open, such as a scan or one that needs a password.
 */
export async function readPdf(bytes: Uint8Array): Promise<PdfText> {
  const pdf = (await pdfWasm()).readPdf(bytes);
  try {
    const { texts, layouts, kannadaDigits } = pdf;
    const segments = segmentsOf(texts, layouts, kannadaDigits);
    const skipped = [...new Set(pdf.skippedFonts)];
    const skippedFonts = skipped.filter(isLegacyFont);
    return { segments, skippedFonts, unread: pdf.problemPages.length > 0 || skipped.length > skippedFonts.length || pdf.unreadableGlyphs > 0 };
  } finally {
    pdf.free();
  }
}

/** A halant with a ZWJ before a consonant. Fonts draw it as they draw a ZWNJ, but the library writes a subscript; ರ is left to the library. */
const VISIBLE_HALANT = /(?<=[ಕ-ಯಱ-ಹೞ]಼?್)\u200D(?=[ಕ-ಹೞ])/gu;

/** Unicode Kannada as Nudi and Baraha glyph codes. Report offsets are UTF-16 code units in the input. */
export function toNudi(text: string): Encoded {
  const result = wasm.unicodeToNudi(text.replace(VISIBLE_HALANT, "\u200C"));
  const out = { text: result.text, unencodable: Array.from(result.unencodable), malformed: Array.from(result.malformed) };
  result.free();
  return out;
}

/** Flat [start, end, ...] ranges of aksharas that are not well formed. */
export function malformed(text: string): Uint32Array {
  return wasm.malformed(text);
}

/** Checked repairs for the malformed akshara at start..end. */
export function fixes(text: string, start: number, end: number): Fix[] {
  return wasm.fixes(text, start, end).map((f) => {
    const fix = { start: f.start, end: f.end, replacement: f.replacement, kind: f.kind };
    f.free();
    return fix;
  });
}

/** Likely typing mistakes in well-formed text, such as ರೃ for ಋ. */
export function typos(text: string): Typo[] {
  return wasm.typos(text).map((t) => {
    const typo = { start: t.start, end: t.end, replacement: t.replacement, rule: t.rule };
    t.free();
    return typo;
  });
}

export function transliterate(text: string, from: Scheme, to: Scheme): string {
  return wasm.transliterate(text, from, to);
}

/** The medium-level sound-alike key of a Kannada word. */
export function phoneticKey(word: string): string {
  return wasm.phoneticKey(word, "medium");
}

/** The medium-level sound-alike key of a word typed in Latin letters. */
export function latinKey(latin: string): string {
  return wasm.latinKey(latin, "medium");
}

export const normalize = wasm.normalize;
export const modernize = wasm.modernize;
export const countAksharas = wasm.countAksharas;
export const decodeWindows1252 = (bytes: Uint8Array): string => wasm.decodeWindows1252(bytes);
export const encodeWindows1252 = wasm.encodeWindows1252;
