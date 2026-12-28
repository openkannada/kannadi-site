// Headings, lists, quotes, bold, italic, underline and links on the ProseMirror editor, with the typing modes in them.
import { readFile } from "node:fs/promises";

import { expect, type Page } from "@playwright/test";

import { docText, focusDoc, isPhone, NEXT, openEditor, openMenu, paste, suggestions, test } from "./editor.ts";

/** The document's HTML, for checking its structure. */
// Safari on an iPhone leaves an empty style attribute on a list it wraps.
const html = (page: Page) =>
  page.evaluate(() => document.getElementById("doc")!.innerHTML.replace(/<br class="ProseMirror-trailingBreak">/g, "").replace(/ style=""/g, ""));

const reload = async (page: Page) => {
  await page.waitForTimeout(700);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.classList.contains("ready"));
};

/** Enter, with the moment a phone gives; an emulated iPhone splits the line only after 200ms. */
const enter = async (page: Page) => {
  await page.keyboard.press("Enter");
  if (isPhone(page)) await page.waitForTimeout(250);
};

const format = async (page: Page, name: string) => {
  await openMenu(page, "format-menu");
  const item = page.locator(`#format-menu [data-format="${name}"]`);
  await (isPhone(page) ? item.tap() : item.click());
};

test.describe("on the ProseMirror editor", () => {
  test.skip(!NEXT, "Formats are on the ProseMirror editor, behind ?editor=next.");

  test("Ctrl+B, I and U format what is typed next, and the formats stay after a reload", async ({ page, browserName }) => {
    test.skip(isPhone(page), "Phones format from the menu.");
    test.skip(browserName === "webkit", "Safari takes Cmd+U for itself in a Playwright run; the menu covers underline there.");
    await openEditor(page);
    await focusDoc(page);
    await page.keyboard.insertText("ಕನ್ನಡ ");
    await page.keyboard.press("ControlOrMeta+b");
    await page.keyboard.insertText("ನಾಡು");
    await page.keyboard.press("ControlOrMeta+b");
    await page.keyboard.press("ControlOrMeta+i");
    await page.keyboard.insertText(" ನುಡಿ");
    expect(await html(page)).toBe("<p>ಕನ್ನಡ <strong>ನಾಡು</strong><em> ನುಡಿ</em></p>");
    await reload(page);
    expect(await html(page)).toBe("<p>ಕನ್ನಡ <strong>ನಾಡು</strong><em> ನುಡಿ</em></p>");
  });

  test("words typed in English letters with bold on come out bold, and a fix inside bold stays bold", async ({ page }) => {
    test.skip(isPhone(page), "Phones format from the menu; the menu test covers them.");
    await openEditor(page, { mode: "english" });
    await focusDoc(page);
    await page.keyboard.press("ControlOrMeta+b");
    await page.keyboard.type("namaskara ");
    await expect.poll(() => html(page)).toBe("<p><strong>ನಮಸ್ಕಾರ </strong></p>");
    // A broken syllable in bold text, fixed from its card.
    await page.keyboard.press("Alt+Digit1");
    await page.keyboard.insertText("ಕ್ಾ");
    await expect(page.locator("#problem-count")).toHaveText("1");
    await page.keyboard.press("F8");
    await page.keyboard.press("Enter");
    await expect(page.locator("#problems")).toBeHidden();
    expect(await html(page)).toMatch(/^<p><strong>ನಮಸ್ಕಾರ [^<]+<\/strong><\/p>$/u);
  });

  test("pasted lines broken with <br> and preformatted text keep their lines and spaces", async ({ page }) => {
    await openEditor(page);
    await focusDoc(page);
    await paste(page, { html: "<p>ಒಂದು<br>ಎರಡು</p>ಮೂರು<br>ನಾಲ್ಕು<pre>ಐದು\n  ಆರು</pre>", plain: "ಒಂದು\nಎರಡು\nಮೂರು\nನಾಲ್ಕು\nಐದು\n  ಆರು" });
    await expect.poll(() => docText(page)).toBe("ಒಂದು\nಎರಡು\nಮೂರು\nನಾಲ್ಕು\nಐದು\n  ಆರು");
  });

  test("a break at the end of a pasted line, or of preformatted text, adds no blank line", async ({ page }) => {
    await openEditor(page);
    await focusDoc(page);
    // How many editors write a line, a blank line and a line.
    await paste(page, { html: "<p>ಒಂದು<br></p><p><br></p><p>ಎರಡು<br><br></p><pre>ಮೂರು\n</pre>", plain: "ಒಂದು\n\nಎರಡು\n\nಮೂರು" });
    await expect.poll(() => docText(page)).toBe("ಒಂದು\n\nಎರಡು\n\nಮೂರು");
  });

  test("a fix of a word that is a whole link keeps the link", async ({ page }) => {
    test.skip(isPhone(page), "F8 is a desktop key; the fix card is the same on phones.");
    await openEditor(page);
    await focusDoc(page);
    await page.keyboard.insertText("ಕ್ಾ");
    // The problems chip shows when the check ends and moves the toolbar, so the Format button is clicked after it.
    await expect(page.locator("#problem-count")).toHaveText("1");
    await page.keyboard.press("ControlOrMeta+a");
    await openMenu(page, "format-menu");
    await page.locator("#link-href").fill("https://openkannada.org/");
    await page.locator("#format-link [type=submit]").click();
    expect(await html(page)).toMatch(/^<p><a href="https:\/\/openkannada.org\/"[^>]*>ಕ್ಾ<\/a><\/p>$/u);
    await expect(page.locator("#problem-count")).toHaveText("1");
    // The stray sign at the end of the link, replaced with a letter, so new text goes where the link ends.
    await page.keyboard.press("F8");
    await page.locator("#pop-input").fill("ಕ");
    await page.getByRole("button", { name: "Replace", exact: true }).click();
    await expect(page.locator("#problems")).toBeHidden();
    expect(await html(page)).toMatch(/^<p><a href="https:\/\/openkannada.org\/"[^>]*>ಕ್ಕ<\/a><\/p>$/u);
  });

  test("a kept document's link to a script is dropped when it opens", async ({ page }) => {
    await openEditor(page);
    await focusDoc(page);
    await page.keyboard.insertText("ಕೊಂಡಿ");
    await page.waitForTimeout(800);
    // Leave the editor, whose own save on leaving would write over the change, then change the kept copy as another
    // program or an old version might, and open it again.
    await page.goto("/");
    await page.evaluate(async () => {
      localStorage.removeItem("kannadi.pending.v1");
      const id = JSON.parse(localStorage.getItem("kannadi.current.v1")!) as string;
      const db = await new Promise<IDBDatabase>((done) => {
        const open = indexedDB.open("kannadi");
        open.onsuccess = () => done(open.result);
      });
      const store = db.transaction("documents", "readwrite").objectStore("documents");
      const row = await new Promise<Record<string, unknown>>((done) => {
        const get = store.get(id);
        get.onsuccess = () => done(get.result as Record<string, unknown>);
      });
      const link = { type: "link", attrs: { href: "javascript:alert(1)" } };
      row["doc"] = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "ಕೊಂಡಿ", marks: [link] }] }] };
      await new Promise((done) => {
        const put = db.transaction("documents", "readwrite").objectStore("documents").put(row);
        put.onsuccess = done;
      });
      db.close();
    });
    await openEditor(page);
    await expect.poll(() => html(page)).toBe("<p>ಕೊಂಡಿ</p>");
  });

  test("HTML files in UTF-16, as Word saves a web page, and in Windows-1252 open as written", async ({ page }) => {
    await openEditor(page);
    const html16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("<html><body><h2>ಶೀರ್ಷಿಕೆ</h2><p>ಪಠ್ಯ</p></body></html>", "utf16le")]);
    await page.locator("#file").setInputFiles({ name: "page.htm", mimeType: "text/html", buffer: html16 });
    await expect.poll(() => html(page)).toBe("<h2>ಶೀರ್ಷಿಕೆ</h2><p>ಪಠ್ಯ</p>");
    // An older page in Windows-1252, with nothing to convert.
    const latin = Buffer.from([...Buffer.from("<html><body><p>Caf"), 0xe9, ...Buffer.from(" Bengaluru</p></body></html>")]);
    await page.locator("#file").setInputFiles({ name: "old.html", mimeType: "text/html", buffer: latin });
    await expect.poll(() => html(page)).toBe("<p>Café Bengaluru</p>");
  });

  test("the menu makes headings, lists and quotes, shows what applies, and Text takes them back", async ({ page }) => {
    await openEditor(page);
    await focusDoc(page);
    await page.keyboard.insertText("ಶೀರ್ಷಿಕೆ");
    await format(page, "h1");
    expect(await html(page)).toBe("<h1>ಶೀರ್ಷಿಕೆ</h1>");
    await openMenu(page, "format-menu");
    await expect(page.locator('#format-menu [data-format="h1"]')).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator('#format-menu [data-format="paragraph"]')).toHaveAttribute("aria-pressed", "false");
    await page.keyboard.press("Escape");
    await format(page, "paragraph");
    expect(await html(page)).toBe("<p>ಶೀರ್ಷಿಕೆ</p>");
    await format(page, "bullet");
    expect(await html(page)).toBe("<ul><li><p>ಶೀರ್ಷಿಕೆ</p></li></ul>");
    await format(page, "paragraph");
    expect(await html(page)).toBe("<p>ಶೀರ್ಷಿಕೆ</p>");
    await format(page, "quote");
    expect(await html(page)).toBe("<blockquote><p>ಶೀರ್ಷಿಕೆ</p></blockquote>");
    await page.keyboard.press("ControlOrMeta+z");
    expect(await html(page)).toBe("<p>ಶೀರ್ಷಿಕೆ</p>");
  });

  test("# , - , 1. and > at the start of a line make a heading, lists and a quote, in English letters too", async ({ page }) => {
    await openEditor(page, { mode: "english" });
    await focusDoc(page);
    await page.keyboard.type("# namaskara");
    await enter(page);
    await page.keyboard.type("- kannada");
    await enter(page);
    await page.keyboard.type("naadu");
    await enter(page);
    await enter(page);
    await page.keyboard.type("1. ondu");
    await enter(page);
    await enter(page);
    await page.keyboard.type("> mane");
    await expect.poll(() => html(page)).toBe(
      "<h1>ನಮಸ್ಕಾರ</h1><ul><li><p>ಕನ್ನಡ</p></li><li><p>ನಾಡು</p></li></ul><ol><li><p>ಒಂದು</p></li></ol><blockquote><p>ಮನೆ</p></blockquote>",
    );
    expect(await docText(page)).toBe("ನಮಸ್ಕಾರ\nಕನ್ನಡ\nನಾಡು\nಒಂದು\nಮನೆ");
  });

  test("suggestions and Backspace work inside a list item", async ({ page }) => {
    await openEditor(page, { mode: "english" });
    await focusDoc(page);
    await page.keyboard.type("- til");
    expect(await suggestions(page)).toContain("ತಿಳಿ");
    await page.keyboard.press("Backspace");
    await page.keyboard.type("l ");
    await expect.poll(() => html(page)).toMatch(/^<ul><li><p>[ಀ-೿]+ <\/p><\/li><\/ul>$/u);
  });

  test("a link goes on the selected words, and an address that is not on the web is refused", async ({ page }) => {
    await openEditor(page);
    await focusDoc(page);
    await page.keyboard.insertText("ಓಪನ್ ಕನ್ನಡ");
    await page.keyboard.press("ControlOrMeta+a");
    await openMenu(page, "format-menu");
    await page.locator("#link-href").fill("javascript:alert(1)");
    await page.locator("#format-link [type=submit]").click();
    expect(await html(page)).toBe("<p>ಓಪನ್ ಕನ್ನಡ</p>");
    await openMenu(page, "format-menu");
    await page.locator("#link-href").fill("https://openkannada.org/");
    await page.locator("#format-link [type=submit]").click();
    expect(await html(page)).toBe('<p><a href="https://openkannada.org/" rel="noopener noreferrer">ಓಪನ್ ಕನ್ನಡ</a></p>');
  });

  test("pasted HTML keeps its headings, lists and bold, and drops what it cannot hold", async ({ page }) => {
    await openEditor(page);
    await focusDoc(page);
    await paste(page, {
      html: '<h2>ವರದಿ</h2><ul><li>ಒಂದು</li><li><b>ಎರಡು</b></li></ul><p><i>ಓರೆ</i> <img src="x.png"><script>x()</script></p>',
      plain: "ವರದಿ\nಒಂದು\nಎರಡು\nಓರೆ",
    });
    await expect.poll(() => html(page)).toBe("<h2>ವರದಿ</h2><ul><li><p>ಒಂದು</p></li><li><p><strong>ಎರಡು</strong></p></li></ul><p><em>ಓರೆ</em></p>");
  });

  test("bold, italic and underline set with styles, as Google Docs copies them, are kept", async ({ page, browserName }) => {
    test.skip(browserName === "firefox", "Firefox copies what it draws, and this page's policy blocks inline styles, so a styled copy here carries none.");
    await openEditor(page);
    await focusDoc(page);
    await paste(page, {
      html: '<b style="font-weight:normal" id="docs-internal-guid-1"><p><span style="font-weight:700">ದಪ್ಪ</span> <span style="font-style:italic">ಓರೆ</span> <span style="text-decoration:underline">ಗೆರೆ</span></p></b>',
      plain: "ದಪ್ಪ ಓರೆ ಗೆರೆ",
    });
    await expect.poll(() => html(page)).toBe("<p><strong>ದಪ್ಪ</strong> <em>ಓರೆ</em> <u>ಗೆರೆ</u></p>");
  });

  test("HTML saved with formats opens again with them", async ({ page }) => {
    await openEditor(page);
    await focusDoc(page);
    await page.keyboard.type("# ");
    await page.keyboard.insertText("ಶೀರ್ಷಿಕೆ");
    await enter(page);
    await page.keyboard.type("- ");
    await page.keyboard.insertText("ಒಂದು  ಎರಡು");
    const structure = await html(page);
    await openMenu(page, "save-menu");
    const [download] = await Promise.all([page.waitForEvent("download"), page.locator('[data-export="html"]').click()]);
    const body = await readFile(await download.path(), "utf8");
    expect(body).toContain("<h1>ಶೀರ್ಷಿಕೆ</h1>");
    await openMenu(page, "tools-menu");
    await page.locator('[data-run="new"]').click();
    await expect.poll(() => docText(page)).toBe("");
    await page.locator("#file").setInputFiles({ name: "saved.html", mimeType: "text/html", buffer: Buffer.from(body) });
    await expect.poll(() => html(page)).toBe(structure);
  });

  test("a Word file saved with formats opens again with them", async ({ page }) => {
    await openEditor(page);
    await focusDoc(page);
    await page.keyboard.type("# ");
    await page.keyboard.insertText("ವರದಿ");
    await enter(page);
    await page.keyboard.type("- ");
    await page.keyboard.insertText("ಒಂದು");
    await enter(page);
    await page.keyboard.insertText("ಎರಡು");
    await enter(page);
    await enter(page);
    await page.keyboard.type("1. ");
    await page.keyboard.insertText("ಮೊದಲು");
    await enter(page);
    await enter(page);
    await page.keyboard.type("> ");
    await page.keyboard.insertText("ಉಲ್ಲೇಖ");
    const structure = await html(page);
    expect(structure).toBe("<h1>ವರದಿ</h1><ul><li><p>ಒಂದು</p></li><li><p>ಎರಡು</p></li></ul><ol><li><p>ಮೊದಲು</p></li></ol><blockquote><p>ಉಲ್ಲೇಖ</p></blockquote>");
    await openMenu(page, "save-menu");
    const [download] = await Promise.all([page.waitForEvent("download"), page.locator('[data-export="docx"]').click()]);
    const body = await readFile(await download.path());
    await openMenu(page, "tools-menu");
    await page.locator('[data-run="new"]').click();
    await expect.poll(() => docText(page)).toBe("");
    await page.locator("#file").setInputFiles({ name: "saved.docx", mimeType: "application/octet-stream", buffer: body });
    await expect.poll(() => html(page)).toBe(structure);
  });

  test("a Word file in a Nudi font opens converted, with its heading, list and bold", async ({ page }) => {
    const { writeZip } = await import("../src/editor/zip.ts");
    const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
    const body =
      `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Nudi 01 e"/></w:rPr><w:t>PÀ£ÀßqÀ</w:t></w:r></w:p>` +
      `<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Nudi 01 e"/><w:b/></w:rPr><w:t>PÀ£ÀßqÀ</w:t></w:r></w:p>`;
    const docx = await writeZip([
      ["word/document.xml", `<w:document ${W}><w:body>${body}</w:body></w:document>`],
      ["word/styles.xml", `<w:styles ${W}><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/></w:style></w:styles>`],
      ["word/numbering.xml", `<w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`],
    ]);
    await openEditor(page);
    await page.locator("#file").setInputFiles({ name: "old.docx", mimeType: "application/octet-stream", buffer: Buffer.from(docx) });
    await expect.poll(() => html(page)).toBe("<h1>ಕನ್ನಡ</h1><ul><li><p><strong>ಕನ್ನಡ</strong></p></li></ul>");
    await expect(page.locator("#toast-text")).toContainText("old.docx");
  });

  test("the format menu works on a phone, and the Format button is in the toolbar", async ({ page }) => {
    await openEditor(page);
    await expect(page.locator("#format")).toBeVisible();
    await focusDoc(page);
    await page.keyboard.insertText("ಶೀರ್ಷಿಕೆ");
    await format(page, "h2");
    expect(await html(page)).toBe("<h2>ಶೀರ್ಷಿಕೆ</h2>");
  });

  test("Escape in the text closes the format menu after Bold, which leaves the focus in the text", async ({ page }) => {
    await openEditor(page);
    await focusDoc(page);
    await page.keyboard.insertText("ಕನ್ನಡ");
    await page.keyboard.press("ControlOrMeta+a");
    await format(page, "bold");
    await expect(page.locator("#doc")).toBeFocused();
    await expect(page.locator("#format-menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#format-menu")).toBeHidden();
    expect(await html(page)).toBe("<p><strong>ಕನ್ನಡ</strong></p>");
  });

  test("after select-all, an arrow ends the selection, so the next letter goes beside the text and does not replace it", async ({ page }) => {
    await openEditor(page);
    await focusDoc(page);
    await page.keyboard.insertText("ಕನ್ನಡ");
    // Chromium kept the selection in 2 of 3 tries, so each arrow is tried 3 times.
    for (let i = 0; i < 3; i++) {
      for (const [key, want] of [["ArrowRight", "ಕನ್ನಡx"], ["ArrowLeft", "xಕನ್ನಡ"], ["ArrowDown", "ಕನ್ನಡx"], ["ArrowUp", "xಕನ್ನಡ"]] as const) {
        await page.keyboard.press("ControlOrMeta+a");
        await page.keyboard.press(key);
        await page.keyboard.type("x");
        expect(await docText(page), `${key}, try ${i + 1}`).toBe(want);
        await page.keyboard.press("ControlOrMeta+a");
        await page.keyboard.insertText("ಕನ್ನಡ");
      }
    }
  });
});

test.describe("on today's editor", () => {
  test.skip(NEXT, "Today's editor holds plain text.");

  test("there is no Format button", async ({ page }) => {
    await openEditor(page);
    await expect(page.locator("#format")).toBeHidden();
  });
});
