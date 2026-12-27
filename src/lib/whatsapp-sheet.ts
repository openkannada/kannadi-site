// The printable A4 sheet of the WhatsApp guide, 1 side for each phone. scripts/whatsapp-sheet.ts prints it.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { ALL_PAGES } from "../content/pages.ts";
import { LIVE, pagePath } from "../content/site.ts";
import { SHOTS, type Shot, type ShotName } from "../content/whatsapp-shots.ts";
import { WHATSAPP, type Phone, type Step } from "../content/whatsapp.ts";

const root = resolve(import.meta.dirname, "../..");
const data = (path: string, type: string) => `data:${type};base64,${readFileSync(join(root, path)).toString("base64")}`;
const guide = WHATSAPP.en;
const page = ALL_PAGES.find((p) => p.slug === "type-kannada-in-whatsapp")!;

function picture(name: ShotName): string {
  const shot: Shot = SHOTS[name];
  const rect = (kind: string) => (shot.ring ? `<rect class="${kind}" x="${shot.ring[0]}" y="${shot.ring[1]}" width="${shot.ring[2]}" height="${shot.ring[3]}" rx="24"/>` : "");
  return `<div class="screen"><img src="${data(`src/assets/whatsapp/${name}.webp`, "image/webp")}" alt=""><svg viewBox="0 0 ${shot.width} ${shot.height}">${rect("halo")}${rect("ring")}</svg></div>`;
}

const step = (s: Step, i: number, pictured: boolean): string =>
  `<li><p><b class="n">${i + 1}</b><span>${s.text}</span></p>${pictured && s.shot ? picture(s.shot) : ""}</li>`;

function side(phone: Phone): string {
  const help = phone.setup.steps.flatMap((s) => s.help ?? []).map((note) => `<p>${note}</p>`).join("");
  const ways = phone.ways
    .map((way) => `<section><h2>${way.title}</h2>${way.lead ? `<p class="lead">${way.lead}</p>` : ""}<ol>${way.steps.map((s, i) => step(s, i, i === way.steps.length - 1)).join("")}</ol></section>`)
    .join("");
  return `<main><h1>${page.h1}: ${phone.name}</h1>
<h2>${phone.setup.title}</h2><ol class="setup">${phone.setup.steps.map((s, i, all) => step(s, i, all.findIndex((t) => t.shot === s.shot) === i)).join("")}${help ? `<li class="help">${help}</li>` : ""}</ol>
<p class="choose">${phone.choose(guide.send.title)}</p>
<div class="ways">${ways}</div>
<footer><span><strong>${guide.send.title}.</strong> ${guide.send.steps[0]!.text}</span><b>${LIVE.host}${pagePath(page.slug)}</b></footer></main>`;
}

export const SHEET_HTML = `<!doctype html><html lang="en"><meta charset="utf-8"><title>${page.h1}</title><style>
@font-face { font-family: Sheet; font-weight: 100 900; src: url(${data("src/fonts/neha-sans-kannada-wght.woff2", "font/woff2")}); unicode-range: U+0C80-0CFF, U+200C-200D; }
@font-face { font-family: Sheet; font-weight: 100 900; src: url(${data("src/fonts/noto-sans-latin-wght-normal.woff2", "font/woff2")}); }
@page { size: A4; margin: 0; }
* { box-sizing: border-box; margin: 0; }
body { font: 11pt/1.3 Sheet; color: #16162a; }
main { display: flex; flex-direction: column; width: 210mm; height: 297mm; padding: 9mm 11mm; break-after: page; }
main:last-child { break-after: auto; }
h1 { font-size: 19pt; line-height: 1.2; }
h2 { margin: 3mm 0 1.5mm; font-size: 14pt; line-height: 1.25; }
ol { padding: 0; list-style: none; }
.setup { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 3mm 4mm; }
li p { display: flex; gap: 2mm; margin-bottom: 1.5mm; }
.n { display: grid; flex: none; place-items: center; width: 6mm; height: 6mm; border-radius: 50%; background: #3f35b5; color: white; font-size: 10pt; line-height: 1; }
.setup li p { display: block; }
.setup .n { display: inline-grid; margin-right: 1.5mm; vertical-align: -1mm; }
kbd { font: inherit; font-weight: 650; }
.help { grid-column: 3 / -1; }
.choose { margin-top: 3mm; font-weight: 650; }
a { color: inherit; text-decoration: none; }
.lead { margin-bottom: 2mm; color: #45455c; }
.ways { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5mm; }
.screen { position: relative; overflow: hidden; border: 0.3mm solid #c9c9d8; border-radius: 2mm; }
.screen img { display: block; width: 100%; }
.screen svg { position: absolute; inset: 0; width: 100%; height: 100%; }
rect { fill: none; stroke: #3f35b5; stroke-width: 11; }
.halo { stroke: white; stroke-width: 21; }
footer { display: flex; justify-content: space-between; gap: 6mm; margin-top: auto; padding-top: 3mm; border-top: 0.3mm solid #c9c9d8; }
footer b { white-space: nowrap; }
</style>${guide.phones.map(side).join("")}</html>`;

/** Changes when the words, the pictures, the fonts or the layout of the sheet do. */
export const SHEET_HASH = createHash("sha256").update(SHEET_HTML).digest("hex");
