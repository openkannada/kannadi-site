// Spellings for the typing charts, computed by the library at build time.
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { initSync, transliterate } from "../editor/wasm/kannadi_wasm.js";

let ready = false;

/** The Baraha and ISO 15919 spellings of a Kannada letter or word. */
export function spellings(kannada: string): { baraha: string; iso: string } {
  if (!ready) {
    initSync({ module: readFileSync(join(process.cwd(), "src/editor/wasm/kannadi_wasm_bg.wasm")) });
    ready = true;
  }
  return {
    baraha: transliterate(kannada, "kannada", "baraha"),
    iso: transliterate(kannada, "kannada", "iso15919"),
  };
}

const NASALS: [RegExp, string][] = [[/ṁ(?=[kg])/g, "ṅ"], [/ṁ(?=[cj])/g, "ñ"], [/ṁ(?=[ṭḍ])/g, "ṇ"], [/ṁ(?=[td])/g, "n"], [/ṁ(?=[pb])/g, "m"]];

/** How a word is said: its ISO 15919 spelling with ಂ written as the nasal heard before the next consonant, so ಒಂದು is ondu. */
export function say(kannada: string): string {
  return NASALS.reduce((s, [at, nasal]) => s.replace(at, nasal), spellings(kannada).iso);
}

const ENGLISH: [RegExp, string][] = [[/c/g, "ch"], [/[śṣ]/g, "sh"], [/r̥/g, "ru"], [/ṁ/g, "m"], [/ḥk/g, "kk"]];

/** What the marks on a word's sounds mean, for the pages that show them. */
export const SAY_KEY =
  "A line over a vowel makes it long: ā as in father, ī as in see, ū as in moon, ē as in they, ō as in go. For ṭ, ḍ, ṇ and ḷ, with a dot below, curl the tip of the tongue back. ṅ is the ng in sing, and ñ is the ny in canyon.";

/** How a word is said, with the consonants an English reader would misread written the English way: ಮಾರ್ಚ್ is mārch, not mārc. */
export function sayPlain(kannada: string): string {
  return ENGLISH.reduce((s, [at, plain]) => s.replace(at, plain), say(kannada));
}
