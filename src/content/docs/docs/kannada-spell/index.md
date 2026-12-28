---
title: kannada-spell
description: Check Kannada spelling with Hunspell, LibreOffice or Firefox, and analyze, stem and match Kannada words with the kspell command.
sidebar:
  label: Spell check and analyzer
  order: 1
---

kannada-spell is a Kannada dictionary for Hunspell, LibreOffice and Firefox, with a morphological analyzer, a stemmer and sound-alike keys built from the same rules. Kannada joins case endings, auxiliaries and the copula to the word before them, so 1 noun has hundreds of written forms (ಮರ, ಮರವನ್ನು, ಮರಗಳಲ್ಲಿ, ಮರವಾಗಿದೆ). kannada-spell describes that inflection once, as paradigms with sandhi rules, and generates both the Hunspell affix file and the analyzer from it.

## Install Hunspell and get the dictionary

```sh test os=macos title="macOS"
brew install hunspell
```

```sh test os=linux title="Debian and Ubuntu"
sudo apt-get install -y hunspell
```

```sh test
git clone --depth 1 https://github.com/openkannada/kannada-spell
cd kannada-spell
```

The dictionary is 3 word lists that load together: `dict/kn_IN` (headwords, with the affix rules), `dict/kn_IN-wikipedia` (names, loanwords and other words, induced from Kannada Wikipedia) and `dict/kn_IN-government` (office titles, scheme names and other words, induced from Karnataka government publications).

## Check a file

```sh test
printf 'ಮರಗಳಲ್ಲಿ ಹಕ್ಕಿಗಳು ಹಾಡುತ್ತಿವೆ\nಮರಗಳಲಿ ಹಕಿಗಳು\n' > sample.txt
hunspell -d dict/kn_IN,dict/kn_IN-wikipedia,dict/kn_IN-government -l sample.txt
```

```text output
ಮರಗಳಲಿ
ಹಕಿಗಳು
```

`-l` lists the words the dictionary rejects. Leave it out to check a file interactively, or use `-a` for the pipe protocol that editors speak. Any program that uses Hunspell, such as Emacs, Vim or a server with a Hunspell binding, can load the same 3 lists.

## LibreOffice and Firefox

The [0.1.0 release](https://github.com/openkannada/kannada-spell/releases/tag/v0.1.0) has the LibreOffice extension and the Firefox dictionary add-on. `scripts/package.sh` builds both from the same files:

```sh test
scripts/package.sh
```

```text output
dist/kannada-spell-kn_IN-0.1.0.oxt
dist/kannada-spell-kn_IN-0.1.0.xpi
```

- **LibreOffice:** Tools > Extensions > Add, choose the `.oxt` and restart. Open Tools > Options (on a Mac, LibreOffice > Preferences), then Languages and Locales > General. Turn on Complex text layout and choose Kannada. For a document you already have, select the text and choose Kannada in Tools > Language > For Selection.
- **Firefox:** Firefox only installs add-ons that Mozilla has signed. Until this one is on addons.mozilla.org, open about:debugging > This Firefox > Load Temporary Add-on and choose the `.xpi`. It stays until you close Firefox.

## Analyze, stem and match words

The `kspell` command uses the analyzer behind the dictionary. It needs Rust:

```sh test
cargo install --locked --path crates/kspell
kspell analyze ಮರಗಳಲ್ಲಿ ಬರುತ್ತಿದ್ದಾರೆ
```

```text output
ಮರಗಳಲ್ಲಿ	ಮರ+n+pl+loc
ಬರುತ್ತಿದ್ದಾರೆ	ಬರು+v+simul|ಇರು+v+pres.3p
```

Each reading gives the lemma and its tags; ಮರಗಳಲ್ಲಿ is "in the trees", the noun ಮರ in the plural locative. [docs/tags.md](https://github.com/openkannada/kannada-spell/blob/main/docs/tags.md) lists every tag.

```sh test
kspell stem ಮರಗಳಲ್ಲಿ
kspell paradigm ಮರ | grep -E '^(ಮರವನ್ನು|ಮರಗಳಲ್ಲಿ)[[:space:]]'
kspell phonetic ಸಂಬಂಧ
```

```text output
ಮರಗಳಲ್ಲಿ	ಮರ
ಮರಗಳಲ್ಲಿ	ಮರ+n+pl+loc
ಮರವನ್ನು	ಮರ+n+acc
ಸಂಬಂಧ	sambanda	sambanda	smbnd
```

`stem` gives the lemma, and `paradigm` every form of a lemma with its analysis: ಮರ alone has more than 2,000. `phonetic` gives the narrow, medium and broad sound-alike keys. Narrow folds aspiration, vowel length and doubled consonants; medium also folds retroflex and dental, ಳ and ಲ, and the 3 sibilants; broad keeps consonants only. `analyze --guess` proposes readings for unknown words from the ending alone. The [command reference](/docs/kannada-spell/cli-reference/) has every option.

Hunspell and `kspell analyze` accept exactly the same words: they agree on all 331,936 held-out word types, and CI checks a sample on every change.

## Accuracy

As the [kannada-spell README](https://github.com/openkannada/kannada-spell#results) states them. Test set: every 10th article of the Kannada Wikipedia dump of 1 November 2026, held out from the build: 2.2 million words, 331,936 distinct word types. Misspellings are 1-edit changes of frequent held-out words that occur nowhere in the corpus.

| Measure | Packaged (`kn_IN` with both add-ons) | `kn_IN` alone | Fedora `hunspell-kn` 1.0.3 |
| --- | --- | --- | --- |
| Held-out tokens accepted | 90.2% | 72.5% | 65.7% |
| Held-out word types seen 5 or more times, accepted | 91.7% | 63.4% | 40.0% |
| Sound-alike misspellings accepted, of 5,000 | 4.0% | 3.9% | 0.1% |
| Typing slips accepted, of 5,000 | 3.5% | 3.3% | 0.1% |
| Sound-alike misspellings: intended word first, in top 5, of 2,000 | 82.5%, 97.3% | 84.0%, 97.6% | |
| Typing slips: intended word first, in top 5, of 2,000 | 69.7%, 96.2% | 72.0%, 96.8% | |

The analyzer, on the 196-word gold test set with the packaged dictionary: readings precision 68.7%, recall 73.6%, stem correct 92.3%. The gold readings were machine-annotated from the tag list alone, and a Kannada reader has not checked them yet. [docs/results.md](https://github.com/openkannada/kannada-spell/blob/main/docs/results.md) has the full tables and the method.

## License

Code under MIT or Apache-2.0, at your choice. `dict/kn_IN.dic` is derived from [Alar](https://alar.ink) by V. Krishna under the ODbL 1.0; `dict/kn_IN-wikipedia.dic` and the gold sets are words and counts from Kannada Wikipedia, and `dict/kn_IN-government.dic` words and counts from Government of Karnataka publications, under CC BY 4.0. Use `dict/kn_IN` alone for a word list under the ODbL only. [DATA-LICENSE.md](https://github.com/openkannada/kannada-spell/blob/main/DATA-LICENSE.md) gives the details.
