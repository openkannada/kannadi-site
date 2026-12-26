// Loads every built page at 6 widths, light and dark, and fails on horizontal scroll (with and without
// every answer open), layout shift, Kannada text cut by an ancestor that hides overflow, or an illustration whose
// animation does not end on its rest frame. On 3 phone screens it fails when the editor's writing area starts low,
// its toolbar is out of reach, the home page's paste box is below the first screen, or a converter page's boxes start
// below it. It fails when the header is wider than the narrowest phone or a menu runs off a short window. It prints
// the pages of words and lessons, and fails when 1 takes too many A4 sheets or a table runs out of its column. With
// --shots DIR it also saves a screenshot of each: node scripts/layout-check.ts [dist] [--shots DIR] [--phones]
import { mkdirSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";

import puppeteer from "puppeteer-core";

import { isLibraryPath, layoutSample } from "../src/content/literature/library.ts";
import { PAGES } from "../src/content/pages.ts";
import { pagePath } from "../src/content/site.ts";
import { MENU_SCREENS, NARROWEST, PHONES, SHEETS_MAX, WIDTHS, frameDrift, isClipped, layoutProblems, misaligned, phoneProblems, printProblems, type Card, type Measure, type PhoneMeasure } from "../src/lib/layout.ts";
import { chrome, serve } from "./browser.ts";

const args = process.argv.slice(2);
const dist = args.find((a) => !a.startsWith("--") && args[args.indexOf(a) - 1] !== "--shots") ?? "dist";
const shots = args.includes("--shots") ? args[args.indexOf("--shots") + 1] : undefined;
// --phones runs only the first-screen checks on phones, which take seconds rather than minutes.
const phonesOnly = args.includes("--phones");
if (shots) mkdirSync(shots, { recursive: true });
const CHROME = chrome();
const { server, port } = serve(dist);

// Library pages share 1 template, so a sample of them stands for the thousands.
const sample = new Set(layoutSample());
const CONVERTER_PATHS = new Set(PAGES.filter((p) => p.kind === "tool" && p.converter).map((p) => pagePath(p.slug)));
const pages = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && e.name === "index.html")
  .map((e) => `/${relative(dist, e.parentPath).split(sep).join("/")}/`.replace("//", "/"))
  .filter((path) => !isLibraryPath(path) || sample.has(path))
  .sort();

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const problems: string[] = [];
let printed = 0;
try {
  for (const path of phonesOnly ? [] : pages) {
    for (const scheme of ["light", "dark"] as const) {
      const page = await browser.newPage();
      // Screenshots show each illustration's final frame, as reduced motion does.
      await page.emulateMediaFeatures([
        { name: "prefers-color-scheme", value: scheme },
        ...(shots ? [{ name: "prefers-reduced-motion", value: "reduce" }] : []),
      ]);
      await page.evaluateOnNewDocument(() => {
        (globalThis as unknown as { __cls: number }).__cls = 0;
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
            if (!e.hadRecentInput) (globalThis as unknown as { __cls: number }).__cls += e.value;
          }
        }).observe({ type: "layout-shift", buffered: true });
      });
      for (const width of WIDTHS) {
        await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
        await page.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: "networkidle0" });
        await new Promise((r) => setTimeout(r, 300));
        const seen = await page.evaluate(() => {
          // Kannada text in the page, measured by its glyph boxes, against every ancestor that hides overflow.
          const texts = [...document.querySelectorAll<HTMLElement>("main [lang='kn'], main:lang(kn) h1, main:lang(kn) p")].filter(
            (el) => el.getClientRects().length && !(el instanceof SVGElement) && !el.closest("svg"),
          );
          return texts.map((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            const r = range.getBoundingClientRect();
            const clippers = [];
            for (let a: HTMLElement | null = el; a && a !== document.body; a = a.parentElement) {
              const s = getComputedStyle(a);
              // An ellipsis is a deliberate cut; a scroller lets the text be reached.
              if (s.textOverflow === "ellipsis") break;
              const x = /hidden|clip/.test(s.overflowX);
              const y = /hidden|clip/.test(s.overflowY);
              if (!x && !y) continue;
              const b = a.getBoundingClientRect();
              clippers.push({ box: { left: b.left, top: b.top, right: b.right, bottom: b.bottom }, x, y });
            }
            return { text: el.textContent?.trim().slice(0, 20) ?? "", box: { left: r.left, top: r.top, right: r.right, bottom: r.bottom }, clippers };
          });
        });
        const m: Measure = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          cls: (globalThis as unknown as { __cls: number }).__cls,
          clippedKannada: [],
        }));
        m.clippedKannada = seen.filter((t) => isClipped(t.box, t.clippers)).map((t) => t.text);
        for (const p of layoutProblems(m)) problems.push(`${path} ${width}px ${scheme}: ${p}`);
        const rows: { name: string; cards: Card[] }[] = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>("[data-cards]")].map((list) => ({
            name: list.dataset.cards || list.className,
            cards: [...list.children].filter((c) => c.getBoundingClientRect().height > 0).map((c) => {
              const r = c.getBoundingClientRect();
              const parts: Record<string, number> = {};
              for (const p of c.querySelectorAll<HTMLElement>("[data-align]")) if (p.getBoundingClientRect().height > 0) parts[p.dataset.align!] = p.getBoundingClientRect().top;
              return { top: r.top, bottom: r.bottom, width: r.width, parts };
            }),
          })),
        );
        for (const { name, cards } of rows) for (const p of misaligned(cards)) problems.push(`${path} ${width}px ${scheme}: in ${name}, ${p}`);
        const openWidth = await page.evaluate(() => {
          for (const d of document.querySelectorAll("main details")) (d as HTMLDetailsElement).open = true;
          return document.documentElement.scrollWidth;
        });
        if (openWidth > m.innerWidth) problems.push(`${path} ${width}px ${scheme}: scrolls sideways to ${openWidth}px with every answer open`);
        if (shots) await page.screenshot({ path: join(shots, `${path.replace(/\//g, "_") || "_"}-${width}-${scheme}.png`), fullPage: true });
      }
      // Every illustration's animation must end on its rest frame, so motion and no motion agree.
      if (!shots) {
        const drift = await page.evaluate(() => {
          document.documentElement.classList.remove("illo-wait");
          const snap = (svg: Element) =>
            [...svg.querySelectorAll("*")].map((c) => {
              const s = getComputedStyle(c);
              return `${c.getAttribute("class") ?? c.tagName}|${s.opacity}|${s.fillOpacity}|${s.transform}|${s.filter}|${s.clipPath}|${s.strokeDashoffset}`;
            });
          return [...document.querySelectorAll(".illo")].map((svg) => {
            svg.classList.remove("is-in");
            const rest = snap(svg);
            svg.classList.add("is-in");
            for (const a of svg.getAnimations({ subtree: true })) a.finish();
            return { name: svg.getAttribute("class") ?? "", rest, final: snap(svg) };
          });
        });
        for (const d of drift) for (const part of frameDrift(d.rest, d.final)) problems.push(`${path} ${scheme}: ${d.name} ends away from its rest frame at ${part}`);
      }
      await page.close();
    }
  }
  // On a phone's first screen the editor's writing area starts high with its toolbar in reach, and the home page shows the paste box.
  const phone = await browser.newPage();
  for (const path of pages) {
    for (const [width, height] of PHONES) {
      await phone.setViewport({ width, height, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
      await phone.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: "networkidle0" });
      await phone.evaluate(() => document.fonts.ready);
      const m: PhoneMeasure = await phone.evaluate(() => {
        const box = (sel: string) => document.querySelector(sel)?.getBoundingClientRect();
        const sheet = box(".editor .sheet");
        const toolbar = box(".editor .toolbar");
        const paste = box("#handoff-text");
        const input = box(".conv-in");
        const result = box(".conv-out");
        return {
          height: window.innerHeight,
          ...(sheet ? { sheetTop: sheet.top } : {}),
          ...(toolbar ? { toolbar: { top: toolbar.top, bottom: toolbar.bottom } } : {}),
          ...(paste ? { pasteBottom: paste.bottom } : {}),
          ...(input && result ? { boxes: { inputBottom: input.bottom, resultTop: result.top } } : {}),
        };
      });
      const expects = { sheet: path === "/editor/" || path === "/kn/", paste: path === "/", boxes: CONVERTER_PATHS.has(path) };
      for (const p of phoneProblems({ ...m, expects })) problems.push(`${path} phone ${width}x${height}: ${p}`);
    }
  }
  await phone.close();
  // The header is the same on every page, so the home page of each language stands for the rest.
  const header = await browser.newPage();
  for (const path of ["/", "/kn/"]) {
    await header.setViewport({ width: NARROWEST, height: 568 });
    await header.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: "networkidle0" });
    const right = await header.evaluate(() => Math.max(...[...document.querySelectorAll(".site-header *")].map((e) => e.getBoundingClientRect().right)));
    if (right > NARROWEST) problems.push(`${path} ${NARROWEST}px: the header ends at ${Math.round(right)}px`);
    for (const [width, height, id] of MENU_SCREENS) {
      await header.setViewport({ width, height });
      await header.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: "networkidle0" });
      const bottom = await header.evaluate((menu) => {
        const pop = document.getElementById(menu)!;
        pop.showPopover();
        const last = [...pop.querySelectorAll(".menu-item")].reduce((a, b) => (b.getBoundingClientRect().bottom > a.getBoundingClientRect().bottom ? b : a));
        pop.scrollTop = pop.scrollHeight;
        return Math.max(pop.getBoundingClientRect().bottom, last.getBoundingClientRect().bottom);
      }, id);
      if (bottom > height) problems.push(`${path} ${width}x${height}: ${id} ends at ${Math.round(bottom)}px, out of reach`);
    }
  }
  await header.close();
  const paper = await browser.newPage();
  await paper.emulateMediaType("print");
  await paper.setViewport({ width: 718, height: 1047 }); // A4 less its margins of 1 cm, at 96 px to the inch
  for (const path of phonesOnly ? [] : pages) {
    await paper.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: "networkidle0" });
    const wide = await paper.evaluate(() => {
      const tables = [...document.querySelectorAll<HTMLTableElement>("main .numbers")];
      if (!tables.length) return null;
      const text = tables[0]!.closest(".prose-kn")!;
      const column = (text.clientWidth - parseFloat(getComputedStyle(text).columnGap)) / 2;
      // By the row, since a table that goes on in the next column measures as wide as both.
      return tables.filter((t) => [...t.rows].some((r) => r.getBoundingClientRect().width > column + 1)).map((t) => t.textContent!.trim().slice(0, 30));
    });
    if (!wide) continue;
    const pdf = Buffer.from(await paper.pdf({ format: "A4", margin: { top: "1cm", bottom: "1cm", left: "1cm", right: "1cm" } })).toString("latin1");
    printed++;
    for (const p of printProblems({ sheets: pdf.match(/\/Type \/Page\b/g)?.length ?? Infinity, wide })) problems.push(`${path} on paper: ${p}`);
  }
  await paper.close();
} finally {
  await browser.close();
  server.close();
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`Layout: ${pages.length} pages at ${WIDTHS.length} widths in light and dark, with no horizontal scroll, layout shift, clipped Kannada or cards out of line, and every illustration ending on its rest frame; on ${PHONES.length} phone screens the editor, the paste box and the converter boxes show on the first screen; the header fits ${NARROWEST}px and its menus fit short windows; ${printed} pages of words print on ${SHEETS_MAX} A4 sheets or fewer.`);
