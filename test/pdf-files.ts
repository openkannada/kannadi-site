// Small PDF files built in the tests: 1 page, with a cross-reference table, as ISO 32000-1 section 7.5 lays out.

/** A PDF of these objects, numbered from 1, with object 1 as the catalog. `trailer` adds entries to the trailer. */
export function pdfFile(objects: string[], trailer = ""): Uint8Array {
  let out = "%PDF-1.4\n";
  const offsets = objects.map((object, i) => {
    const at = out.length;
    out += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return at;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R ${trailer}>>\nstartxref\n${xref}\n%%EOF\n`;
  return Uint8Array.from(out, (c) => c.charCodeAt(0));
}

/** The objects of a page that draws `content`, a content stream of Latin-1 characters, with F1 set in `font`. */
export function pageObjects(content: string, font = "Nudi01e"): string[] {
  return [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    `<< /Type /Font /Subtype /TrueType /BaseFont /${font} /Encoding /WinAnsiEncoding >>`,
    "<< /Type /Font /Subtype /TrueType /BaseFont /Shree-Kan-0851 /Encoding /WinAnsiEncoding >>",
  ];
}

/** A page drawing `text` with F1 at the top left. */
export const textPdf = (text: string, font?: string) => pdfFile(pageObjects(`BT /F1 12 Tf 72 700 Td (${text}) Tj ET`, font));

/** A page with a line drawn on it and no text, as a scan has none. */
export const noTextPdf = () => pdfFile(pageObjects("q 0 0 m 100 100 l S Q"));

/** A page encrypted with the standard security handler, revision 2, whose user password is not empty. */
export const lockedPdf = () =>
  pdfFile(
    [...pageObjects("BT /F1 12 Tf 72 700 Td (P\xC0) Tj ET"), `<< /Filter /Standard /V 1 /R 2 /O <${"11".repeat(32)}> /U <${"22".repeat(32)}> /P -4 >>`],
    "/Encrypt 7 0 R /ID [<00112233445566778899aabbccddeeff> <00112233445566778899aabbccddeeff>] ",
  );
