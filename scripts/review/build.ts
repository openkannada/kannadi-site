// Writes 1 JSONL file of reader review items per batch, from local checkouts of the source repositories.
// node scripts/review/build.ts --root <folder with the checkouts> [--nudi-html <Nudi verification page>] [--out out/review]
// The root holds kannadi, kannada-dictionary, kannada-spell and kannada-llm-bench. Pictures of converter lines come
// from data/review/converter-pictures.tsv, which scripts/review/pictures.py draws from the archived PDFs.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { checkItem } from "../../src/lib/review/items.ts";
import { buildAll } from "./sources.ts";

const { values } = parseArgs({ options: { root: { type: "string" }, "nudi-html": { type: "string" }, out: { type: "string", default: "out/review" } } });
if (!values.root) throw new Error("--root is needed: the folder that holds the source checkouts");
const batches = buildAll({ root: values.root, nudiHtml: values["nudi-html"] });
mkdirSync(values.out!, { recursive: true });
let bad = 0;
for (const [batch, items] of Object.entries(batches)) {
  for (const it of items) {
    const c = checkItem(it);
    if (!c.ok) {
      bad++;
      console.error(`${it.key}: ${c.error}`);
    }
  }
  const pictures = items.filter((i) => i.source.image).length;
  writeFileSync(join(values.out!, `${batch}.jsonl`), items.map((i) => JSON.stringify(i)).join("\n") + "\n");
  console.log(`${batch}: ${items.length} items, ${pictures} with a picture`);
}
if (!values["nudi-html"]) console.log("R1: skipped; pass --nudi-html with the Nudi verification page to build it.");
if (bad) process.exit(1);
