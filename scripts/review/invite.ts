// Makes an invite for 1 reader and prints their link. The code is shown only here; the site keeps its hash.
// REVIEW_ADMIN_TOKEN=... node scripts/review/invite.ts --url https://openkannada.org --label "Asha" [--batch R3 --batch R8]
import { parseArgs } from "node:util";

const { values } = parseArgs({ options: { url: { type: "string" }, label: { type: "string" }, batch: { type: "string", multiple: true } } });
const token = process.env.REVIEW_ADMIN_TOKEN;
if (!values.url || !values.label || !token) throw new Error('usage: REVIEW_ADMIN_TOKEN=... node scripts/review/invite.ts --url <site> --label "<name>" [--batch R1]');
const res = await fetch(new URL("/api/review/admin/readers", values.url), {
  method: "POST",
  headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
  body: JSON.stringify({ label: values.label, batches: values.batch ?? [] }),
});
if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
const { id, code } = (await res.json()) as { id: number; code: string };
console.log(`Reader ${id}, ${values.label}: ${new URL(`/review/#invite=${code}`, values.url).href}`);
console.log(`Code to type on another device: ${code}`);
