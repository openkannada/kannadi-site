// Loads JSONL item files into reader review, 20 items a request. Items already loaded are skipped, so a rerun
// never touches answers. REVIEW_ADMIN_TOKEN=... node scripts/review/load.ts --url http://localhost:8787 out/review/*.jsonl
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({ options: { url: { type: "string" } }, allowPositionals: true });
const token = process.env.REVIEW_ADMIN_TOKEN;
if (!values.url || !token || !positionals.length) throw new Error("usage: REVIEW_ADMIN_TOKEN=... node scripts/review/load.ts --url <site> <file.jsonl>...");
for (const file of positionals) {
  const items = readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  let added = 0;
  for (let i = 0; i < items.length; i += 20) {
    const res = await fetch(new URL("/api/review/admin/items", values.url), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ items: items.slice(i, i + 20) }),
    });
    if (!res.ok) throw new Error(`${file}, items ${i + 1} to ${i + 20}: ${res.status} ${await res.text()}`);
    added += ((await res.json()) as { added: number }).added;
  }
  console.log(`${file}: ${added} added, ${items.length - added} already there`);
}
