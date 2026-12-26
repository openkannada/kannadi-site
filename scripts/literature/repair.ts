// Repairs the letters an old Nudi font conversion broke in some Wikisource texts, and drops the layout marks it left.
// Each rule follows from how Nudi draws a letter; data/literature/REPAIRS.md gives the proof for each.

const CONS = "\u0C95-\u0CB9\u0CDE";
const SIGN = "\u0CBE-\u0CCC\u0CD5\u0CD6\u0CE2\u0CE3";
const VOWEL = "\u0C85-\u0C94\u0CE0\u0CE1";

/** The kannadi functions the repairs need. */
export interface Letters {
  /** Ranges of text that are not well-formed aksharas, as [start0, end0, start1, end1, ...]. */
  malformed(text: string): ArrayLike<number>;
  aksharas(text: string): string[];
  /** Nudi glyphs to Unicode. */
  nudi(glyphs: string): string;
}

export interface Repair {
  title: string;
  rule: string;
  from: string;
  to: string;
}

/** A rule that rewrites what a dropped or split Nudi glyph left behind. */
interface Rule {
  name: string;
  find: RegExp;
  to: (m: RegExpExecArray) => string;
}

/** A rule whose leftover could stand for more than 1 letter; the clean texts pick the reading. */
interface Checked {
  name: string;
  find: RegExp;
  readings: (m: RegExpExecArray, k: Letters) => string[];
}

// Nudi's ೀ, ೇ and ೋ add a length mark to ಿ, ೆ and ೊ, and its subscripts follow the vowel sign.
const LENGTH: Record<string, string> = { "\u0CBF": "\u0CC0", "\u0CC6": "\u0CC7", "\u0CCA": "\u0CCB" };

/** Rules whose result is the only reading Nudi allows, so they need no other evidence. */
const SURE: Rule[] = [
  // A ZWJ does nothing before a vowel sign: "ಇದ್ದರ‍ೇ" is ಇದ್ದರೇ.
  { name: "joiner before a vowel sign", find: new RegExp(`\u200D(?=[${SIGN}])`, "gu"), to: () => "" },
  // À is the inherent a of a Nudi consonant, so after a Kannada letter it adds nothing: "ಕÀಂಠ" is ಕಂಠ. Before a consonant
  // it marks a lost glyph, as in "ಕÀಠ" for ಕಂಠ or "ಪಿÀಠ" for ಪೀಠ, so it stays for a person.
  { name: "Nudi a mark", find: /(?<=[[\]])\u00C0|(?<=[\u0C80-\u0CFF])\u00C0(?![\u0C95-\u0CB9])/gu, to: () => "" },
  // A subscript or vowel sign split from its letter by a space: "ಸೂಕ್ಷ ್ಮ" is ಸೂಕ್ಷ್ಮ, "ಸ್ಮ ೃತಿ" is ಸ್ಮೃತಿ. After a vowel sign the
  // space goes, and the checked rule "subscript or ya" reads the rest: "ಸತ್ಕಿ ್ರಯಾ" becomes "ಸತ್ಕಿ್ರಯಾ".
  { name: "subscript after a space", find: new RegExp(`([${CONS}]) \u0CCD([${CONS}])`, "gu"), to: (m) => `${m[1]}\u0CCD${m[2]}` },
  // ಂ after a space may begin a word whose vowel was lost, as in "ತೇಗಿದಡೆ ಂಗೈಯಲೆರಗುವುದು", so it stays for a person.
  { name: "vowel sign after a space", find: new RegExp(`(?<=[${CONS}${SIGN}]) (?=[${SIGN}\u0C83\u0CCD])`, "gu"), to: () => "" },
  // Nudi's subscript ಠ is ×, folded to *, after the vowel sign: "ನಿಷೆ*" is ನಿಷ್ಠೆ, and "ಶ್ರೇಷೊ*ೀ" is ಶ್ರೇಷ್ಠೊೀ, then ಶ್ರೇಷ್ಠೋ.
  { name: "subscript tha as *", find: new RegExp(`ಷ([${SIGN}]?)\\*`, "gu"), to: (m) => `ಷ\u0CCDಠ${m[1]}` },
  // Nudi's ೈ is ೆ and a second mark: "ತ್ರೆ ೈಜಗ" is ತ್ರೈಜಗ.
  { name: "ai in 2 parts", find: new RegExp(`(?<=[${CONS}])\u0CC6 ?\u0CC8`, "gu"), to: () => "\u0CC8" },
  // The length mark after ಿ, ೆ or ೊ: "ಸತ್ಕ್ರಿೀಯ" is ಸತ್ಕ್ರೀಯ, "ಪ್ರಾಪ್ತೆ ೀ" is ಪ್ರಾಪ್ತೇ.
  { name: "length mark apart", find: /([\u0CBF\u0CC6\u0CCA]) ?\u0CC0/gu, to: (m) => LENGTH[m[1]!]! },
  // ಞ typed as ನ and a quote mark after ಜ್: "ಯಜ್ನ‘ದ" is ಯಜ್ಞದ, "ನಿಮ್ಮನುಜ್ನೆ‘ಯಲಿ" is ನಿಮ್ಮನುಜ್ಞೆಯಲಿ.
  { name: "nya typed as na and a quote", find: new RegExp(`ಜ\u0CCDನ\u0CCD?([${SIGN}]?)[‘\`]`, "gu"), to: (m) => `ಜ\u0CCDಞ${m[1]}` },
  // ಂ typed as a virama and ಂ or the digit ೦: "ಜ್ಂಗಮ" is ಜಂಗಮ. After ರ the virama is a misplaced repha, as in "ಸವಾರ್ಂಗವು"
  // for ಸರ್ವಾಂಗವು, which needs a person.
  { name: "anusvara after a virama", find: /(?<!ರ)\u0CCD[\u0C82\u0CE6]/gu, to: () => "\u0C82" },
  // A vowel letter only begins a word, so a ? before one ends a question whose space was lost: "ವಿರಕ್ತನೆ?ಅಲ್ಲ".
  { name: "space after a question", find: new RegExp(`(?<=[\u0C80-\u0CFF])\\?(?=[${VOWEL}])|(?<=ಲಿಂಗವೆಂಬೆನೆ|ಬಲ್ಲರೊ|ಫಲವಹುದೆ)\\?(?=ತರಿದಲ್ಲಿ|ಹೊರಗೊಳಗೆ|ಬೇರಿಂಗೆ)`, "gu"), to: () => "? " },
];

// The Nudi consonants drawn with a Latin-1 glyph, which a Latin-1 step could turn into ?.
const LATIN1_CONSONANTS = ["ನ", "ಪ", "ಬ", "ವ", "ಲ", "ಶ", "ಷ", "ಸ", "ಹ", "ಳ"];

const CHECKED: Checked[] = [
  // Nudi's ಮೌ is ªÀiË; an old conversion read it as "ವರಿõ್ಞ": "ಚಂದ್ರವರಿõ್ಞಳಿ" is ಚಂದ್ರಮೌಳಿ.
  { name: "mau in Nudi glyphs", find: /ವರಿõ್ಞ/gu, readings: () => ["ಮೌ"] },
  // A Latin-1 glyph left unconverted, read with the Nudi table, a subscript going before the vowel sign as Nudi draws it
  // after: "ಸ್ಮøತಿ" is ಸ್ಮೃತಿ, "ಪಂಡಿತೋýಪಿ" is ಪಂಡಿತೋಽಪಿ, "ಜಾÕನ" is ಜ್ಞಾನ.
  {
    name: "Nudi glyph left",
    find: new RegExp(`([${CONS}][${SIGN}]?)?([\u00A1-\u00BF\u00C1-\u00FF])`, "gu"),
    readings: (m, k) => {
      const glyph = k.nudi(`${m[2]}\u00C0`).replace(/\u00C0/g, "");
      // ª then ು is also Nudi's ಮ with its À lost: "ಸಂಗªುದೇವಾ" may be ಸಂಗಮದೇವಾ, so a person reads it.
      if (m[2] === "ª" && m.input.charAt(m.index + m[0].length) === "\u0CC1") return [];
      const base = m[1] ?? "";
      const reading = glyph.startsWith("\u0CCD") && base.length > 1 ? `${base[0]}${glyph}${base.slice(1)}` : `${base}${glyph}`;
      // A consonant glyph at the end of a word is a mark, such as ± between the verses of a shloka, not a letter.
      const inWord = /[\u0C80-\u0CFF]/u.test(m.input.charAt(m.index + m[0].length)) || !new RegExp(`^[${CONS}]`, "u").test(glyph);
      return /^[\u0C80-\u0CFF]+$/u.test(glyph) && inWord ? [reading] : [];
    },
  },
  // Nudi's ಯಿ is ¬ and ು, and ಮಿ is « and ು; with the first glyph lost, ು follows a vowel: "ಕಂಡಂತಾುತ್ತಯ್ಯಾ" is ಕಂಡಂತಾಯಿತ್ತಯ್ಯಾ.
  { name: "yi or mi lost", find: new RegExp(`(?<=[${SIGN}${VOWEL}])\u0CC1`, "gu"), readings: () => ["ಯಿ", "ಮಿ"] },
  // A virama after a vowel sign: Nudi's subscript left after the sign ("ಕೌ್ರಂಚ" is ಕ್ರೌಂಚ), or ಯ lost before it ("ಕಾ್ದು" is ಕಾಯ್ದು).
  { name: "subscript or ya", find: new RegExp(`([${CONS}])([${SIGN}])\u0CCD([${CONS}])`, "gu"), readings: (m) => [`${m[1]}${m[2]}ಯ\u0CCD${m[3]}`, `${m[1]}\u0CCD${m[3]}${m[2]}`] },
  // A Latin-1 Nudi glyph turned into ?: "ಕೊ?್ಳದೆ" is ಕೊಳ್ಳದೆ. Nudi draws ಮ as ª, À and ು, ಯಿ as ¬ and ು, and ಮಿ as « and ು,
  // so "?ು" can be any of them too.
  { name: "consonant as ?", find: new RegExp(`\\?\u0CC1(?![${SIGN}])|\\?(?=[${SIGN}\u0CCD\u0C82])|(?<=[\u0C80-\u0CFF])\\?(?=[${CONS}])`, "gu"), readings: (m) => (m[0].length > 1 ? [...LATIN1_CONSONANTS.map((c) => `${c}\u0CC1`), "ಮ", "ಯಿ", "ಮಿ"] : LATIN1_CONSONANTS) },
  // ಮೀ typed as ವಿ and ೂ, which draw the same shape: "ವಿೂರಿ" is ಮೀರಿ.
  { name: "mii typed as vi and uu", find: /ವಿೂ/gu, readings: () => ["ಮೀ"] },
];

const LATIN1 = /[\u00A0-\u00FF]/u;
// A word, with a ? in it only where it stands for a lost letter.
const WORD = new RegExp(`(?:[^\\s।॥|,.;:!?()[\\]"'‘’“”-]|\\?(?=[${SIGN}\u0CCD\u0C82\u0CC1])|(?<=[\u0C80-\u0CFF])\\?(?=[${CONS}]))+`, "gu");
/** A line that may hold a dropped glyph even though its aksharas are well formed. */
const SUSPECT = new RegExp(`\\*|\\?[${SIGN}\u0CCD\u0C82]|[\u0C80-\u0CFF]\\?[${CONS}]`, "u");

export const isBroken = (line: string, k: Letters) => k.malformed(line).length > 0 || LATIN1.test(line) || /[A-Za-z]/.test(line);
export const isClean = (line: string, k: Letters) => !isBroken(line, k) && !SUSPECT.test(line);

/**
 * Drops the layout marks the transcriptions use: _ and \ between words, and * before or after a line. Sets `...', ``...'
 * and "..." as curly quotes.
 */
export function marks(line: string): string {
  const out = [
    ...line
      .replace(/[_\\]/g, " ")
      .replace(/^[\s\u200D]*\*+|\*+\s*$/g, "")
      // A quote closed in a word, before its vowel sign, cannot be set: "`ಬೆಸಗೊಂಡಡೆ ಹಿತವಾಗದೆ'ಂದೂ" loses both marks.
      .replace(/(?<![\u0C80-\u0CFF])[`']([^`']*)'(?=[\u0C82\u0C83\u0CBE-\u0CCD])/g, "$1")
      // ``...' is how these pages type a double quote.
      .replace(/``([^`'"]*)'/g, "“$1”")
      .replace(/``/g, "“"),
  ];
  // A straight quote before a letter opens a quote after a space, or after a letter when no quote is open, as in
  // "ಹೆಸರು'ಸಂಪಿಗೆ'ಅಂತ". Any other mark closes the last open quote of its own kind. A mark left unpaired is dropped.
  const single = (c: string) => c === "`" || c === "'" || c === "‘" || c === "’";
  const open: number[] = [];
  for (let i = 0; i < out.length; i++) {
    const c = out[i]!;
    if (!`\`'"‘’“”`.includes(c)) continue;
    const top = open.at(-1);
    const straightOpen = (c === "'" || c === '"') && (!/[\p{L}\p{M}\p{N}]/u.test(out[i - 1] ?? "") || !open.length) && /\S/.test(out[i + 1] ?? "");
    const closes = !straightOpen && (c === "'" || c === '"' || c === "’" || c === "”") && top !== undefined && single(out[top]!) === single(c);
    if (closes) {
      out[i] = single(c) ? "’" : "”";
      open.pop();
    } else if (c === "`" || c === "‘" || c === "“" || straightOpen) {
      out[i] = single(c) ? "‘" : "“";
      open.push(i);
    } else out[i] = "";
  }
  for (const j of open) out[j] = "";
  // An editor's bracket left unclosed, or closed without opening, is dropped.
  const brackets: number[] = [];
  for (let i = 0; i < out.length; i++) {
    if (out[i] === "[") brackets.push(i);
    else if (out[i] === "]" && brackets.pop() === undefined) out[i] = "";
  }
  for (const j of brackets) out[j] = "";
  return out
    .join("")
    .replace(/([‘“])\s+/g, "$1")
    .replace(/\s+([’”])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** A repair as the whole words it touches, from the space before the match to the space after it. */
export function inWords(title: string, rule: string, input: string, at: number, match: string, to: string): Repair {
  let start = at;
  while (start > 0 && !/\s/u.test(input[start - 1]!)) start--;
  let end = at + match.length;
  while (end < input.length && !/\s/u.test(input[end]!)) end++;
  return { title, rule, from: input.slice(start, end), to: input.slice(start, at) + to + input.slice(at + match.length, end) };
}

/** Replaces every match of find, recording each change as whole words. */
export function replaceLogged(line: string, find: RegExp, to: (m: RegExpExecArray) => string, title: string, rule: string, repairs: Repair[]): string {
  return line.replace(find, (...args) => {
    const input = args.at(-1) as string;
    const at = args.at(-2) as number;
    const m = args.slice(0, -2) as unknown as RegExpExecArray;
    const out = to(m);
    repairs.push(inWords(title, rule, input, at, m[0], out));
    return out;
  });
}

/** Applies the sure rules, which every line gets. */
export function sure(line: string, title: string, repairs: Repair[]): string {
  return SURE.reduce((out, rule) => replaceLogged(out, rule.find, rule.to, title, rule.name, repairs), line);
}

/** What clean texts attest: how often each word, and each run of 2 or 3 aksharas, appears in them. */
export class Attested {
  private counts = new Map<string, number>();
  private k: Letters;
  constructor(lines: string[], k: Letters) {
    this.k = k;
    const add = (key: string) => this.counts.set(key, (this.counts.get(key) ?? 0) + 1);
    for (const line of lines)
      // A word before "ಗ?" may have lost its last letter, so it attests nothing.
      for (const word of line.replace(PLURAL, " ").split(/[^\u0C80-\u0CFF\u200C\u200D]+/u).filter(Boolean)) {
        add(`w:${word}`);
        const a = k.aksharas(word);
        for (let i = 0; i < a.length; i++) {
          if (i + 2 <= a.length) add(a.slice(i, i + 2).join(""));
          if (i + 3 <= a.length) add(a.slice(i, i + 3).join(""));
        }
      }
  }
  /** How often clean texts have this whole word. */
  word(word: string): number {
    return this.counts.get(`w:${word}`) ?? 0;
  }
  /**
   * How well clean texts attest a word whose characters from..to were repaired: how often the word itself appears, then
   * the count of the least attested run of 3 aksharas that holds a repaired akshara, then the same for runs of 2. Every
   * run must be attested, so 1 common run cannot carry a reading that makes no word.
   */
  score(word: string, from: number, to: number): [number, number, number] {
    const a = this.k.aksharas(word);
    const ends = a.map((_, i) => a.slice(0, i + 1).join("").length);
    const first = ends.findIndex((e) => e > from);
    const last = ends.findIndex((e) => e >= to);
    const runs = (size: number) => {
      let least = Infinity;
      for (let j = Math.max(0, first - size + 1); j <= last && j + size <= a.length; j++) least = Math.min(least, this.counts.get(a.slice(j, j + size).join("")) ?? 0);
      return least === Infinity ? 0 : least;
    };
    return [this.counts.get(`w:${word}`) ?? 0, runs(3), runs(2)];
  }
}

/**
 * The reading clean texts attest at least twice and at least 4 times as well as any other, or null. Whole words decide
 * when any reading is one; otherwise runs of 3 aksharas. Runs of 2 decide only between at most 2 readings, when no
 * reading has a run of 3: among more, a common pair of aksharas picks a letter too easily.
 */
export function pick(readings: string[], before: string, after: string, attested: Attested): string | null {
  const scores = readings.map((r) => attested.score(before + r + after, before.length, before.length + r.length));
  const level = (readings.length <= 2 ? [0, 1, 2] : [0, 1]).find((l) => scores.some((s) => s[l]! > 0)) ?? 0;
  const ranked = readings.map((r, i) => ({ r, s: scores[i]![level] ?? 0 })).sort((x, y) => y.s - x.s);
  const [best, next] = ranked;
  return best && best.s >= 2 && (!next || best.s >= 4 * next.s) ? best.r : null;
}

/**
 * Repairs a broken line with the checked rules, word by word. Returns null when a word needs a reading the clean texts
 * do not settle, or when the line is still broken, so a person reads it first.
 */
export function checked(line: string, title: string, k: Letters, attested: Attested, repairs: Repair[]): string | null {
  const found: Repair[] = [];
  let ok = true;
  const out = line.replace(WORD, (word) => {
    let w = word;
    for (const rule of CHECKED)
      for (const m of [...w.matchAll(rule.find)].reverse()) {
        const before = w.slice(0, m.index);
        const after = w.slice(m.index! + m[0].length);
        const r = pick(rule.readings(m as RegExpExecArray, k), before, after, attested);
        if (r === null) {
          ok = false;
          continue;
        }
        found.push({ title, rule: rule.name, from: w, to: before + r + after });
        w = before + r + after;
      }
    return w;
  });
  if (!ok || !isClean(out, k)) return null;
  repairs.push(...found);
  return out;
}

// A word ending in ಗ and ?, which may be a question or a plural whose ಳ became ?: "ತೀರ್ಥಂಗ? ಮೆಟ್ಟಿದವರೆಲ್ಲ" is ತೀರ್ಥಂಗಳ.
const PLURAL = /[\u0C80-\u0CFF]*ಗ\?(?=\s|$)/gu;

/**
 * Reads each word that ends in "ಗ?". It is a question when clean texts have the word without the ?, as "ಲಿಂಗ?" is, and a
 * plural when the consonant readings settle on ಳ. Returns null when neither holds, so a person reads the line first.
 */
export function plural(line: string, title: string, attested: Attested, repairs: Repair[]): string | null {
  let ok = true;
  const found: Repair[] = [];
  const out = line.replace(PLURAL, (word) => {
    const stem = word.slice(0, -1);
    if (attested.word(stem) > 0) return word;
    const r = pick(LATIN1_CONSONANTS, stem, "", attested);
    if (r !== "ಳ") {
      ok = false;
      return word;
    }
    found.push({ title, rule: "plural ending as ?", from: word, to: `${stem}ಳ` });
    return `${stem}ಳ`;
  });
  if (!ok) return null;
  repairs.push(...found);
  return out;
}

/** A rule for a well-formed word an old conversion got wrong, applied only where the corrected word is known. */
const KNOWN_ONLY: Rule[] = [
  // Nudi draws ರ್ after the cluster it begins, and some conversions kept it there: "ಊಧ್ರ್ವ" is ಊರ್ಧ್ವ, "ಮತ್ರ್ಯ" is ಮರ್ತ್ಯ.
  { name: "ra moved after its cluster", find: new RegExp(`([${CONS}])\u0CCDರ\u0CCD(?=[${CONS}])`, "gu"), to: (m) => `ರ\u0CCD${m[1]}\u0CCD` },
  // ಧ split into ದ and a subscript ಥ: "ವಿದ್ಥಿ" is ವಿಧಿ, "ಸಮಾದ್ಥಿ" is ಸಮಾಧಿ.
  { name: "dha as da and tha", find: /ದ\u0CCDಥ/gu, to: () => "ಧ" },
];

/**
 * Applies the rules that need the corrected word to be known, from the clean texts or the word list, word by word.
 * The corrected word, or its stem up to and past the change ("ಊರ್ಧ್ವ" for "ಊರ್ಧ್ವನೊಬ್ಬ"), must be known. A word they
 * would change but cannot confirm stays as it is; it is added to `unsettled` for a person to read, unless the word list
 * has it as it stands, as it has ದಾರಿದ್ರ್ಯ. The library's own texts do not clear a word, since broken ones repeat it.
 */
export function knownOnly(line: string, title: string, known: (word: string) => boolean, repairs: Repair[], unsettled: Repair[], listed: (word: string) => boolean = known): string {
  return line.replace(/[\u0C80-\u0CFF\u200C\u200D]+/gu, (word) => {
    let w = word;
    for (const rule of KNOWN_ONLY) {
      const to = w.replace(rule.find, (...args) => rule.to(args.slice(0, -2) as unknown as RegExpExecArray));
      if (to === w) continue;
      const change = { title, rule: rule.name, from: w, to };
      if (stemKnown(w, to, known)) {
        repairs.push(change);
        w = to;
      } else if (!listed(w)) unsettled.push(change);
    }
    return w;
  });
}

/** Whether `to`, or a stem of it that covers every character that differs from `from`, is a known word. */
function stemKnown(from: string, to: string, known: (word: string) => boolean): boolean {
  let same = 0;
  while (same < from.length && same < to.length && from.at(-1 - same) === to.at(-1 - same)) same++;
  for (let end = to.length; end >= to.length - same; end--) if (known(to.slice(0, end))) return true;
  return false;
}

/** The first broken spot in a line, with a few letters around it, for the list a person reads. */
export function brokenAt(line: string, k: Letters): string {
  const r = k.malformed(line);
  const latin = line.search(/[\u00A0-\u00FFA-Za-z]/u);
  const at = r.length ? r[0]! : latin >= 0 ? latin : Math.max(0, line.search(SUSPECT));
  return line.slice(Math.max(0, at - 12), at + 8);
}
