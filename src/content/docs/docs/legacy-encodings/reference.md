---
title: legacy-encodings reference
description: The 5 legacy Kannada font layouts with their fonts and table sizes, and the functions of the Python reference reader, generated from the repository.
sidebar:
  label: Reference
  order: 9
---

Generated from legacy-encodings commit 07cc004: the layouts from `tables/layouts.json` and `tables/json`, and the functions from `reference/kle.py`. The [specification](https://github.com/openkannada/legacy-encodings/blob/main/spec/kle.md) defines every field and step.

## Layouts

| Id | Name | Aliases | Fonts | Entries | From kannadi |
|---|---|---|---|---|---|
| `nudi` | Nudi | baraha | Nudi 01 e, Nudi 05 k, NudiAkshara, BRH Kannada, BRH Sirigannada, BRH Kasturi | 153 | ab6fc8d |
| `akruti` | Akruti |   | AkrutiKndPadma, AkrutiKndPadmaDemi | 184 | ab6fc8d |
| `shree-lipi` | Shree-Lipi |   | Shree-Kan-0850 | 174 | ab6fc8d |
| `nudi-b` | Nudi B-Akshara |   | NudiB-Akshar | 183 | ab6fc8d |
| `kan-eng` | Kan-Eng |   | Kan-EngPraja, Kan-EngDeepa, Kan-EngKarn, Kan-EngVani, Kan-EngUsha | 178 | ab6fc8d |

## Reference reader

`reference/kle.py` needs only the Python standard library. Codes are integers from 0 to 255, the Windows-1252 bytes of the text.

### kle.load_tables(directory=PosixPath("tables/json"))

### kle.detect(codes, tables)

The layout whose reading scores lowest (7.2).

### kle.read(codes, table, zero_as_anusvara=True, kannada_digits=False)

Reads a list of glyph codes in a layout (section 5).

### kle.font_info(name, fonts)

Layout, legacy flag and Kannada digit flag of a font name (7.1).

### kle.font_key(name)

`kle.read` returns a `Result` with `text`, `unknown`, `malformed`, and `Result.clean` is true when the text has no unknown codes and no malformed syllables.
