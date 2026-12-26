// Wikitext to plain text, for the few constructs the literature pages use.

// Sample text the Kannada edit toolbar inserts, left behind on some pages.
const TOOLBAR = new RegExp(["ದೊಡ್ಡ ಪಠ್ಯ", "ಸಣ್ಣ ಪಠ್ಯ", "ಶಿರೋಲೇಖ"].join("|").normalize("NFC"), "g");

/** The text of a wiki line with links, emphasis, references, templates and HTML removed. */
export function plain(text: string): string {
  return text
    .normalize("NFC")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref[^>]*\/>/gi, "")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/\{\{[^{}]*\}\}/g, "")
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/\[https?:\/\/\S+(?: ([^\]]*))?\]/g, "$1")
    // ``...'' is a quotation, not italics: keep it as curly quotes before the wiki quote marks go.
    .replace(/``([^`\n]*?)''(?!')/g, "“$1”")
    .replace(/'{2,}/g, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/&nbsp;/g, " ")
    .replace(TOOLBAR, "")
    .replace(/^[ \t]*=+[ \t]*|[ \t]*=+[ \t]*$/gm, "")
    .replace(/[ \t ]+/g, " ");
}

/** The value of a template parameter, up to the next parameter or the template's closing braces. */
export function param(wikitext: string, name: string): string | undefined {
  const at = wikitext.search(new RegExp(`\\|\\s*${name}\\s*=`));
  if (at < 0) return undefined;
  const start = wikitext.indexOf("=", at) + 1;
  let depth = 0;
  for (let i = start; i < wikitext.length; i++) {
    const two = wikitext.slice(i, i + 2);
    if (two === "{{" || two === "[[") (depth++, i++);
    else if (two === "]]") (depth--, i++);
    else if (two === "}}") {
      if (depth === 0) return wikitext.slice(start, i);
      depth--;
      i++;
    } else if (depth === 0 && wikitext[i] === "|" && /^\|\s*[A-Za-z_]+\s*=/.test(wikitext.slice(i, i + 40))) return wikitext.slice(start, i);
  }
  return wikitext.slice(start);
}

/** The text inside <poem> blocks, joined, if the page has any. */
export function poemBlocks(wikitext: string): string | undefined {
  const blocks = [...wikitext.matchAll(/<poem[^>]*>([\s\S]*?)<\/poem>/gi)].map((m) => m[1] ?? "");
  return blocks.length ? blocks.join("\n\n") : undefined;
}

/** Titles linked from a page, in order. */
export function links(wikitext: string): string[] {
  return [...wikitext.matchAll(/\[\[([^\]|#:]+)(?:\|[^\]]*)?\]\]/g)].map((m) => (m[1] ?? "").trim());
}

/**
 * Lines grouped into stanzas. Wikisource poems separate lines with 1 blank line and stanzas with 2 or more on some
 * pages; when most lines are apart like that, 1 blank line is a line break.
 */
export function stanzas(text: string): string[][] {
  const raw = text.split("\n").map((l) => l.trim());
  const filled = raw.filter(Boolean).length;
  const singles = raw.filter((l, i) => !l && raw[i - 1] && raw[i + 1]).length;
  const gap = singles > filled * 0.4 ? 2 : 1;
  const out: string[][] = [];
  let cur: string[] = [];
  let blank = 0;
  for (const line of raw) {
    if (!line) {
      blank++;
      continue;
    }
    if (blank >= gap && cur.length) (out.push(cur), (cur = []));
    blank = 0;
    cur.push(line);
  }
  if (cur.length) out.push(cur);
  return out;
}
