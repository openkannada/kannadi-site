// Text files for AI assistants and crawlers, made from the built HTML pages.
import { parseHTML } from "linkedom";
import { NodeHtmlMarkdown, type TranslatorConfigFactory } from "node-html-markdown";

export interface BuiltPage {
  /** URL path, such as "/" or "/nudi-to-unicode/". */
  path: string;
  title: string;
  description: string;
  /** The page's main content as markdown. */
  markdown: string;
}

const STRIP = ["script", "style", "noscript", "template", "dialog", "[data-md-skip]", "[aria-hidden='true']", ".sl-anchor-link", "figcaption .sr-only"];

const converter = new NodeHtmlMarkdown({
  bulletMarker: "-",
  codeBlockStyle: "fenced",
  emDelimiter: "*",
  strongDelimiter: "**",
  useLinkReferenceDefinitions: false,
  keepDataImages: false,
});

// The library numbers every list from 1, whatever its start attribute says.
const listItem = converter.translators.get("li") as TranslatorConfigFactory;
converter.translators.set("li", (ctx) => {
  if (ctx.listItemNumber === undefined) return listItem(ctx);
  const start = Number((ctx.node.parentNode as HTMLElement | null)?.getAttribute("start") ?? 1);
  return listItem({ ...ctx, listItemNumber: ctx.listItemNumber + start - 1 });
});

// The library drops the code marks in table cells and escapes the code, so nudi_to_unicode copied with backslashes.
const code = converter.translators.get("code") as TranslatorConfigFactory;
converter.tableCellTranslators.set("code", code);

/** Reads a built page: its title, description and the markdown of its main element. */
export function readPage(html: string, path: string): BuiltPage {
  const { document } = parseHTML(html);
  const main = document.querySelector("main");
  if (!main) throw new Error(`${path} has no <main> element`);
  for (const el of main.querySelectorAll(STRIP.join(","))) el.remove();
  // Styles put a word and its spelling on lines of their own, so in a table cell they touch: ಮರ*mara*ವೃಕ್ಷ*vruksha*.
  for (const el of main.querySelectorAll("td *, th *")) {
    const before = el.previousSibling;
    if (!before || /[\s(]$/.test(before.textContent ?? "") || /^[\s:;,.)]/.test(el.textContent ?? "")) continue;
    const alike = before.nodeType === 1 && (before as Element).tagName === el.tagName && (before as Element).className === el.className;
    el.before(alike ? "; " : " ");
  }
  // Keys to type read as code, and FAQ questions as headings.
  for (const kbd of main.querySelectorAll("kbd")) kbd.replaceWith(Object.assign(document.createElement("code"), { textContent: kbd.textContent }));
  // The docs draw each line of a code block as a div, with no line break in the text.
  for (const pre of main.querySelectorAll("pre")) {
    const lines = [...pre.querySelectorAll(".ec-line")].map((line) => (line.textContent ?? "").replace(/\n$/, ""));
    if (!lines.length) continue;
    const block = Object.assign(document.createElement("code"), { textContent: lines.join("\n"), className: `language-${pre.getAttribute("data-language")}` });
    pre.replaceChildren(block);
  }
  for (const summary of main.querySelectorAll("summary")) {
    const h = document.createElement("h3");
    h.innerHTML = summary.innerHTML;
    summary.replaceWith(h);
  }
  return {
    path,
    title: document.querySelector("title")?.textContent?.trim() ?? path,
    description: document.querySelector('meta[name="description"]')?.getAttribute("content")?.trim() ?? "",
    markdown: tidy(converter.translate(main.innerHTML)),
  };
}

/** 1 blank line at most between blocks. Code blocks keep theirs. */
function tidy(markdown: string): string {
  return markdown.replace(/^( *`{3,})[^]*?^\1$|\n{3,}/gm, (m, fence) => (fence ? m : "\n\n")).trim();
}

/** The markdown mirror of 1 page, with a short front matter. */
export function mirror(page: BuiltPage, url: string): string {
  const yaml = (value: string) => JSON.stringify(value);
  return `---\ntitle: ${yaml(page.title)}\ndescription: ${yaml(page.description)}\nurl: ${yaml(url)}\n---\n\n${page.markdown}\n`;
}

/** The markdown path of a page path: "/x/" serves "/x/index.md". */
export function markdownPath(path: string): string {
  return `${path}index.md`;
}

export interface SiteInfo {
  name: string;
  summary: string;
  details: string[];
  url: (path: string) => string;
}

/** llms.txt: the site in a paragraph, then every page with a link to its markdown. */
export function llmsIndex(pages: BuiltPage[], site: SiteInfo, library: BuiltPage[] = []): string {
  const [home, ...rest] = pages;
  const line = (p: BuiltPage) => `- [${p.title}](${site.url(markdownPath(p.path))}): ${p.description}`;
  const shelves = library.length ? ["## Kannada literature", "", ...library.map(line), ""] : [];
  return [
    `# ${site.name}`,
    "",
    `> ${site.summary}`,
    "",
    ...site.details,
    "",
    "## Home",
    "",
    ...(home ? [line(home)] : []),
    "",
    "## Tools, converters, typing, letters and Open Kannada",
    "",
    ...rest.map(line),
    "",
    ...shelves,
    "## Optional",
    "",
    `- [Full text of every page](${site.url("/llms-full.txt")})`,
    "",
  ].join("\n");
}

/** llms-full.txt: every page's markdown in 1 file. */
export function llmsFull(pages: BuiltPage[], site: SiteInfo): string {
  const sections = pages.map((p) => `# ${p.title}\n\nSource: ${site.url(p.path)}\n\n${p.markdown}`);
  return `# ${site.name}\n\n> ${site.summary}\n\n${sections.join("\n\n---\n\n")}\n`;
}

/** sitemap.xml for absolute page URLs, with each page's language versions as hreflang links and its chart as an image. */
export function sitemap(entries: { loc: string; lastmod?: string | undefined; alternates?: { hreflang: string; href: string }[]; image?: string | undefined }[]): string {
  const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const lines = entries
    .map((e) => {
      const alt = (e.alternates ?? []).map((a) => `<xhtml:link rel="alternate" hreflang="${escape(a.hreflang)}" href="${escape(a.href)}"/>`).join("");
      const image = e.image ? `<image:image><image:loc>${escape(e.image)}</image:loc></image:image>` : "";
      return `  <url><loc>${escape(e.loc)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ""}${alt}${image}</url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${lines}\n</urlset>\n`;
}

/** AI crawlers named in robots.txt, so it is plain to them and to readers that they are welcome. */
export const AI_CRAWLERS = ["GPTBot", "OAI-SearchBot", "ClaudeBot", "Claude-SearchBot", "PerplexityBot", "Google-Extended", "Applebot-Extended"];

/** robots.txt that welcomes every crawler, names the AI crawlers, and links the sitemap. */
export function robots(sitemapUrl: string | null): string {
  const named = AI_CRAWLERS.flatMap((agent) => [`User-agent: ${agent}`, "Allow: /", ""]);
  return [...named, "User-agent: *", "Allow: /", ...(sitemapUrl ? ["", `Sitemap: ${sitemapUrl}`] : []), ""].join("\n");
}
