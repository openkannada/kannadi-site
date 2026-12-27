// Tests for the icon set, the illustrations' placement and the layout rules: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { PAGES } from "../src/content/pages.ts";
import { ICONS } from "../src/icons/icons.ts";
import { TILE_LETTERS, illustrationFor, tileLayout } from "../src/lib/illustrations.ts";
import { MAX_CLS, PHONES, SHEET_TOP_MAX, SHEETS_MAX, TILE_MARGIN, WIDTHS, frameDrift, isClipped, layoutProblems, menuProblems, misaligned, phoneProblems, printProblems, tileProblems } from "../src/lib/layout.ts";
import { watchInView } from "../src/lib/inview.ts";
import { iconsPage } from "../scripts/icons.ts";

/** Every point an SVG path reaches (end points and control points), in absolute coordinates. */
function pathPoints(d) {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  const sizes = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };
  const points = [];
  let x = 0, y = 0, startX = 0, startY = 0, cmd = "";
  for (let i = 0; i < tokens.length; ) {
    if (/[a-zA-Z]/.test(tokens[i])) cmd = tokens[i++];
    const lower = cmd.toLowerCase();
    if (lower === "z") { x = startX; y = startY; continue; }
    const n = tokens.slice(i, i + sizes[lower]).map(Number);
    i += sizes[lower];
    const rel = cmd === lower;
    const ox = rel ? x : 0, oy = rel ? y : 0;
    if (lower === "h") x = ox + n[0];
    else if (lower === "v") y = oy + n[0];
    else if (lower === "a") { x = ox + n[5]; y = oy + n[6]; }
    else {
      for (let k = 0; k < n.length - 2; k += 2) points.push([ox + n[k], oy + n[k + 1]]);
      x = ox + n[n.length - 2]; y = oy + n[n.length - 1];
    }
    points.push([x, y]);
    if (lower === "m") { startX = x; startY = y; cmd = rel ? "l" : "L"; }
  }
  return points;
}

test("every icon is drawn inside the 24 by 24 grid, from 2 to 22, and says what it is for", () => {
  for (const [name, icon] of Object.entries(ICONS)) {
    assert.ok(icon.use.length > 2, name);
    for (const [x, y] of [icon.d, icon.fill ?? ""].flatMap(pathPoints)) {
      assert.ok(x >= 2 && x <= 22 && y >= 2 && y <= 22, `${name}: (${x}, ${y}) is outside 2 to 22`);
    }
  }
});

test("design/icons.html shows every icon and is up to date", () => {
  assert.equal(readFileSync(new URL("../design/icons.html", import.meta.url), "utf8"), iconsPage(), "run npm run icons");
});

test("tool and project pages get the illustration of their tool, and reference pages the letters", () => {
  const by = (slug) => illustrationFor(PAGES.find((p) => p.slug === slug));
  assert.deepEqual(by("editor"), { name: "convert", from: "PÀ£ÀßqÀ", to: "ಕನ್ನಡ" });
  assert.equal(by(""), null, "the home page shows each tool's own illustration instead");
  assert.deepEqual(by("dictionary"), { name: "dictionary" });
  assert.deepEqual(by("ai-benchmark"), { name: "benchmark" });
  assert.deepEqual(by("fonts"), { name: "font" });
  assert.deepEqual(by("nudi-to-unicode"), { name: "convert", from: "PÀ£ÀßqÀ", to: "ಕನ್ನಡ" });
  // Each converter shows its own direction and encoding.
  assert.deepEqual(by("unicode-to-nudi"), { name: "convert", from: "ಕನ್ನಡ", to: "PÀ£ÀßqÀ" });
  assert.equal(by("baraha-to-unicode").from, "¸ÀPÁðj");
  assert.deepEqual(by("english-to-kannada-typing"), { name: "typing" });
  assert.deepEqual(by("kagunita"), { name: "letters" });
  assert.equal(by("about"), null);
});

test("tiles of single letters stand in 1 row, and tiles of words in 2 rows of wider tiles", () => {
  for (const letters of [TILE_LETTERS, ["ಕ್ಕ", "ತ್ತ", "ನ್ನ", "ಲ್ಲ"], ["೧", "೨", "೩", "೪"]]) assert.deepEqual(tileLayout(letters).map((t) => [t.y, t.width, t.words]), Array(4).fill([74, 56, false]));
  assert.deepEqual(tileLayout(["ದೂರ", "ಎಡ", "ಬಲ", "ಮೇಲೆ"]).map((t) => [t.x, t.y, t.width, t.words]), [[36, 54, 120, true], [164, 54, 120, true], [36, 124, 120, true], [164, 124, 120, true]]);
});

test("a word on a tile keeps a margin on every side", () => {
  const tile = (ink: object) => tileProblems([{ text: "ಕಪ್ಪು", ink: { left: 10, top: 10, right: 110, bottom: 52, ...ink }, width: 120, height: 62 }]);
  assert.deepEqual(tile({}), []);
  assert.deepEqual(tile({ left: TILE_MARGIN, top: TILE_MARGIN, right: 120 - TILE_MARGIN, bottom: 62 - TILE_MARGIN }), []);
  for (const [edge, at] of Object.entries({ left: 2, top: 2, right: 118, bottom: 60 })) assert.deepEqual(tile({ [edge]: at }), [`"ಕಪ್ಪು" is 2.0 from the ${edge} of its tile, under 3`]);
});

test("a page breaks when it scrolls sideways, shifts, or clips Kannada", () => {
  assert.deepEqual(WIDTHS, [360, 390, 768, 1024, 1440, 1920]);
  assert.deepEqual(layoutProblems({ scrollWidth: 390, innerWidth: 390, cls: 0, clippedKannada: [] }), []);
  assert.deepEqual(layoutProblems({ scrollWidth: 402, innerWidth: 390, cls: MAX_CLS + 0.01, clippedKannada: ["ಕನ್ನಡ"] }), [
    "scrolls sideways by 12px",
    "layout shift 0.060",
    "clipped Kannada: ಕನ್ನಡ",
  ]);
});

test("Kannada counts as clipped only when an ancestor that hides overflow cuts it", () => {
  const box = { left: 0, top: 0, right: 100, bottom: 40 };
  const clip = (b, x = true, y = true) => ({ box: b, x, y });
  assert.equal(isClipped({ left: 10, top: 5, right: 90, bottom: 35 }, [clip(box)]), false);
  assert.equal(isClipped({ left: 10, top: 5, right: 90, bottom: 48 }, [clip(box)]), true, "cut at the bottom");
  assert.equal(isClipped({ left: 10, top: 5, right: 130, bottom: 35 }, [clip(box)]), true, "cut on the right");
  assert.equal(isClipped({ left: 10, top: 5, right: 130, bottom: 35 }, [clip(box, false, true)]), false, "only y is hidden");
  assert.equal(isClipped({ left: 10, top: 5, right: 100.8, bottom: 35 }, [clip(box)]), false, "within 1px");
  assert.equal(isClipped({ left: 10, top: 5, right: 90, bottom: 35 }, [clip({ left: 0, top: 0, right: 1, bottom: 1 })]), false, "visually hidden text");
});

test("an illustration drifts when any part ends away from its rest frame", () => {
  assert.deepEqual(frameDrift(["a|1", "b|1"], ["a|1", "b|1"]), []);
  assert.deepEqual(frameDrift(["a|1", "b|0.45"], ["a|1", "b|0.18"]), ["b|0.18"]);
  assert.deepEqual(frameDrift(["t|1|none|none"], ["t|1|matrix(1, 0, 0, 1, 0, 0)|blur(0px)"]), [], "an identity transform and a zero blur look like none");
  assert.deepEqual(frameDrift(["t|1|none"], ["t|1|matrix(1, 0, 0, 1, 0, -6)"]), ["t|1|matrix(1, 0, 0, 1, 0, -6)"]);
  assert.deepEqual(frameDrift(["t|0|1|none"], ["t|0|1|matrix(1, 0, 0, 1, 14, 0)"]), [], "a hidden part may end anywhere");
});

test("illustrations start once each, in view, and show at once where they cannot be watched", () => {
  const classes = (list = []) => ({ list, add(c) { if (!list.includes(c)) list.push(c); }, remove(c) { const i = list.indexOf(c); if (i >= 0) list.splice(i, 1); }, contains: (c) => list.includes(c) });
  const fakeDoc = (n) => {
    const items = Array.from({ length: n }, () => ({ classList: classes() }));
    return { documentElement: { classList: classes(["illo-wait"]) }, querySelectorAll: () => items, items };
  };
  const saved = globalThis.IntersectionObserver;
  try {
    delete globalThis.IntersectionObserver;
    const plain = fakeDoc(1);
    watchInView(plain);
    assert.equal(plain.documentElement.classList.contains("illo-wait"), false, "no observer: nothing stays hidden");

    let callback;
    const unobserved = [];
    globalThis.IntersectionObserver = class {
      constructor(cb) { callback = cb; }
      observe() {}
      unobserve(t) { unobserved.push(t); }
    };
    const doc = fakeDoc(2);
    watchInView(doc);
    assert.equal(doc.documentElement.classList.contains("illo-ready"), true);
    callback([{ isIntersecting: false, target: doc.items[0] }, { isIntersecting: true, target: doc.items[1] }]);
    assert.deepEqual(doc.items.map((i) => i.classList.contains("is-in")), [false, true]);
    assert.deepEqual(unobserved, [doc.items[1]], "each starts once");
  } finally {
    globalThis.IntersectionObserver = saved;
  }
});

test("cards side by side line up part by part, and a wider card or a lone card is left alone", () => {
  const card = (top, width, parts, height = 100) => ({ top, bottom: top + height, width, parts });
  assert.deepEqual(misaligned([card(0, 300, { value: 20, label: 60 }), card(0, 300, { value: 20, label: 60 }), card(0.5, 300, { value: 21, label: 60 }, 99.5)]), []);
  assert.deepEqual(misaligned([card(0, 300, { value: 20 }), card(0, 300, { value: 44 })]), ["value sits 24px apart across 2 cards"]);
  assert.deepEqual(misaligned([card(0, 300, { value: 20 }), card(200, 300, { value: 300 })]), [], "cards on different rows");
  assert.deepEqual(misaligned([card(0, 300, { name: 20 }), card(0, 620, { name: 90 })]), [], "a card twice as wide has its own layout");
  assert.deepEqual(misaligned([card(0, 300, { name: 20, extra: 80 }), card(0, 300, { name: 20 })]), [], "a part only 1 card has");
  assert.deepEqual(misaligned([card(0, 300, { name: 60 }), card(20, 300, { name: 100 })]), ["card tops sit 20px apart across 2 cards", "card bottoms sit 20px apart across 2 cards", "name sits 40px apart across 2 cards"], "centered cards still form 1 row");
  assert.deepEqual(misaligned([card(0, 180, {}), card(0, 300, { name: 80 }), card(0, 300, { name: 20 })]), ["name sits 60px apart across 2 cards"], "a narrow card does not hide the others");
  assert.deepEqual(misaligned([card(0, 300, {}), card(0, 300, {}, 80)]), ["card bottoms sit 20px apart across 2 cards"], "equal heights");
});

test("on a phone the writing area starts high, the toolbar is in reach, and the paste box and converter boxes show on the first screen", () => {
  assert.deepEqual(PHONES.map(([w]) => w), [360, 390, 430]);
  const h = 664;
  assert.deepEqual(phoneProblems({ height: h, sheetTop: 190, toolbar: { top: 600, bottom: 650 } }), []);
  assert.deepEqual(phoneProblems({ height: h, pasteBottom: 600 }), []);
  const bad = phoneProblems({ height: h, sheetTop: h * SHEET_TOP_MAX + 10, toolbar: { top: 700, bottom: 750 }, pasteBottom: 700 });
  assert.equal(bad.length, 3);
  assert.match(bad[0]!, /writing area starts at 276px/);
  assert.match(bad[1]!, /toolbar sits at 700 to 750px/);
  assert.match(bad[2]!, /paste box ends at 700px/);
  assert.deepEqual(phoneProblems({ height: h }), [], "a page with neither has nothing to check");
  assert.deepEqual(phoneProblems({ height: h, expects: { sheet: true, paste: true, boxes: true } }), ["has no editor sheet to measure", "has no paste box to measure", "has no converter boxes to measure"], "a renamed element fails rather than passing unmeasured");
  assert.deepEqual(phoneProblems({ height: h, boxes: { inputBottom: 450, resultTop: 600 } }), [], "both converter boxes start on the first screen");
  assert.deepEqual(phoneProblems({ height: h, boxes: { inputBottom: 700, resultTop: 900 } }), ["the input box ends at 700px, below the first screen", "the result box starts at 900px, below the first screen"]);
});

test("a page of words is reported when it takes too many sheets or a table leaves its column", () => {
  assert.deepEqual(printProblems({ text: 900, sheets: SHEETS_MAX, wide: [] }), []);
  assert.equal(printProblems({ text: 900, sheets: SHEETS_MAX + 1, wide: ["No. Digits"] }).length, 2);
});

test("a page that prints blank is reported, whatever is on it", () => {
  assert.deepEqual(printProblems({ text: 0, sheets: 0, wide: ["English"] }), ["prints no text"], "a hidden table is not a wide one");
});

test("a header menu must end in the window, scroll by itself, and leave the page behind it still", () => {
  const good = { bottom: 590, height: 600, overflowY: "auto", overscroll: "contain" };
  assert.deepEqual(menuProblems(good), []);
  assert.match(menuProblems({ ...good, bottom: 667 })[0]!, /ends at 667px/);
  assert.match(menuProblems({ ...good, overflowY: "hidden" })[0]!, /does not scroll/);
  assert.match(menuProblems({ ...good, overscroll: "auto" })[0]!, /page behind it/);
});
