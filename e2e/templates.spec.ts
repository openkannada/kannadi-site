// Letter templates and printing to PDF: a template opens as a new document with its first blank selected.
import { expect } from "@playwright/test";

import { blanks, LETTER_TEMPLATES } from "../src/content/letter-templates.ts";
import { EDITOR_EN } from "../src/i18n/editor.en.ts";
import { docText, isPhone, openEditor, openMenu, printMedia, save, test } from "./editor.ts";

test("a letter template opens as a new document, with its first blank selected for typing over", async ({ page }) => {
  await openEditor(page, { mode: "baraha" });
  const letter = LETTER_TEMPLATES.find((l) => l.id === "leave")!;
  await openMenu(page, "tools-menu");
  await page.locator('[data-run="templates"]').click();
  const dialog = page.locator("#templates");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".template")).toHaveCount(LETTER_TEMPLATES.length);
  for (const [i, l] of LETTER_TEMPLATES.entries()) {
    const label = dialog.locator(".template-source").nth(i);
    if (l.source) {
      await expect(label).toHaveAttribute("href", l.source.url);
      await expect(label).toHaveText(`Format from ${l.source.short.en}, ${l.source.where.en}`);
    } else await expect(label).toHaveText(EDITOR_EN.templates.common);
  }
  await dialog.locator(`.template[value="${letter.id}"]`).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => docText(page)).toBe(letter.text);
  const first = blanks(letter.text)[0]!;
  await page.keyboard.type("kannaDa");
  await expect.poll(() => docText(page)).toBe(letter.text.slice(0, first.start) + "ಕನ್ನಡ" + letter.text.slice(first.end));
  const saved = await save(page, "docx");
  expect(saved.name).toBe(`${letter.file}.docx`);
});

test("Save as PDF prints the document's text alone", async ({ page }) => {
  test.skip(isPhone(page), "The print rule is the same on every screen.");
  await openEditor(page);
  // A letter longer than the window, so blank space after it would show.
  await openMenu(page, "tools-menu");
  await page.locator('[data-run="templates"]').click();
  await page.locator('.template[value="informal"]').click();
  await expect.poll(() => docText(page)).toBe(LETTER_TEMPLATES.find((l) => l.id === "informal")!.text);
  await page.evaluate(() => {
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => void (window as unknown as { printed: number }).printed++;
  });
  await openMenu(page, "save-menu");
  await page.locator('[data-run="print"]').click();
  expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);
  await printMedia(page);
  const shown = () =>
    page.evaluate(() => {
      const doc = document.getElementById("doc")!;
      return {
        doc: getComputedStyle(doc).display !== "none",
        toolbar: getComputedStyle(document.querySelector(".dock, .toolbar")!).display,
        heading: getComputedStyle(document.querySelector("h1")!).display,
        top: Math.round(doc.getBoundingClientRect().top + scrollY),
        others: [...document.body.querySelectorAll("*")].filter((e) => !e.closest(".doc") && !e.querySelector(".doc") && getComputedStyle(e).display !== "none").length,
      };
    });
  // The letter starts at the top of the page, and nothing else takes room that could add blank pages, once the menu has closed.
  await expect.poll(shown).toEqual({ doc: true, toolbar: "none", heading: "none", top: 0, others: 0 });
});
