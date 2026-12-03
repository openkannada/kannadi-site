---
title: kannadi in Rust
description: Use the kannadi crate to convert legacy Kannada font text to Unicode in your own Rust code, split aksharas, transliterate and make search keys.
sidebar:
  label: Rust library
  order: 2
---

The `kannadi` crate is the converter behind the command line and the editor, with akshara segmentation, normalization, transliteration (ISO 15919, IAST, Baraha), Kannada numerals and Old Kannada. `kannadi-search` turns Kannada text into search keys, so a word is found in all its spellings and forms. Both are on crates.io, with API docs on docs.rs generated from the source: [kannadi](https://docs.rs/kannadi) and [kannadi-search](https://docs.rs/kannadi-search). The library needs Rust 1.75 or later.

## A first program

```sh test
cargo new hello-kannadi
cd hello-kannadi
cargo add kannadi kannadi-search
```

Put this in `src/main.rs`:

```rust test title="src/main.rs"
use kannadi::legacy::{nudi_to_unicode, unicode_to_nudi, Options};
use kannadi::{aksharas, transliterate, Scheme};
use kannadi_search::Analyzer;

fn main() {
    // Text copied out of a Nudi PDF, to Unicode.
    let converted = nudi_to_unicode("PÀ£ÁðlPÀ gÁdå¥ÀvÀæ", &Options::default());
    println!("{}", converted.text);
    println!("unknown glyphs: {}, malformed syllables: {}", converted.unknown.len(), converted.malformed.len());

    // And back to Nudi glyph codes.
    println!("{}", unicode_to_nudi("ಕನ್ನಡ").text);

    // Aksharas: the units a reader sees as 1 letter.
    let parts: Vec<&str> = aksharas("ಸ್ತ್ರೀಯರು").map(|a| a.text).collect();
    println!("{}", parts.join(" + "));

    println!("{}", transliterate("ಕನ್ನಡ ನಾಡು", Scheme::Kannada, Scheme::Iso15919));

    // Search keys: endings and spelling variants fold together, and legacy text is read as Unicode.
    let analyzer = Analyzer::new();
    println!("{}", analyzer.keys("ಮರಗಳಲ್ಲಿ ಹಕ್ಕಿಗಳಿವೆ").join(" "));
    println!("{}", analyzer.keys("PÀ£ÀßqÀ").join(" "));
}
```

```sh test
cargo run --quiet
```

```text output
ಕರ್ನಾಟಕ ರಾಜ್ಯಪತ್ರ
unknown glyphs: 0, malformed syllables: 0
PÀ£ÀßqÀ
ಸ್ತ್ರೀ + ಯ + ರು
kannaḍa nāḍu
ಮರ ಹಕ್ಕಿ
ಕನ್ನಡ
```

## What to reach for

| You want to | Use |
|---|---|
| Convert Nudi or Baraha text | `kannadi::legacy::nudi_to_unicode(text, &Options)` |
| Convert Akruti, Shree-Lipi, Nudi B-Akshara or Kan-Eng text | `kannadi::legacy::to_unicode(text, Layout::Akruti, &Options)` and the other `Layout` values |
| Write Nudi glyph codes | `kannadi::legacy::unicode_to_nudi(text)`, or `legacy::from_unicode` with a `Layout` |
| Know whether text is already Unicode | `kannadi::legacy::is_unicode(text, layout)` |
| Split text into aksharas | `kannadi::aksharas(text)` |
| Give text 1 spelling | `kannadi::normalize(text)`, and `kannadi::normalize::Form` for the legacy and search forms |
| Romanize, or read romanized text | `kannadi::transliterate(text, from, to)` with `Scheme::Kannada`, `Iso15919`, `Iast` or `Baraha` |
| Format Kannada numerals | `kannadi::numerals::format(1956)` |
| Search Kannada text | `kannadi_search::Analyzer::new().keys(text)`, or the Tantivy and Postgres integrations |

A conversion keeps every glyph it cannot place in the text and lists it in `unknown`, with its byte offset, and lists syllables that cannot be valid Kannada in `malformed`. The full guide is [docs/library.md](https://github.com/openkannada/kannadi/blob/main/docs/library.md), and the [kannadi-search README](https://github.com/openkannada/kannadi/tree/main/crates/kannadi-search) covers Tantivy and Postgres.

## Accuracy

The [command line page](/docs/kannadi/#accuracy) lists the measured results for each layout, for search and for typing.

## License

MIT or Apache-2.0, at your choice. The search word lists bundled in `kannadi-search` are under CC BY 4.0, with credit to Kannada Wikipedia's contributors. The typing model bundled in `kannadi-typing` is under CC BY-SA 4.0, so that crate is under `(MIT OR Apache-2.0) AND CC-BY-SA-4.0`; the [command line page](/docs/kannadi/#license) has the details.
