// Draws the printable charts into public/charts, each as a PNG, a small WebP for the page and an A4 PDF, and records their hashes in
// data/charts.json: node scripts/charts.ts. Charts that have not changed are left alone. Run it after changing the letters, the chart layout or Neha Sans.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import puppeteer from "puppeteer-core";
import sharp from "sharp";

import { CHART_SIZE, PREVIEW_WIDTH } from "../src/content/charts.ts";
import { CHART_FONTS, chartHash, chartHtml, CHARTS, fontFile } from "../src/lib/charts.ts";
import { chrome } from "./browser.ts";

const root = resolve(import.meta.dirname, "..");
const out = join(root, "public", "charts");
mkdirSync(out, { recursive: true });

const faces = CHART_FONTS.map((f) => `@font-face { font-family: "${f.family}"; font-weight: 100 900; src: url(data:font/woff2;base64,${fontFile(f.file).toString("base64")}) format("woff2"); unicode-range: ${f.range}; }`).join("\n");

const browser = await puppeteer.launch({ executablePath: chrome(), headless: true });
const record = join(root, "data", "charts.json");
const drawn: Record<string, string> = existsSync(record) ? JSON.parse(readFileSync(record, "utf8")) : {};
const hashes: Record<string, string> = {};
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 2 });
  for (const file of Object.keys(CHARTS)) {
    hashes[file] = chartHash(file);
    if (drawn[file] === hashes[file] && [".png", ".pdf", "-preview.webp"].every((end) => existsSync(join(out, file + end)))) continue;
    await page.setContent(chartHtml(file).replace("<style>", `<style>${faces}`));
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const over = await page.evaluate(() => [document.documentElement, document.querySelector("main")!].flatMap((e) => [e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth]));
    if (over.some((px) => px > 0)) throw new Error(`${file} runs off the page or over its footer, by ${over.join(", ")} px.`);
    const shot = await page.screenshot({ type: "png" });
    const png = await sharp(shot).png({ palette: true, colours: 32, effort: 10 }).toFile(join(out, `${file}.png`));
    if (png.width !== CHART_SIZE.width || png.height !== CHART_SIZE.height) throw new Error(`${file}.png is ${png.width}x${png.height}.`);
    await sharp(shot).resize({ width: PREVIEW_WIDTH }).webp({ quality: 45, effort: 6, smartSubsample: true }).toFile(join(out, `${file}-preview.webp`));
    await page.pdf({ path: join(out, `${file}.pdf`), format: "A4", printBackground: true, preferCSSPageSize: true });
    console.log(`public/charts/${file}.png, .pdf`);
  }
} finally {
  await browser.close();
}
writeFileSync(record, `${JSON.stringify(hashes, null, 2)}\n`);
