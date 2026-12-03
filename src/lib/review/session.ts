// Invite codes and the signed cookie that keeps a reader signed in on 1 device, with no password or email.
import { REVIEW_RULES } from "../../content/review.ts";

export const COOKIE = "ok_review";
const COOKIE_PATH = "/api/review/";

/** Crockford's base32, with no I, L, O or U, so a code read aloud or typed by hand has no look-alikes. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** A new invite code: 80 random bits as 16 characters in 4 groups, such as 7F3K-Q9TB-2MXH-WD4R. */
export function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let out = "";
  for (const b of bytes) out += ALPHABET[b & 31];
  return out.match(/.{4}/g)!.join("-");
}

/** A typed code in its stored form: upper case, with spaces and dashes dropped and look-alike letters read as digits. */
export function normalizeCode(code: string): string {
  return code
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/[IL]/g, "1")
    .replace(/O/g, "0");
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

export async function sha256Hex(data: string | Uint8Array): Promise<string> {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  return hex(await crypto.subtle.digest("SHA-256", bytes as BufferSource));
}

/** What the database keeps for a code: its SHA-256, so a leaked table holds no working code. */
export const hashCode = (code: string) => sha256Hex(normalizeCode(code));

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message)));
}

/** Compares 2 strings in time that does not depend on where they differ. */
export function sameString(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export interface Session {
  reader: number;
  /** When this browser last passed Turnstile, in milliseconds since 1970. */
  checkedAt: number;
}

export async function signSession(secret: string, s: Session): Promise<string> {
  const body = `${s.reader}.${s.checkedAt}`;
  return `${body}.${await hmac(secret, body)}`;
}

/** The session in a cookie value, or null when it is forged, or older than the cookie's own lifetime. Each
 *  Turnstile check signs a new cookie, so a reader who keeps answering stays signed in. */
export async function readSession(secret: string, value: string | null | undefined, now: number): Promise<Session | null> {
  const m = /^(\d{1,12})\.(\d{1,15})\.([0-9a-f]{64})$/.exec(value ?? "");
  if (!m) return null;
  if (!sameString(m[3]!, await hmac(secret, `${m[1]}.${m[2]}`))) return null;
  const checkedAt = Number(m[2]);
  if (now - checkedAt > REVIEW_RULES.sessionDays * 86400_000) return null;
  return { reader: Number(m[1]), checkedAt };
}

/** Whether the session's Turnstile check is recent enough to save an answer. */
export const checkFresh = (s: Session, now: number) => now - s.checkedAt < REVIEW_RULES.checkHours * 3600_000 && s.checkedAt <= now + 60_000;

export function cookieFrom(header: string | null): string | null {
  for (const part of (header ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === COOKIE) return v.join("=");
  }
  return null;
}

export const setCookie = (value: string) =>
  `${COOKIE}=${value}; Path=${COOKIE_PATH}; Max-Age=${REVIEW_RULES.sessionDays * 86400}; HttpOnly; Secure; SameSite=Strict`;

export const clearCookie = () => `${COOKIE}=; Path=${COOKIE_PATH}; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
