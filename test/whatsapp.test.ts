// Tests for the WhatsApp guide: npm test
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { ALL_PAGES, HOMES, PAGES } from "../src/content/pages.ts";
import { SHOTS, type Shot } from "../src/content/whatsapp-shots.ts";
import { SHEET, WHATSAPP, shareLink, type Guide } from "../src/content/whatsapp.ts";
import { jsonLd } from "../src/lib/seo.ts";
import { SHEET_HASH, SHEET_HTML } from "../src/lib/whatsapp-sheet.ts";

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

test("each step is 1 action, and a layout that may be chosen already is not tapped off", () => {
  const first = /^(?:<b>[^<]+<\/b> needs a tick|The 2 with the blue ring need a tick|If the word)/;
  for (const { text } of steps(WHATSAPP.en)) {
    if (!first.test(text)) assert.ok((text.match(/\b(?:Open|Tap|Type|Press|Find|Let go)\b/g) ?? []).length <= 1, text);
    if (/\btick\b/.test(text) && !/blue tick/.test(text)) assert.match(text, /needs? a tick\. Tap (?:it if it has none|one only if its tick is missing)\./);
  }
});

test("each keyboard is added before the message box is tapped to use it", () => {
  for (const { setup } of WHATSAPP.en.phones) assert.deepEqual(setup.steps.slice(-2).map((s) => s.chat), [{}, { ring: "box" }], setup.id);
});

test("the help for a missing gear and another keyboard is at the gear's step, on the page and the sheet", () => {
  for (const guide of Object.values(WHATSAPP)) {
    const gear = guide.phones[0]!.setup.steps.find((s) => s.shot === "android-gear")!;
    assert.equal(gear.help?.length, 2);
    assert.match(gear.help[1]!, /play\.google\.com\/store\/apps\/details\?id=com\.google\.android\.inputmethod\.latin/);
  }
  for (const note of WHATSAPP.en.phones[0]!.setup.steps.flatMap((s) => s.help ?? [])) assert.ok(SHEET_HTML.includes(note));
});

test("the ways to write are named as a choice that ends at Send it, on the page and the sheet", () => {
  for (const guide of Object.values(WHATSAPP)) for (const phone of guide.phones) assert.ok(phone.choose(guide.send.title).includes(guide.send.title));
  assert.match(read("src/components/WhatsAppGuide.astro").toString(), /way === phone\.setup && [^\n]*phone\.choose/);
  for (const phone of WHATSAPP.en.phones) assert.equal(SHEET_HTML.split(phone.choose(WHATSAPP.en.send.title)).length, 2, phone.id);
});

test("the Kannada guide shows the same pictures in the same order, and waits for a native reader", () => {
  const shape = (guide: Guide) => [...ways(guide), guide.send].map((w) => [w.id, w.steps.map((s) => [s.shot, s.chat, s.help?.length])]);
  assert.deepEqual(shape(WHATSAPP.kn), shape(WHATSAPP.en));
  assert.equal(ALL_PAGES.find((p) => p.slug === `kn/${SLUG}`)?.needsReview, true);
  assert.equal(PAGES.find((p) => p.slug === SLUG)?.twin, undefined, "no link to the draft");
});

test("only typing leads to Send it on an iPhone, since its voice message sends itself", () => {
  assert.match(WHATSAPP.en.phones[1]!.choose("Send it"), /If you type, go to Send it/);
  assert.match(WHATSAPP.kn.phones[1]!.choose("ಕಳುಹಿಸಿ"), /ಟೈಪ್ ಮಾಡಿದರೆ/);
  for (const guide of Object.values(WHATSAPP)) assert.doesNotMatch(guide.phones[0]!.choose("x"), /If you type|ಟೈಪ್ ಮಾಡಿದರೆ/);
});

test("the iPhone's speaking way sends a voice message, since iPhone dictation has no Kannada", () => {
  const speak = WHATSAPP.en.phones[1]!.ways[2]!;
  assert.match(speak.lead!, /can't write down spoken Kannada/);
  assert.equal(speak.steps[0]!.chat?.ring, "mic");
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
