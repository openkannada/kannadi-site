// Reader review's queries against D1.
import { BATCHES, type BatchId, isBatch, REVIEW_RULES, type Verdict } from "../../content/review.ts";
import { decodeImage, type ImageIn, type ItemIn, normalizeText } from "./items.ts";
import { sha256Hex } from "./session.ts";

/** The part of D1's API reader review uses, so tests can run it on SQLite. */
export interface Stmt {
  bind(...values: unknown[]): Stmt;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta?: { changes?: number } }>;
}
export interface ReviewDb {
  prepare(sql: string): Stmt;
  batch(statements: Stmt[]): Promise<unknown[]>;
}

export interface Reader {
  id: number;
  label: string;
  /** The batches this reader sees; empty for all. */
  batches: BatchId[];
}

interface ReaderRow {
  id: number;
  label: string;
  batches: string;
  disabled: number;
}

const toReader = (r: ReaderRow): Reader => ({ id: r.id, label: r.label, batches: r.batches.split(",").filter(isBatch) });

export const allowedBatches = (reader: Reader): BatchId[] => (reader.batches.length ? reader.batches : (Object.keys(BATCHES) as BatchId[]));

export async function readerByCodeHash(db: ReviewDb, hash: string): Promise<Reader | null> {
  const row = await db.prepare("SELECT id, label, batches, disabled FROM review_readers WHERE code_hash = ?1").bind(hash).first<ReaderRow>();
  return row && !row.disabled ? toReader(row) : null;
}

export async function readerById(db: ReviewDb, id: number): Promise<Reader | null> {
  const row = await db.prepare("SELECT id, label, batches, disabled FROM review_readers WHERE id = ?1").bind(id).first<ReaderRow>();
  return row && !row.disabled ? toReader(row) : null;
}

export async function touchReader(db: ReviewDb, id: number, now: Date): Promise<void> {
  await db.prepare("UPDATE review_readers SET seen_at = ?2 WHERE id = ?1").bind(id, now.toISOString()).run();
}

export interface BatchProgress {
  id: BatchId;
  name: string;
  total: number;
  /** Items this reader has answered. */
  mine: number;
  /** Items no reader has answered yet. */
  untouched: number;
}

export async function progress(db: ReviewDb, reader: Reader): Promise<BatchProgress[]> {
  const { results } = await db
    .prepare(
      `SELECT i.batch AS batch, COUNT(*) AS total,
         SUM(EXISTS (SELECT 1 FROM review_answers a WHERE a.item_id = i.id AND a.reader_id = ?1)) AS mine,
         SUM(NOT EXISTS (SELECT 1 FROM review_answers a JOIN review_readers r ON r.id = a.reader_id WHERE a.item_id = i.id AND r.disabled = 0)) AS untouched
       FROM review_items i WHERE i.retired_at IS NULL GROUP BY i.batch`,
    )
    .bind(reader.id)
    .all<{ batch: string; total: number; mine: number; untouched: number }>();
  const by = new Map(results.map((r) => [r.batch, r]));
  return allowedBatches(reader)
    .filter((id) => by.has(id))
    .map((id) => ({ id, name: BATCHES[id].name, total: by.get(id)!.total, mine: by.get(id)!.mine ?? 0, untouched: by.get(id)!.untouched ?? 0 }));
}

export interface ItemOut {
  id: number;
  key: string;
  batch: BatchId;
  kind: ItemIn["kind"];
  question: string;
  source: { text: string; lang: "kn" | "en"; link: string; image: string | null };
  output: { text: string; image: string | null };
  extras: { label: string; text: string }[];
  answer: { verdict: Verdict; correction: string } | null;
}

interface ItemRow {
  id: number;
  key: string;
  batch: BatchId;
  kind: ItemIn["kind"];
  question: string;
  source_text: string;
  source_lang: "kn" | "en";
  source_link: string;
  source_media: string | null;
  output_text: string;
  output_media: string | null;
  extras: string;
  verdict: Verdict | null;
  correction: string | null;
}

const mediaUrl = (sha: string | null) => (sha ? `/api/review/media/${sha}` : null);

const toItem = (r: ItemRow): ItemOut => ({
  id: r.id,
  key: r.key,
  batch: r.batch,
  kind: r.kind,
  question: r.question,
  source: { text: r.source_text, lang: r.source_lang, link: r.source_link, image: mediaUrl(r.source_media) },
  output: { text: r.output_text, image: mediaUrl(r.output_media) },
  extras: JSON.parse(r.extras),
  answer: r.verdict ? { verdict: r.verdict, correction: r.correction ?? "" } : null,
});

const ITEM_COLUMNS = `i.id, i.key, i.batch, i.kind, i.question, i.source_text, i.source_lang, i.source_link, i.source_media,
  i.output_text, i.output_media, i.extras, a.verdict, a.correction`;

/** The next item for this reader in a batch: 1 they have not answered, with the fewest answers from anyone,
 *  so 2 readers on 1 batch work on different items first. */
export async function nextItem(db: ReviewDb, reader: Reader, batch: BatchId): Promise<ItemOut | null> {
  if (!allowedBatches(reader).includes(batch)) return null;
  const row = await db
    .prepare(
      `SELECT ${ITEM_COLUMNS} FROM review_items i
       LEFT JOIN review_answers a ON a.item_id = i.id AND a.reader_id = ?1
       WHERE i.batch = ?2 AND a.item_id IS NULL AND i.retired_at IS NULL
       ORDER BY (SELECT COUNT(*) FROM review_answers c JOIN review_readers r ON r.id = c.reader_id WHERE c.item_id = i.id AND r.disabled = 0), i.position, i.id
       LIMIT 1`,
    )
    .bind(reader.id, batch)
    .first<ItemRow>();
  return row ? toItem(row) : null;
}

/** 1 item with this reader's own answer, for going back to it. */
export async function itemFor(db: ReviewDb, reader: Reader, id: number): Promise<ItemOut | null> {
  const row = await db
    .prepare(`SELECT ${ITEM_COLUMNS} FROM review_items i LEFT JOIN review_answers a ON a.item_id = i.id AND a.reader_id = ?1
       WHERE i.id = ?2 AND i.retired_at IS NULL`)
    .bind(reader.id, id)
    .first<ItemRow>();
  return row && allowedBatches(reader).includes(row.batch) ? toItem(row) : null;
}

export type SaveResult = { ok: true; verdict: Verdict } | { ok: false; status: 400 | 404 | 429; error: string };

/** Stores a reader's answer, replacing their earlier one. A fix equal to our text is stored as correct. */
export async function saveAnswer(db: ReviewDb, reader: Reader, input: { item: unknown; verdict: unknown; correction: unknown }, now: Date): Promise<SaveResult> {
  const id = Number(input.item);
  if (!Number.isInteger(id) || id < 1) return { ok: false, status: 400, error: "item" };
  if (input.verdict !== "accept" && input.verdict !== "fix" && input.verdict !== "unsure") return { ok: false, status: 400, error: "verdict" };
  const raw = typeof input.correction === "string" ? input.correction : "";
  if (raw.length > REVIEW_RULES.maxCorrection) return { ok: false, status: 400, error: "correction" };
  const item = await db
    .prepare("SELECT batch, output_text FROM review_items WHERE id = ?1 AND retired_at IS NULL")
    .bind(id)
    .first<{ batch: BatchId; output_text: string }>();
  if (!item || !allowedBatches(reader).includes(item.batch)) return { ok: false, status: 404, error: "item" };
  let verdict: Verdict = input.verdict;
  let correction = verdict === "accept" ? "" : normalizeText(raw);
  if (verdict === "fix") {
    if (!correction) return { ok: false, status: 400, error: "correction" };
    if (correction === normalizeText(item.output_text)) {
      verdict = "accept";
      correction = "";
    }
  }
  if ((await countSave(db, reader.id, now)) > REVIEW_RULES.answersPerMinute) return { ok: false, status: 429, error: "slow down" };
  await db
    .prepare(
      `INSERT INTO review_answers (item_id, reader_id, verdict, correction, answered_at) VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT (item_id, reader_id) DO UPDATE SET verdict = excluded.verdict, correction = excluded.correction, answered_at = excluded.answered_at`,
    )
    .bind(id, reader.id, verdict, correction, now.toISOString())
    .run();
  return { ok: true, verdict };
}

/** Counts 1 save against the reader's 1-minute window in a single statement, so saves sent at once cannot all
 *  read the same count, and returns the count including this save. A re-save of the same item counts too. */
async function countSave(db: ReviewDb, readerId: number, now: Date): Promise<number> {
  const row = await db
    .prepare(
      `UPDATE review_readers SET
         rate_start = CASE WHEN rate_start IS NULL OR rate_start <= ?2 THEN ?3 ELSE rate_start END,
         rate_count = CASE WHEN rate_start IS NULL OR rate_start <= ?2 THEN 1 ELSE rate_count + 1 END
       WHERE id = ?1 RETURNING rate_count`,
    )
    .bind(readerId, new Date(now.getTime() - 60_000).toISOString(), now.toISOString())
    .first<{ rate_count: number }>();
  return row?.rate_count ?? Number.POSITIVE_INFINITY;
}

/** A picture, only if it belongs to a live item in 1 of the reader's batches. */
export async function media(db: ReviewDb, reader: Reader, sha: string): Promise<{ type: string; bytes: Uint8Array<ArrayBuffer> } | null> {
  if (!/^[0-9a-f]{64}$/.test(sha)) return null;
  const row = await db
    .prepare(
      `SELECT m.type, m.data FROM review_media m WHERE m.sha = ?1 AND EXISTS (
         SELECT 1 FROM review_items i WHERE (i.source_media = ?1 OR i.output_media = ?1) AND i.retired_at IS NULL
           AND i.batch IN (SELECT value FROM json_each(?2)))`,
    )
    .bind(sha, JSON.stringify(allowedBatches(reader)))
    .first<{ type: string; data: string }>();
  return row ? { type: row.type, bytes: Uint8Array.from(atob(row.data), (c) => c.charCodeAt(0)) } : null;
}

async function storeImage(db: ReviewDb, img: ImageIn | undefined): Promise<{ sha: string | null; stmt: Stmt | null }> {
  if (!img) return { sha: null, stmt: null };
  const d = decodeImage(img);
  if (!d.ok) throw new Error(d.error);
  const sha = await sha256Hex(d.bytes);
  return { sha, stmt: db.prepare("INSERT OR IGNORE INTO review_media (sha, type, data) VALUES (?1, ?2, ?3)").bind(sha, d.type, img.data) };
}

export interface ImportResult {
  added: number;
  skipped: number;
  /** Keys already stored whose incoming source, question or output differs from the stored one. They are left as
   *  they are, since readers' answers are about the stored item; retire them, or give the new item a new key. */
  changed: string[];
  /** Keys already stored and retired. They stay retired; a full import with retire brings them back. */
  retired: string[];
}

/** Adds checked items. An item whose key is already stored is left as it is, so a rerun never touches answers. */
export async function importItems(db: ReviewDb, items: ItemIn[], now: Date): Promise<ImportResult> {
  let added = 0;
  const changed: string[] = [];
  const retired: string[] = [];
  for (const it of items) {
    const src = await storeImage(db, it.source.image);
    const out = await storeImage(db, it.output.image);
    const insert = db
      .prepare(
        `INSERT OR IGNORE INTO review_items (key, batch, kind, position, ref, question, source_text, source_lang, source_link, source_media,
           output_text, output_media, extras, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)`,
      )
      .bind(
        it.key,
        it.batch,
        it.kind,
        it.position,
        it.ref,
        it.question ?? "",
        it.source.text ?? "",
        it.source.lang ?? "kn",
        it.source.link ?? "",
        src.sha,
        it.output.text ?? "",
        out.sha,
        JSON.stringify(it.extras ?? []),
        now.toISOString(),
      );
    const results = (await db.batch([src.stmt, out.stmt, insert].filter((s): s is Stmt => s !== null))) as { meta?: { changes?: number } }[];
    if ((results.at(-1)?.meta?.changes ?? 0) > 0) {
      added++;
      continue;
    }
    const stored = await db
      .prepare("SELECT question, source_text, source_media, output_text, output_media, retired_at FROM review_items WHERE key = ?1")
      .bind(it.key)
      .first<{ question: string; source_text: string; source_media: string | null; output_text: string; output_media: string | null; retired_at: string | null }>();
    if (!stored) continue;
    const same =
      stored.question === (it.question ?? "") &&
      stored.source_text === (it.source.text ?? "") &&
      stored.source_media === src.sha &&
      stored.output_text === (it.output.text ?? "") &&
      stored.output_media === out.sha;
    if (!same) changed.push(it.key);
    if (stored.retired_at) retired.push(it.key);
  }
  return { added, skipped: items.length - added, changed, retired };
}

/** Makes `keys` the live items of a batch: retires every other item in it and brings back any of `keys` retired
 *  earlier. Answers stay, so a retired item that comes back keeps them. */
export async function retireMissing(db: ReviewDb, batch: BatchId, keys: string[], now: Date): Promise<{ retired: number; restored: number }> {
  const list = JSON.stringify(keys);
  const [retired, restored] = (await db.batch([
    db
      .prepare("UPDATE review_items SET retired_at = ?3 WHERE batch = ?1 AND retired_at IS NULL AND key NOT IN (SELECT value FROM json_each(?2))")
      .bind(batch, list, now.toISOString()),
    db.prepare("UPDATE review_items SET retired_at = NULL WHERE batch = ?1 AND retired_at IS NOT NULL AND key IN (SELECT value FROM json_each(?2))").bind(batch, list),
  ])) as { meta?: { changes?: number } }[];
  return { retired: retired?.meta?.changes ?? 0, restored: restored?.meta?.changes ?? 0 };
}

export async function createReader(db: ReviewDb, codeHash: string, label: string, batches: BatchId[], now: Date): Promise<number> {
  const row = await db
    .prepare("INSERT INTO review_readers (code_hash, label, batches, created_at) VALUES (?1, ?2, ?3, ?4) RETURNING id")
    .bind(codeHash, label, batches.join(","), now.toISOString())
    .first<{ id: number }>();
  return row!.id;
}

export async function listReaders(db: ReviewDb) {
  const { results } = await db
    .prepare(
      `SELECT r.id, r.label, r.batches, r.disabled, r.created_at, r.seen_at, (SELECT COUNT(*) FROM review_answers a WHERE a.reader_id = r.id) AS answers
       FROM review_readers r ORDER BY r.id`,
    )
    .all();
  return results;
}

export async function setDisabled(db: ReviewDb, id: number, disabled: boolean): Promise<boolean> {
  const r = await db.prepare("UPDATE review_readers SET disabled = ?2 WHERE id = ?1").bind(id, disabled ? 1 : 0).run();
  return (r.meta?.changes ?? 0) > 0;
}

export interface AnswerRow {
  key: string;
  batch: string;
  kind: string;
  ref: string;
  output_text: string;
  reader_id: number | null;
  label: string | null;
  verdict: Verdict | null;
  correction: string | null;
  answered_at: string | null;
}

/** Every live item in a batch (or all), with each of its answers; an item with none has 1 row with no answer.
 *  Answers from disabled readers are left out unless `disabled` is true. */
export async function answerRows(db: ReviewDb, batch: BatchId | null, opts: { disabled?: boolean } = {}): Promise<AnswerRow[]> {
  const { results } = await db
    .prepare(
      `SELECT i.key, i.batch, i.kind, i.ref, i.output_text, x.reader_id, x.label, x.verdict, x.correction, x.answered_at
       FROM review_items i LEFT JOIN (
         SELECT a.item_id, a.reader_id, r.label, a.verdict, a.correction, a.answered_at
         FROM review_answers a JOIN review_readers r ON r.id = a.reader_id WHERE r.disabled = 0 OR ?2
       ) x ON x.item_id = i.id
       WHERE (?1 IS NULL OR i.batch = ?1) AND i.retired_at IS NULL ORDER BY i.batch, i.position, i.id, x.answered_at`,
    )
    .bind(batch, opts.disabled ? 1 : 0)
    .all<AnswerRow>();
  return results;
}
