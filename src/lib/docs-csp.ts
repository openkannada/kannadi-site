import { createHash } from "node:crypto";

/** The page with the sha256 of each inline script added to its CSP meta tag's script-src. */
export function withInlineScriptHashes(html: string): string {
  const hashes = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)]
    .map((m) => m[1] ?? "")
    .filter((body) => body.trim())
    .map((body) => `'sha256-${createHash("sha256").update(body).digest("base64")}'`);
  if (!hashes.length) return html;
  return html.replace(/(<meta http-equiv="content-security-policy" content="[^"]*?script-src )([^;"]*)/i, (_, head: string, sources: string) => {
    const have = new Set(sources.split(/\s+/));
    return `${head}${[sources, ...hashes.filter((h) => !have.has(h))].join(" ")}`;
  });
}
