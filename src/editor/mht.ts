// The page in a web archive (.mht), which Word and old Internet Explorer save: 1 MIME message holding a page and its files.

/** Bytes as a string of 1 character each; a TextDecoder reads 80 to 9F as Windows-1252. */
function binary(bytes: Uint8Array): string {
  let text = "";
  for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return text;
}

/** The most bytes a web archive's own headers take, so a long text file is not read as 1. */
const MAX_HEADERS = 0x10000;
const FRAMES = /<frameset\b/i;
const NOT_SHOWN = /<!--[\s\S]*?(?:-->|$)|<script\b[\s\S]*?(?:<\/script|$)/gi;

interface Part {
  headers: Map<string, string>;
  body: string;
}

/** A MIME part's headers, by lower-case name with folded lines joined, and its body; null when no empty line ends them. */
function readPart(raw: string): Part | null {
  const end = raw.match(/\r?\n\r?\n/);
  if (end?.index === undefined) return null;
  const headers = new Map<string, string>();
  for (const line of raw.slice(0, end.index).replace(/\r?\n[ \t]+/g, " ").split(/\r?\n/)) {
    const colon = line.indexOf(":");
    if (colon > 0) headers.set(line.slice(0, colon).trim().toLowerCase(), line.slice(colon + 1).trim());
  }
  return { headers, body: raw.slice(end.index + end[0].length) };
}

const typeOf = (part: Part) => part.headers.get("content-type") ?? "";

/** The HTML parts in `part`, itself or those it holds, in order. */
function htmlParts(part: Part, depth = 0): Part[] {
  if (/^text\/html/i.test(typeOf(part))) return [part];
  const boundary = typeOf(part).match(/^multipart\/.*boundary=(?:"([^"]+)"|([^\s;]+))/i);
  if (!boundary || depth > 5) return [];
  return `\n${part.body}`.split(`\n--${boundary[1] ?? boundary[2]}`).slice(1).flatMap((raw) => {
    const inner = readPart(raw.replace(/^[ \t]*\r?\n/, ""));
    return inner ? htmlParts(inner, depth + 1) : [];
  });
}

const bytesOf = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));

function decodeBody({ headers, body }: Part): Uint8Array {
  const encoding = headers.get("content-transfer-encoding")?.toLowerCase();
  if (encoding === "base64") {
    // 4 letters hold 3 bytes, and a group cut to 1 letter holds none, which atob refuses.
    const letters = body.replace(/[^A-Za-z0-9+/]/g, "");
    return bytesOf(atob(letters.length % 4 === 1 ? letters.slice(0, -1) : letters));
  }
  if (encoding !== "quoted-printable") return bytesOf(body);
  return bytesOf(body.replace(/=[ \t]*\r?\n|=([0-9A-F]{2})/gi, (_, hex: string | undefined) => (hex ? String.fromCharCode(parseInt(hex, 16)) : "")));
}

/**
 * The HTML of a web archive as bytes: its page, or the pages in the frames of 1 that has frames. Empty for an archive
 * with no page, and null for any other file.
 */
export function mhtPages(bytes: Uint8Array): Uint8Array[] | null {
  const start = readPart(binary(bytes.subarray(0, MAX_HEADERS)).trimStart());
  if (!start?.headers.has("mime-version") || !/^(multipart\/|text\/html)/i.test(typeOf(start))) return null;
  const message = readPart(binary(bytes).trimStart())!;
  const pages = htmlParts(message).map(decodeBody);
  const framed = pages.map((page) => FRAMES.test(binary(page).replace(NOT_SHOWN, "")));
  return framed[0] ? pages.filter((_, i) => !framed[i]) : pages.slice(0, 1);
}
