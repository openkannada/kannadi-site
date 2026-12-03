// Find and replace on the ProseMirror editor: matches in every spelling kannadi's search form treats as the same,
// whole aksharas, replacing 1 or all as 1 undo step, the bar's keys, phones, and the Kannada page.
import { expect, type Page } from "@playwright/test";

import {
  type Box,
  chooseMode,
  docText,
  editorPath,
  focusDoc,
  isPhone,
  layout,
  NEXT,
  openEditor,
  openMenu,
  overlaps,
  settle,
  suggestions,
  test,
} from "./editor.ts";

const ZWNJ = "\u200C";
/** ಕೊಡು with ೊ written as ೆ and ೂ, as some keyboards and old converters write it. */
const KODU_SPLIT = "ಕ\u0CC6\u0CC2ಡು";
const MARKS = ".find-match";

/** Opens the bar the way a person does: Ctrl+F on a computer, the tools menu on a phone. */
const openFind = async (page: Page) => {
  if (isPhone(page)) {
    await openMenu(page, "tools-menu");
    await page.locator('[data-run="find"]').click();
  } else {
    await page.keyboard.press("ControlOrMeta+f");
  }
  await expect(page.locator("#find-bar")).toBeVisible();
  await expect(page.locator("#find-text")).toBeFocused();
  // Measured while it lifts into place, the bar is a few pixels off.
  await page.evaluate(() =>
    Promise.all(
      document
        .getElementById("find-bar")!
        .getAnimations()
        .map((a) => a.finished.catch(() => {})),
    ),
  );
};

const count = (page: Page) => page.locator("#find-count");

/** An element's box on screen. */
const boxOf = async (page: Page, selector: string): Promise<Box> => {
  const b = (await page.locator(selector).first().boundingBox())!;
  return { top: b.y, bottom: b.y + b.height, left: b.x, right: b.x + b.width };
};

/** A document of `n` short lines, with `word` on the line at `at`. */
const lines = (n: number, at = -1, word = "") => Array.from({ length: n }, (_, i) => (i === at ? `ಇಲ್ಲಿದೆ ${word}` : `ಸಾಲು ${i + 1}`)).join("\n");

test.describe("on the ProseMirror editor", () => {
  test.skip(!NEXT, "Find and replace is on the ProseMirror editor, behind ?editor=next.");

  test.beforeEach(async ({ page }) => {
    await openEditor(page);
    await focusDoc(page);
  });

  test("a word is found in every spelling the search form treats as the same, and Enter moves through the matches", async ({ page }) => {
    await page.keyboard.insertText(`ಕೊಡು ಬಾ\n${KODU_SPLIT} ಹೋಗು ಕೊ${ZWNJ}ಡು`);
    await openFind(page);
    await page.locator("#find-text").fill("ಕೊಡು");
    await expect(count(page)).toHaveText("3 matches");
    await expect(page.locator(MARKS)).toHaveCount(3);
    await page.keyboard.press("Enter");
    await expect(count(page)).toHaveText("1 of 3");
    await expect(page.locator(".find-current")).toHaveText("ಕೊಡು");
    await page.keyboard.press("Enter");
    await expect(count(page)).toHaveText("2 of 3");
    await page.keyboard.press("Shift+Enter");
    await expect(count(page)).toHaveText("1 of 3");
    // The buttons go round at either end.
    await page.locator("#find-prev").click();
    await expect(count(page)).toHaveText("3 of 3");
    await page.locator("#find-next").click();
    await expect(count(page)).toHaveText("1 of 3");
    // A query with a ZWNJ in it finds the same 3, and the one picked stays picked.
    await page.locator("#find-text").fill(`ಕೊ${ZWNJ}ಡು`);
    await expect(count(page)).toHaveText("1 of 3");
    await page.locator("#find-text").fill("ಇಲ್ಲ");
    await expect(count(page)).toHaveText("No matches");
    await expect(page.locator(MARKS)).toHaveCount(0);
  });

  test("whole aksharas leave out a letter with a sign after it or inside a conjunct", async ({ page }) => {
    await page.keyboard.insertText("ಕ ಕಾ ಕ್ಕ ಸ್ಕ");
    await openFind(page);
    await page.locator("#find-text").fill("ಕ");
    await expect(count(page)).toHaveText("5 matches");
    await page.locator("#find-aksharas").check();
    await expect(count(page)).toHaveText("1 match");
  });

  test("Replace changes the match and goes to the next; Replace all changes every one, and 1 undo brings them back", async ({ page }) => {
    await page.keyboard.insertText(`ಹಳೆ ಮನೆ, ಹಳೆ ಊರು, ಹ${ZWNJ}ಳೆ ನೆನಪು, ಹಳೆ ಕತೆ`);
    await openFind(page);
    await page.locator("#find-text").fill("ಹಳೆ");
    await page.locator("#find-replace").fill("ಹೊಸ");
    // Replace, with no match picked yet, picks the next one; again, it replaces it and picks the one after.
    await page.locator("#replace-one").click();
    await expect(count(page)).toHaveText("1 of 4");
    expect(await docText(page)).toBe(`ಹಳೆ ಮನೆ, ಹಳೆ ಊರು, ಹ${ZWNJ}ಳೆ ನೆನಪು, ಹಳೆ ಕತೆ`);
    await page.locator("#replace-one").click();
    expect(await docText(page)).toBe(`ಹೊಸ ಮನೆ, ಹಳೆ ಊರು, ಹ${ZWNJ}ಳೆ ನೆನಪು, ಹಳೆ ಕತೆ`);
    await expect(count(page)).toHaveText("1 of 3");
    // Enter in the replacement does the same.
    await page.locator("#find-replace").press("Enter");
    expect(await docText(page)).toBe(`ಹೊಸ ಮನೆ, ಹೊಸ ಊರು, ಹ${ZWNJ}ಳೆ ನೆನಪು, ಹಳೆ ಕತೆ`);
    await page.locator("#replace-all").click();
    expect(await docText(page)).toBe("ಹೊಸ ಮನೆ, ಹೊಸ ಊರು, ಹೊಸ ನೆನಪು, ಹೊಸ ಕತೆ");
    await expect(count(page)).toHaveText("Replaced 2 matches.");
    await page.keyboard.press("Escape");
    await expect(page.locator("#find-bar")).toBeHidden();
    await expect(page.locator("#doc")).toBeFocused();
    await page.keyboard.press("ControlOrMeta+z");
    expect(await docText(page)).toBe(`ಹೊಸ ಮನೆ, ಹೊಸ ಊರು, ಹ${ZWNJ}ಳೆ ನೆನಪು, ಹಳೆ ಕತೆ`);
    await page.keyboard.press("ControlOrMeta+z");
    expect(await docText(page)).toBe(`ಹೊಸ ಮನೆ, ಹಳೆ ಊರು, ಹ${ZWNJ}ಳೆ ನೆನಪು, ಹಳೆ ಕತೆ`);
  });

  test("a replacement with $ and backslashes goes in as typed, keeping the formats, and the bar finds what was selected", async ({ page }) => {
    await page.keyboard.insertText("ಬೆಲೆ");
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("ControlOrMeta+b");
    await openFind(page);
    await expect(page.locator("#find-text")).toHaveValue("ಬೆಲೆ");
    await page.locator("#find-replace").fill("$1 $& \\n");
    await page.locator("#replace-all").click();
    expect(await docText(page)).toBe("$1 $& \\n");
    await expect(page.locator("#doc strong")).toHaveText("$1 $& \\n");
  });

  test("the count follows typing and undo with the bar open, and closing it takes away the marks", async ({ page }) => {
    await page.keyboard.insertText("ನಾಡು ನಾಡು");
    await openFind(page);
    await page.locator("#find-text").fill("ನಾಡು");
    await expect(count(page)).toHaveText("2 matches");
    await page.locator("#find-replace").fill("ಊರು");
    await page.locator("#replace-all").click();
    await expect(count(page)).toHaveText("Replaced 2 matches.");
    await focusDoc(page);
    await page.keyboard.insertText(" ನಾಡು");
    await expect(count(page)).toHaveText("1 match");
    // Typing undoes first, then the replacement.
    await page.keyboard.press("ControlOrMeta+z");
    await expect(count(page)).toHaveText("No matches");
    await page.keyboard.press("ControlOrMeta+z");
    await expect(count(page)).toHaveText("2 matches");
    expect(await docText(page)).toBe("ನಾಡು ನಾಡು");
    await page.locator("#find-close").click();
    await expect(page.locator("#find-bar")).toBeHidden();
    await expect(page.locator(MARKS)).toHaveCount(0);
    await expect(page.locator("#doc")).toBeFocused();
  });

  test("F3 and Ctrl+G step through the matches while the bar is open, and Ctrl+F comes back to it", async ({ page }) => {
    test.skip(isPhone(page), "Phones have no F3 or Ctrl+G.");
    await page.keyboard.insertText("ಊರು ಊರು ಊರು");
    await openFind(page);
    await page.locator("#find-text").fill("ಊರು");
    await focusDoc(page);
    await page.keyboard.press("F3");
    await expect(count(page)).toHaveText("1 of 3");
    await page.keyboard.press("ControlOrMeta+g");
    await expect(count(page)).toHaveText("2 of 3");
    await page.keyboard.press("Shift+F3");
    await expect(count(page)).toHaveText("1 of 3");
    await page.keyboard.press("ControlOrMeta+f");
    await expect(page.locator("#find-text")).toBeFocused();
    await expect(page.locator("#find-text")).toHaveValue("ಊರು");
  });

  test("the match moved to is in view, clear of the toolbar and the bar, in a long document", async ({ page }) => {
    await page.keyboard.insertText(lines(120, 100, "ಗುರಿ"));
    await openFind(page);
    await page.locator("#find-text").fill("ಗುರಿ");
    await page.keyboard.press("Enter");
    await expect(count(page)).toHaveText("1 of 1");
    await expect(page.locator(".find-current")).toBeInViewport();
    await settle(page);
    for (const s of [".toolbar", "#find-bar"]) expect(overlaps(await boxOf(page, ".find-current"), await boxOf(page, s)), s).toBe(false);
  });

  test("F3 from the text moves to a match out of view, and keeps it clear of the toolbar and the bar", async ({ page }) => {
    test.skip(isPhone(page), "Phones have no F3.");
    await page.keyboard.insertText(lines(120, 100, "ಗುರಿ"));
    await openFind(page);
    await page.locator("#find-text").fill("ಗುರಿ");
    await focusDoc(page);
    await page.keyboard.press("F3");
    await expect(count(page)).toHaveText("1 of 1");
    await settle(page);
    await expect(page.locator(".find-current")).toBeInViewport();
    for (const s of [".toolbar", "#find-bar"]) expect(overlaps(await boxOf(page, ".find-current"), await boxOf(page, s)), s).toBe(false);
  });

  test("with the bar open, the caret line and the suggestions stay clear of it while typing @layout", async ({ page }) => {
    await page.keyboard.insertText(lines(60));
    await openFind(page);
    await page.locator("#find-text").fill("ಸಾಲು");
    const clear = async (what: string) => {
      await settle(page);
      const l = await layout(page);
      expect(l.caret, `${what}: a caret in the document`).not.toBeNull();
      expect(overlaps(l.caret!, await boxOf(page, "#find-bar"), 0), `${what}: the bar covers the caret line`).toBe(false);
      expect(l.caret!.top >= 0 && l.caret!.bottom <= l.viewport.height, `${what}: the caret line is on screen`).toBe(true);
      return l;
    };
    // With Kannada keys there are no suggestions, and the caret line keeps clear of the bar on its own.
    await focusDoc(page);
    await page.keyboard.press("ControlOrMeta+End");
    await page.keyboard.press("Enter");
    await page.keyboard.insertText("ಹೊಸ ಸಾಲು");
    await clear("Kannada keys");
    await chooseMode(page, "english");
    await page.keyboard.press("Enter");
    await page.keyboard.type("nam");
    await expect.poll(() => suggestions(page)).not.toHaveLength(0);
    const l = await clear("English letters");
    expect(overlaps(l.strip!, await boxOf(page, "#find-bar")), "the bar covers the suggestions").toBe(false);
  });

  test("typing right after a replacement is an undo step of its own", async ({ page }) => {
    await page.keyboard.insertText("ನಾಡು");
    await openFind(page);
    await page.locator("#find-text").fill("ನಾಡು");
    await page.locator("#find-replace").fill("ಊರು");
    await page.locator("#replace-one").click();
    await page.locator("#replace-one").click();
    expect(await docText(page)).toBe("ಊರು");
    // Escape puts the focus back in the text, with the caret right after the replacement.
    await page.keyboard.press("Escape");
    await page.keyboard.insertText("ಗಳು");
    expect(await docText(page)).toBe("ಊರುಗಳು");
    await page.keyboard.press("ControlOrMeta+z");
    expect(await docText(page)).toBe("ಊರು");
    await page.keyboard.press("ControlOrMeta+z");
    expect(await docText(page)).toBe("ನಾಡು");
  });

  test("the tools menu opens the bar too, and Escape closes it", async ({ page }) => {
    await openMenu(page, "tools-menu");
    await page.locator('[data-run="find"]').click();
    await expect(page.locator("#find-bar")).toBeVisible();
    await expect(page.locator("#find-text")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.locator("#find-bar")).toBeHidden();
  });
});

test.describe("on the Kannada editor", () => {
  test.skip(!NEXT, "Find and replace is on the ProseMirror editor, behind ?editor=next.");

  test("the bar speaks Kannada", async ({ page }) => {
    await page.goto(editorPath("/kn/"));
    await page.waitForFunction(() => document.documentElement.classList.contains("ready"));
    await focusDoc(page);
    await page.keyboard.insertText("ಊರು ಊರು");
    await openFind(page);
    await expect(page.locator("#find-text")).toHaveAttribute("placeholder", "ಹುಡುಕಿ");
    await page.locator("#find-text").fill("ಊರು");
    await expect(count(page)).toHaveText("2 ಹೊಂದಾಣಿಕೆಗಳು");
    await page.keyboard.press("Enter");
    await expect(count(page)).toHaveText("2ರಲ್ಲಿ 1");
    await expect(page.locator("#replace-all")).toHaveText("ಎಲ್ಲವನ್ನೂ ಬದಲಿಸಿ");
  });
});

test.describe("on today's editor", () => {
  test.skip(NEXT, "Today's editor leaves Ctrl+F to the browser.");

  test("there is no find bar, and the menu has no Find and replace", async ({ page }) => {
    await openEditor(page);
    await openMenu(page, "tools-menu");
    await expect(page.locator('[data-run="find"]')).toBeHidden();
  });
});
