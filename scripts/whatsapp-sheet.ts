// Prints the WhatsApp guide's A4 sheet into public/print and records what it was printed from in
// data/whatsapp-sheet.json: node scripts/whatsapp-sheet.ts. Run it after changing the guide's English words or its pictures.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import puppeteer from "puppeteer-core";

import { SHEET } from "../src/content/whatsapp.ts";
import { SHEET_HASH, SHEET_HTML } from "../src/lib/whatsapp-sheet.ts";
import { chrome } from "./browser.ts";

const root = resolve(import.meta.dirname, "..");
const out = join(root, "public", SHEET);
mkdirSync(dirname(out), { recursive: true });
const browser = await puppeteer.launch({ executablePath: chrome(), headless: true });
try {
  const tab = await browser.newPage();
  await tab.setContent(SHEET_HTML);
  await tab.evaluate(() => document.fonts.ready.then(() => undefined));
  const over = await tab.evaluate(() => [...document.querySelectorAll("main")].map((m) => Math.round(m.lastElementChild!.getBoundingClientRect().bottom - m.getBoundingClientRect().bottom + parseFloat(getComputedStyle(m).paddingBottom))));
  if (over.some((px) => px > 0)) throw new Error(`The sheet runs into its bottom margin by ${over.join(" and ")} px.`);
  await tab.pdf({ path: out, format: "A4", printBackground: true, preferCSSPageSize: true });
  console.log(`public${SHEET}`);
} finally {
  await browser.close();
}
writeFileSync(join(root, "data", "whatsapp-sheet.json"), `${JSON.stringify({ hash: SHEET_HASH }, null, 2)}\n`);
