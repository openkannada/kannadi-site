// What the Worker does on the few paths that run it first (run_worker_first in wrangler.jsonc): send every other
// host to the 1 canonical address and keep Previews out of search. Every other request goes straight to the asset
// server, which bills no Worker request; the _redirects file written here holds the moved pages and the slashes.
import libraryMoves from "../../data/literature/moved.json" with { type: "json" };
import { SHELVES } from "../content/literature/shelves.ts";

export interface Assets {
  fetch: (input: Request | URL | string) => Promise<Response>;
}

export interface EdgeOptions {
  /** The canonical host, such as "openkannada.org". */
  host: string;
  launched: boolean;
  /** A branch Preview from Workers Builds: served on its own host, and never indexed. */
  preview?: boolean;
}

/** Hosts where the Worker answers as itself, for wrangler dev. */
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/;

/** The 301 target for a request that is not on the canonical https host, with its path and query kept; null when it already is. */
export function canonicalRedirect(url: URL, host: string): string | null {
  if (LOCAL.test(url.hostname)) return null;
  if (url.hostname === host && url.protocol === "https:") return null;
  return `https://${host}${url.pathname}${url.search}`;
}

/** Pages that moved, old path to new; each covers the path without its slash and the files under it. */
export const REDIRECTS: Record<string, string> = {
  "/names-and-logos/": "/brand/",
  "/kn/names-and-logos/": "/kn/brand/",
  "/downloads/": "/fonts/",
};

/** Library texts whose address changed, old path to new, from scripts/literature/corpus.ts. */
export const LIBRARY_MOVES = new Map(Object.entries(libraryMoves as Record<string, string>));

/** A text held for a reader goes to the list it was on, and may come back at the same address, so browsers must not keep the move. */
function moveStatus(from: string, to: string): 301 | 302 {
  const list = to.replace(/index\.md$/, "");
  return from !== list && from.startsWith(list) ? 302 : 301;
}

/**
 * The _redirects file, which the asset server reads before it looks for a file. A moved page redirects from its
 * path, its path without the slash and its index.md, and /names-and-logos/ from every file under it too. Each page
 * listed answers a 301 for its path without the slash, where the asset server alone would answer a 307.
 */
export function redirectsFile(pages: string[] = [], library: Map<string, string> = LIBRARY_MOVES): string {
  const lines = Object.entries(REDIRECTS).map(([from, to]) => `${from.slice(0, -1)} ${to} 301`);
  for (const [from, to] of library) {
    const status = moveStatus(from, to);
    lines.push(`${from} ${to} ${status}`, `${from.slice(0, -1)} ${to} ${status}`, `${from}index.md ${to}index.md ${status}`);
  }
  for (const page of pages) if (page !== "/" && page.endsWith("/") && !library.has(page)) lines.push(`${page.slice(0, -1)} ${page} 301`);
  const dynamic = Object.entries(REDIRECTS).map(([from, to]) => `${from}* ${to}:splat 301`);
  if (lines.length > 2000 || dynamic.length > 100) throw new Error(`_redirects: Cloudflare reads at most 2,000 static and 100 dynamic lines, not ${lines.length} and ${dynamic.length}`);
  return [...lines, ...dynamic].map((line) => `${line}\n`).join("");
}

/** Whether a path matches globs like run_worker_first's, as Cloudflare reads them: "*" matches anything, "/" included, and a "!" glob wins. */
export function matchesGlobs(path: string, globs: string[]): boolean {
  const hit = (glob: string) => new RegExp(`^${glob.split("*").map(RegExp.escape).join(".*")}$`).test(path);
  return globs.some((g) => !g.startsWith("!") && hit(g)) && !globs.some((g) => g.startsWith("!") && hit(g.slice(1)));
}

/** Library text pages, which have no markdown mirror; the globs also cover each list's pages after the first. */
export const LIBRARY_TEXT_GLOBS = SHELVES.map((s) => (s.byAuthor ? `/${s.id}/*/*/` : `/${s.id}/*/`));

/**
 * The URL Rewrite Rule on the openkannada.org zone that answers a page's address with its markdown mirror when the
 * request accepts text/markdown. It lives in the dashboard (infra/README.md); the Worker no longer sees pages.
 */
export const MARKDOWN_REWRITE = {
  expression: [
    'any(lower(http.request.headers["accept"][*])[*] contains "text/markdown")',
    'ends_with(http.request.uri.path, "/")',
    'not starts_with(http.request.uri.path, "/api/")',
    'not starts_with(http.request.uri.path, "/review/")',
    ...LIBRARY_TEXT_GLOBS.map((g) => `not http.request.uri.path wildcard "${g}"`),
  ].join(" and "),
  path: 'concat(http.request.uri.path, "index.md")',
};

export async function handle(request: Request, assets: Assets, options: EdgeOptions): Promise<Response> {
  const url = new URL(request.url);
  const target = options.preview ? null : canonicalRedirect(url, options.host);
  if (target) return new Response(null, { status: 301, headers: { location: target } });
  return noindex(await assets.fetch(request), options);
}

function noindex(response: Response, options: EdgeOptions): Response {
  if (options.launched && !options.preview) return response;
  const headers = new Headers(response.headers);
  headers.set("x-robots-tag", "noindex");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
