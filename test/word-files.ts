// Small Word 97-2003 .doc and RTF files built in the tests, so no real document is needed. The .doc layout follows
// [MS-DOC] (FIB, piece table, CHPX and PAPX pages, font table) inside an [MS-CFB] compound file.

/** A run of text in the font at `font` in the font table. */
export interface Run {
  font: number;
  text: string;
}

export interface DocOptions {
  fonts: string[];
  /** Body paragraphs; each ends with a paragraph mark. */
  body: Run[][];
  footnotes?: Run[][];
  /**
   * The paragraphs of each part of the header story, in PlcfHdd order: 6 note separators, then for each section its
   * even, odd header, even, odd footer, first header and first footer. [] for a part with no text.
   */
  headerParts?: Run[][][];
  /** Store the text as UTF-16, as Word does for text outside Windows-1252. */
  unicode?: boolean;
  /** 0x00C1 for Word 97; Word 6 and 95 wrote 0x0065 to 0x0068. */
  nFib?: number;
  encrypted?: boolean;
}

const CP1252_HIGH = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008DŽ\u008F\u0090‘’“”•–—˜™š›œ\u009DžŸ";

/** The Windows-1252 byte of a character, or null when it has none. */
export function cp1252Byte(c: string): number | null {
  const code = c.codePointAt(0)!;
  if (code < 0x80 || (code >= 0xa0 && code <= 0xff)) return code;
  const at = CP1252_HIGH.indexOf(c);
  return at < 0 ? null : 0x80 + at;
}

const put16 = (b: Uint8Array, at: number, v: number) => new DataView(b.buffer, b.byteOffset).setUint16(at, v, true);
const put32 = (b: Uint8Array, at: number, v: number) => new DataView(b.buffer, b.byteOffset).setUint32(at, v >>> 0, true);
const u32s = (values: number[]) => {
  const b = new Uint8Array(values.length * 4);
  values.forEach((v, i) => put32(b, i * 4, v));
  return b;
};
const concat = (parts: ArrayLike<number>[]) => Uint8Array.from(parts.flatMap((p) => Array.from(p)));
const padTo = (b: Uint8Array, size: number) => concat([b, new Uint8Array(Math.max(0, size - b.length))]);
const utf16 = (text: string) => concat([...text].map((c) => Array.from(new Uint8Array(Uint16Array.from([...c].flatMap((u) => Array.from({ length: u.length }, (_, i) => u.charCodeAt(i)))).buffer))));

/** A Word 97-2003 .doc file holding the paragraphs in the fonts given. */
export function wordDoc({ fonts, body, footnotes = [], headerParts = [], unicode = false, nFib = 0x00c1, encrypted = false }: DocOptions): Uint8Array {
  const word: number[] = new Array(1024).fill(0);
  const runs: [number, number, number][] = [];
  const marks: number[] = [];
  const ccp: number[] = [];
  for (const story of [body, footnotes, ...headerParts]) {
    let cp = 0;
    for (const paragraph of story) {
      for (const [i, run] of paragraph.entries()) {
        const start = word.length;
        const text = i === paragraph.length - 1 ? `${run.text}\r` : run.text;
        for (const c of text) {
          if (unicode) word.push(...utf16(c));
          else word.push(cp1252Byte(c) ?? assertNever(`${c} has no Windows-1252 byte; build with unicode: true`));
          cp += c.length;
        }
        runs.push([start, word.length, run.font]);
        if (text.endsWith("\r")) marks.push(word.length);
      }
    }
    ccp.push(cp);
  }
  const textEnd = word.length;
  const totalCp = ccp.reduce((a, b) => a + b, 0);
  while (word.length % 512) word.push(0);

  const chpxFcs: number[] = [];
  const chpxPns: number[] = [];
  for (let first = 0; first < runs.length; first += 20) {
    const chunk = runs.slice(first, first + 20);
    const page = new Uint8Array(512);
    let free = 510;
    chunk.forEach(([start, end, font], i) => {
      put32(page, i * 4, start);
      put32(page, i * 4 + 4, end);
      // sprmCRgFtc0 (0x4A4F) and sprmCRgFtc2 (0x4A51): the font for ASCII and for the characters above it.
      const grpprl = [0x4f, 0x4a, font & 0xff, font >> 8, 0x51, 0x4a, font & 0xff, font >> 8];
      const at = (free - 1 - grpprl.length) & ~1;
      page[at] = grpprl.length;
      page.set(grpprl, at + 1);
      page[4 * (chunk.length + 1) + i] = at / 2;
      free = at;
    });
    page[511] = chunk.length;
    chpxFcs.push(chunk[0]![0]);
    chpxPns.push(word.length / 512);
    word.push(...page);
  }
  chpxFcs.push(textEnd);

  const papxPn = word.length / 512;
  const ends = marks.at(-1) === textEnd ? marks : [...marks, textEnd];
  if (ends.length > 20) throw new Error("at most 20 paragraphs fit the 1 paragraph page this builder writes");
  const papx = new Uint8Array(512);
  let free = 511;
  let start = 1024;
  ends.forEach((end, i) => {
    put32(papx, i * 4, start);
    put32(papx, i * 4 + 4, end);
    start = end;
    // The long form of a GrpPrlAndIstd that holds only style 0.
    const stored = [0, 1, 0, 0];
    const at = (free - stored.length) & ~1;
    papx.set(stored, at);
    papx[4 * (ends.length + 1) + i * 13] = at / 2;
    free = at;
  });
  papx[511] = ends.length;
  word.push(...papx);

  const table: number[] = [];
  const place = (data: ArrayLike<number>): [number, number] => {
    const at = table.length;
    table.push(...Array.from(data));
    return [at, data.length];
  };
  const stshi = new Uint8Array(18);
  put16(stshi, 2, 10);
  const stsh = place(concat([[18, 0], stshi]));
  const ffns = fonts.map((name) => {
    const ffn = concat([new Uint8Array(40), utf16(`${name}\0`)]);
    ffn[0] = ffn.length - 1;
    return ffn;
  });
  const fontTable = place(concat([[fonts.length & 0xff, fonts.length >> 8, 0, 0], ...ffns]));
  const fc = unicode ? 1024 : (1024 * 2) | 0x4000_0000;
  const pcd = new Uint8Array(8);
  put32(pcd, 2, fc);
  const plcPcd = concat([u32s([0, totalCp]), pcd]);
  const clx = place(concat([[0x02], u32s([plcPcd.length]), plcPcd]));
  const chpx = place(concat([u32s(chpxFcs), u32s(chpxPns)]));
  const papxPlc = place(u32s([1024, textEnd, papxPn]));
  // Each part starts where the last ended; the last position has no meaning.
  const starts = headerParts.map((_, i) => ccp.slice(2, 2 + i).reduce((a, b) => a + b, 0));
  const ccpHdd = ccp.slice(2).reduce((a, b) => a + b, 0);
  const hdd = place(headerParts.length ? u32s([...starts, ccpHdd, ccpHdd]) : []);

  const fib = Uint8Array.from(word);
  put16(fib, 0, 0xa5ec);
  put16(fib, 2, nFib);
  put16(fib, 0x0a, 0x0200 | (encrypted ? 0x0100 : 0));
  put16(fib, 32, 14);
  put16(fib, 62, 22);
  // ccpText, ccpFtn and ccpHdd in FibRgLw97.
  put32(fib, 64 + 3 * 4, ccp[0]!);
  put32(fib, 64 + 4 * 4, ccp[1]!);
  put32(fib, 64 + 5 * 4, ccpHdd);
  put16(fib, 152, 93);
  for (const [i, [at, size]] of [[1, stsh], [11, hdd], [12, chpx], [13, papxPlc], [15, fontTable], [33, clx]] as const) {
    put32(fib, 154 + i * 8, at);
    put32(fib, 154 + i * 8 + 4, size);
  }
  return compound([
    ["WordDocument", fib],
    ["1Table", Uint8Array.from(table)],
  ]);
}

function assertNever(message: string): never {
  throw new Error(message);
}

const FREE = 0xffffffff;
const END = 0xfffffffe;
const FAT = 0xfffffffd;

/**
 * An [MS-CFB] version 3 compound file with 2 streams: 1 FAT sector, 1 directory sector, then the streams, each padded
 * to 4096 bytes so it lives in ordinary sectors and needs no mini stream. The first stream's name must sort after the
 * second's, as the directory's tree puts the second on its left.
 */
export function compound([[firstName, first], [secondName, second]]: [[string, Uint8Array], [string, Uint8Array]]): Uint8Array {
  const sized = (b: Uint8Array) => padTo(b, Math.max(4096, Math.ceil(b.length / 512) * 512));
  const streams = [sized(first), sized(second)];
  const fat = new Uint8Array(512).fill(0xff);
  put32(fat, 0, FAT);
  put32(fat, 4, END);
  let sector = 2;
  const starts = streams.map((s) => {
    const begin = sector;
    const count = s.length / 512;
    for (let i = 0; i < count; i++) put32(fat, (begin + i) * 4, i === count - 1 ? END : begin + i + 1);
    sector += count;
    return begin;
  });
  if (sector > 128) throw new Error("the streams are too long for 1 FAT sector");

  const entry = (name: string, type: number, color: number, left: number, child: number, start: number, size: number) => {
    const e = new Uint8Array(128);
    e.set(utf16(`${name}\0`));
    put16(e, 64, (name.length + 1) * 2);
    e[66] = type;
    e[67] = color;
    put32(e, 68, left);
    put32(e, 72, FREE);
    put32(e, 76, child);
    put32(e, 116, start);
    put32(e, 120, size);
    return e;
  };
  const empty = new Uint8Array(128);
  put32(empty, 68, FREE);
  put32(empty, 72, FREE);
  put32(empty, 76, FREE);
  const directory = concat([
    entry("Root Entry", 5, 1, FREE, 1, END, 0),
    entry(firstName, 2, 1, 2, FREE, starts[0]!, streams[0]!.length),
    entry(secondName, 2, 0, FREE, FREE, starts[1]!, streams[1]!.length),
    empty,
  ]);

  const header = new Uint8Array(512).fill(0);
  header.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  put16(header, 24, 0x003e);
  put16(header, 26, 0x0003);
  put16(header, 28, 0xfffe);
  put16(header, 30, 9);
  put16(header, 32, 6);
  put32(header, 44, 1);
  put32(header, 48, 1);
  put32(header, 56, 4096);
  put32(header, 60, END);
  put32(header, 68, END);
  put32(header, 76, 0);
  for (let i = 1; i < 109; i++) put32(header, 76 + i * 4, FREE);
  return concat([header, fat, directory, ...streams]);
}

/**
 * An RTF file with the fonts and paragraphs given: bytes above ASCII as \'hh, others as \uN with a ? fallback.
 * `groups` go before the text, each a control word such as "\\header" with its paragraphs.
 */
export function rtfFile(fonts: string[], paragraphs: Run[][], groups: [string, Run[][]][] = []): string {
  const table = fonts.map((name, i) => `{\\f${i} ${name};}`).join("");
  const escape = (text: string) =>
    [...text]
      .map((c) => {
        if ("\\{}".includes(c)) return `\\${c}`;
        const byte = cp1252Byte(c);
        if (byte !== null && byte < 0x80) return c;
        if (byte !== null) return `\\'${byte.toString(16).padStart(2, "0")}`;
        return [...c].map((_, i) => c.charCodeAt(i)).map((u) => `\\u${u > 0x7fff ? u - 0x10000 : u}?`).join("");
      })
      .join("");
  const lines = (own: Run[][]) => own.map((p) => `${p.map((r) => `\\f${r.font} ${escape(r.text)}`).join("")}\\par\n`).join("");
  const before = groups.map(([word, own]) => `{${word} ${lines(own)}}`).join("");
  return `{\\rtf1\\ansi\\deff0{\\fonttbl${table}}\n${before}${lines(paragraphs)}}`;
}
