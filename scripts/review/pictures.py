"""Draws a picture of each converter fixture line from its archived PDF, for reader review.

Usage: python3 scripts/review/pictures.py --root ROOT --work DIR [--out data/review/converter-pictures.tsv]
ROOT holds the kannadi and legacy-encodings checkouts; DIR is a scratch folder for the plan and the PDFs.
The PDFs come from web.archive.org through legacy-encodings' fetch.py. Each line is found on its page by
its glyph codes, the way extract.py reads them, and drawn with draw.py in the PDF's own embedded font.
Output rows: codes (as in the fixture), the PNG in base64, and the line's source. Lines that cannot be drawn are counted.
Needs Python 3.12 with pdfminer.six, fontTools, Pillow, freetype-py and numpy, as the benchmark tools do.
"""
import argparse
import base64
import io
import json
import os
import re
import subprocess
import sys
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

FIXTURES = ["akruti.tsv", "kan-eng.tsv", "nudi-b.tsv"]
HEIGHT = 48


def fixture_lines(root):
    """(codes, url, page or None) for every fixture line whose source is an archived PDF."""
    lines, no_pdf = [], 0
    for name in FIXTURES + ["shree-lipi.tsv"]:
        for line in (root / "kannadi/crates/kannadi/tests/fixtures" / name).read_text(encoding="utf-8").splitlines():
            if not line.strip() or line.startswith("#"):
                continue
            cells = line.split("\t")
            m = re.match(r"^(https?://web\.archive\.org/web/\d+/\S+?)(?: page (\d+))?$", cells[2].strip() if len(cells) > 2 else "")
            if m and name in FIXTURES:
                lines.append((cells[0].strip(), m[1], int(m[2]) if m[2] else None))
            else:
                no_pdf += 1
    return lines, no_pdf


def glyph_names(doc):
    """Font object id -> {code: glyph name} from each font's /Differences."""
    from pdfminer.pdftypes import resolve1

    tables = {}
    for xref in doc.xrefs:
        for oid in xref.get_objids():
            try:
                o = resolve1(doc.getobj(oid))
                enc = resolve1(o.get("Encoding")) if isinstance(o, dict) and getattr(o.get("Type"), "name", "") == "Font" else None
            except Exception:
                continue
            if not isinstance(enc, dict):
                continue
            m, code = {}, None
            for x in resolve1(enc.get("Differences") or []):
                if isinstance(x, int):
                    code = x
                elif code is not None:
                    m[code] = getattr(x, "name", str(x))
                    code += 1
            if m:
                tables[oid] = m
    return tables


def capital_g_codes(names):
    """{font: {code: original code}} for glyph names like G50, which extract.py leaves unread."""
    return {oid: {c: int(n[1:]) for c, n in m.items() if re.fullmatch(r"G\d+", n) and int(n[1:]) < 256} for oid, m in names.items()}


def cp1252_byte(ch):
    """extract.py's cp1252_byte, also reading the 5 bytes Windows-1252 leaves undefined, as Windows does."""
    try:
        b = ch.encode("cp1252")
    except (UnicodeEncodeError, AttributeError):
        return ord(ch) if ch in "\x81\x8d\x8f\x90\x9d" else None
    return b[0] if len(b) == 1 else None


def page_streams(path, extract):
    """Per page, its upright glyphs in drawing order with their codes read as extract.py reads them."""
    from pdfminer.pdfdocument import PDFDocument
    from pdfminer.pdfinterp import PDFPageInterpreter
    from pdfminer.pdfpage import PDFPage
    from pdfminer.pdfparser import PDFParser

    extract.cp1252_byte = cp1252_byte
    with open(path, "rb") as fh:
        doc = PDFDocument(PDFParser(fh))
        diffs = extract.differences(doc)
        named = capital_g_codes(glyph_names(doc))
        rm = extract.Resources()
        dev = extract.Recorder(rm)
        interp = PDFPageInterpreter(rm, dev)
        for pno, page in enumerate(PDFPage.create_pages(doc), 1):
            dev.glyphs = []
            try:
                interp.process_page(page)
            except Exception:
                continue
            for g in dev.glyphs:
                if g["code"] in named.get(g["fid"], {}):
                    g["code"], g["named"] = named[g["fid"]][g["code"]], True
            low = {}
            for g in dev.glyphs:
                if g["code"] is not None and not g.get("named"):
                    t = low.setdefault(g["font"], [0, 0])
                    t[0] += g["code"] < 0x20
                    t[1] += 1
            renumbered = {f for f, (a, n) in low.items() if a > 0.2 * n}
            for g in dev.glyphs:
                if g.get("named"):
                    continue
                if g["font"] in renumbered:
                    g["code"] = g["tu"]
                    continue
                m = diffs.get(g["fid"])
                if m and g["code"] is not None and g["code"] in m:
                    g["code"] = m[g["code"]]
            yield pno, extract.dedupe([g for g in dev.glyphs if g["upright"] and g["code"] != 0x20])


def baselines(glyphs, extract):
    """Each baseline's runs in left-to-right order, for pages that draw a line's cells or words out of order."""
    rows = []
    for run in extract.segments(glyphs):
        em = max(run[0]["size"], 1)
        row = next((r for r in rows if abs(r[0][0]["y"] - run[0]["y"]) < 0.35 * em), None)
        if row is None:
            rows.append([run])
        else:
            row.append(run)
    return [[g for run in sorted(r, key=lambda run: run[0]["x"]) for g in run] for r in rows]


def match(seq, i, want):
    """The glyphs from seq[i] on that spell want, or None. A glyph whose code the PDF does not give matches any
    code, and glyphs in another font than the first are passed over, as the fixtures leave them out."""
    font, run, unknown, j = seq[i]["font"], [], 0, i
    for w in want:
        while j < len(seq) and seq[j]["code"] != w and seq[j]["code"] is not None and seq[j]["font"] != font and j - i - len(run) < 12:
            j += 1
        if j == len(seq) or (seq[j]["code"] != w and seq[j]["code"] is not None):
            return None
        unknown += seq[j]["code"] is None
        run.append(seq[j])
        j += 1
    return run if unknown <= len(want) // 4 else None


def find(codes, glyphs, extract):
    """The glyphs that spell the line's codes, spaces aside, all on 1 baseline, or None."""
    want = [int(c, 16) for c in codes.split() if c != "20"]
    for seq in [glyphs, *baselines(glyphs, extract)]:
        for i in range(len(seq)):
            run = match(seq, i, want) if seq[i]["code"] == want[0] else None
            if run:
                em = max(g["size"] for g in run) or 1
                if max(g["y"] for g in run) - min(g["y"] for g in run) < 0.35 * em:
                    return run
    return None


def png(img):
    """Grayscale, cropped to the ink with a small margin, HEIGHT pixels tall, 4 shades."""
    from PIL import Image, ImageOps

    img = img.convert("L")
    box = ImageOps.invert(img).getbbox()
    if box:
        img = img.crop(box)
    img = ImageOps.expand(img, 4, fill=255)
    if img.height > HEIGHT:
        img = img.resize((max(1, img.width * HEIGHT // img.height), HEIGHT), Image.LANCZOS)
    buf = io.BytesIO()
    img.quantize(colors=4, dither=Image.Dither.NONE).save(buf, "PNG", optimize=True)
    return base64.b64encode(buf.getvalue()).decode()


def by_name(font, names):
    """Finds a glyph through its /Differences name first, for Type 1 fonts whose own encoding draw.py cannot read."""
    gid = font.gid

    def named(cid):
        g = font.face.get_name_index(names[cid].encode()) if cid in names and font.face.has_glyph_names else 0
        return g or gid(cid)

    font.gid = named


def draw_doc(args):
    """Pictures for 1 document's lines: {codes: base64} and a skip reason per line not drawn."""
    tools, pdf, wanted = args
    sys.path.insert(0, tools)
    import draw
    import extract
    from pdfminer.pdfdocument import PDFDocument
    from pdfminer.pdfparser import PDFParser

    if not pdf.exists():
        return {}, {codes: "PDF not in the archive" for codes, _ in wanted}
    found = {}
    pages = {p for _, p in wanted}
    try:
        streams = page_streams(pdf, extract)
        for pno, glyphs in streams:
            for codes, page in wanted:
                if codes not in found and page in (None, pno):
                    run = find(codes, glyphs, extract)
                    if run:
                        found[codes] = run
            if len(found) == len(wanted) or (None not in pages and pno >= max(pages)):
                break
    except Exception:
        pass
    pictures, skips = {}, {}
    with open(pdf, "rb") as fh:
        doc = PDFDocument(PDFParser(fh))
        names = glyph_names(doc)
        fonts = {}
        for codes, _ in wanted:
            run = found.get(codes)
            if run is None:
                skips[codes] = "codes not found on the page"
                continue
            line = {"glyphs": [[g["cid"], g["fid"], g["x"], g["y"], g["em"]] for g in run]}
            try:
                for fid in {g[1] for g in line["glyphs"]}:
                    if fid not in fonts:
                        fonts[fid] = draw.Font(doc, fid)
                        by_name(fonts[fid], names.get(fid, {}))
            except ValueError:
                skips[codes] = "font not embedded"
                continue
            except Exception:
                skips[codes] = "font unreadable"
                continue
            img = draw.draw(line, fonts)
            if img is None:
                skips[codes] = "glyphs missing from the embedded font"
                continue
            pictures[codes] = png(img)
    return pictures, skips


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", type=Path, required=True)
    ap.add_argument("--work", type=Path, required=True)
    ap.add_argument("--out", type=Path, default=Path("data/review/converter-pictures.tsv"))
    a = ap.parse_args()
    tools = a.root.resolve() / "legacy-encodings/benchmark/tools"
    work = a.work.resolve()
    (work / "dl").mkdir(parents=True, exist_ok=True)
    lines, no_pdf = fixture_lines(a.root.resolve())

    docs = {}
    for _, url, _ in lines:
        docs.setdefault(url, f"d{len(docs) + 1:03d}")
    with open(work / "plan.tsv", "w") as f:
        for url, doc in docs.items():
            original = re.sub(r"/web/(\d+)/", r"/web/\1id_/", url, count=1)
            f.write(f"{doc}\tfixtures\t{url}\t{original}\twayback\n")
    env = {**os.environ, "BENCH_WORK": str(work), "BENCH_DOWNLOADS": str(work / "dl")}
    subprocess.run([sys.executable, str(tools / "fetch.py"), str(work / "plan.tsv")], env=env, check=True)

    sources, by_doc = {}, defaultdict(list)
    for codes, url, page in lines:
        sources.setdefault(codes, f"{url} page {page}" if page else url)
        if (codes, page) not in by_doc[docs[url]]:
            by_doc[docs[url]].append((codes, page))
    pictures, skips = {}, Counter({"no PDF source (Shree-Lipi lines written for kannadi)": no_pdf})
    jobs = [(str(tools), work / "dl" / f"{doc}.pdf", wanted) for doc, wanted in by_doc.items()]
    with ProcessPoolExecutor(max_workers=4) as pool:
        for got, missed in pool.map(draw_doc, jobs):
            pictures.update(got)
            skips.update(r for c, r in missed.items() if c not in pictures)
    a.out.parent.mkdir(parents=True, exist_ok=True)
    with open(a.out, "w", encoding="utf-8") as f:
        f.write("# Pictures of kannadi converter fixture lines, drawn from their archived PDFs by scripts/review/pictures.py.\n")
        f.write("# Columns: glyph codes (as in the fixture), PNG in base64, source.\n")
        for codes in sorted(pictures):
            f.write(f"{codes}\t{pictures[codes]}\t{sources[codes]}\n")
    print(json.dumps({"lines": len(lines) + no_pdf, "pictures": len(pictures), "skipped": dict(skips), "bytes": a.out.stat().st_size}, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
