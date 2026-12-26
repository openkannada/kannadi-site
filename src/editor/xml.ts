// Reading the XML of Word and OpenDocument files as a stream of tags and text, without building a document.
const TOKEN = /<(\/?)([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|<[?!][^>]*(?:>|$)|([^<]+)/g;
const ATTRIBUTE = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const ENTITY = /&(?:#x([0-9a-f]+)|#(\d+)|(lt|gt|amp|quot|apos));/gi;
const NAMED: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };

function codePoint(n: number): string {
  return n <= 0x10ffff ? String.fromCodePoint(n) : "\uFFFD";
}

function unescapeXml(text: string): string {
  return text.replace(ENTITY, (_, hex: string | undefined, dec: string | undefined, name: string) =>
    hex ? codePoint(parseInt(hex, 16)) : dec ? codePoint(Number(dec)) : NAMED[name.toLowerCase()]!,
  );
}

export type Token = { text: string; name?: undefined } | { text?: undefined; close: boolean; name: string; attrs: Record<string, string>; empty: boolean };

/** Yields tags with their attributes, and character data. */
export function* tokens(xml: string): Generator<Token> {
  for (const m of xml.matchAll(TOKEN)) {
    if (m[5] !== undefined) {
      yield { text: unescapeXml(m[5]) };
    } else if (m[2]) {
      const attrs: Record<string, string> = {};
      for (const a of (m[3] ?? "").matchAll(ATTRIBUTE)) attrs[a[1]!] = unescapeXml(a[2] ?? a[3] ?? "");
      yield { close: m[1] === "/", name: m[2], attrs, empty: m[4] === "/" };
    }
  }
}
