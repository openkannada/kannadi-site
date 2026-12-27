// The converter pages' 2 boxes in the browser: Copy and Download give the text on screen, an opened file's
// conversion survives a stray key and shows it is locked, English in plain text or a text file gets a note, and Paste,
// Clear and a Word paste can be undone.
import { expect, type Page } from "@playwright/test";

import { CONVERTER_EN } from "../src/i18n/converter.ts";
import { EDITOR_EN } from "../src/i18n/editor.en.ts";
import { pageObjects, pdfFile } from "../test/pdf-files.ts";
import { docx, ENGINE, NEXT, run, test } from "./editor.ts";

test.skip(NEXT || ENGINE, "The converter pages do not use the editor or its suggestions.");

const NUDI = "PÀ£ÀßqÀ £ÁqÀÄ £ÀÄr";
const UNICODE = "ಕನ್ನಡ ನಾಡು ನುಡಿ";

/** Records what the page writes to the clipboard, and gives `clipboard` to the page's Paste button. */
async function fakeClipboard(page: Page, clipboard = { plain: "", html: "" }): Promise<void> {
  await page.addInitScript((clipboard) => {
    const w = window as unknown as { copied: string[] };
    w.copied = [];
    const blob = (type: string, text: string) => Promise.resolve(new Blob([text], { type }));
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: (text: string) => Promise.resolve(void w.copied.push(text)),
        readText: () => Promise.resolve(clipboard.plain),
        read: () =>
          Promise.resolve([
            { types: clipboard.html ? ["text/plain", "text/html"] : ["text/plain"], getType: (type: string) => blob(type, type === "text/html" ? clipboard.html : clipboard.plain) },
          ]),
      },
    });
  }, clipboard);
}

const copied = (page: Page) => page.evaluate(() => (window as unknown as { copied: string[] }).copied);
const input = (page: Page) => page.locator(".conv-in");
const output = (page: Page) => page.locator(".conv-out");
const status = (page: Page) => page.locator(".conv-status");
const act = (page: Page, name: string) => page.locator(`button[data-act="${name}"]`).click();
const locked = (page: Page) => page.locator(".conv-locked");

/** Whether the box is locked, as a person sees it: read-only, with the line that says why. */
async function expectLocked(page: Page, yes: boolean): Promise<void> {
  if (yes) {
    await expect(input(page)).toHaveAttribute("readonly", "");
    await expect(locked(page)).toBeVisible();
    await expect(locked(page)).toHaveText(CONVERTER_EN.locked);
  } else {
    await expect(input(page)).not.toHaveAttribute("readonly");
    await expect(locked(page)).toBeHidden();
  }
}

/**
 * A paste the way a browser does it: the paste event with the clipboard's data, then the text going in. Firefox drops
 * data put on a synthetic paste event, so there the text is copied for real from a scratch element and pasted.
 */
async function pasteInto(page: Page, plain: string, html = ""): Promise<void> {
  if (page.context().browser()?.browserType().name() === "firefox") {
    await page.evaluate(
      ({ plain, html }) => {
        const source = document.createElement(html ? "div" : "textarea");
        source.id = "paste-source";
        if (source instanceof HTMLTextAreaElement) source.value = plain;
        else {
          source.contentEditable = "true";
          source.innerHTML = html;
        }
        document.body.append(source);
        source.focus();
        if (source instanceof HTMLTextAreaElement) source.select();
        else getSelection()!.selectAllChildren(source);
      },
      { plain, html },
    );
    await page.keyboard.press("ControlOrMeta+c");
    await page.evaluate(() => {
      document.getElementById("paste-source")!.remove();
      const box = document.querySelector<HTMLTextAreaElement>(".conv-in")!;
      box.focus();
      box.select();
    });
    await page.keyboard.press("ControlOrMeta+v");
    return;
  }
  await page.locator(".conv-in").evaluate(
    (el: HTMLTextAreaElement, { plain, html }) => {
      el.focus();
      el.select();
      const data = new DataTransfer();
      data.setData("text/plain", plain);
      if (html) data.setData("text/html", html);
      const go = el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
      // The browser's own paste puts the text in at once, and puts nothing in for a picture.
      if (go && plain) {
        el.setRangeText(plain, el.selectionStart, el.selectionEnd, "end");
        el.dispatchEvent(new InputEvent("input", { inputType: "insertFromPaste", bubbles: true }));
      }
    },
    { plain, html },
  );
}

/** Presses `key` once for each value, and checks the box holds exactly that value after each press. */
async function presses(page: Page, key: string, values: string[]): Promise<void> {
  for (const value of values) {
    await page.keyboard.press(key);
    await expect(input(page)).toHaveValue(value);
  }
}

/** Types into the box as a person does, replacing what is there, so the browser can undo it. */
async function typeInto(page: Page, text: string): Promise<void> {
  await page.locator(".conv-in").evaluate((el: HTMLTextAreaElement) => {
    el.focus();
    el.select();
  });
  await page.keyboard.type(text);
}

test("Copy waits for the converter, and copies the text typed rather than the sample", async ({ page }) => {
  await fakeClipboard(page);
  await page.route(/\.wasm$/, async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  await page.goto("/nudi-to-unicode/");
  await input(page).fill(NUDI);
  await act(page, "copy");
  await expect(status(page)).toHaveText(CONVERTER_EN.copied);
  expect(await copied(page)).toEqual([UNICODE]);
  await expect(output(page)).toHaveText(UNICODE);
});

test("Copy right after a long paste copies that paste's result, not the one before", async ({ page }) => {
  await fakeClipboard(page);
  await page.goto("/nudi-to-unicode/");
  await input(page).fill(NUDI);
  await expect(output(page)).toHaveText(UNICODE);
  const long = `${"£ÁqÀÄ ".repeat(5000)}PÀ£ÀßqÀ`;
  await pasteInto(page, long);
  await act(page, "copy");
  await expect(status(page)).toHaveText(CONVERTER_EN.copied);
  expect(await copied(page)).toEqual([`${"ನಾಡು ".repeat(5000)}ಕನ್ನಡ`]);
});

test("when the converter does not load, the old result goes and Copy copies nothing", async ({ page }) => {
  await fakeClipboard(page);
  // A file that is not WebAssembly, so the converter fails to start without a failed request in the console.
  await page.route(/\.wasm$/, (route) => route.fulfill({ status: 200, contentType: "application/wasm", body: "not wasm" }));
  await page.goto("/nudi-to-unicode/");
  await input(page).fill(NUDI);
  await expect(status(page)).toHaveText(CONVERTER_EN.loadFailed);
  await expect(output(page)).toHaveText("");
  await act(page, "copy");
  await expect(status(page)).toHaveText(CONVERTER_EN.loadFailed);
  expect(await copied(page)).toEqual([]);
});

test("an opened Word file keeps its conversion: the box takes no edits that would drop its fonts", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  const file = await docx(`<w:p>${run("PÀ£ÀßqÀ", "Nudi 01 e")}${run(" Karnataka State", "Arial")}</w:p>`);
  await page.locator(".conv-file").setInputFiles({ name: "circular.docx", mimeType: "application/octet-stream", buffer: Buffer.from(file) });
  await expect(output(page)).toHaveText("ಕನ್ನಡ Karnataka State");
  await expect(status(page)).toHaveText("Opened circular.docx.");
  await expectLocked(page, true);
  await input(page).click();
  await page.keyboard.press("End");
  await page.keyboard.type("x");
  await expect(input(page)).toHaveValue("PÀ£ÀßqÀ Karnataka State");
  await expect(output(page)).toHaveText("ಕನ್ನಡ Karnataka State");
});

test("a Word file gives Kannada digits where its font draws them, and a word in 2 fonts converts whole", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  const file = await docx(`<w:p>${run("PÀ£Á", "Nudi 01 e")}${run("ðlPÀ 2026", "Nudi 01 k")}${run(" 2026", "Arial")}</w:p>`);
  await page.locator(".conv-file").setInputFiles({ name: "circular.docx", mimeType: "application/octet-stream", buffer: Buffer.from(file) });
  await expect(output(page)).toHaveText("ಕರ್ನಾಟಕ ೨೦೨೬ 2026");
});

test("text pasted from Word keeps its conversion, and a new paste replaces it", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  // Font elements rather than style attributes, which the page's CSP keeps Firefox from copying.
  const html = '<html><body><p><font face="Nudi 01 e">PÀ£ÀßqÀ</font><font face="Arial"> Karnataka State</font></p></body></html>';
  await pasteInto(page, "PÀ£ÀßqÀ Karnataka State", html);
  await expect(output(page)).toHaveText("ಕನ್ನಡ Karnataka State");
  await expect(status(page)).toHaveText("");
  await expectLocked(page, true);
  await page.keyboard.press("End");
  await page.keyboard.type("x");
  await expect(output(page)).toHaveText("ಕನ್ನಡ Karnataka State");
  await pasteInto(page, NUDI);
  await expect(input(page)).toHaveValue(NUDI);
  await expect(output(page)).toHaveText(UNICODE);
  await expect(status(page)).toHaveText("");
  await expectLocked(page, false);
});

test("English in plain Nudi text gets a note, and so does Nudi lost among English", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  await input(page).fill(`${NUDI} PÀ£ÀßqÀ Karnataka`);
  await expect(output(page)).toHaveText(`${UNICODE} ಕನ್ನಡ ಏಚಿಡಿಟಿಚಿಣಚಿಞಚಿ`);
  await expect(status(page)).toHaveText(CONVERTER_EN.english.replace("{word}", "Karnataka"));
  await input(page).fill("PÀ£ÀßqÀ Karnataka State");
  await expect(output(page)).toHaveText("PÀ£ÀßqÀ Karnataka State");
  await expect(status(page)).toHaveText(CONVERTER_EN.mixed);
});

test("a Word file names the font it could not read, and leaves its text as it was", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  const codes = "ÃæçñÜÃÜá D ÊÜÐÜì";
  const file = await docx(`<w:p>${run("PÀ£ÀßqÀ ", "Nudi 01 e")}${run(codes, "SHREE-KAN7-0851")}</w:p>`);
  await page.locator(".conv-file").setInputFiles({ name: "paper.docx", mimeType: "application/octet-stream", buffer: Buffer.from(file) });
  await expect(output(page)).toHaveText(`ಕನ್ನಡ ${codes}`);
  await expect(status(page)).toHaveText(`Opened paper.docx. ${EDITOR_EN.files.keptFonts.replace("{fonts}", "SHREE-KAN7-0851")}`);
});

test("a PDF with text that could not be read says so", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  const pdf = pdfFile(pageObjects("BT /F1 12 Tf 72 700 Td (P\xC0\xA3\xC0\xDFq\xC0) Tj /F2 12 Tf 0 -14 Td (\xC0\xA3\xC0\xDF\xC0 \xC0\xA3\xC0\xDF\xC0) Tj ET"));
  await page.locator(".conv-file").setInputFiles({ name: "mixed.pdf", mimeType: "application/pdf", buffer: Buffer.from(pdf) });
  await expect(output(page)).toHaveText("ಕನ್ನಡ");
  await expect(status(page)).toHaveText("Opened mixed.pdf. Some text in Shree-Kan-0851 could not be read and was left out.");
  // Its readable text converts the same without its fonts, so the box stays editable.
  await expectLocked(page, false);
});

test("a file in a font with no table names the font, and marks its symbols", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  const file = await docx(`<w:p>${run("PÀ£ÀßqÀ", "Nudi 01 e")}<w:r><w:sym w:font="Wingdings" w:char="F0FC"/></w:r>${run(" PÜ®Ü°vÜ", "Shree-Kan-0851")}</w:p>`);
  await page.locator(".conv-file").setInputFiles({ name: "form.docx", mimeType: "application/octet-stream", buffer: Buffer.from(file) });
  await expect(output(page)).toHaveText("ಕನ್ನಡ\uFFFD PÜ®Ü°vÜ");
  await expect(output(page).locator("mark")).toHaveText("\uFFFD");
  await expect(status(page)).toHaveText(`Opened form.docx. Some text in Shree-Kan-0851 could not be read and was left as it was. ${CONVERTER_EN.marked.one!.replace("{n}", "1")}`);
});

test("Paste and Clear replace the text as edits that undo brings back", async ({ page }) => {
  await fakeClipboard(page, { plain: "£ÁqÀÄ", html: "" });
  await page.goto("/nudi-to-unicode/");
  await typeInto(page, NUDI);
  await expect(output(page)).toHaveText(UNICODE);
  await act(page, "clear");
  await expect(input(page)).toHaveValue("");
  await expect(output(page)).toHaveText("");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(input(page)).toHaveValue(NUDI);
  await expect(output(page)).toHaveText(UNICODE);
  await act(page, "paste");
  await expect(input(page)).toHaveValue("£ÁqÀÄ");
  await expect(output(page)).toHaveText("ನಾಡು");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(input(page)).toHaveValue(NUDI);
  await expect(output(page)).toHaveText(UNICODE);
});

test("a text file converts as plain text: English in it gets the note, and the box stays editable", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  const text = `${NUDI} PÀ£ÀßqÀ Karnataka`;
  await page.locator(".conv-file").setInputFiles({ name: "letter.txt", mimeType: "text/plain", buffer: Buffer.from(text, "latin1") });
  await expect(output(page)).toHaveText(`${UNICODE} ಕನ್ನಡ ಏಚಿಡಿಟಿಚಿಣಚಿಞಚಿ`);
  await expect(status(page)).toHaveText(`Opened letter.txt. ${CONVERTER_EN.english.replace("{word}", "Karnataka")}`);
  await expectLocked(page, false);
});

test("English in capitals gets the note too", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  await input(page).fill(`${NUDI} KARNATAKA`);
  await expect(status(page)).toHaveText(CONVERTER_EN.english.replace("{word}", "KARNATAKA"));
  await input(page).fill(`${NUDI} PDF`);
  await expect(status(page)).toHaveText(CONVERTER_EN.english.replace("{word}", "PDF"));
});

test("undo takes back a Word paste over your own text, though the paste locked the box", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  await typeInto(page, NUDI);
  await expect(output(page)).toHaveText(UNICODE);
  const html = '<html><body><p><font face="Nudi 01 e">PÀ£ÀßqÀ</font><font face="Arial"> Karnataka State</font></p></body></html>';
  await pasteInto(page, "PÀ£ÀßqÀ Karnataka State", html);
  await expect(output(page)).toHaveText("ಕನ್ನಡ Karnataka State");
  await expectLocked(page, true);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(input(page)).toHaveValue(NUDI);
  await expect(output(page)).toHaveText(UNICODE);
  await expectLocked(page, false);
});

test("Copy with nothing to copy leaves the clipboard alone", async ({ page }) => {
  await fakeClipboard(page);
  await page.goto("/nudi-to-unicode/");
  await input(page).fill(NUDI);
  await expect(output(page)).toHaveText(UNICODE);
  await act(page, "clear");
  await expect(output(page)).toHaveText("");
  await act(page, "copy");
  await expect(status(page)).not.toHaveText(CONVERTER_EN.copied);
  expect(await copied(page)).toEqual([]);
});

test("a 4,000-line Word paste converts in a few seconds, and undo takes it back", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/nudi-to-unicode/");
  await typeInto(page, NUDI);
  await expect(output(page)).toHaveText(UNICODE);
  const lines = Array.from({ length: 4000 }, (_, i) => `PÀ£ÀßqÀ ${i + 1} Karnataka`);
  const html = `<html><body>${lines.map((_, i) => `<p><font face="Nudi 01 e">PÀ£ÀßqÀ ${i + 1}</font><font face="Arial"> Karnataka</font></p>`).join("")}</body></html>`;
  const started = Date.now();
  await pasteInto(page, lines.join("\n"), html);
  await expect(output(page)).toContainText("ಕನ್ನಡ 4000 Karnataka", { timeout: 30_000 });
  // It took 0.4 s before the page made Word pastes undoable, and 29.5 s with the browser's slow editing command.
  expect(Date.now() - started).toBeLessThan(8_000);
  await expectLocked(page, true);
  const undoing = Date.now();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(input(page)).toHaveValue(NUDI, { timeout: 30_000 });
  expect(Date.now() - undoing).toBeLessThan(8_000);
  await expect(output(page)).toHaveText(UNICODE);
  await expectLocked(page, false);
});

test("the Paste button takes 4,000 lines in a few seconds, and undo takes them back", async ({ page }) => {
  test.setTimeout(90_000);
  const long = Array.from({ length: 4000 }, (_, i) => `PÀ£ÀßqÀ ${i + 1}`).join("\n");
  await fakeClipboard(page, { plain: long, html: "" });
  await page.goto("/nudi-to-unicode/");
  await typeInto(page, NUDI);
  await expect(output(page)).toHaveText(UNICODE);
  const started = Date.now();
  await act(page, "paste");
  await expect(output(page)).toContainText("ಕನ್ನಡ 4000", { timeout: 30_000 });
  // The browser's editing command takes 11 s for 4,000 lines in Chromium and 16 s in WebKit.
  expect(Date.now() - started).toBeLessThan(8_000);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(input(page)).toHaveValue(NUDI, { timeout: 30_000 });
});

test("pasting a picture leaves the text as it is", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  await typeInto(page, NUDI);
  await expect(output(page)).toHaveText(UNICODE);
  await page.locator(".conv-in").evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(el.value.length, el.value.length));
  await page.locator(".conv-in").evaluate((el: HTMLTextAreaElement) => {
    const data = new DataTransfer();
    data.setData("text/html", '<img src="data:image/png;base64,iVBORw0KGgo=" alt="">');
    data.items.add(new File([new Uint8Array([137, 80, 78, 71])], "picture.png", { type: "image/png" }));
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  });
  await expect(input(page)).toHaveValue(NUDI);
  await expect(output(page)).toHaveText(UNICODE);
});

test("undo after a long paste and a typed letter goes back a step at a time, with nothing mixed in", async ({ page }) => {
  test.setTimeout(90_000);
  const long = Array.from({ length: 3000 }, (_, i) => `PÀ£ÀßqÀ ${i + 1}`).join("\n");
  await fakeClipboard(page, { plain: long, html: "" });
  await page.goto("/nudi-to-unicode/");
  const sample = await input(page).inputValue();
  const converted = await output(page).textContent();
  await act(page, "paste");
  await expect(input(page)).toHaveValue(long);
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type("x");
  await expect(input(page)).toHaveValue(long + "x");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(input(page)).toHaveValue(long);
  await expect(output(page)).toContainText("ಕನ್ನಡ 3000");
  await presses(page, "ControlOrMeta+z", [sample, sample]);
  await expect(output(page)).toHaveText(converted!);
});

test("undo after a 1,000-line Word paste over your own text brings back exactly your text", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/nudi-to-unicode/");
  await typeInto(page, NUDI);
  await expect(output(page)).toHaveText(UNICODE);
  const lines = Array.from({ length: 1000 }, (_, i) => `PÀ£ÀßqÀ ${i + 1} Karnataka`);
  const html = `<html><body>${lines.map((_, i) => `<p><font face="Nudi 01 e">PÀ£ÀßqÀ ${i + 1}</font><font face="Arial"> Karnataka</font></p>`).join("")}</body></html>`;
  await pasteInto(page, lines.join("\n"), html);
  await expect(output(page)).toContainText("ಕನ್ನಡ 1000 Karnataka", { timeout: 30_000 });
  await page.keyboard.press("ControlOrMeta+z");
  await expect(input(page)).toHaveValue(NUDI);
  await expect(output(page)).toHaveText(UNICODE);
  await expectLocked(page, false);
});

test("undo after a second Word paste brings back the first with its fonts", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  const first = '<html><body><p><font face="Nudi 01 e">PÀ£ÀßqÀ</font><font face="Arial"> Karnataka State</font></p></body></html>';
  await pasteInto(page, "PÀ£ÀßqÀ Karnataka State", first);
  await expect(output(page)).toHaveText("ಕನ್ನಡ Karnataka State");
  const second = '<html><body><p><font face="Nudi 01 e">£ÁqÀÄ</font><font face="Arial"> Bengaluru</font></p></body></html>';
  await pasteInto(page, "£ÁqÀÄ Bengaluru", second);
  await expect(output(page)).toHaveText("ನಾಡು Bengaluru");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(input(page)).toHaveValue("PÀ£ÀßqÀ Karnataka State");
  await expect(output(page)).toHaveText("ಕನ್ನಡ Karnataka State");
  await expectLocked(page, true);
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(input(page)).toHaveValue("£ÁqÀÄ Bengaluru");
  await expect(output(page)).toHaveText("ನಾಡು Bengaluru");
  await expectLocked(page, true);
});

test("the Paste button leaves the text as it is when the clipboard holds only a picture", async ({ page }) => {
  await fakeClipboard(page, { plain: "", html: '<img src="data:image/png;base64,iVBORw0KGgo=" alt="">' });
  await page.goto("/nudi-to-unicode/");
  await typeInto(page, NUDI);
  await expect(output(page)).toHaveText(UNICODE);
  await act(page, "paste");
  await page.waitForTimeout(300);
  await expect(input(page)).toHaveValue(NUDI);
  await expect(output(page)).toHaveText(UNICODE);
});

test("the Paste button takes 3,000 short lines in a few seconds, and undo and redo work on them", async ({ page }) => {
  test.setTimeout(90_000);
  const short = Array.from({ length: 3000 }, (_, i) => `L${i + 1}`).join("\n");
  await fakeClipboard(page, { plain: short, html: "" });
  await page.goto("/nudi-to-unicode/");
  await typeInto(page, NUDI);
  await expect(output(page)).toHaveText(UNICODE);
  const started = Date.now();
  await act(page, "paste");
  await expect(input(page)).toHaveValue(short, { timeout: 30_000 });
  // Under 20,000 characters, but the browser's editing command took 15 s for these lines in Chromium.
  expect(Date.now() - started).toBeLessThan(8_000);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(input(page)).toHaveValue(NUDI);
  await expect(output(page)).toHaveText(UNICODE);
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(input(page)).toHaveValue(short);
  await expect(output(page)).toContainText("L3000");
});

test("your text comes back after Clear and a typed letter", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  await typeInto(page, NUDI);
  await expect(output(page)).toHaveText(UNICODE);
  await act(page, "clear");
  await page.keyboard.type("x");
  await expect(input(page)).toHaveValue("x");
  await presses(page, "ControlOrMeta+z", ["", NUDI]);
  await expect(output(page)).toHaveText(UNICODE);
});

test("a sentence typed after Clear comes back with redo", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  await typeInto(page, NUDI);
  await act(page, "clear");
  await page.keyboard.type("PÀ£ÀßqÀ £ÁqÀÄ");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(input(page)).not.toHaveValue("PÀ£ÀßqÀ £ÁqÀÄ");
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(input(page)).toHaveValue("PÀ£ÀßqÀ £ÁqÀÄ");
  await expect(output(page)).toHaveText("ಕನ್ನಡ ನಾಡು");
});

test("undo after opening a file brings back the sample alone, and redo the file", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  const sample = await input(page).inputValue();
  const converted = await output(page).textContent();
  const file = await docx(`<w:p>${run("PÀ£ÀßqÀ", "Nudi 01 e")}${run(" Karnataka State", "Arial")}</w:p>`);
  await page.locator(".conv-file").setInputFiles({ name: "circular.docx", mimeType: "application/octet-stream", buffer: Buffer.from(file) });
  await expect(output(page)).toHaveText("ಕನ್ನಡ Karnataka State");
  await expectLocked(page, true);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(input(page)).toHaveValue(sample);
  await expect(output(page)).toHaveText(converted!);
  await expectLocked(page, false);
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(input(page)).toHaveValue("PÀ£ÀßqÀ Karnataka State");
  await expect(output(page)).toHaveText("ಕನ್ನಡ Karnataka State");
  await expectLocked(page, true);
});

test("undo goes back through typing, a paste, Clear and more typing to the sample, and redo comes forward again", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  const sample = await input(page).inputValue();
  await typeInto(page, "abc");
  await pasteInto(page, NUDI);
  await expect(input(page)).toHaveValue(NUDI);
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type("x");
  await act(page, "clear");
  await page.keyboard.type("yz");
  await expect(input(page)).toHaveValue("yz");
  const steps = [sample, "abc", NUDI, NUDI + "x", "", "yz"];
  await presses(page, "ControlOrMeta+z", [...steps.slice(0, -1).reverse(), sample]);
  await presses(page, "ControlOrMeta+Shift+z", [...steps.slice(1), "yz"]);
  await expect(output(page)).toHaveText("yz");
});

test("1 undo key moves 1 step even when the browser also sends a history event, and a menu undo moves 1 step", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  const sample = await input(page).inputValue();
  await typeInto(page, "abc");
  await act(page, "clear");
  await page.keyboard.type("x");
  const moved = await page.locator(".conv-in").evaluate((el: HTMLTextAreaElement) => {
    const history = (inputType: string) => {
      const e = new InputEvent("beforeinput", { inputType, bubbles: true, cancelable: true });
      el.dispatchEvent(e);
      return e.defaultPrevented;
    };
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true, cancelable: true }));
    const both = history("historyUndo");
    const afterBoth = el.value;
    return { both, afterBoth };
  });
  expect(moved).toEqual({ both: true, afterBoth: "" });
  await page.waitForTimeout(50);
  const menu = await page.locator(".conv-in").evaluate((el: HTMLTextAreaElement) => {
    const e = new InputEvent("beforeinput", { inputType: "historyUndo", bubbles: true, cancelable: true });
    el.dispatchEvent(e);
    return { prevented: e.defaultPrevented, value: el.value };
  });
  expect(menu).toEqual({ prevented: true, value: "abc" });
  await presses(page, "ControlOrMeta+z", [sample]);
});

test("text composed with an input method goes in as 1 step", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  await typeInto(page, "ab");
  await page.locator(".conv-in").evaluate((el: HTMLTextAreaElement) => {
    el.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    for (const piece of ["k", "ka", "kan"]) {
      el.value = "ab " + piece;
      el.dispatchEvent(new InputEvent("input", { inputType: "insertCompositionText", data: piece, isComposing: true, bubbles: true }));
    }
    el.dispatchEvent(new CompositionEvent("compositionend", { data: "kan", bubbles: true }));
  });
  await expect(input(page)).toHaveValue("ab kan");
  await presses(page, "ControlOrMeta+z", ["ab"]);
  await presses(page, "ControlOrMeta+Shift+z", ["ab kan"]);
});

test("typing over selected text is a step of its own", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  await typeInto(page, "abc");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("d");
  await expect(input(page)).toHaveValue("d");
  await presses(page, "ControlOrMeta+z", ["abc"]);
});

test("undo puts the cursor back where you typed in a long text, so the next letter goes there", async ({ page }) => {
  const long = Array.from({ length: 200 }, (_, i) => `PÀ£ÀßqÀ ${i + 1}`).join("\n");
  await fakeClipboard(page, { plain: long, html: "" });
  await page.goto("/nudi-to-unicode/");
  await act(page, "paste");
  await expect(input(page)).toHaveValue(long);
  const at = long.indexOf("\n", long.indexOf("PÀ£ÀßqÀ 20"));
  await page.locator(".conv-in").evaluate((el: HTMLTextAreaElement, at) => el.setSelectionRange(at, at), at);
  await page.keyboard.type("q");
  await expect(input(page)).toHaveValue(long.slice(0, at) + "q" + long.slice(at));
  await page.keyboard.press("ControlOrMeta+z");
  await expect(input(page)).toHaveValue(long);
  expect(await page.locator(".conv-in").evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el.selectionEnd])).toEqual([at, at]);
  await page.keyboard.type("w");
  await expect(input(page)).toHaveValue(long.slice(0, at) + "w" + long.slice(at));
});

test("undo while composing takes away only the text being composed", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  await typeInto(page, "ab");
  await page.locator(".conv-in").evaluate((el: HTMLTextAreaElement) => {
    el.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    el.value = "ab kan";
    el.dispatchEvent(new InputEvent("input", { inputType: "insertCompositionText", data: "kan", isComposing: true, bubbles: true }));
    el.dispatchEvent(new InputEvent("beforeinput", { inputType: "historyUndo", bubbles: true, cancelable: true }));
  });
  await expect(input(page)).toHaveValue("ab");
});

test("undo works with a Kannada keyboard layout on, where the Z key gives a Kannada letter", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  await typeInto(page, "abc");
  await act(page, "clear");
  await expect(input(page)).toHaveValue("");
  await page.locator(".conv-in").evaluate((el: HTMLTextAreaElement) => {
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "ೆ", code: "KeyZ", ctrlKey: true, bubbles: true, cancelable: true }));
  });
  await expect(input(page)).toHaveValue("abc");
});

test("Clear on an empty box adds no step, so the next undo brings the text back", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  await typeInto(page, "abc");
  await act(page, "clear");
  await act(page, "clear");
  await presses(page, "ControlOrMeta+z", ["abc"]);
});

test("composing over the sample, with the input event after the composition ends, is 1 step", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  const sample = await input(page).inputValue();
  await page.locator(".conv-in").evaluate((el: HTMLTextAreaElement) => {
    el.focus();
    el.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    el.value = "kan";
    el.dispatchEvent(new CompositionEvent("compositionend", { data: "kan", bubbles: true }));
    el.dispatchEvent(new InputEvent("input", { inputType: "insertCompositionText", data: "kan", bubbles: true }));
  });
  await expect(input(page)).toHaveValue("kan");
  await presses(page, "ControlOrMeta+z", [sample]);
});

/** Clicks the box, or taps it on a phone, as a person does. */
async function touch(page: Page, isMobile: boolean, position?: { x: number; y: number }): Promise<void> {
  const at = position ? { position } : {};
  if (isMobile) await input(page).tap(at);
  else await input(page).click(at);
}
const selection = (page: Page): Promise<[number, number, number]> => input(page).evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el.selectionEnd, el.value.length]);

test("the first click or tap selects the sample, so typing replaces it, and a second click places the cursor", async ({ page, isMobile }) => {
  await page.goto("/nudi-to-unicode/");
  await touch(page, isMobile);
  await expect.poll(async () => { const [a, b, n] = await selection(page); return a === 0 && b === n; }).toBe(true);
  await touch(page, isMobile, { x: 30, y: 20 });
  // Near the start of the first line, where the touch was, and not left at either end of the sample.
  await expect.poll(async () => { const [a, b] = await selection(page); return a === b && a > 0 && a < 10; }).toBe(true);
  await page.reload();
  await touch(page, isMobile);
  await expect.poll(async () => { const [a, b, n] = await selection(page); return a === 0 && b === n; }).toBe(true);
  await page.keyboard.type("ab");
  await expect(input(page)).toHaveValue("ab");
});

test("a letter typed at once after the first click is not selected, so the next letter goes after it", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  const selected = await page.locator(".conv-in").evaluate(async (el: HTMLTextAreaElement) => {
    el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    el.focus();
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    el.value = "a";
    el.setSelectionRange(1, 1);
    el.dispatchEvent(new InputEvent("input", { inputType: "insertText", data: "a", bubbles: true }));
    await new Promise((r) => setTimeout(r, 50));
    return [el.selectionStart, el.selectionEnd];
  });
  expect(selected).toEqual([1, 1]);
});

test("a paste right after the first click or tap replaces the sample", async ({ page, isMobile }) => {
  await page.goto("/nudi-to-unicode/");
  await touch(page, isMobile);
  await expect.poll(async () => { const [a, b, n] = await selection(page); return a === 0 && b === n; }).toBe(true);
  await pasteAtCursor(page, NUDI);
  await expect(input(page)).toHaveValue(NUDI);
  await expect(output(page)).toHaveText(UNICODE);
});

/** Pastes as the browser does: the page may take the paste itself; otherwise the text goes in at the selection. */
async function pasteAtCursor(page: Page, text: string): Promise<void> {
  // Firefox gives a script's paste event no text, so there the text goes through the clipboard.
  if (page.context().browser()?.browserType().name() === "firefox") {
    const at = await selection(page);
    await page.evaluate((text) => {
      const source = document.createElement("textarea");
      source.id = "paste-source";
      source.value = text;
      document.body.append(source);
      source.select();
    }, text);
    await page.keyboard.press("ControlOrMeta+c");
    await input(page).evaluate((el: HTMLTextAreaElement, [start, end]) => {
      document.getElementById("paste-source")!.remove();
      el.focus();
      el.setSelectionRange(start, end);
    }, at);
    await page.keyboard.press("ControlOrMeta+v");
    return;
  }
  await input(page).evaluate((el: HTMLTextAreaElement, text) => {
    const data = new DataTransfer();
    data.setData("text/plain", text);
    if (el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }))) {
      el.setRangeText(text, el.selectionStart, el.selectionEnd, "end");
      el.dispatchEvent(new InputEvent("input", { inputType: "insertFromPaste", bubbles: true }));
    }
  }, text);
}

for (const [path, pasted, converted] of [["/nudi-to-unicode/", NUDI, UNICODE], ["/unicode-to-nudi/", UNICODE, NUDI]] as const) {
  test(`on ${path}, a paste after a second tap or click still replaces the sample, and 1 undo brings the sample back`, async ({ page, isMobile }) => {
    await page.goto(path);
    const sample = await input(page).inputValue();
    const result = await output(page).textContent();
    await touch(page, isMobile);
    await expect.poll(async () => { const [a, b, n] = await selection(page); return a === 0 && b === n; }).toBe(true);
    await touch(page, isMobile, { x: 30, y: 20 });
    await expect.poll(async () => { const [a, b] = await selection(page); return a === b; }).toBe(true);
    await pasteAtCursor(page, pasted);
    await expect(input(page)).toHaveValue(pasted);
    await expect(output(page)).toHaveText(converted);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(input(page)).toHaveValue(sample);
    await expect(output(page)).toHaveText(result!);
  });
}

test("once the sample is replaced, a paste goes in at the cursor", async ({ page, isMobile }) => {
  await page.goto("/nudi-to-unicode/");
  await touch(page, isMobile);
  await expect.poll(async () => { const [a, b, n] = await selection(page); return a === 0 && b === n; }).toBe(true);
  await page.keyboard.type("ab");
  await input(page).evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(1, 1));
  await pasteAtCursor(page, "PÀ");
  await expect(input(page)).toHaveValue("aPÀb");
});

test("a file opened on Unicode to Nudi says what has no Nudi glyph, along with the file's name", async ({ page }) => {
  await page.goto("/unicode-to-nudi/");
  await page.locator(".conv-file").setInputFiles({ name: "letter.txt", mimeType: "text/plain", buffer: Buffer.from("ಕನ್ನಡ abc", "utf8") });
  await expect(status(page)).toContainText("letter.txt");
  await expect(status(page)).toContainText("3 characters have no Nudi glyph and stayed as typed.");
});

test("moving the cursor starts a new undo step, by key or by click", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  await typeInto(page, "abc");
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowLeft");
  await page.keyboard.type("x");
  await expect(input(page)).toHaveValue("xabc");
  await page.locator(".conv-in").evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(2, 2));
  await page.keyboard.type("y");
  await expect(input(page)).toHaveValue("xaybc");
  await presses(page, "ControlOrMeta+z", ["xabc", "abc"]);
  await presses(page, "ControlOrMeta+Shift+z", ["xabc", "xaybc"]);
});

/** Moves text in the box the way a drag does: the browser deletes it and drops it, in an order of its own, then the drag ends. */
async function drag(page: Page, edits: { type: "deleteByDrag" | "insertFromDrop"; start: number; end: number; text: string }[], from: [number, number]): Promise<void> {
  await page.locator(".conv-in").evaluate(
    (el: HTMLTextAreaElement, { edits, from }) => {
      el.focus();
      el.setSelectionRange(...from);
      el.dispatchEvent(new DragEvent("dragstart", { bubbles: true }));
      for (const { type, start, end, text } of edits) {
        el.dispatchEvent(new InputEvent("beforeinput", { inputType: type, bubbles: true, cancelable: true }));
        el.setRangeText(text, start, end, "end");
        el.dispatchEvent(new InputEvent("input", { inputType: type, bubbles: true }));
      }
      el.dispatchEvent(new DragEvent("dragend", { bubbles: true }));
    },
    { edits, from },
  );
}

test("moving text by dragging it is 1 undo step, whichever order the browser sends its parts in", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  await typeInto(page, "one two");
  await drag(page, [{ type: "deleteByDrag", start: 0, end: 4, text: "" }, { type: "insertFromDrop", start: 3, end: 3, text: " one" }], [0, 4]);
  await expect(input(page)).toHaveValue("two one");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(input(page)).toHaveValue("one two");
  expect(await page.locator(".conv-in").evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el.selectionEnd])).toEqual([0, 4]);
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(input(page)).toHaveValue("two one");
  await drag(page, [{ type: "insertFromDrop", start: 0, end: 0, text: "one " }, { type: "deleteByDrag", start: 7, end: 11, text: "" }], [3, 7]);
  await expect(input(page)).toHaveValue("one two");
  await presses(page, "ControlOrMeta+z", ["two one", "one two"]);
});

test("dragging text out of the box is 1 undo step", async ({ page }) => {
  await page.goto("/nudi-to-unicode/");
  await typeInto(page, "one two");
  await drag(page, [{ type: "deleteByDrag", start: 3, end: 7, text: "" }], [3, 7]);
  await expect(input(page)).toHaveValue("one");
  await page.keyboard.type("s");
  await expect(input(page)).toHaveValue("ones");
  await presses(page, "ControlOrMeta+z", ["one", "one two"]);
});

test("side by side, the 2 boxes start level even when a button row wraps", async ({ page, isMobile }) => {
  test.skip(isMobile, "On a phone the boxes stack.");
  for (const width of [768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/unicode-to-nudi/");
    await page.locator("#conv-out-label").evaluate((el) => (el.textContent = "A label long enough to push the buttons onto a second row"));
    const heads = await page.locator(".conv-head").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    expect(Math.max(...heads), `${width}: a row wraps`).toBeGreaterThan(45);
    const [a, b] = await Promise.all([input(page).boundingBox(), output(page).boundingBox()]);
    expect(Math.abs(a!.y - b!.y), `${width}: box tops`).toBeLessThan(1);
  }
});
