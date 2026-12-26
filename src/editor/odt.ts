// OpenDocument text (.odt), which LibreOffice saves, to text segments: 1 line per paragraph, with the notes after the
// text and a blank line. Its headers and footers come last. Comments, tracked deletions
// and formats are left out.
import { headerText, type HeaderPart, type HeaderReader } from "./headers.ts";
import { S } from "./strings.ts";
import { type DocFont, docFont, type FontNames, fontSegment, type Segment } from "./text.ts";
import { type Token, tokens } from "./xml.ts";
import { readZip } from "./zip.ts";

const SKIPPED = new Set(["text:note-citation", "office:annotation", "text:tracked-changes", "svg:title", "svg:desc"]);
const MANIFEST = "META-INF/manifest.xml";
const TYPE = "application/vnd.oasis.opendocument.text";

/** Whether a ZIP file is an OpenDocument text file, whatever its name; one that cannot be read is not. */
export async function isOdt(bytes: Uint8Array): Promise<boolean> {
  const type = await readZip(bytes, ["mimetype"]).then((entries) => entries.get("mimetype"), () => undefined);
  return new TextDecoder().decode(type).trim() === TYPE;
}

interface Style {
  parent: string | null;
  font: DocFont | null;
}

/** Adds the styles in 1 part of the file to `styles`, by family and name; a family's default has an empty name. */
function readStyles(xml: string, names: FontNames, styles: Map<string, Style>): void {
  const faces = new Map<string, string>();
  let current: Style | null = null;
  for (const t of tokens(xml)) {
    if (t.text !== undefined) continue;
    if (t.name === "style:font-face") {
      faces.set(t.attrs["style:name"] ?? "", t.attrs["svg:font-family"] ?? "");
    } else if (t.name === "style:style" || t.name === "style:default-style") {
      const family = t.attrs["style:family"];
      current = t.close ? null : { parent: family && t.attrs["style:parent-style-name"] ? `${family}:${t.attrs["style:parent-style-name"]}` : null, font: null };
      if (current) styles.set(`${family}:${t.attrs["style:name"] ?? ""}`, current);
      if (t.empty) current = null;
    } else if (t.name === "style:text-properties" && current && !t.close) {
      const face = t.attrs["style:font-name"];
      current.font = docFont((face && (faces.get(face) || face)) || t.attrs["fo:font-family"], names);
    }
  }
}

/** The font a style sets, or one it is based on; null if none does. */
function styleFont(styles: Map<string, Style>, id: string | null): DocFont | null {
  for (let seen = 0; id && seen < 20; seen++) {
    const style = styles.get(id);
    if (style?.font) return style.font;
    id = style?.parent ?? null;
  }
  return null;
}

/** Reads the paragraphs of an .odt file as segments, each marked with its font; null when the file has a password. */
export async function readOdt(bytes: Uint8Array, names: HeaderReader): Promise<Segment[] | null> {
  const entries = await readZip(bytes, ["content.xml", "styles.xml", MANIFEST]);
  const part = (name: string) => new TextDecoder().decode(entries.get(name) ?? new Uint8Array());
  if (part(MANIFEST).includes("encryption-data")) return null;
  if (!entries.has("content.xml")) throw new Error(S.files.errors.damaged);
  const content = part("content.xml");
  const styles = new Map<string, Style>();
  const stylesXml = part("styles.xml");
  readStyles(stylesXml, names, styles);
  // Before the text's own styles, which can reuse the names of those the headers have.
  const headers = headerText(readHeaders(stylesXml, styles), names.convert);
  readStyles(content, names, styles);
  return [...readText(tokens(content), styles), ...headers.segments];
}

/** The headers and footers, which the page styles hold. */
function readHeaders(xml: string, styles: Map<string, Style>): HeaderPart[] {
  const parts: { kind: HeaderPart["kind"]; content: Token[] }[] = [];
  let content: Token[] | null = null;
  for (const t of tokens(xml)) {
    const kind = t.name?.match(/^style:(header|footer)(-left|-first)?$/)?.[1];
    if (t.text !== undefined || !kind) content?.push(t);
    else if (t.close || t.empty) content = null;
    else parts.push({ kind: kind as HeaderPart["kind"], content: (content = []) });
  }
  return parts.map(({ kind, content }) => ({ kind, segments: readText(content, styles), lines: [] }));
}

/** Reads the paragraphs of a part as segments, with the notes after them. */
function readText(content: Iterable<Token>, styles: Map<string, Style>): Segment[] {
  const body: Segment[] = [];
  const notes: Segment[] = [];
  let segments = body;
  let bodySpaced = true;
  /** The fonts of the open paragraphs and spans; a paragraph in a frame is open inside the one that holds the frame. */
  const open: (DocFont | null)[] = [];
  let skipDepth = 0;
  // White space collapses as in HTML; the spaces that count are elements.
  let spaced = true;
  const push = (text: string) => segments.push(fontSegment(text, open.at(-1) ?? null));
  const newLine = () => {
    segments.push({ text: "\n", legacy: false });
    spaced = true;
  };
  for (const t of content) {
    if (t.text === undefined && SKIPPED.has(t.name) && !t.empty) {
      skipDepth += t.close ? -1 : 1;
      continue;
    }
    if (skipDepth > 0) continue;
    if (t.text !== undefined) {
      if (!open.length) continue;
      let text = t.text.replace(/[ \t\r\n]+/g, " ");
      if (spaced) text = text.replace(/^ /, "");
      if (!text) continue;
      push(text);
      spaced = text.endsWith(" ");
      continue;
    }
    switch (t.name) {
      case "text:note":
        if (t.empty) break;
        if (t.close) spaced = bodySpaced;
        else bodySpaced = spaced;
        segments = t.close ? body : notes;
        break;
      case "text:p":
      case "text:h":
        if (t.close) {
          open.pop();
          if (open.length && segments === body) newLine();
        } else {
          if (segments.length) newLine();
          else segments.push({ text: "", legacy: false });
          if (!t.empty) open.push(styleFont(styles, `paragraph:${t.attrs["text:style-name"] ?? ""}`) ?? styleFont(styles, "paragraph:"));
        }
        break;
      case "text:span":
        if (t.close) open.pop();
        else if (!t.empty) open.push(styleFont(styles, `text:${t.attrs["text:style-name"] ?? ""}`) ?? open.at(-1) ?? null);
        break;
      case "text:s":
        if (open.length && !t.close) push(" ".repeat(Math.min(Number(t.attrs["text:c"] ?? 1) || 1, 1000)));
        spaced = false;
        break;
      case "text:tab":
        if (open.length && !t.close) push("\t");
        spaced = false;
        break;
      case "text:line-break":
        if (open.length && !t.close) newLine();
        break;
    }
  }
  return notes.length ? [...body, { text: "\n\n", legacy: false }, ...notes] : body;
}
