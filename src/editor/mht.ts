// The page in a web archive (.mht), which Word and old Internet Explorer save: 1 MIME message holding a page and its files.

const latin1 = new TextDecoder("latin1");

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

/** The first HTML part in `part`, itself or 1 it holds. */
function htmlPart(part: Part, depth = 0): Part | null {
  if (/^text\/html/i.test(typeOf(part))) return part;
  const boundary = typeOf(part).match(/^multipart\/.*boundary=(?:"([^"]+)"|([^\s;]+))/i);
  if (!boundary || depth > 5) return null;
  for (const raw of `\n${part.body}`.split(`\n--${boundary[1] ?? boundary[2]}`).slice(1)) {
    const inner = readPart(raw.replace(/^[ \t]*\r?\n/, ""));
    const html = inner && htmlPart(inner, depth + 1);
    if (html) return html;
  }
  return null;
}

const bytesOf = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));

function decodeBody({ headers, body }: Part): Uint8Array {
  const encoding = headers.get("content-transfer-encoding")?.toLowerCase();
  if (encoding === "base64") {
    try {
      return bytesOf(atob(body.replace(/[^A-Za-z0-9+/]/g, "")));
    } catch {
      return new Uint8Array();
    }
  }
  if (encoding !== "quoted-printable") return bytesOf(body);
  return bytesOf(body.replace(/=[ \t]*\r?\n|=([0-9A-F]{2})/gi, (_, hex: string | undefined) => (hex ? String.fromCharCode(parseInt(hex, 16)) : "")));
}

/** The HTML page of a web archive as its bytes, "none" for an archive with no page, or null for any other file. */
export function mhtPage(bytes: Uint8Array): Uint8Array | "none" | null {
  if (!/^mime-version:/im.test(latin1.decode(bytes.subarray(0, 2048)))) return null;
  const message = readPart(latin1.decode(bytes).trimStart());
  if (!message || !/^(multipart\/(related|alternative)|text\/html)/i.test(typeOf(message))) return null;
  const html = htmlPart(message);
  return html ? decodeBody(html) : "none";
}
