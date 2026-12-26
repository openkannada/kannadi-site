---
title: kannadi
description: Convert Kannada files typed in Nudi, Baraha, Nudi B-Akshara, Kan-Eng, Akruti and Shree-Lipi fonts to Unicode, and back, with the kannadi command.
sidebar:
  label: Command line
  order: 1
---

For years Karnataka typed its government orders, budgets and newspapers in fonts that store glyph codes in place of letters. Copy text out of such a document and you get `PÀ£ÁðlPÀ` for ಕರ್ನಾಟಕ, which no search engine, screen reader or language model can read as Kannada. kannadi converts it to Unicode, and converts Unicode back to Nudi for offices that still print in Nudi. It reports every glyph it cannot place, so nothing is lost without a trace.

The `kannadi` command converts TXT, HTML, DOCX, DOC, RTF and PDF files and whole folders. The same converter is a [Rust crate](/docs/kannadi/rust/), and it runs in the browser as the [Nudi to Unicode converter](/nudi-to-unicode/), the [Unicode to Nudi converter](/unicode-to-nudi/) and the [Kannada editor](/editor/).

## Install

With Rust 1.89 or later, from crates.io:

```sh test
cargo install --locked kannadi-cli
```

Or install a prebuilt binary with Homebrew or the installer scripts. `normalize`, `type`, and DOC and RTF input need kannadi 0.2.0 or later.

```sh test os=macos title="macOS"
brew install openkannada/tap/kannadi
```

```sh test os=linux title="Linux and macOS"
curl --proto '=https' --tlsv1.2 -LsSf https://github.com/openkannada/kannadi/releases/latest/download/kannadi-cli-installer.sh | sh
```

```sh norun="Windows only" title="Windows PowerShell"
powershell -ExecutionPolicy Bypass -c "irm https://github.com/openkannada/kannadi/releases/latest/download/kannadi-cli-installer.ps1 | iex"
```

Each [release](https://github.com/openkannada/kannadi/releases) has archives for macOS, Linux and Windows with SHA-256 checksums, the man pages and shell completions.

## Convert a file to Unicode

This file holds a line of a Karnataka government gazette as it comes out of a Nudi PDF:

```sh test
printf 'PÀ£ÁðlPÀ gÁdå¥ÀvÀæ\n' > order.txt
kannadi to-unicode order.txt --out converted/
cat converted/order.txt
```

```text output
ಕರ್ನಾಟಕ ರಾಜ್ಯಪತ್ರ
```

The converted file goes to `converted/order.txt`, and a summary goes to standard error. Give a folder in place of a file to convert every TXT, HTML, DOCX, DOC, RTF and PDF file in it, with its subfolders kept. Lines that are already Unicode stay as they are, so a file that mixes both converts cleanly:

```sh test
printf 'ಕರ್ನಾಟಕ ಸರ್ಕಾರ ೨೦೨೬\nPÀ£ÀßqÀ\n' > mixed.txt
kannadi to-unicode mixed.txt --out converted/
cat converted/mixed.txt
```

```text output
ಕರ್ನಾಟಕ ಸರ್ಕಾರ ೨೦೨೬
ಕನ್ನಡ
```

Text files default to the Nudi layout, which also covers Baraha's ANSI fonts. Pass `--layout akruti`, `shree-lipi`, `nudi-b` or `kan-eng` for the others. In HTML, DOCX, DOC, RTF and PDF files, kannadi finds the layout from each font name.

## Read the report

When a file has glyphs kannadi cannot place, syllables that cannot be valid Kannada, or likely typos, it writes `FILE.report.tsv` next to the output. Here the source has a stray long-vowel sign with no letter under it:

```sh test
printf 'PÀ£ÁðlPÀ ¥ÀæzÉÃ±À Ã\n' > typo.txt
kannadi to-unicode typo.txt --out converted/
cat converted/typo.txt.report.tsv
```

```text output
location	kind	detail	context
line 1	malformed syllable	ೕ	ಕರ್ನಾಟಕ ಪ್ರದೇಶ ೕ
```

The exit status is still 0. Add `--strict` to exit with 1 when any file has a problem, for scripts and CI.

## Convert Unicode to Nudi

```sh test
printf 'ಕನ್ನಡ ನಾಡು\n' > letter.txt
kannadi to-nudi letter.txt --out for-printing/
iconv -f CP1252 -t UTF-8 for-printing/letter.txt
```

```text output
PÀ£ÀßqÀ £ÁqÀÄ
```

Nudi text files are written in Windows-1252, as Nudi expects; `iconv` shows them here as they would print. DOCX and HTML files keep their formatting, with Kannada set in `--font`, Nudi 01 e by default.

## Normalize Unicode text

Text that looks the same can be stored in different ways, such as a vowel sign typed in 2 parts. `kannadi normalize` gives it 1 spelling, following the [Kannada text normalization profile](https://github.com/openkannada/kannadi/blob/main/NORMALIZATION.md):

```sh test
printf 'ಕೀರ್ತಿ\n' | kannadi normalize
printf 'ಬೆ೦ಗಳೂರು\n' | kannadi normalize --form legacy
```

```text output
ಕೀರ್ತಿ
ಬೆಂಗಳೂರು
```

`--form legacy` also repairs what legacy converters and OCR get wrong, such as a zero typed for an anusvara, and `--form search` folds spellings together for search keys.

## Type Kannada in English letters

```sh test
kannadi type namaskara
```

```text output
namaskara	ನಮಸ್ಕಾರ	ನಮಸ್ಕಾರ್	ನಮಸ್ಕರ	ನಮಸ್ಕಾರದ	ನಮಸ್ಕಾರಂ
```

Each line is the input, then its Kannada words, best first.

## Supported fonts

| Layout | Fonts | To Unicode | From Unicode |
|---|---|---|---|
| Nudi | Nudi 01 e to Nudi 05 k, Nudi Akshara, Baraha's BRH fonts | library, command line, editor | library, command line, editor |
| Nudi B-Akshara | NudiB-Akshar, in budget and Assembly papers | library, command line, editor | library |
| Kan-Eng | Kan-EngPraja, Kan-EngDeepa and the other Kan-Eng fonts | library, command line, editor | library |
| Akruti | AkrutiKndPadma and its weights; LangscapeKndPadmini, LLPad and SKPadmini with `--legacy-font` | library, command line, editor | library |
| Shree-Lipi | Shree-Kan-0850 | library, command line, editor | library |
| Shree-Lipi 7 | SHREE-KAN7-0850 and SHREE-KAN7-Shreenidhi-0850, in state school exam papers | editor; library and command line from the release after 0.2.0 | library, from the release after 0.2.0 |

## Accuracy

As the [kannadi README](https://github.com/openkannada/kannadi#results) states them:

| Check | Result |
|---|---|
| Unicode to Nudi, as typed | 9,029 of 9,047 words typed on 35 Karnataka government pages in 2002, the words used to set up the converter, encode to the exact bytes typed |
| Akruti to Unicode | 6 unknown glyphs and 15 malformed syllables in 908,075 glyphs from 35 Acts, Ordinances and budget papers |
| Nudi B-Akshara to Unicode | 65 unknown glyphs and 113 malformed syllables in 639,208 glyphs from 22 budget and Assembly papers, counted on text read without Acrobat's second copy of the font, which the `kannadi` tool reads |
| Kan-Eng to Unicode | 1 unknown glyph and 10 malformed syllables in 21,455 glyphs from 45 budget papers |
| Shree-Lipi to Unicode | 0 unknown glyphs and 20 malformed syllables in 233,346 glyphs from 173 Udayavani pages |
| Searching Kannada text | 98.5% recall and 98.6% precision for nouns in held-out Kannada Wikipedia sentences; 95.9% and 97.4% on text from legacy-font government PDFs |
| Typing Kannada in English letters | 89.19% top-1 and 96.77% top-5 on the Dakshina Kannada test set; 1.31 ms per keystroke at the median as WebAssembly |
| Transliteration round trip | Exact on 50,000 random strings per CI run |

Each unknown glyph and malformed syllable was read against its page: they are typing errors in the source, syllables the PDF split across lines, and spellings such as ಆ್ಯ that Unicode has no valid syllable for. The method for each row is in the repository's [docs folder](https://github.com/openkannada/kannadi/tree/main/docs).

## Reference

The [command reference](/docs/kannadi/cli-reference/) has every command and option, generated from `kannadi --help`. `kannadi completions bash` (or `zsh`, `fish`, `powershell`, `elvish`) prints a completion script, and `kannadi manpages DIR` writes the man pages.

## License

The code and the glyph tables are under MIT or Apache-2.0, at your choice. The typing model in `kannadi-typing` and its Dakshina test sets are under CC BY-SA 4.0, so `kannadi-typing` and `kannadi-cli`, which bundle the model, are under `(MIT OR Apache-2.0) AND CC-BY-SA-4.0`. The search word lists are under CC BY 4.0. The [license section of the README](https://github.com/openkannada/kannadi#license) lists every exception, and [REUSE.toml](https://github.com/openkannada/kannadi/blob/main/REUSE.toml) gives the license of every file.
