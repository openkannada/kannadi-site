// Tests for the WhatsApp guide: npm test
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { ALL_PAGES, HOMES, PAGES } from "../src/content/pages.ts";
import { SHOTS, type Shot } from "../src/content/whatsapp-shots.ts";
import { SHEET, WHATSAPP, shareLink, type Guide } from "../src/content/whatsapp.ts";
import { jsonLd } from "../src/lib/seo.ts";
import { SHEET_HASH } from "../src/lib/whatsapp-sheet.ts";

const SLUG = "type-kannada-in-whatsapp";
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url));
const ways = (guide: Guide) => guide.phones.flatMap((p) => [p.setup, ...p.ways]);
const steps = (guide: Guide) => [...ways(guide), guide.send].flatMap((w) => w.steps);

test("each phone has its keyboard to add and 3 ways to write: English letters, Kannada letters and speech", () => {
  for (const guide of Object.values(WHATSAPP)) {
    assert.deepEqual(guide.phones.map((p) => p.id), ["android", "iphone"]);
    for (const p of guide.phones) assert.deepEqual([p.setup, ...p.ways].map((w) => w.id), ["setup", "english", "letters", "speak"].map((w) => `${p.id}-${w}`));
  }
});

test("every step has a picture, and every picture is a file of the stated size with its ring inside it", () => {
  for (const step of steps(WHATSAPP.en)) assert.ok(step.shot || step.chat, step.text);
  const used = new Set(steps(WHATSAPP.en).flatMap((s) => (s.shot ? [s.shot] : [])));
  assert.deepEqual([...used].sort(), Object.keys(SHOTS).sort(), "no picture goes unused");
  assert.deepEqual(readdirSync(new URL("../src/assets/whatsapp/", import.meta.url)).sort(), Object.keys(SHOTS).map((n) => `${n}.webp`).sort());
  for (const [name, shot] of Object.entries(SHOTS) as [string, Shot][]) {
    const file = read(`src/assets/whatsapp/${name}.webp`);
    // A lossy WebP file holds its 14-bit width and height at bytes 26 and 28.
    assert.equal(file.toString("latin1", 12, 16), "VP8 ", name);
    assert.deepEqual([file.readUInt16LE(26) & 0x3fff, file.readUInt16LE(28) & 0x3fff], [shot.width, shot.height], name);
    if (!shot.ring) continue;
    const [x, y, w, h] = shot.ring;
    assert.ok(x >= 0 && y >= 0 && x + w <= shot.width && y + h <= shot.height, `${name}: the ring leaves the picture`);
  }
});

test("the Kannada guide shows the same pictures in the same order, and waits for a native reader", () => {
  const shape = (guide: Guide) => [...ways(guide), guide.send].map((w) => [w.id, w.steps.map((s) => [s.shot, s.chat])]);
  assert.deepEqual(shape(WHATSAPP.kn), shape(WHATSAPP.en));
  assert.equal(ALL_PAGES.find((p) => p.slug === `kn/${SLUG}`)?.needsReview, true);
  assert.equal(PAGES.find((p) => p.slug === SLUG)?.twin, undefined, "no link to the draft");
});

test("the iPhone's speaking way sends a voice message, since iPhone dictation has no Kannada", () => {
  const speak = WHATSAPP.en.phones[1]!.ways[2]!;
  assert.match(speak.lead!, /can't write down spoken Kannada/);
  assert.deepEqual(speak.steps.map((s) => s.chat?.ring), ["mic"]);
});

test("the share button opens WhatsApp with the page's address", () => {
  const url = new URL(shareLink(WHATSAPP.en, `https://openkannada.org/${SLUG}/`));
  assert.equal(url.origin, "https://wa.me");
  assert.ok(url.searchParams.get("text")!.endsWith(` https://openkannada.org/${SLUG}/`));
});

test("the structured data lists every step on the page", () => {
  const page = PAGES.find((p) => p.slug === SLUG)!;
  const howto = (jsonLd(page, new URL("https://example.org/"), HOMES.en)["@graph"] as Record<string, any>[]).find((n) => n["@type"] === "HowTo")!;
  assert.equal(howto["step"].length, 8);
  assert.equal(howto["step"].flatMap((s: any) => s.itemListElement).length, ways(WHATSAPP.en).flatMap((w) => w.steps).length);
});

test("the home, typing and keyboard pages link to the guide", () => {
  for (const slug of ["kannada-typing", "kannada-keyboard"]) assert.ok(PAGES.find((p) => p.slug === slug)!.faq.some((f) => f.a.includes(`href="/${SLUG}/"`)), slug);
  assert.match(read("src/layouts/HomePage.astro").toString(), new RegExp(`to\\("${SLUG}"\\)`));
});

test("the printed sheet is up to date with the guide", () => {
  assert.equal(JSON.parse(read("data/whatsapp-sheet.json").toString()).hash, SHEET_HASH, "run node scripts/whatsapp-sheet.ts");
  assert.equal(read(`public${SHEET}`).toString("latin1", 0, 5), "%PDF-");
});
