// After the build: Astro hashes the scripts it bundles but not Starlight's inline ones, so each docs page's CSP
// gets the hashes of the inline scripts it carries.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import type { AstroIntegration } from "astro";

import { withInlineScriptHashes } from "../lib/docs-csp.ts";

export function docsCsp(): AstroIntegration {
  return {
    name: "kannadi-docs-csp",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const docs = join(fileURLToPath(dir), "docs");
        const files = (await readdir(docs, { recursive: true, withFileTypes: true }).catch(() => []))
          .filter((e) => e.isFile() && e.name.endsWith(".html"))
          .map((e) => join(e.parentPath, e.name));
        for (const file of files) await writeFile(file, withInlineScriptHashes(await readFile(file, "utf8")));
        logger.info(`inline script hashes in ${files.length} docs pages`);
      },
    },
  };
}
