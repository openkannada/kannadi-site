---
title: Open Kannada developer docs
description: Use the Open Kannada tools in 5 minutes. Convert legacy-font Kannada, check spelling, read scans, use the font tables and measure tokenizers.
sidebar:
  label: Start here
---

Open Kannada makes free tools so that Kannada works properly on computers. These pages get each tool running on your machine in about 5 minutes, with examples you can paste into a terminal. Every example on these pages, except the Windows install lines, runs in CI against the tool it describes, and the output shown is what it printed.

| Tool | What it does | Start with |
|---|---|---|
| [kannadi](/docs/kannadi/) | Converts Kannada typed in the old Nudi, Baraha, Nudi B-Akshara, Kan-Eng, Akruti and Shree-Lipi fonts to Unicode, and back. A Rust crate and a command-line tool | `cargo install --locked kannadi-cli` |
| [kannadi in Rust](/docs/kannadi/rust/) | The same conversion in your Rust code, with akshara segmentation, transliteration and search keys | `cargo add kannadi` |
| [kannada-spell](/docs/kannada-spell/) | A Kannada dictionary for Hunspell, LibreOffice and Firefox, with an analyzer and sound-alike keys | `hunspell -d dict/kn_IN,dict/kn_IN-wikipedia,dict/kn_IN-government` |
| [kannada-ocr](/docs/kannada-ocr/) | A Tesseract model for printed Kannada, trained for old letterpress books | `tesseract -l kan_ft_ofl4` |
| [legacy-encodings](/docs/legacy-encodings/) | The glyph tables of 5 legacy font layouts, a reference reader and a conformance suite for any converter | `tables/json/<id>.json` |
| [kannada-llm-bench](/docs/kannada-llm-bench/) | How many tokens Kannada costs in 23 tokenizers, and a Kannada test suite with answer keys | `uv run kbench token-tax` |

## What you need

- A terminal with `git` and `curl`.
- For kannadi and the kannada-spell analyzer: [Rust](https://rustup.rs) 1.89 or later.
- For kannada-ocr: [Tesseract](https://tesseract-ocr.github.io/tessdoc/Installation.html) 5.
- For legacy-encodings: Python 3.12 or later. For kannada-llm-bench: Python 3.13 or later and [uv](https://docs.astral.sh/uv/).

## Try it without installing anything

The [Kannada editor](/editor/), the [Nudi to Unicode converter](/nudi-to-unicode/) and [Kannada typing](/kannada-typing/) run kannadi in your browser. Open an old Nudi or Baraha PDF or Word file, or paste its text, and it becomes Unicode; files never leave your device.

## Licenses

The code of every tool is under MIT or Apache-2.0, at your choice. Data and models have other licenses, which each page lists. These docs are in the [kannadi-site repository](https://github.com/openkannada/kannadi-site) under CC BY 4.0, and their code examples may also be used under MIT or Apache-2.0.
