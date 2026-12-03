// Removes each reader review rule in turn from a scratch copy and checks that a test fails without it.
// node scripts/review/ablate.ts [--only <name>] [--timeout <seconds>]
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

type Ablation = { name: string; file: string; find: string; replace: string; all?: boolean };

const H = "src/lib/review/handler.ts";
const S = "src/lib/review/store.ts";
const SE = "src/lib/review/session.ts";
const I = "src/lib/review/items.ts";
const SRC = "scripts/review/sources.ts";

const A: Ablation[] = [
  { name: "Turnstile must pass", file: H, find: 'if (!human) return json(403, { error: "check" });', replace: "" },
  { name: "Turnstile hostname", file: "src/lib/interest.ts", find: "data.hostname === host ||", replace: "true ||" },
  { name: "example.com only with a test secret", file: H, find: "/^[123]x0{31}AA$/.test(secret)", replace: "true" },
  { name: "cookie signature", file: SE, find: "if (!sameString(m[3]!, await hmac(secret, `${m[1]}.${m[2]}`))) return null;", replace: "" },
  { name: "fresh check for answers", file: H, find: 'if (!checkFresh(session, now.getTime())) return json(401, { error: "check" });', replace: "" },
  { name: "disabled readers", file: S, find: "return row && !row.disabled ? toReader(row) : null;", replace: "return row ? toReader(row) : null;", all: true },
  { name: "signed-in reader required", file: H, find: "if (!session || !reader) return json(401", replace: "if (false) return json(401" },
  { name: "same origin for posts", file: H, find: 'return json(403, { error: "origin" });', replace: "void 0;" },
  { name: "never repeats an item", file: S, find: "WHERE i.batch = ?2 AND a.item_id IS NULL", replace: "WHERE i.batch = ?2" },
  { name: "fewest answers first", file: S, find: "ORDER BY (SELECT COUNT(*) FROM review_answers c JOIN review_readers r ON r.id = c.reader_id WHERE c.item_id = i.id AND r.disabled = 0), i.position, i.id", replace: "ORDER BY i.position, i.id" },
  { name: "a fix needs a correction", file: S, find: 'if (!correction) return { ok: false, status: 400, error: "correction" };', replace: "" },
  { name: "corrections stored as a reader sees them", file: S, find: 'let correction = verdict === "accept" ? "" : normalizeText(raw);', replace: 'let correction = verdict === "accept" ? "" : raw.trim();' },
  { name: "a fix equal to our text is correct", file: S, find: "if (correction === normalizeText(item.output_text)) {", replace: "if (false) {" },
  { name: "1 answer per reader, latest wins", file: S, find: "DO UPDATE SET verdict = excluded.verdict, correction = excluded.correction, answered_at = excluded.answered_at", replace: "DO NOTHING" },
  { name: "answers per minute", file: S, find: "if ((await countSave(db, reader.id, now)) > REVIEW_RULES.answersPerMinute)", replace: "if (false)" },
  { name: "answers per minute counts re-saves", file: S, find: "ELSE rate_count + 1 END", replace: "ELSE rate_count END" },
  {
    name: "answers per minute counted in 1 statement",
    file: S,
    find: "if ((await countSave(db, reader.id, now)) > REVIEW_RULES.answersPerMinute)",
    replace:
      'if (((await db.prepare("SELECT COUNT(*) AS n FROM review_answers WHERE reader_id = ?1 AND answered_at > ?2").bind(reader.id, new Date(now.getTime() - 60_000).toISOString()).first<{ n: number }>())?.n ?? 0) >= REVIEW_RULES.answersPerMinute)',
  },
  { name: "batches: next", file: S, find: "if (!allowedBatches(reader).includes(batch)) return null;", replace: "" },
  { name: "batches: answer", file: S, find: "if (!item || !allowedBatches(reader).includes(item.batch))", replace: "if (!item)" },
  { name: "batches: item", file: S, find: "return row && allowedBatches(reader).includes(row.batch) ? toItem(row) : null;", replace: "return row ? toItem(row) : null;" },
  { name: "media CSP", file: H, find: "\"content-security-policy\": \"default-src 'none'\",", replace: "" },
  { name: "admin token", file: H, find: 'if (!sameString(token, expected)) return json(401, { error: "token" });', replace: "" },
  { name: "admin token length", file: H, find: 'if (expected.length < 32) return json(503, { error: "no admin token" });', replace: "" },
  { name: "closed without a long secret", file: H, find: "(env.REVIEW_SECRET?.length ?? 0) >= 32", replace: "true" },
  { name: "page is 404 while closed", file: H, find: "  if (!reviewOpen(env)) {\n", replace: "  if (false) {\n" },
  { name: "page is noindex", file: H, find: 'headers.set("x-robots-tag", "noindex");', replace: "" },
  { name: "import never overwrites", file: S, find: "INSERT OR IGNORE INTO review_items", replace: "INSERT OR REPLACE INTO review_items" },
  { name: "import cap", file: H, find: "if (raw.length > REVIEW_RULES.maxImport) return json(413", replace: "if (false) return json(413" },
  { name: "import is all or nothing", file: H, find: 'if (errors.length) return json(400, { error: "invalid items", errors });', replace: "" },
  { name: "image bytes match type", file: I, find: "if (!MAGIC[i.type](bytes)) return { ok: false, error: `image bytes are not ${i.type}` };", replace: "" },
  { name: "https links only", file: I, find: "!/^https:\\/\\/\\S+$/.test(source.link)", replace: "false" },
  { name: "a batch holds 1 kind", file: I, find: "if (r.kind !== BATCHES[r.batch].kind)", replace: "if (false)" },
  { name: "joiners are kept", file: I, find: "/[\\u200B\\u00AD\\uFEFF\\u2060]/g", replace: "/[\\u200B\\u00AD\\uFEFF\\u2060\\u200C\\u200D]/g" },
  { name: "TSV rows stay 1 line", file: "src/lib/review/tsv.ts", find: 'String(v ?? "").replace(/[\\t\\r\\n]+/g, " ")', replace: 'String(v ?? "")' },
  { name: "codes typed with spaces", file: SE, find: '.replace(/[\\s-]/g, "")', replace: "" },
  { name: "only the code's hash is stored", file: H, find: "await createReader(db, await hashCode(code),", replace: "await createReader(db, code," },
  { name: "reader ids never reused", file: "migrations/0002_review.sql", find: "id INTEGER PRIMARY KEY AUTOINCREMENT,", replace: "id INTEGER PRIMARY KEY," },
  { name: "HttpOnly cookie", file: SE, find: "HttpOnly; Secure; SameSite=Strict`;\n\nexport const clearCookie", replace: "SameSite=Lax`;\n\nexport const clearCookie" },
  { name: "local origins only under wrangler dev", file: H, find: "(LOCAL.test(url.hostname) && LOCAL.test(hostOf(from)))", replace: "LOCAL.test(hostOf(from))" },
  { name: "closed page redirects other hosts first", file: H, find: "if (target) return new Response(null, { status: 301, headers: { location: target } });", replace: "" },
  { name: "items keyed by content", file: SRC, find: "key: `${batch}/${name}:${contentKey(codes.trim(), expected.trim())}`,", replace: "key: `${batch}/${name}:${n}`," },
  { name: "dictionary word without its transliteration", file: SRC, find: "output: { text: word },", replace: "output: { text: main }," },
  { name: "dead links go through the archive", file: SRC, find: "url = `https://web.archive.org/web/${url}`;", replace: "" },
  { name: "lines a reader can check first", file: SRC, find: "(it.source.image ? 0 : it.question ? 2 : 1)", replace: "0" },
  { name: "suite keeps only reader items", file: SRC, find: 'if (it.check !== "needs-reader") continue;', replace: "" },
  { name: "R1 keeps each row's question", file: SRC, find: "...(question ? { question } : {}),", replace: "" },
  { name: "sessions end on the server", file: SE, find: "if (now - checkedAt > REVIEW_RULES.sessionDays * 86400_000) return null;", replace: "" },
  { name: "a refused cookie is cleared", file: H, find: 'cookie ? { "set-cookie": clearCookie() } : {}', replace: 'session ? { "set-cookie": clearCookie() } : {}' },
  { name: "export leaves out disabled readers", file: S, find: "WHERE r.disabled = 0 OR ?2", replace: "WHERE 1 OR ?2" },
  { name: "export names readers by id", file: "src/lib/review/tsv.ts", find: '(opts.labels ? (r.label ?? "") : String(r.reader_id ?? ""))', replace: '(r.label ?? "")' },
  { name: "queue skips retired items", file: S, find: "AND a.item_id IS NULL AND i.retired_at IS NULL", replace: "AND a.item_id IS NULL" },
  { name: "retired items take no answer", file: S, find: '"SELECT batch, output_text FROM review_items WHERE id = ?1 AND retired_at IS NULL"', replace: '"SELECT batch, output_text FROM review_items WHERE id = ?1"' },
  { name: "retired items cannot be opened", file: S, find: "WHERE i.id = ?2 AND i.retired_at IS NULL", replace: "WHERE i.id = ?2" },
  { name: "progress counts live items", file: S, find: "FROM review_items i WHERE i.retired_at IS NULL GROUP BY i.batch", replace: "FROM review_items i GROUP BY i.batch" },
  { name: "export leaves out retired items", file: S, find: "AND i.retired_at IS NULL ORDER BY i.batch", replace: "ORDER BY i.batch" },
  { name: "retire brings items back", file: S, find: "SET retired_at = NULL WHERE", replace: "SET retired_at = retired_at WHERE" },
  { name: "retire refuses an empty list", file: H, find: "!keys.length ||", replace: "" },
  { name: "retire keys must be in the batch", file: H, find: " && k.startsWith(`${batch}/`)", replace: "" },
  { name: "import reports changed outputs", file: S, find: "changed.push(it.key);", replace: "void 0;" },
  { name: "database errors answer 502", file: H, find: "  try {\n    return await route(request, env, options);\n  } catch (e) {", replace: "  {\n    return await route(request, env, options);\n  }\n  if (false) {\n    const e = 0;" },
  { name: "migration runs again safely", file: "migrations/0002_review.sql", find: "CREATE TABLE IF NOT EXISTS", replace: "CREATE TABLE", all: true },
  { name: "pictures only for the reader's batches", file: S, find: "AND i.batch IN (SELECT value FROM json_each(?2))", replace: "AND (?2 IS NOT NULL OR i.batch IN (SELECT value FROM json_each(?2)))" },
  { name: "queue order ignores disabled readers", file: S, find: "WHERE c.item_id = i.id AND r.disabled = 0)", replace: "WHERE c.item_id = i.id)" },
  { name: "checked counts ignore disabled readers", file: S, find: "WHERE a.item_id = i.id AND r.disabled = 0)) AS untouched", replace: "WHERE a.item_id = i.id)) AS untouched" },
  { name: "import compares the question", file: S, find: 'stored.question === (it.question ?? "") &&', replace: "" },
  { name: "import compares the source", file: S, find: 'stored.source_text === (it.source.text ?? "") &&', replace: "" },
  { name: "import reports retired items", file: S, find: "if (stored.retired_at) retired.push(it.key);", replace: "" },
  { name: "pictures only for live items", file: S, find: "i.output_media = ?1) AND i.retired_at IS NULL", replace: "i.output_media = ?1)" },
];

const { values } = parseArgs({ options: { only: { type: "string" }, timeout: { type: "string", default: "120" } } });
const repo = resolve(import.meta.dirname, "../..");
const TESTS = ["test/review.test.ts", "test/review-import.test.ts"];

function scratch(): string {
  const dir = mkdtempSync(join(tmpdir(), "review-ablate-"));
  cpSync(repo, dir, { recursive: true, filter: (src) => !/\/(node_modules|\.git|\.kannadi|\.wrangler|dist|\.astro)(\/|$)/.test(src.slice(repo.length)) });
  symlinkSync(join(repo, "node_modules"), join(dir, "node_modules"));
  return dir;
}

let missed = 0;
for (const a of A.filter((x) => !values.only || x.name === values.only)) {
  const dir = scratch();
  try {
    const path = join(dir, a.file);
    const text = readFileSync(path, "utf8");
    const count = text.split(a.find).length - 1;
    if (count === 0 || (count > 1 && !a.all)) {
      missed++;
      console.log(`STALE    ${a.name}: the rule's text is found ${count} times in ${a.file}`);
      continue;
    }
    writeFileSync(path, a.all ? text.replaceAll(a.find, a.replace) : text.replace(a.find, a.replace));
    const run = spawnSync("timeout", [values.timeout!, "node", "--test", "--test-reporter=spec", ...TESTS], { cwd: dir, encoding: "utf8" });
    const out = `${run.stdout}${run.stderr}`;
    const failed = [...out.matchAll(/^✖ (.+?) \(\d/gm)].map((m) => m[1]).filter((n, i, all) => all.indexOf(n) === i && !n!.startsWith("failing tests"));
    if (run.status === 124) {
      missed++;
      console.log(`TIMEOUT  ${a.name}`);
    } else if (run.status === 0) {
      missed++;
      console.log(`MISSED   ${a.name}: every test still passes`);
    } else console.log(`caught   ${a.name}: ${failed.slice(0, 2).join("; ")}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
console.log(missed ? `${missed} rule(s) not caught` : "Every rule is caught by a test.");
process.exit(missed ? 1 : 0);
