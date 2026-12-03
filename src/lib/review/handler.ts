// The Worker's side of reader review: every request under /api/review/.
// Readers sign in with an invite code and a Turnstile check; maintainers use a bearer token for import and export.
import { BATCHES, type BatchId, isBatch, REVIEW_RULES } from "../../content/review.ts";
import { canonicalRedirect } from "../edge.ts";
import { turnstileOk } from "../interest.ts";
import { checkItem, type ItemIn } from "./items.ts";
import { checkFresh, clearCookie, cookieFrom, hashCode, newCode, readSession, sameString, setCookie, signSession } from "./session.ts";
import {
  answerRows,
  createReader,
  importItems,
  itemFor,
  listReaders,
  media,
  nextItem,
  progress,
  type Reader,
  readerByCodeHash,
  readerById,
  retireMissing,
  type ReviewDb,
  saveAnswer,
  setDisabled,
  touchReader,
} from "./store.ts";
import { answersTsv, itemsTsv } from "./tsv.ts";

export const REVIEW_API = "/api/review/";

export interface ReviewEnv {
  DB?: ReviewDb;
  TURNSTILE_SECRET?: string;
  /** Signs readers' cookies: 32 characters or more. Review stays closed without it. */
  REVIEW_SECRET?: string;
  /** The bearer token for import, invites and export. */
  REVIEW_ADMIN_TOKEN?: string;
  /** Overrides the site's Turnstile site key, for Cloudflare's test key under wrangler dev. */
  REVIEW_TURNSTILE_SITE_KEY?: string;
}

export interface ReviewOptions {
  /** The canonical host, such as "openkannada.org". */
  host: string;
  /** The site's own Turnstile site key. */
  siteKey: string;
  now?: () => Date;
  fetcher?: typeof fetch;
}

/** Whether review is open: it needs its database, the Turnstile secret and a cookie secret. */
export const reviewOpen = (env: ReviewEnv) => !!(env.DB && env.TURNSTILE_SECRET && (env.REVIEW_SECRET?.length ?? 0) >= 32);

/** Cloudflare's Turnstile test secrets, whose tokens always name the host example.com. */
const isTestSecret = (secret: string) => /^[123]x0{31}AA$/.test(secret);

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/;
const MAX_BODY = 16_384;
const MAX_ADMIN_BODY = 30_000_000;

const BASE_HEADERS = { "cache-control": "no-store", "x-robots-tag": "noindex", "x-content-type-options": "nosniff" };

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", ...BASE_HEADERS, ...headers } });

const hostOf = (from: string | null) => {
  try {
    return from ? new URL(from).hostname : "";
  } catch {
    return "";
  }
};

async function readJson(request: Request, max: number): Promise<Record<string, unknown> | null> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return null;
  if (Number(request.headers.get("content-length") ?? max + 1) > max) return null;
  try {
    const body: unknown = JSON.parse(await request.text());
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function handleReview(request: Request, env: ReviewEnv, options: ReviewOptions): Promise<Response> {
  if (!reviewOpen(env)) return json(503, { error: "closed" });
  try {
    return await route(request, env, options);
  } catch (e) {
    // A D1 error, such as a missing table when the secret was set before the migration ran.
    console.error("reader review", e);
    return json(502, { error: "unavailable" });
  }
}

async function route(request: Request, env: ReviewEnv, options: ReviewOptions): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.slice(REVIEW_API.length);
  const now = (options.now ?? (() => new Date()))();
  const db = env.DB!;
  const secret = env.REVIEW_SECRET!;

  if (path.startsWith("admin/")) return admin(request, env, db, path.slice(6), url, now);

  if (request.method === "POST") {
    // Only the site's own page posts here; a local origin only under wrangler dev.
    const from = request.headers.get("origin");
    if (!(from === `https://${options.host}` || (LOCAL.test(url.hostname) && LOCAL.test(hostOf(from))))) return json(403, { error: "origin" });
  }

  if (path === "config" && request.method === "GET") {
    return json(200, { siteKey: env.REVIEW_TURNSTILE_SITE_KEY || options.siteKey, batches: Object.entries(BATCHES).map(([id, b]) => ({ id, name: b.name, kind: b.kind })) });
  }

  const cookie = cookieFrom(request.headers.get("cookie"));
  const session = await readSession(secret, cookie, now.getTime());

  if (path === "session" && request.method === "POST") {
    const body = await readJson(request, MAX_BODY);
    if (!body) return json(400, { error: "invalid" });
    let reader: Reader | null = null;
    if (typeof body.code === "string" && body.code.trim()) reader = await readerByCodeHash(db, await hashCode(body.code));
    else if (session) reader = await readerById(db, session.reader);
    if (!reader) return json(403, { error: "code" });
    const token = typeof body.turnstile === "string" ? body.turnstile : "";
    const host = isTestSecret(env.TURNSTILE_SECRET!) ? "example.com" : options.host;
    let human = false;
    try {
      human = await turnstileOk(token, env.TURNSTILE_SECRET!, request.headers.get("cf-connecting-ip"), host, options.fetcher);
    } catch {
      return json(502, { error: "unavailable" });
    }
    if (!human) return json(403, { error: "check" });
    await touchReader(db, reader.id, now);
    const value = await signSession(secret, { reader: reader.id, checkedAt: now.getTime() });
    return json(200, { label: reader.label }, { "set-cookie": setCookie(value) });
  }

  if (path === "signout" && request.method === "POST") return json(200, { ok: true }, { "set-cookie": clearCookie() });

  // Everything below needs a signed-in reader whose invite is still valid.
  const reader = session ? await readerById(db, session.reader) : null;
  if (!session || !reader) return json(401, { error: "signin" }, cookie ? { "set-cookie": clearCookie() } : {});

  if (path === "me" && request.method === "GET") {
    return json(200, { label: reader.label, fresh: checkFresh(session, now.getTime()), batches: await progress(db, reader) });
  }

  if (path === "next" && request.method === "GET") {
    const batch = url.searchParams.get("batch");
    if (!isBatch(batch)) return json(400, { error: "batch" });
    return json(200, { item: await nextItem(db, reader, batch) });
  }

  const itemMatch = /^item\/(\d{1,12})$/.exec(path);
  if (itemMatch && request.method === "GET") {
    const item = await itemFor(db, reader, Number(itemMatch[1]));
    return item ? json(200, { item }) : json(404, { error: "item" });
  }

  if (path === "answer" && request.method === "POST") {
    if (!checkFresh(session, now.getTime())) return json(401, { error: "check" });
    const body = await readJson(request, MAX_BODY);
    if (!body) return json(400, { error: "invalid" });
    const saved = await saveAnswer(db, reader, { item: body.item, verdict: body.verdict, correction: body.correction }, now);
    if (!saved.ok) return json(saved.status, { error: saved.error });
    return json(200, { ok: true, verdict: saved.verdict });
  }

  const mediaMatch = /^media\/([0-9a-f]{64})$/.exec(path);
  if (mediaMatch && request.method === "GET") {
    const m = await media(db, reader, mediaMatch[1]!);
    if (!m) return json(404, { error: "media" });
    return new Response(m.bytes, {
      headers: {
        "content-type": m.type,
        "cache-control": "private, max-age=86400, immutable",
        "content-security-policy": "default-src 'none'",
        "x-robots-tag": "noindex",
        "x-content-type-options": "nosniff",
      },
    });
  }

  return json(404, { error: "not found" });
}

async function admin(request: Request, env: ReviewEnv, db: ReviewDb, path: string, url: URL, now: Date): Promise<Response> {
  const expected = env.REVIEW_ADMIN_TOKEN ?? "";
  if (expected.length < 32) return json(503, { error: "no admin token" });
  const token = /^Bearer (\S+)$/.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";
  if (!sameString(token, expected)) return json(401, { error: "token" });

  if (path === "items" && request.method === "POST") {
    const body = await readJson(request, MAX_ADMIN_BODY);
    const raw = body?.items;
    if (!Array.isArray(raw)) return json(400, { error: "send { items: [...] }" });
    if (raw.length > REVIEW_RULES.maxImport) return json(413, { error: `at most ${REVIEW_RULES.maxImport} items a request` });
    const items: ItemIn[] = [];
    const errors: { index: number; error: string }[] = [];
    raw.forEach((r, index) => {
      const c = checkItem(r);
      if (c.ok) items.push(c.item);
      else errors.push({ index, error: c.error });
    });
    if (errors.length) return json(400, { error: "invalid items", errors });
    return json(200, await importItems(db, items, now));
  }

  if (path === "retire" && request.method === "POST") {
    const body = await readJson(request, MAX_ADMIN_BODY);
    const batch = body?.batch;
    const keys = body?.keys;
    if (!isBatch(batch)) return json(400, { error: "batch" });
    // An empty list would retire the whole batch; that is never what a full import means.
    if (!Array.isArray(keys) || !keys.length || !keys.every((k) => typeof k === "string" && k.startsWith(`${batch}/`))) {
      return json(400, { error: `send { batch, keys: [...] } with every key of a full import of ${batch}` });
    }
    return json(200, await retireMissing(db, batch, keys, now));
  }

  if (path === "readers" && request.method === "POST") {
    const body = await readJson(request, MAX_BODY);
    const label = typeof body?.label === "string" ? body.label.trim() : "";
    if (!label || label.length > 80) return json(400, { error: "label" });
    const batches = Array.isArray(body?.batches) ? body.batches : [];
    if (!batches.every(isBatch)) return json(400, { error: "batches" });
    const code = newCode();
    const id = await createReader(db, await hashCode(code), label, batches as BatchId[], now);
    return json(200, { id, label, code });
  }

  if (path === "readers" && request.method === "GET") return json(200, { readers: await listReaders(db) });

  const disable = /^readers\/(\d{1,12})\/(disable|enable)$/.exec(path);
  if (disable && request.method === "POST") {
    return (await setDisabled(db, Number(disable[1]), disable[2] === "disable")) ? json(200, { ok: true }) : json(404, { error: "reader" });
  }

  if (path === "export" && request.method === "GET") {
    const batch = url.searchParams.get("batch");
    if (batch !== null && !isBatch(batch)) return json(400, { error: "batch" });
    // Reader labels and disabled readers' answers only when asked for, so a default export can go to a public repo.
    const rows = await answerRows(db, batch, { disabled: url.searchParams.get("disabled") === "include" });
    const opts = { labels: url.searchParams.get("labels") === "1" };
    const body = url.searchParams.get("answers") === "all" ? answersTsv(rows, opts) : itemsTsv(rows, opts);
    return new Response(body, { headers: { "content-type": "text/tab-separated-values; charset=utf-8", ...BASE_HEADERS } });
  }

  return json(404, { error: "not found" });
}


/** The page at /review/: served noindex while review is open, and the site's 404 page while it is closed. */
export async function reviewPage(request: Request, env: ReviewEnv, edge: (r: Request) => Promise<Response>, site: { host: string; preview: boolean }): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname !== "/review" && !url.pathname.startsWith("/review/")) return edge(request);
  const target = site.preview ? null : canonicalRedirect(url, site.host);
  if (target) return new Response(null, { status: 301, headers: { location: target } });
  if (!reviewOpen(env)) {
    const missing = await edge(new Request(new URL("/review-is-closed/", url), { method: request.method, headers: request.headers }));
    return new Response(missing.body, { status: 404, headers: missing.headers });
  }
  const res = await edge(request);
  const headers = new Headers(res.headers);
  headers.set("x-robots-tag", "noindex");
  headers.set("cache-control", "no-store");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
