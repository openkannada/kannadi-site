// The library's search index as files, built in Node with the search analyzer: for the build and the tests.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { AUTHORS } from "../content/literature/authors.ts";
import { SHELVES, TEXTS, authorsOn, heading, plainText } from "../content/literature/library.ts";
import type { Text } from "../content/literature/types.ts";
import type { QueryAnalyzer } from "./search.ts";
import { type Analyzer, CHUNK, type Meta, buildIndex } from "./search-index.ts";
import * as wasm from "./wasm/kannadi_search_wasm.js";

let ready = false;

/** The search analyzer in Node, from the module scripts/build-wasm.sh writes. */
export function nodeAnalyzer(): Analyzer & QueryAnalyzer {
  if (!ready) {
    wasm.initSync({ module: readFileSync(join(process.cwd(), "src/literature/wasm/kannadi_search_wasm_bg.wasm")) });
    ready = true;
  }
  return {
    analyze: (text) => {
      const t = wasm.analyze(text, true);
      return { keys: t.keys, offsets: t.offsets };
    },
    keys: (text) => wasm.analyze(text, true).keys,
    sound: (word) => wasm.phoneticKey(word, "medium"),
    latinSound: (word) => wasm.latinKey(word, "medium"),
  };
}

/** Every index file by name, such as "meta", "d-0" or "k-0cac". */
export function indexFiles(texts: Text[] = TEXTS): Map<string, unknown> {
  const ids = AUTHORS.map((a) => a.id);
  const index = buildIndex(
    texts.map((t) => ({ id: t.id, heading: heading(t), author: t.author, body: `${t.title}\n${plainText(t)}` })),
    ids,
    nodeAnalyzer(),
  );
  const counts = new Map<string, { path: string; count: number }>();
  for (const shelf of SHELVES) {
    for (const { author, count } of authorsOn(shelf, texts)) {
      // An author on 2 shelves links the first and counts both.
      const seen = counts.get(author.id);
      counts.set(author.id, { path: seen?.path ?? (shelf.byAuthor ? `/${shelf.id}/${author.id}/` : `/${shelf.id}/`), count: (seen?.count ?? 0) + count });
    }
  }
  const meta: Meta = {
    chunk: CHUNK,
    docs: texts.length,
    shelves: SHELVES.map(({ id, kn, en, aliases }) => ({ id, kn, en, aliases })),
    authors: AUTHORS.map(({ id, kn, en, aliases }) => ({ id, kn, en, aliases, path: counts.get(id)?.path ?? "", count: counts.get(id)?.count ?? 0 })),
    files: [...index.keys.keys(), ...index.sounds.keys()].sort(),
  };
  return new Map<string, unknown>([["meta", meta], ...index.docs.map((d, i) => [`d-${i}`, d] as const), ...index.keys, ...index.sounds]);
}

/** A fingerprint of an index's content, which names its files. */
export function indexVersion(files: Map<string, unknown>): string {
  return createHash("sha256").update(JSON.stringify([...files])).digest("hex").slice(0, 10);
}

let built: { version: string; files: Map<string, unknown> } | undefined;

/**
 * This build's index, named by a fingerprint of its content: the page names the version, so a browser holding
 * a cached file from an earlier build never mixes it with a new one.
 */
export function searchIndex(): { version: string; files: Map<string, unknown> } {
  if (!built) {
    const files = indexFiles();
    built = { version: indexVersion(files), files };
  }
  return built;
}
