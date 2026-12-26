// Sitemap lastmod dates that change only when a page's text changes: each page's text
// fingerprint is recorded in data/page-hashes.json, and its date is the commit that recorded it.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";

export const HASH_FILE = "data/page-hashes.json";

/** Runs git in `cwd`. The history of HASH_FILE passes Node's 1 MB default once a commit changes most library pages. */
export function gitIn(cwd: string, env: NodeJS.ProcessEnv = process.env): (args: string[]) => string {
  return (args) => execFileSync("git", args, { cwd, env, encoding: "utf8", maxBuffer: 1 << 28 });
}

/** The recorded fingerprint of each page path. */
export type PageHashes = Record<string, string>;

/**
 * A fingerprint of a page's text. Link and image targets are left out, and a table's separator dashes are
 * shortened, since their length follows the widest cell; so the site URL and base path do not change it.
 */
export function contentHash(markdown: string): string {
  const text = markdown.replace(/\]\([^)]*\)/g, "]()").replace(/-{3,}/g, "---").replace(/\s+/g, " ").trim();
  return createHash("sha256").update(text).digest("hex").slice(0, 16);
}

/** The fingerprints of a build, sorted by path, for the hash file. */
export function recordHashes(pages: { path: string; hash: string }[]): PageHashes {
  return Object.fromEntries([...pages].sort((a, b) => a.path.localeCompare(b.path)).map((p) => [p.path, p.hash]));
}

/** Paths whose recorded fingerprint is missing or differs from the build, so their lastmod would be wrong. */
export function staleHashes(recorded: PageHashes, pages: { path: string; hash: string }[]): string[] {
  return pages.filter(({ path, hash }) => recorded[path] !== hash).map((p) => p.path);
}

/**
 * When each page's current text was committed: for every fingerprint, the date of the newest commit that added it
 * to the hash file, so on main it is the merge that brought the change. 1 pass over the file's history, since the
 * library has thousands of pages. `git` runs git with the given arguments and returns its output; a fingerprint no
 * commit has added yet is left out.
 */
export function lastmodsOf(hashes: Iterable<string>, git: (args: string[]) => string): Map<string, string> {
  const want = new Set(hashes);
  const dates = new Map<string, string>();
  // --first-parent -m dates a change by the merge that brought it to the branch, not the branch's own commit.
  const log = git(["log", "--first-parent", "-m", "--format=%x00%cI", "-p", "-U0", "--", HASH_FILE]);
  for (const commit of log.split("\0").slice(1)) {
    const date = commit.slice(0, commit.indexOf("\n")).trim();
    const added = new Map<string, number>();
    for (const [, sign, hash] of commit.matchAll(/^([+-])\s*"[^"]*": "([0-9a-f]+)"/gm)) {
      if (want.has(hash!) && !dates.has(hash!)) added.set(hash!, (added.get(hash!) ?? 0) + (sign === "+" ? 1 : -1));
    }
    for (const [hash, n] of added) if (n > 0) dates.set(hash, date);
  }
  return dates;
}
