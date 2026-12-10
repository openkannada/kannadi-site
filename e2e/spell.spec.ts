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
  await page.locator("#problems").click();
  await expect(page.locator("#problems-panel")).toBeVisible();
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
