---
title: kannadi command reference
description: Every command and option of the kannadi command-line tool, generated from its own help text.
sidebar:
  label: Command reference
  order: 9
---

Generated from the help text of `kannadi 0.2.0`, as `cargo install --locked kannadi-cli` installs it. The [command line page](/docs/kannadi/) shows each command at work.

## kannadi

```text generated
Convert Kannada documents between legacy fonts and Unicode.

to-unicode reads text typed in Nudi, Baraha ANSI, Nudi B-Akshara, Kan-Eng, Akruti and Shree-Lipi fonts in TXT, HTML, DOCX, DOC, RTF and PDF files. to-nudi writes Unicode Kannada as Nudi glyph codes.

Each converted file gets a report next to it, FILE.report.tsv, when anything could not be converted cleanly or the result has likely typos.

Usage: kannadi <COMMAND>

Commands:
  to-unicode   Convert documents in legacy Kannada fonts to Unicode
  to-nudi      Convert Unicode Kannada documents to Nudi glyph codes
  normalize    Normalize Unicode Kannada text, following the Kannada text normalization profile
  type         Show the Kannada words for words typed in English letters, best first
  completions  Print a shell completion script to standard output
  manpages     Write the man pages to a folder
  help         Print this message or the help of the given subcommand(s)

Options:
  -h, --help
          Print help (see a summary with '-h')

  -V, --version
          Print version

Exit status:
  0  Success. Reports may still list problems and likely typos.
  1  --strict was given and a file has a problem.
  2  Bad arguments, or a file that could not be read, converted or written.
     2 wins over 1 when both apply.
```

## kannadi to-unicode

```text generated
Convert documents in legacy Kannada fonts to Unicode

Reads TXT, HTML, DOCX, DOC (Word 97 to 2003), RTF and PDF files. Text in HTML, DOCX, DOC, RTF and PDF files is converted only where it is set in a legacy font. The text of a PDF, DOC or RTF file goes to NAME.pdf.txt, NAME.doc.txt or NAME.rtf.txt.

Usage: kannadi to-unicode [OPTIONS] --out <DIR> <INPUTS>...

Arguments:
  <INPUTS>...
          Files and folders to convert. Folders are searched for .txt, .htm, .html, .docx, .doc, .rtf and .pdf files

Options:
  -o, --out <DIR>
          Folder to write the converted files and reports to

      --strict
          Exit with status 1 if any file has unknown glyphs, malformed syllables or unencodable characters; likely typos do not count

      --layout <LAYOUT>
          Layout of text files, and of fonts added with --legacy-font that name none. nudi covers the Nudi and Baraha ANSI fonts
          
          [default: nudi]
          [possible values: nudi, akruti, shree-lipi, nudi-b, kan-eng]

      --kannada-digits
          Write digits as Kannada digits, for text set in the k variants of the Nudi fonts

      --keep-zeros
          Keep a zero typed between letters as a digit; by default it becomes ಂ

      --font <NAME>
          Font to set converted text in, in HTML and DOCX files
          
          [default: "Noto Sans Kannada"]

      --legacy-font <NAME[=LAYOUT]>
          Treat this font as a legacy font too, in the layout after `=` ("My Font=akruti") or else the --layout one. Repeat for more fonts

  -h, --help
          Print help (see a summary with '-h')

  -V, --version
          Print version

Examples:
  kannadi to-unicode old-orders/ --out converted/
  kannadi to-unicode notes.txt --layout akruti --out converted/
  kannadi to-unicode page.html --legacy-font "My Font=akruti" --out converted/

Exit status:
  0  Success. Reports may still list problems and likely typos.
  1  --strict was given and a file has a problem.
  2  Bad arguments, or a file that could not be read, converted or written.
     2 wins over 1 when both apply.
```

## kannadi to-nudi

```text generated
Convert Unicode Kannada documents to Nudi glyph codes

Writes TXT, HTML and DOCX files. Text files are written in Windows-1252. PDF, DOC and RTF files cannot be written back, so each counts as an error.

Usage: kannadi to-nudi [OPTIONS] --out <DIR> <INPUTS>...

Arguments:
  <INPUTS>...
          Files and folders to convert. Folders are searched for .txt, .htm, .html, .docx, .doc, .rtf and .pdf files

Options:
  -o, --out <DIR>
          Folder to write the converted files and reports to

      --strict
          Exit with status 1 if any file has unknown glyphs, malformed syllables or unencodable characters; likely typos do not count

      --font <NAME>
          Font to set converted text in, in HTML and DOCX files
          
          [default: "Nudi 01 e"]

      --legacy-font <NAME>
          Treat this font as a legacy font too, so text already set in it is left as it is. Repeat for more fonts

  -h, --help
          Print help (see a summary with '-h')

  -V, --version
          Print version

Examples:
  kannadi to-nudi letter.txt --out for-printing/ --strict
  kannadi to-nudi site/ --font "Nudi 05 e" --out nudi-site/

Exit status:
  0  Success. Reports may still list problems and likely typos.
  1  --strict was given and a file has a problem.
  2  Bad arguments, or a file that could not be read, converted or written.
     2 wins over 1 when both apply.
```

## kannadi normalize

```text generated
Normalize Unicode Kannada text, following the Kannada text normalization profile

Reads UTF-8 text files, or standard input, and writes the normalized text to standard output. canonical gives 1 spelling to text that renders the same; legacy also repairs mistakes of legacy font converters and OCR, such as a zero typed for anusvara; search also folds Old Kannada letters, joiners and the nukta, for search keys. NORMALIZATION.md in the kannadi repository lists every rule.

Usage: kannadi normalize [OPTIONS] [INPUTS]...

Arguments:
  [INPUTS]...
          UTF-8 text files; standard input when none is given or for -

Options:
      --form <FORM>
          How far to go
          
          [default: canonical]
          [possible values: canonical, legacy, search]

      --stats
          Print how many times each rule changed the text to standard error, as TSV

      --check
          Write nothing; exit with status 1 if any input is not already in the form

  -h, --help
          Print help (see a summary with '-h')

  -V, --version
          Print version

Examples:
  kannadi normalize page.txt > page.normalized.txt
  kannadi normalize --form legacy --stats converted.txt > clean.txt
  kannadi normalize --check corpus/*.txt

Exit status:
  0  Success.
  1  --check was given and an input is not in the form.
  2  A file could not be read or is not UTF-8.
```

## kannadi type

```text generated
Show the Kannada words for words typed in English letters, best first

Spellings may be loose: kannada, kannda and Kannada all give ಕನ್ನಡ. Capitals inside a word follow Baraha, as in kannaDa, and ITRANS marks work too, as in gaa.ndhii. The first word is what the letters spell; later ones may be longer words the letters only start.

Usage: kannadi type [OPTIONS] <WORDS>...

Arguments:
  <WORDS>...
          Words in English letters

Options:
  -n <N>
          How many words to show for each
          
          [default: 5]

      --prev <WORD>
          The Kannada word before, which can change the order

      --scores
          Show 1 word per line, with its score and kind: word, spelling (not in the word list) or completion

  -h, --help
          Print help (see a summary with '-h')

  -V, --version
          Print version

Examples:
  kannadi type kannada
  kannadi type --prev ನನ್ನ hesaru
  kannadi type --scores -n 10 til
```

## kannadi completions

```text generated
Print a shell completion script to standard output

Usage: kannadi completions <SHELL>

Arguments:
  <SHELL>  [possible values: bash, elvish, fish, powershell, zsh]

Options:
  -h, --help     Print help
  -V, --version  Print version

Example:
  kannadi completions zsh > ~/.zfunc/_kannadi
```

## kannadi manpages

```text generated
Write the man pages to a folder

Usage: kannadi manpages <DIR>

Arguments:
  <DIR>  Folder to write kannadi.1 and a page per command to

Options:
  -h, --help     Print help
  -V, --version  Print version

Example:
  kannadi manpages /usr/local/share/man/man1
```
