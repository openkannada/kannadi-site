// Spell check: marks for words the speller does not know, their fixes, the words a person adds, the off switch, and
// an editor that works as before when the speller does not load.
import { expect, type Page } from "@playwright/test";

import { docText, focusDoc, isPhone, openEditor, openMenu, test } from "./editor.ts";

/** ಕನನಡ and ಮರಗಳಲ್ಲೀ are misspelled; the speller's first suggestion for ಕನನಡ is ಕನ್ನಡ. */
const TEXT = "ಇದು ಕನನಡ ಭಾಷೆ. ಮರಗಳಲ್ಲೀ ಹಕ್ಕಿಗಳು ಇವೆ. ";

const spellReady = (page: Page) => expect(page.locator(".editor")).toHaveAttribute("data-spell", "ready", { timeout: 20_000 });

/** The words marked for spelling, in the problems list. */
const marked = (page: Page) => page.evaluate(() => [...document.querySelectorAll("#problem-list .issue-spelling .issue-sample")].map((s) => s.textContent));

const reload = async (page: Page) => {
  await page.reload();
  await page.waitForFunction(() => document.documentElement.classList.contains("ready"));
};

/** Opens the fix card of the first marked word through the problems list, as on phones and desktops alike. */
async function openFirstMark(page: Page): Promise<void> {
  await openMenu(page, "problems-panel");
  await page.locator("#problem-list .issue-spelling").first().click();
  await expect(page.locator("#popover")).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await openEditor(page);
  await focusDoc(page);
});

test("a misspelled word gets a spelling mark, and a correct one does not", async ({ page }) => {
  await page.keyboard.insertText(TEXT);
  await spellReady(page);
  await expect.poll(() => marked(page)).toEqual(["ಕನನಡ", "ಮರಗಳಲ್ಲೀ"]);
  await expect(page.locator("#problem-count")).toHaveText("2");
  await expect(page.locator("#problems")).toHaveAttribute("data-kind", "spelling");
});

test("picking a suggestion replaces the word", async ({ page }) => {
  await page.keyboard.insertText(TEXT);
  await spellReady(page);
  await expect.poll(() => marked(page)).toHaveLength(2);
  await openFirstMark(page);
  const words = page.locator("#popover .pop-words button");
  await expect(words.first()).toHaveText("ಕನ್ನಡ");
  expect(await words.count()).toBeLessThanOrEqual(5);
  await expect(page.locator("#popover")).toContainText("Add to dictionary");
  await expect(page.locator("#popover")).toContainText("Ignore");
  await (isPhone(page) ? words.first().tap() : words.first().click());
  await expect.poll(() => docText(page)).toBe(TEXT.replace("ಕನನಡ", "ಕನ್ನಡ"));
  await expect.poll(() => marked(page)).toEqual(["ಮರಗಳಲ್ಲೀ"]);
});

test("F8 opens a misspelled word's fixes with the first spelling focused", async ({ page }) => {
  test.skip(isPhone(page), "F8 is a desktop key; phones tap the mark.");
  await page.keyboard.insertText(TEXT);
  await spellReady(page);
  await expect.poll(() => marked(page)).toHaveLength(2);
  await page.keyboard.press("F8");
  await expect(page.locator("#popover .pop-words button").first()).toBeFocused();
  await expect(page.locator("#popover .pop-sample")).toHaveText("ಕನನಡ");
});

test("a word added to the dictionary stays unmarked after a reload", async ({ page }) => {
  await page.keyboard.insertText(TEXT);
  await spellReady(page);
  await expect.poll(() => marked(page)).toHaveLength(2);
  await openFirstMark(page);
  await page.locator("#popover").getByRole("button", { name: "Add to dictionary" }).click();
  await expect.poll(() => marked(page)).toEqual(["ಮರಗಳಲ್ಲೀ"]);
  await expect(page.locator("#saved")).toHaveText("Saved on this device");
  await reload(page);
  await spellReady(page);
  // The other word is marked again, so the check ran; the added one is not.
  await expect.poll(() => marked(page)).toEqual(["ಮರಗಳಲ್ಲೀ"]);
  expect(await page.evaluate(() => localStorage.getItem("kannadi.spell.words.v1"))).toBe(JSON.stringify(["ಕನನಡ"]));
});

test("the menu turns spell check off, and the choice is remembered", async ({ page }) => {
  await page.keyboard.insertText(TEXT);
  await spellReady(page);
  await expect.poll(() => marked(page)).toHaveLength(2);
  await openMenu(page, "tools-menu");
  const toggle = page.locator("#spell-check");
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await expect.poll(() => marked(page)).toEqual([]);
  await expect(page.locator("#problems")).toBeHidden();
  await expect(page.locator("#saved")).toHaveText("Saved on this device");
  await reload(page);
  await expect(page.locator("#spell-check")).not.toBeChecked();
  await expect(page.locator(".editor")).toHaveAttribute("data-spell", "off");
  expect(await marked(page)).toEqual([]);
  expect(await page.evaluate(() => performance.getEntriesByType("resource").some((r) => r.name.includes("spell-worker"))), "off from the start, the speller never loads").toBe(false);
  await openMenu(page, "tools-menu");
  await page.locator("#spell-check").click();
  await spellReady(page);
  await expect.poll(() => marked(page)).toHaveLength(2);
});

test("an editor whose speller does not load works as before, and says nothing", async ({ page, context }) => {
  await context.route(/\.kspell\.[\w-]+\.gz$/, (route) => route.abort());
  await reload(page);
  await focusDoc(page);
  await page.keyboard.insertText(TEXT);
  await expect(page.locator(".editor")).toHaveAttribute("data-spell", "failed", { timeout: 20_000 });
  await expect(page.locator("#toast")).toBeHidden();
  expect(await marked(page)).toEqual([]);
  // The other checks still mark what they find, and typing goes on.
  await page.keyboard.insertText("ನೈರೃತ್ಯ");
  await expect(page.locator("#problem-count")).toHaveText("1");
  await expect.poll(() => docText(page)).toBe(`${TEXT}ನೈರೃತ್ಯ`);
  await expect(page.locator("#saved")).toHaveText("Saved on this device");
});

/** About 40,000 characters in short paragraphs, with 2 misspelled words in every sentence pair. */
const LONG = `${TEXT.repeat(5).trim()}\n`.repeat(210);

/** The text offsets of the spelling marks drawn now, with how many of them are on the screen. */
const drawn = (page: Page) =>
  page.evaluate(() => {
    const ranges = [...(CSS.highlights.get("spelling") ?? [])] as Range[];
    const onScreen = ranges.filter((r) => {
      const box = r.getBoundingClientRect();
      return box.bottom > 0 && box.top < innerHeight;
    }).length;
    return { count: ranges.length, onScreen };
  });

const frame = (page: Page) => page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0))));

/** Fills the document with LONG and waits for the speller to mark it all. */
async function longMarked(page: Page): Promise<void> {
  await page.keyboard.insertText(LONG);
  await spellReady(page);
  await expect.poll(() => page.evaluate(() => Number(document.getElementById("problem-count")!.textContent!.replace(/\D/g, ""))), { timeout: 30_000 }).toBeGreaterThan(400);
}

test("in a long document, the spelling marks on the screen are drawn, wherever it is scrolled to", async ({ page }) => {
  test.setTimeout(120_000);
  await longMarked(page);
  await frame(page);
  let now = await drawn(page);
  expect(now.count, "a few hundred marks at most, not all of them").toBeLessThanOrEqual(200);
  expect(now.onScreen).toBeGreaterThan(0);
  for (const y of [0, 0.5]) {
    await page.evaluate((y) => scrollTo(0, y * document.documentElement.scrollHeight), y);
    await expect.poll(async () => (now = await drawn(page)).onScreen).toBeGreaterThan(4);
    expect(now.count).toBeLessThanOrEqual(200);
  }
});

test("typing in a long document full of spelling marks stays quick in WebKit", async ({ page, browserName }) => {
  test.skip(browserName !== "webkit", "Only WebKit slowed down with many marks; Chromium and Firefox take their own time on a long document.");
  test.setTimeout(120_000);
  await longMarked(page);
  await frame(page);
  const times: number[] = [];
  for (let i = 0; i < 9; i++) {
    const start = Date.now();
    await page.keyboard.press("k");
    await frame(page);
    times.push(Date.now() - start);
  }
  times.sort((a, b) => a - b);
  // About 0.07 s a key on an M-series Mac, against about 2 s when every mark was drawn.
  expect(times[4], `key times ${times.join(", ")} ms`).toBeLessThan(500);
});

test("a key in a marked paragraph keeps its other marks while the speller checks it again", async ({ page }) => {
  test.setTimeout(60_000);
  await page.keyboard.insertText(TEXT.repeat(24).trim());
  await spellReady(page);
  const problems = () => page.evaluate(() => Number(document.getElementById("problem-count")!.textContent!.replace(/\D/g, "")));
  await expect.poll(problems).toBe(48);
  const counts: number[] = [];
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("k");
    // The caret leaving the word being typed redraws the marks before the check, as Safari does on its own.
    await page.keyboard.press("ArrowLeft");
    await frame(page);
    counts.push(await problems());
  }
  expect(counts, "problems after each key").toEqual([48, 48, 48, 48]);
});
