---
title: legacy-encodings
description: The open glyph tables of 5 legacy Kannada font layouts, a reference reader in Python, and a conformance suite that measures any converter.
sidebar:
  label: Tables and conformance
  order: 1
---

Legacy Kannada fonts such as Nudi and Baraha draw Kannada shapes at the codes of Latin letters, so text copied from such a PDF reads `PÀ£ÁðlPÀ` instead of ಕರ್ನಾಟಕ. legacy-encodings is an open specification of those fonts: 1 glyph table per layout for 5 layouts, the exact steps that turn glyph codes back into Unicode, and tests that measure any converter on the same lines. Use it to write a converter in another language, or to measure the one you have.

It is a draft, version 0.1.0. To convert documents, use [kannadi](/docs/kannadi/).

## Get it

The reference reader needs only Python 3.12 or later, with no packages to install.

```sh test
git clone --depth 1 https://github.com/openkannada/legacy-encodings
cd legacy-encodings
```

## Read legacy text with the reference reader

```sh test
python3 -c 'import sys; sys.path.insert(0, "reference"); import kle; t = kle.load_tables(); c = list("PÀ£ÁðlPÀ gÁdå¥ÀvÀæ".encode("cp1252")); l = kle.detect(c, t); print(l, kle.read(c, t[l]).text)'
```

```text output
nudi ಕರ್ನಾಟಕ ರಾಜ್ಯಪತ್ರ
```

The reader works on glyph codes: the Windows-1252 bytes of the text. `kle.detect` finds the layout and `kle.read` returns the text, with `unknown` code positions and `malformed` text ranges.

## Use the tables in your own code

Each layout is 1 JSON file, `tables/json/<id>.json`, described by [schema/layout.schema.json](https://github.com/openkannada/legacy-encodings/blob/main/schema/layout.schema.json):

```sh test
python3 - <<'EOF'
import json

table = json.load(open("tables/json/nudi.json", encoding="utf-8"))
print(table["name"], "|", ", ".join(table["fonts"]))
print(len(table["entries"]), "entries, from kannadi", table["source"]["commit"][:7])
for entry in table["entries"][:3]:
    print(" ".join(entry["codes"]), entry["kind"], entry["value"])
EOF
```

```text output
Nudi | Nudi 01 e, Nudi 05 k, NudiAkshara, BRH Kannada, BRH Sirigannada, BRH Kasturi
153 entries, from kannadi ab6fc8d
43 letter ಅ
44 letter ಆ
45 letter ಇ
```

A table maps glyph codes to text, and the glyphs come in drawing order: a vowel sign or a subscript consonant follows the shape it attaches to, and some signs are drawn before the letter. Section 5 of the [specification](https://github.com/openkannada/legacy-encodings/blob/main/spec/kle.md) gives the steps that put them back in Unicode order, and `tables/fonts.json` the font-name rules that tell which layout a document uses. The [reference page](/docs/legacy-encodings/reference/) lists every layout and the reader's functions.

## Measure a converter

A converter takes part through a small program that reads 1 JSON request per line and writes 1 JSON response per line:

```sh test
echo '{"id": 1, "op": "read", "layout": "nudi", "codes": "50 C0 A3 C1 F0 6C 50 C0"}' | python3 reference/adapter.py
```

```text output
{"id": 1, "text": "ಕರ್ನಾಟಕ", "unknown": [], "malformed": []}
```

`conformance/run.py` sends every test line and edge case to such a program and reports its accuracy. Against the reference reader:

```sh test
python3 conformance/run.py --markdown -- python3 reference/adapter.py | tail -n 3
```

```text output
Font names: 47 of 47 examples right.
Edge cases: 70 of 70 exact.
Conforming (section 8): yes.
```

To measure your own converter, wrap it in an adapter. This one wraps the reference reader; replace the `kle` calls with yours:

```python test title="my_adapter.py"
import json
import sys

sys.path.insert(0, "reference")
import kle  # replace with your own converter

tables = kle.load_tables()
for line in sys.stdin:
    req = json.loads(line)
    if req["op"] != "read":
        print(json.dumps({"id": req["id"], "error": "not supported"}), flush=True)
        continue
    codes = [int(c, 16) for c in req["codes"].split()]
    options = req.get("options") or {}
    r = kle.read(codes, tables[req["layout"]], **options)
    reply = {"id": req["id"], "text": r.text, "unknown": r.unknown, "malformed": [list(m) for m in r.malformed]}
    print(json.dumps(reply, ensure_ascii=False), flush=True)
```

It answers only `read`, so run it without layout detection and font names, on the layouts it reads:

```sh test exit=1
python3 conformance/run.py --markdown --no-detect --no-fonts --layouts nudi,akruti -- python3 my_adapter.py
```

```text output
| Layout | Lines | Exact | Exact, normalized | Character accuracy | Normalized | Clean | Layout found, whole line | First 8 codes | First 16 codes | First 32 codes |
|---|---|---|---|---|---|---|---|---|---|---|
| nudi | 12 | 12 (100.0%) | 12 (100.0%) | 100.00% | 100.00% | 12 | not tested | | | |
| nudi, all statuses | 209 | 209 (100.0%) | 209 (100.0%) | 100.00% | 100.00% | 208 | not tested | | | |
| akruti | 125 | 125 (100.0%) | 125 (100.0%) | 100.00% | 100.00% | 125 | not tested | | | |

Font names: not tested.
Detection: not tested.
Edge cases: 31 of 31 exact.
Conforming (section 8): not assessed, since --layouts or --cases limits the run.
```

A limited run exits with 1, since it cannot show conformance. The protocol, with the `detect` and `font` operations, is in [conformance/README.md](https://github.com/openkannada/legacy-encodings/blob/main/conformance/README.md). `--cases benchmark/lines` runs the benchmark of government PDF lines in place of the test lines.

## Results

As the [legacy-encodings README](https://github.com/openkannada/legacy-encodings#results) states them. The benchmark set, by layout. The expected text of each line is the converter output that OCR of the line, drawn with the PDF's own font, supports; a 382-line sample waits for Kannada readers ([Limitations](https://github.com/openkannada/legacy-encodings/blob/main/benchmark/README.md#limitations)).

| Layout | Lines | Documents | Confirmed | Likely | Unresolved |
|---|---:|---:|---:|---:|---:|
| Nudi and Baraha | 2,194 | 222 | 1,711 | 213 | 270 |
| Akruti | 951 | 24 | 853 | 66 | 32 |
| Shree-Lipi | 373 | 3 | 337 | 19 | 17 |
| Nudi B-Akshara | 1,000 | 36 | 682 | 123 | 195 |
| Kan-Eng | 514 | 17 | 463 | 28 | 23 |
| **All** | **5,032** | **274** | **4,046** | **449** | **537** |

On the conformance suite, the reference reader and kannadi give the same response to all 3,826 requests and to 82,500 random code sequences, and both conform to section 8 of the specification: 791 test lines (651 from public documents, 140 written for the tests), 82 edge cases and 47 font names ([conformance/RESULTS.md](https://github.com/openkannada/legacy-encodings/blob/main/conformance/RESULTS.md)).

## License

The specification and other prose are under CC BY 4.0; the tables, schema, tools, tests, reference reader, runner and adapters under MIT or Apache-2.0, at your choice. The test lines from government documents are short excerpts that neither license covers; [NOTICE.md](https://github.com/openkannada/legacy-encodings/blob/main/NOTICE.md) and [REUSE.toml](https://github.com/openkannada/legacy-encodings/blob/main/REUSE.toml) give the license of every file.
