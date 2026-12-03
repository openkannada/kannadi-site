// The item format the importers write and the admin import endpoint takes, 1 JSON object a line, and how
// answers' text is compared.
import { BATCHES, type BatchId, isBatch, KINDS, type Kind, REVIEW_RULES } from "../../content/review.ts";

export interface ImageIn {
  type: "image/png" | "image/jpeg" | "image/webp";
  /** The picture's bytes in base64. */
  data: string;
}

export interface ItemIn {
  /** Unique across every batch and stable across imports, such as "R2/akruti.tsv:17". */
  key: string;
  batch: BatchId;
  kind: Kind;
  /** Order within the batch. */
  position: number;
  /** How to find the item again in its own repository, written to the export. */
  ref: string;
  /** A question about this item in particular, such as "ವೊ: is it ಮೊ?" */
  question?: string;
  source: { text?: string; lang?: "kn" | "en"; link?: string; image?: ImageIn };
  output: { text?: string; image?: ImageIn };
  /** More to show under the output, such as the other words on a dictionary page or a question's choices. */
  extras?: { label: string; text: string }[];
}

/** Text with nothing a reader cannot see: Unicode NFC, white space collapsed, and zero-width spaces, soft hyphens
 *  and BOMs dropped. ZWJ and ZWNJ stay, since they change how a cluster is drawn. */
export function normalizeText(text: string): string {
  return text
    .normalize("NFC")
    .replace(/[\u200B\u00AD\uFEFF\u2060]/g, "")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

const MAGIC: Record<ImageIn["type"], (b: Uint8Array) => boolean> = {
  "image/png": (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/webp": (b) => String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP",
};

/** The bytes of a picture, or why it is refused. Only PNG, JPEG and WebP whose bytes match their type are kept. */
export function decodeImage(img: unknown): { ok: true; bytes: Uint8Array; type: ImageIn["type"] } | { ok: false; error: string } {
  const i = img as Partial<ImageIn> | null;
  if (!i || typeof i !== "object" || typeof i.data !== "string" || !i.type || !Object.hasOwn(MAGIC, i.type)) return { ok: false, error: "image needs a type of PNG, JPEG or WebP and base64 data" };
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(atob(i.data), (c) => c.charCodeAt(0));
  } catch {
    return { ok: false, error: "image data is not base64" };
  }
  if (bytes.length > REVIEW_RULES.maxImage) return { ok: false, error: `image is over ${REVIEW_RULES.maxImage} bytes` };
  if (!MAGIC[i.type](bytes)) return { ok: false, error: `image bytes are not ${i.type}` };
  return { ok: true, bytes, type: i.type };
}

const str = (v: unknown, max: number) => typeof v === "string" && v.length <= max;

/** An item checked field by field, or the first problem found. */
export function checkItem(raw: unknown): { ok: true; item: ItemIn } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, error: "not an object" };
  const r = raw as Record<string, unknown>;
  if (!str(r.key, 160) || !/^[A-Z][A-Z0-9]*\/\S+$/.test(r.key as string)) return { ok: false, error: "key must be like R2/akruti.tsv:17" };
  if (!isBatch(r.batch)) return { ok: false, error: `batch must be 1 of ${Object.keys(BATCHES).join(", ")}` };
  if (!(r.key as string).startsWith(`${r.batch}/`)) return { ok: false, error: "key must start with its batch" };
  if (!(KINDS as readonly unknown[]).includes(r.kind)) return { ok: false, error: `kind must be 1 of ${KINDS.join(", ")}` };
  if (r.kind !== BATCHES[r.batch].kind) return { ok: false, error: `batch ${r.batch} holds ${BATCHES[r.batch].kind} items` };
  if (!Number.isInteger(r.position)) return { ok: false, error: "position must be a whole number" };
  if (!str(r.ref, 500) || !(r.ref as string)) return { ok: false, error: "ref is needed" };
  if (r.question !== undefined && !str(r.question, 500)) return { ok: false, error: "question is too long" };
  const source = (r.source ?? {}) as ItemIn["source"];
  const output = (r.output ?? {}) as ItemIn["output"];
  if (typeof source !== "object" || typeof output !== "object") return { ok: false, error: "source and output must be objects" };
  if (source.text !== undefined && !str(source.text, 4000)) return { ok: false, error: "source text is too long" };
  if (source.lang !== undefined && source.lang !== "kn" && source.lang !== "en") return { ok: false, error: "source lang must be kn or en" };
  if (source.link !== undefined && (!str(source.link, 1000) || !/^https:\/\/\S+$/.test(source.link))) return { ok: false, error: "source link must be an https address" };
  if (output.text !== undefined && !str(output.text, 4000)) return { ok: false, error: "output text is too long" };
  if (!output.text && !output.image) return { ok: false, error: "output needs text or an image" };
  if (!source.text && !source.image && !source.link) return { ok: false, error: "source needs text, an image or a link" };
  for (const img of [source.image, output.image]) {
    if (img === undefined) continue;
    const d = decodeImage(img);
    if (!d.ok) return d;
  }
  const extras = r.extras ?? [];
  if (!Array.isArray(extras) || extras.length > 12 || !extras.every((e) => e && str(e.label, 80) && str(e.text, 2000))) {
    return { ok: false, error: "extras must be up to 12 { label, text } pairs" };
  }
  return { ok: true, item: r as unknown as ItemIn };
}
