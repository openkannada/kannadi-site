// The Nudi 4 to Nudi 6 page's arrow in the browser: it turns the boxes round, and the text converts back.
import { expect, type Page } from "@playwright/test";

import { ENGINE, NEXT, test } from "./editor.ts";

test.skip(NEXT || ENGINE, "The converter pages do not use the editor or its suggestions.");

const NUDI = "PÀ£ÀßqÀ £ÁqÀÄ";
const UNICODE = "ಕನ್ನಡ ನಾಡು";
const input = (page: Page) => page.locator(".conv-in");
const output = (page: Page) => page.locator(".conv-out");
const arrow = (page: Page) => page.locator('button[data-act="swap"]');

async function expectWay(page: Page, from: string, to: string): Promise<void> {
  await expect(page.locator('[data-end="from"]')).toHaveText(from);
  await expect(page.locator('[data-end="to"]')).toHaveText(to);
  await expect(arrow(page)).toHaveAccessibleName(`Convert ${to} to ${from}`);
}

test("the arrow turns the sample round and back", async ({ page }) => {
  await page.goto("/nudi-4-to-nudi-6/");
  const [nudi, unicode] = [await input(page).inputValue(), await output(page).textContent()];
  await arrow(page).click();
  await expectWay(page, "Nudi 6", "Nudi 4");
  await expect(input(page)).toHaveValue(unicode!);
  await expect(output(page)).toHaveText(nudi);
  await arrow(page).click();
  await expectWay(page, "Nudi 4", "Nudi 6");
  await expect(input(page)).toHaveValue(nudi);
});

test("typed text turns round, and what is typed next converts the new way", async ({ page }) => {
  await page.goto("/nudi-4-to-nudi-6/");
  await input(page).fill(NUDI);
  await expect(output(page)).toHaveText(UNICODE);
  await arrow(page).click();
  await expect(input(page)).toHaveValue(UNICODE);
  await expect(output(page)).toHaveText(NUDI);
  await input(page).fill("ಕನ್ನಡ");
  await expect(output(page)).toHaveText("PÀ£ÀßqÀ");
});

test("undo turns the boxes back with their text, and redo turns them round again", async ({ page }) => {
  await page.goto("/nudi-4-to-nudi-6/");
  await input(page).fill(NUDI);
  await expect(output(page)).toHaveText(UNICODE);
  await arrow(page).click();
  await expect(output(page)).toHaveText(NUDI);
  await input(page).focus();
  await page.keyboard.press("ControlOrMeta+z");
  await expectWay(page, "Nudi 4", "Nudi 6");
  await expect(input(page)).toHaveValue(NUDI);
  await expect(output(page)).toHaveText(UNICODE);
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expectWay(page, "Nudi 6", "Nudi 4");
  await expect(input(page)).toHaveValue(UNICODE);
  await expect(output(page)).toHaveText(NUDI);
});

test("2 quick clicks on the arrow turn the boxes once, and a file's line says what stayed as typed", async ({ page }) => {
  await page.goto("/nudi-4-to-nudi-6/");
  await input(page).fill(NUDI);
  await arrow(page).evaluate((button: HTMLElement) => {
    button.click();
    button.click();
  });
  await expectWay(page, "Nudi 6", "Nudi 4");
  await expect(input(page)).toHaveValue(UNICODE);
  await expect(output(page)).toHaveText(NUDI);
  await page.locator(".conv-file").setInputFiles({ name: "note.txt", mimeType: "text/plain", buffer: Buffer.from("ಕನ್ನಡ abc") });
  await expect(page.locator(".conv-status")).toHaveText("Opened note.txt. 3 characters have no Nudi glyph and stayed as typed.");
});
