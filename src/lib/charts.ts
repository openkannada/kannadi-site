// The printable charts as A4 web pages, drawn from the same letters as the site's pages. scripts/charts.ts turns
// each into the PNG and PDF in public/charts, and records its hash so a test can tell when a chart is out of date.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import { CONSONANTS, DIGITS, SIGNS, STRUCTURED, UNSTRUCTURED, VOWELS, YOGAVAHAS } from "../content/letters.ts";
import { ARKAVATTU_WORDS, ottakshara as form, OTTAKSHARAS } from "../content/ottakshara.ts";
import { SAY_KEY, sayPlain, spellings } from "./spell.ts";

const kn = (text: string) => `<span lang="kn">${text}</span>`;
const iso = (text: string) => spellings(text).iso;

interface Drawing {
  title: string;
  titleKn: string;
  /** How to read its English letters, when that fits in the footer. */
  key?: string;
  body: () => string;
}

const tile = (k: string, label = iso(k)) => `<div class="tile">${kn(k)}<small>${label}</small></div>`;
const tiles = (letters: string[], columns = "") => `<div class="grid ${columns}">${letters.map((k) => tile(k)).join("")}</div>`;
const heading = (en: string, k: string) => `<h2>${kn(k)} ${en}</h2>`;

function alphabet(): string {
  return [
    heading("Vowels (swaragalu)", "ಸ್ವರಗಳು"),
    tiles(VOWELS, "seven"),
    heading("Yogavahas", "ಯೋಗವಾಹಗಳು"),
    tiles(YOGAVAHAS, "seven"),
    heading("Consonants (vyanjanagalu)", "ವ್ಯಂಜನಗಳು"),
    ...STRUCTURED.map((g) => `<div class="row"><b lang="kn">${g.group}</b>${tiles(g.letters)}</div>`),
    `<div class="row last"><b lang="kn">ಅವರ್ಗೀಯ</b>${tiles(UNSTRUCTURED)}</div>`,
    heading("Digits", "ಅಂಕಿಗಳು"),
    `<div class="grid ten">${DIGITS.map((d, i) => tile(d, String(i))).join("")}</div>`,
  ].join("\n");
}

function kagunita(): string {
  const heads = [...VOWELS, ...YOGAVAHAS].map((v) => `<th>${kn(v)}<small>${iso(v)}</small></th>`).join("");
  const rows = CONSONANTS.map((c) => `<tr><th>${iso(c)}</th>${SIGNS.map((s) => `<td>${kn(c + s)}</td>`).join("")}</tr>`);
  return `<table><thead><tr><th></th>${heads}<th>${kn("◌್")}</th></tr></thead><tbody>\n${rows.join("\n")}\n</tbody></table>`;
}

function ottakshara(): string {
  const cell = (letter: string, sign: string, word?: { kn: string; en: string }) =>
    `<div class="ottu"><p>${kn(letter)} ${kn(sign)}</p>${word ? `${kn(word.kn)}<small>${sayPlain(word.kn)}, ${word.en}</small>` : "<small>No common word</small>"}</div>`;
  const cells = [...OTTAKSHARAS.map((o) => cell(o.letter, form(o.letter), o.words[0])), cell("ರ್", "ರ್ಯ", ARKAVATTU_WORDS[0])];
  return `<div class="grid ottus">${cells.join("")}</div>\n<p class="key">${SAY_KEY}</p>`;
}

// The letter charts keep the ISO 15919 spelling of the pages they are on.
const LETTER_KEY = "In the English letters, c is said ch as in church, and ś and ṣ are said sh.";

export const CHARTS: Record<string, Drawing> = {
  "kannada-alphabet-chart": { title: "Kannada alphabet", titleKn: "ಕನ್ನಡ ವರ್ಣಮಾಲೆ", key: LETTER_KEY, body: alphabet },
  "kannada-kagunita-chart": { title: "Kannada kagunita", titleKn: "ಕನ್ನಡ ಕಾಗುಣಿತ", key: LETTER_KEY, body: kagunita },
  "kannada-ottakshara-chart": { title: "Kannada ottakshara", titleKn: "ಕನ್ನಡ ಒತ್ತಕ್ಷರ", body: ottakshara },
};

const STYLE = `
@page { size: A4; margin: 0; }
* { box-sizing: border-box; margin: 0; }
body { width: 794px; height: 1122px; padding: 26px 34px 22px; display: flex; flex-direction: column; font-family: "Neha Sans", "Noto Sans", "Helvetica Neue", Arial, sans-serif; color: #1b1d2e; background: #fff; -webkit-print-color-adjust: exact; }
header { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 8px; }
h1 { font-size: 30px; line-height: 1.4; font-weight: 700; color: #3730a3; }
header p { font-size: 20px; font-weight: 600; }
main { flex: 1; min-height: 0; display: flex; flex-direction: column; }
p.key { margin-top: 10px; font-size: 11px; line-height: 1.4; color: #4b4f66; }
footer { display: flex; justify-content: space-between; margin-top: 12px; font-size: 11px; color: #4b4f66; }
small { display: block; font-size: 12px; line-height: 1.2; font-weight: 400; color: #4b4f66; }
h2 { font-size: 16px; line-height: 1.5; font-weight: 650; margin: 9px 0 5px; }
.grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; flex: 1; }
.seven { grid-template-columns: repeat(7, 1fr); flex: none; }
.ten { grid-template-columns: repeat(10, 1fr); flex: none; }
.tile { border: 1px solid #c9cbe0; border-radius: 7px; text-align: center; padding: 2px 0 5px; }
.tile span { display: block; font-size: 33px; line-height: 1.48; font-weight: 500; }
.row { display: flex; align-items: center; gap: 8px; margin-bottom: 5px; }
.row b { width: 74px; font-size: 15px; font-weight: 600; color: #3730a3; }
.ottu { border: 1px solid #c9cbe0; border-radius: 7px; text-align: center; padding: 4px 4px 6px; display: flex; flex-direction: column; justify-content: center; }
.ottus { grid-auto-rows: 1fr; }
.ottu p { font-size: 30px; line-height: 1.65; font-weight: 500; }
.ottu p span + span { margin-left: 8px; font-size: 42px; font-weight: 600; color: #3730a3; }
.ottu > span { font-size: 22px; line-height: 1.6; font-weight: 500; }
table { flex: 1; width: 100%; border-collapse: collapse; table-layout: fixed; text-align: center; }
th, td { border: 1px solid #c9cbe0; padding: 0; vertical-align: middle; }
th { background: #eef0fb; font-size: 13px; font-weight: 600; color: #3730a3; }
thead th span { font-size: 18px; line-height: 1.5; }
thead th { padding: 2px 0 4px; }
td { font-size: 17.5px; line-height: 1.3; font-weight: 500; padding-bottom: 4px; }
tbody tr:nth-child(even) td { background: #fafaff; }
`;

/** The chart as a page of its own, without its fonts: scripts/charts.ts adds them. */
export function chartHtml(file: string): string {
  const chart = CHARTS[file];
  if (!chart) throw new Error(`No chart named ${file}.`);
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>${chart.title}</title><style>${STYLE}</style></head>
<body>
<header><h1 lang="kn">${chart.titleKn}</h1><p>${chart.title}</p></header>
<main>
${chart.body()}
</main>
<footer><span>openkannada.org</span>${chart.key ? `<span class="key">${chart.key}</span>` : ""}<span>Free to print and share, CC BY 4.0</span></footer>
</body>
</html>
`;
}

/** The fonts the charts are drawn in, with the characters each one covers. */
export const CHART_FONTS = [
  { family: "Neha Sans", file: "neha-sans-kannada-wght.woff2", range: "U+0C80-0CFF, U+200C-200D, U+25CC" },
  { family: "Noto Sans", file: "noto-sans-latin-wght-normal.woff2", range: "U+0000-00FF, U+2000-206F" },
  { family: "Noto Sans", file: "noto-sans-latin-ext-wght-normal.woff2", range: "U+0100-02BA, U+0300-036F, U+1E00-1E9F" },
];

export const fontFile = (file: string) => readFileSync(new URL(`../fonts/${file}`, import.meta.url));

/** Changes when the chart's letters, layout or fonts do. */
export function chartHash(file: string): string {
  const hash = createHash("sha256").update(chartHtml(file));
  for (const font of CHART_FONTS) hash.update(fontFile(font.file));
  return hash.digest("hex").slice(0, 16);
}
