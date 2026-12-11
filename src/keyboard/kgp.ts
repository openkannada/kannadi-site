// The Kannada KGP layout, as typed in Nudi, ported rule for rule from openkannada/nudi-keyboard's
// kannada_kgp.kmn, whose test table test/fixtures/kgp-cases.tsv checks it. Deadkeys live in the context as
// private-use characters, so a rule matches them exactly as Keyman does; visible() drops them.

const DK = { zwj: "", zwjvirama: "", rzwj: "", zwnj: "", zwnjsign: "" } as const;
const DEADKEYS = /[-]/g;

const VIRAMA = "್";
const NUKTA = "಼";
const ZWNJ = "‌";
const ZWJ = "‍";
const RA = "ರ";

const chars = (s: string) => [...s];
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i));

const CONS_KEY = chars("kKgGZcCjJzqQwWNtTdDnpPbBmyrlvSxshL");
const CONS_OUT = chars("ಕಖಗಘಙಚಛಜಝಞಟಠಡಢಣತಥದಧನಪಫಬಭಮಯರಲವಶಷಸಹಳ");
const CONS = [...CONS_OUT, "ಱ", "ೞ"];
const NUKTA_BASE = chars("ಕಖಗಘಙಚಛಜಝಞಟಠಡಢಣತಥದಧನಪಫಬಭಮಯಲವಶಷಹ");
const VOWEL_KEY = chars("AiIuUReEYoOV");
const VOWEL_LETTER = chars("ಆಇಈಉಊಋಎಏಐಒಓಔ");
const VOWEL_SIGN = chars("ಾಿೀುೂೃೆೇೈೊೋೌ");
const DIGIT_KEY = chars("0123456789");
const DIGIT_OUT = chars("೦೧೨೩೪೫೬೭೮೯");
const KANNADA = range(0x0c80, 0x0cff);
const JOINER = [ZWNJ, ZWJ];
const MARK = [...range(0x0c81, 0x0c83), NUKTA, ...range(0x0cbe, 0x0cc4), ...range(0x0cc6, 0x0cc8), ...range(0x0cca, 0x0ccd), "ೕ", "ೖ", "ೢ", "ೣ", ...range(0x0cf1, 0x0cf3)];
const MARK_AFTER_JOINER = MARK.filter((m) => m !== VIRAMA);
const ESCAPE_KEY = chars("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ>_~.0123456789");

/** 1 element of a rule's context or its key: any of these, or the same character as an earlier element. */
type Match = readonly string[] | { same: number };
interface Rule {
  ctx: Match[];
  key?: Match;
  /** The output, given the matched elements in order, the key last. */
  out: (m: string[]) => string;
}

const one = (c: string) => [c];
const at = (from: readonly string[], to: readonly string[], c: string) => to[from.indexOf(c)]!;
const ctxOf = (m: string[], n: number) => m.slice(0, n).join("");

const MAIN: Rule[] = [
  // f: virama after a consonant; a second f keeps it visible before the next consonant; a third does nothing.
  { ctx: [CONS], key: one("f"), out: ([c]) => c + VIRAMA },
  { ctx: [CONS, one(NUKTA)], key: one("f"), out: ([c]) => c + NUKTA + VIRAMA },
  { ctx: [one(DK.zwj)], key: one("f"), out: () => VIRAMA + DK.zwjvirama },
  { ctx: [one(DK.zwnjsign)], key: one("f"), out: () => VIRAMA + DK.zwjvirama },
  { ctx: [one(ZWJ), one(VIRAMA)], key: one("f"), out: (m) => ctxOf(m, 2) },
  { ctx: [one(VIRAMA), one(DK.zwjvirama)], key: one("f"), out: (m) => ctxOf(m, 2) },
  { ctx: [one(RA), one(VIRAMA), one(DK.rzwj)], key: one("f"), out: (m) => ctxOf(m, 3) },
  { ctx: [one(VIRAMA), one(DK.zwnj)], key: one("f"), out: (m) => ctxOf(m, 2) },
  { ctx: [one(VIRAMA)], key: one("f"), out: () => VIRAMA + DK.zwnj },
  { ctx: [one("ಅ")], key: one("f"), out: () => "ಅ" + VIRAMA },
  { ctx: [one("ಆ")], key: one("f"), out: () => "ಆ" + VIRAMA },

  // F: ZWJ and virama after a ರ that starts its syllable, so it does not become an arkavattu.
  { ctx: [one(VIRAMA), one(RA)], key: one("F"), out: () => VIRAMA + RA + VIRAMA + DK.zwjvirama },
  { ctx: [one(RA)], key: one("F"), out: () => RA + ZWJ + VIRAMA },
  { ctx: [one(VIRAMA), one(RA), one(VIRAMA)], key: one("F"), out: (m) => ctxOf(m, 3) + DK.zwnj },
  { ctx: [one(RA), one(VIRAMA)], key: one("F"), out: (m) => ctxOf(m, 2) + DK.rzwj },
  { ctx: [one(RA), one(VIRAMA), one(DK.rzwj)], key: one("F"), out: () => RA + VIRAMA + DK.zwnj },
  { ctx: [one(VIRAMA), one(DK.zwjvirama)], key: one("F"), out: () => VIRAMA + DK.zwnj },
  { ctx: [one(VIRAMA), one(DK.zwnj)], key: one("F"), out: (m) => ctxOf(m, 2) },
  { ctx: [one(VIRAMA)], key: one("F"), out: () => VIRAMA + DK.zwnj },
  { ctx: [one(DK.zwj)], key: one("F"), out: () => DK.zwnjsign },
  { ctx: [one(DK.zwnjsign)], key: one("F"), out: (m) => ctxOf(m, 1) },
  { ctx: [CONS], key: one("F"), out: ([c]) => c + DK.zwj },
  { ctx: [CONS, one(NUKTA)], key: one("F"), out: ([c]) => c + NUKTA + DK.zwj },
  { ctx: [one(DK.zwj)], key: one("M"), out: () => ZWJ + "ಂ" },
  { ctx: [one(DK.zwj)], key: one("H"), out: () => ZWJ + "ಃ" },
  { ctx: [one(DK.zwnjsign)], key: one("M"), out: () => ZWNJ + "ಂ" },
  { ctx: [one(DK.zwnjsign)], key: one("H"), out: () => ZWNJ + "ಃ" },
  { ctx: [KANNADA], key: one("F"), out: ([c]) => c! },
  { ctx: [one(ZWJ)], key: one("F"), out: () => ZWNJ },
  { ctx: [], key: one("F"), out: () => ZWJ },

  // X: the variant of the letter or sign before it.
  { ctx: [one("ಸ")], key: one("X"), out: () => "ಽ" },
  { ctx: [NUKTA_BASE], key: one("X"), out: ([c]) => c + NUKTA },
  { ctx: [one("ಽ")], key: one("X"), out: () => "ಸ" + NUKTA },
  { ctx: [one(RA)], key: one("X"), out: () => "ಱ" },
  { ctx: [one("ಳ")], key: one("X"), out: () => "ೞ" },
  { ctx: [one("ನ"), one(VIRAMA)], key: one("X"), out: () => "ೝ" },
  { ctx: [one("ಋ")], key: one("X"), out: () => "ೠ" },
  { ctx: [one("ೠ")], key: one("X"), out: () => "ಌ" },
  { ctx: [one("ಌ")], key: one("X"), out: () => "ೡ" },
  { ctx: [one("ೃ")], key: one("X"), out: () => "ೄ" },
  { ctx: [one("ೄ")], key: one("X"), out: () => "ೢ" },
  { ctx: [one("ೢ")], key: one("X"), out: () => "ೣ" },
  { ctx: [one("ಂ")], key: one("X"), out: () => "ಁ" },
  { ctx: [one("ಁ")], key: one("X"), out: () => "ಀ" },
  { ctx: [one("ಃ")], key: one("X"), out: () => "ೱ" },
  { ctx: [one("ೱ")], key: one("X"), out: () => "ೲ" },

  // Vowels: a sign after a consonant, a letter anywhere else. a is always ಅ.
  { ctx: [CONS], key: VOWEL_KEY, out: ([c, k]) => c! + at(VOWEL_KEY, VOWEL_SIGN, k!) },
  { ctx: [CONS, one(NUKTA)], key: VOWEL_KEY, out: ([c, , k]) => c! + NUKTA + at(VOWEL_KEY, VOWEL_SIGN, k!) },
  { ctx: [], key: one("a"), out: () => "ಅ" },
  { ctx: [], key: VOWEL_KEY, out: ([k]) => at(VOWEL_KEY, VOWEL_LETTER, k!) },

  { ctx: [], key: one("M"), out: () => "ಂ" },
  { ctx: [], key: one("H"), out: () => "ಃ" },
  { ctx: [], key: CONS_KEY, out: ([k]) => at(CONS_KEY, CONS_OUT, k!) },
  { ctx: [], key: DIGIT_KEY, out: ([k]) => at(DIGIT_KEY, DIGIT_OUT, k!) },

  // A backslash before a letter, digit or > _ ~ . types it unchanged.
  { ctx: [one("\\")], key: ESCAPE_KEY, out: ([, k]) => k! },
];

/** Run after a rule fires: writes a joiner a deadkey asked for, and drops what the normalizer would. */
const CLEAN: Rule[] = [
  { ctx: [one(VIRAMA), one(DK.zwnj), CONS, one(NUKTA)], out: ([, , c]) => VIRAMA + ZWNJ + c + NUKTA },
  { ctx: [one(VIRAMA), one(DK.zwnj), CONS], out: ([, , c]) => VIRAMA + ZWNJ + c },
  { ctx: [one(RA), one(VIRAMA), one(DK.rzwj), CONS, one(NUKTA)], out: ([, , , c]) => RA + ZWJ + VIRAMA + c + NUKTA },
  { ctx: [one(RA), one(VIRAMA), one(DK.rzwj), CONS], out: ([, , , c]) => RA + ZWJ + VIRAMA + c },
  { ctx: [one(VIRAMA), one(ZWNJ), CONS], out: (m) => ctxOf(m, 3) },
  { ctx: [one(RA), one(ZWJ), one(VIRAMA)], out: (m) => ctxOf(m, 3) },
  { ctx: [CONS, JOINER, MARK_AFTER_JOINER], out: (m) => ctxOf(m, 3) },
  { ctx: [one(NUKTA), JOINER, MARK_AFTER_JOINER], out: (m) => ctxOf(m, 3) },
  { ctx: [JOINER, JOINER, JOINER, JOINER, KANNADA], out: (m) => m[4]! },
  { ctx: [JOINER, JOINER, JOINER, KANNADA], out: (m) => m[3]! },
  { ctx: [JOINER, JOINER, KANNADA], out: (m) => m[2]! },
  { ctx: [JOINER, KANNADA], out: (m) => m[1]! },
  { ctx: [MARK, { same: 0 }], out: (m) => m[0]! },
];

// Keyman tries the rules with the longest context first, and keeps their order otherwise.
const byContext = (rules: Rule[]) => rules.map((r, i) => [r, i] as const).sort(([a, i], [b, j]) => b.ctx.length - a.ctx.length || i - j).map(([r]) => r);
const MAIN_RULES = byContext(MAIN);
const CLEAN_RULES = byContext(CLEAN);

function matches(elements: string[], rule: Rule, key?: string): string[] | undefined {
  const n = rule.ctx.length;
  if (elements.length < n) return undefined;
  const got = [...elements.slice(elements.length - n), ...(key === undefined ? [] : [key])];
  const want = rule.key ? [...rule.ctx, rule.key] : rule.ctx;
  for (let i = 0; i < want.length; i++) {
    const w = want[i]!;
    const ok = Array.isArray(w) ? w.includes(got[i]!) : got[i] === got[(w as { same: number }).same];
    if (!ok) return undefined;
  }
  return got;
}

/** The context after typing `key` at the end of `context`, which may hold deadkeys from earlier keys. */
export function typeKey(context: string, key: string): string {
  const elements = chars(context);
  for (const rule of MAIN_RULES) {
    const m = matches(elements, rule, key);
    if (!m) continue;
    const after = elements.slice(0, elements.length - rule.ctx.length).join("") + rule.out(m);
    return clean(after);
  }
  return context + key;
}

function clean(context: string): string {
  const elements = chars(context);
  for (const rule of CLEAN_RULES) {
    const m = matches(elements, rule);
    if (m) return elements.slice(0, elements.length - rule.ctx.length).join("") + rule.out(m);
  }
  return context;
}

/** Types every key in turn from an empty context. */
export function typeKeys(keys: string, context = ""): string {
  let ctx = context;
  for (const k of chars(keys)) ctx = typeKey(ctx, k);
  return ctx;
}

/** The text a context shows, without its deadkeys. */
export const visible = (context: string) => context.replace(DEADKEYS, "");

/** Deletes the last character a person sees, with any deadkeys around it, as Keyman's backspace does. */
export function backspace(context: string): string {
  const shown = chars(context.replace(/[-]+$/, ""));
  shown.pop();
  return shown.join("").replace(/[-]+$/, "");
}

/** The keys of the layout, each with what it types alone, for the on-screen keyboard and the chart. */
export const KGP_ROWS: { key: string; shift: string }[][] = [
  ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
  ["a", "s", "d", "f", "g", "h", "j", "k", "l"],
  ["z", "x", "c", "v", "b", "n", "m"],
].map((row) => row.map((k) => ({ key: k, shift: k.toUpperCase() })));

/** What a key types on its own, for its label: a letter, or a dotted circle with the sign. */
export function label(key: string): string {
  if (key === "f") return "◌" + VIRAMA;
  if (key === "F") return "ZWJ";
  if (key === "X") return "X";
  if (key === "M") return "◌ಂ";
  if (key === "H") return "◌ಃ";
  if (key === "a") return "ಅ";
  if (VOWEL_KEY.includes(key)) return at(VOWEL_KEY, VOWEL_LETTER, key);
  if (CONS_KEY.includes(key)) return at(CONS_KEY, CONS_OUT, key);
  return key;
}
