---
title: kspell command reference
description: The options of kspell, the command that analyzes, stems and matches Kannada words, generated from its help text.
sidebar:
  label: Command reference
  order: 9
---

Generated from the help text of `kspell` in [kannada-spell](https://github.com/openkannada/kannada-spell). The commands not shown here build and measure the dictionary; [docs/building.md](https://github.com/openkannada/kannada-spell/blob/main/docs/building.md) covers them.

## kspell

```text generated
Builds and measures the Kannada spelling dictionary and analyzer

Usage: kspell <COMMAND>

Commands:
  corpus            Splits a Wikipedia XML dump on stdin, or a folder of text documents, into training and test word counts, and counts the training documents each word occurs in
  lexicon           Builds the lexicon from Alar, the closed-class list and the training counts
  induce            Adds stems induced from the training counts to a lexicon
  hunspell          Writes the Hunspell .aff and .dic files from the lexicon
  analyze           Prints every analysis of each word (arguments, or 1 per line on stdin)
  paradigm          Prints every form of each lemma with its analysis (arguments, or 1 per line on stdin); an unknown lemma prints "?". Each reading starts with its lemma
  stem              Prints the lemma of each word
  eval              Measures coverage and false acceptance on the held-out counts
  suggest           Measures Hunspell's suggestions for misspellings that the dictionary rejects
  sample            Prints a deterministic sample of words built from the dictionary, and a typo of each, for checking that Hunspell and the analyzer agree
  gold              Scores the analyzer against gold analyses: precision and recall of readings, and stemming
  phonetic          Prints the narrow, medium and broad sound-alike keys of each word, or the medium and broad keys of Latin input
  phonetic-eval     Measures the sound-alike keys on the misspelling lists and on romanized words
  phonetic-vectors  Writes test vectors for ports of the phonetic keys: every consonant with every sign, some whole words, and Latin spellings
  rules             Prints the number of affix rules in each class
  help              Print this message or the help of the given subcommand(s)

Options:
  -h, --help  Print help
```

## kspell analyze

```text generated
Prints every analysis of each word (arguments, or 1 per line on stdin)

Usage: kspell analyze [OPTIONS] [WORDS]...

Arguments:
  [WORDS]...  

Options:
      --dictionary <DICTIONARY>  The Hunspell dictionary, without the extension. As with Hunspell's -d, add-on dictionaries follow it after commas: dict/kn_IN,dict/kn_IN-wikipedia [default: dict/kn_IN]
      --guess                    Also guess analyses of unknown words
  -h, --help                     Print help
```

## kspell stem

```text generated
Prints the lemma of each word

Usage: kspell stem [OPTIONS] [WORDS]...

Arguments:
  [WORDS]...  

Options:
      --dictionary <DICTIONARY>  [default: dict/kn_IN]
  -h, --help                     Print help
```

## kspell paradigm

```text generated
Prints every form of each lemma with its analysis (arguments, or 1 per line on stdin); an unknown lemma prints "?". Each reading starts with its lemma

Usage: kspell paradigm [OPTIONS] [LEMMAS]...

Arguments:
  [LEMMAS]...  

Options:
      --dictionary <DICTIONARY>  [default: dict/kn_IN]
  -h, --help                     Print help
```

## kspell phonetic

```text generated
Prints the narrow, medium and broad sound-alike keys of each word, or the medium and broad keys of Latin input

Usage: kspell phonetic [OPTIONS] [WORDS]...

Arguments:
  [WORDS]...  

Options:
      --latin  Treat the words as Latin letters
  -h, --help   Print help
```
