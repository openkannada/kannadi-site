// Letter templates and printing to PDF: a template opens as a new document with its first blank selected.
import { expect, type Page } from "@playwright/test";

import { blanks, LETTER_TEMPLATES } from "../src/content/letter-templates.ts";
import { PAGES } from "../src/content/pages.ts";
import { pagePath } from "../src/content/site.ts";
import { EDITOR_EN } from "../src/i18n/editor.en.ts";
import { docText, focusDoc, isPhone, NEXT, openEditor, openMenu, printMedia, reloadEditor, save, test } from "./editor.ts";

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
      await expect(label).toHaveAttribute("target", "_blank");
      expect((await label.boundingBox())!.height).toBeGreaterThanOrEqual(24);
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
        others: [...document.body.querySelectorAll("*")]
          // WebKit can keep an old computed display for what a closed dialog holds, so this asks whether it is drawn.
          .filter((e) => !e.closest(".doc") && !e.querySelector(".doc") && e.checkVisibility())
          .map((e) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ""}${e.classList.length ? `.${[...e.classList].join(".")}` : ""}`),
      };
    });
  // The letter starts at the top of the page, and nothing else takes room that could add blank pages, once the menu has closed.
  await expect.poll(shown).toEqual({ doc: true, toolbar: "none", heading: "none", top: 0, others: [] });
});

/** The text a page prints, as print styles leave it shown. */
const printed = (page: Page) => page.evaluate(() => document.body.innerText.replace(/\s+/g, " ").trim());

test("every page prints its text", async ({ page }) => {
  test.skip(test.info().project.name !== "chromium-1280", "The print rule is the same in every browser; the editor test covers each one.");
  test.setTimeout(PAGES.length * 10_000);
  await printMedia(page);
  for (const p of PAGES) {
    await page.goto(pagePath(p.slug));
    expect((await printed(page)).length, pagePath(p.slug)).toBeGreaterThan(100);
  }
});

for (const path of ["/editor/", "/kn/", "/kannada-typing/", "/english-to-kannada-typing/"]) {
  test(`${path} prints the page while the document is empty, and the document alone once it has text`, async ({ page }) => {
    test.skip(isPhone(page), "The print rule is the same on every screen.");
    await openEditor(page, { path });
    await printMedia(page);
    const heading = (await page.locator("h1").textContent())!.trim();
    expect(await printed(page)).toContain(heading);
    await focusDoc(page);
    await page.keyboard.type("   ");
    expect(await printed(page), "spaces alone still print the page").toContain(heading);
    await page.keyboard.type("namaskaara");
    const text = await docText(page);
    await expect.poll(() => printed(page)).toBe(text.replace(/\s+/g, " ").trim());
    await reloadEditor(page);
    await expect.poll(() => printed(page)).toBe(text.replace(/\s+/g, " ").trim());
  });
}

/** Opens the letters dialog and picks a letter. */
async function chooseTemplate(page: Page, id: string): Promise<void> {
  await openMenu(page, "tools-menu");
  await page.locator('[data-run="templates"]').click();
  await page.locator(`.template[value="${id}"]`).click();
}

const leave = LETTER_TEMPLATES.find((l) => l.id === "leave")!;
const typed = "ಮೊದಲ ದಾಖಲೆ";

test("over typed text, a letter asks first, keeps the text if told to, and otherwise takes 1 undo to bring it back", async ({ page }) => {
  test.skip(NEXT, "The ProseMirror editor keeps the text among the recent documents instead.");
  await openEditor(page);
  await focusDoc(page);
  await page.keyboard.insertText(typed);
  await chooseTemplate(page, "leave");
  const ask = page.locator("#template-replace");
  await expect(ask).toBeVisible();
  await expect(ask).toContainText(leave.name.en);
  await ask.getByRole("button", { name: EDITOR_EN.templates.replaceNo }).click();
  await expect(ask).toBeHidden();
  expect(await docText(page)).toBe(typed);
  await reloadEditor(page);
  await expect.poll(() => docText(page)).toBe(typed);
  await chooseTemplate(page, "leave");
  await ask.getByRole("button", { name: EDITOR_EN.templates.replaceYes }).click();
  await expect.poll(() => docText(page)).toBe(leave.text);
  await expect(page.locator("#toast-text")).toContainText("Ctrl+Z");
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => docText(page)).toBe(typed);
  await reloadEditor(page);
  await expect.poll(() => docText(page)).toBe(typed);
});

test("over typed text on the ProseMirror editor, a letter asks first and keeps the text among the recent documents", async ({ page }) => {
  await openEditor(page, { path: "/editor/?editor=next" });
  await focusDoc(page);
  await page.keyboard.insertText(typed);
  await chooseTemplate(page, "leave");
  await page.locator("#template-replace").getByRole("button", { name: EDITOR_EN.templates.replaceYes }).click();
  await expect.poll(() => docText(page)).toBe(leave.text);
  await reloadEditor(page);
  await expect.poll(() => docText(page)).toBe(leave.text);
  await openMenu(page, "tools-menu");
  await page.locator("#recent-list button", { hasText: typed }).click();
  await expect.poll(() => docText(page)).toBe(typed);
});

test("in the Kannada editor, each source link opens in a new tab and is at least 24 px high", async ({ page }) => {
  await openEditor(page, { path: "/kn/" });
  await openMenu(page, "tools-menu");
  await page.locator('[data-run="templates"]').click();
  const links = page.locator("#templates a.template-source");
  expect(await links.count()).toBeGreaterThan(0);
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute("target", "_blank");
    expect((await link.boundingBox())!.height, (await link.textContent()) ?? "").toBeGreaterThanOrEqual(24);
  }
});
