// Loads JSONL item files into reader review, 20 items a request. Items already loaded are skipped, so a rerun
// never touches answers; stored items that now differ are listed. With --retire, the files together are a full
// import of their batches: items in those batches that no file has are retired, and any they have again come
// back. REVIEW_ADMIN_TOKEN=... node scripts/review/load.ts --url http://localhost:8787 [--retire] out/review/*.jsonl
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({ options: { url: { type: "string" }, retire: { type: "boolean", default: false } }, allowPositionals: true });
const token = process.env.REVIEW_ADMIN_TOKEN;
if (!values.url || !token || !positionals.length) throw new Error("usage: REVIEW_ADMIN_TOKEN=... node scripts/review/load.ts --url <site> [--retire] <file.jsonl>...");

async function post(path: string, body: unknown, what: string) {
  const res = await fetch(new URL(`/api/review/admin/${path}`, values.url), {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${what}: ${res.status} ${await res.text()}`);
  return res.json();
}

// Keys per batch across every file, so a batch split over files is retired once, against all of them.
const live = new Map<string, string[]>();
for (const file of positionals) {
  const items = readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as { key: string; batch: string });
  let added = 0;
  const changed: string[] = [];
  const retired: string[] = [];
  for (let i = 0; i < items.length; i += 20) {
    const r = (await post("items", { items: items.slice(i, i + 20) }, `${file}, items ${i + 1} to ${i + 20}`)) as { added: number; changed: string[]; retired: string[] };
    added += r.added;
    changed.push(...r.changed);
    retired.push(...r.retired);
  }
  console.log(`${file}: ${added} added, ${items.length - added} already there`);
  for (const key of changed) console.log(`  changed since it was loaded, left as it was: ${key}`);
  if (!values.retire) for (const key of retired) console.log(`  retired, left retired (load with --retire to bring it back): ${key}`);
  for (const it of items) live.set(it.batch, [...(live.get(it.batch) ?? []), it.key]);
}
if (values.retire) {
  for (const [batch, keys] of live) {
    const r = (await post("retire", { batch, keys }, `retiring in ${batch}`)) as { retired: number; restored: number };
    console.log(`${batch}: ${r.retired} retired, ${r.restored} back`);
  }
}
