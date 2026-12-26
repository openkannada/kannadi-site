# Repaired letters and marks

Some Wikisource vachanas, and a few other pages, were typed in the Nudi font and later converted to Unicode by a tool that did not know every Nudi glyph. It left letters that cannot be written: a vowel sign after another vowel sign, a virama or vowel sign with no letter before it, and Latin-1 characters in place of Kannada letters. It also left layout marks from the printed edition. `scripts/literature/repair.ts` and the import in `scripts/literature/corpus.ts` put these back while the corpus is built, and `report.json` lists every change under `repairs`, with the page it was made on, the rule, and the whole word before and after.

A text is published only when every line is well formed by kannadi's akshara check and holds no layout mark. The build stops if one is not. A text the rules below cannot settle is left out, and `report.json` lists it under `dropped` with the words a person needs to read.

## Rules that follow from the Nudi table alone

Nudi draws a letter from glyphs in visual order: the consonant, its vowel sign, then any subscript, then a length mark. Each rule below undoes 1 way the conversion broke that order.

| Rule | Before | After | Why |
|---|---|---|---|
| subscript after a space | ಸೂಕ್ಷ ್ಮ | ಸೂಕ್ಷ್ಮ | A subscript belongs to the consonant before it; a space cannot come between them. After a vowel sign, as in ಸತ್ಕಿ ್ರಯಾ, only the space goes, and the checked rule "subscript or ya" reads the rest. |
| vowel sign after a space | ಸ್ಮ ೃತಿ, ಪಾತಕೈ ಃ | ಸ್ಮೃತಿ, ಪಾತಕೈಃ | A vowel sign or ಃ cannot start a word. A ಂ after a space can begin a word whose vowel was lost, as in "ತೇಗಿದಡೆ ಂಗೈಯಲೆರಗುವುದು", so that text waits for a person. |
| subscript tha as * | ನಿಷೆ*, ಶ್ರೇಷೊ*ೀ | ನಿಷ್ಠೆ, ಶ್ರೇಷ್ಠೋ | Nudi's subscript ಠ is ×, which the conversion folded to *. Every * in the vachanas follows ಷ. |
| ai in 2 parts | ತ್ರೆ ೈಜಗ | ತ್ರೈಜಗ | Nudi's ೈ is ೆ followed by a second mark. |
| length mark apart | ಸತ್ಕ್ರಿೀಯ, ಪ್ರಾಪ್ತೆ ೀ | ಸತ್ಕ್ರೀಯ, ಪ್ರಾಪ್ತೇ | Nudi's ೀ, ೇ and ೋ are ಿ, ೆ and ೊ with a length mark. |
| anusvara after a virama | ಜ್ಂಗಮ, ಭ್೦ಡ | ಜಂಗಮ, ಭಂಡ | ಂ typed as a virama and ಂ, or the digit ೦. After ರ the virama is a misplaced repha, as in "ಸವಾರ್ಂಗವು" for ಸರ್ವಾಂಗವು, so that text waits for a person. |
| Nudi a mark | ಕÀಂಠ | ಕಂಠ | À is the inherent a of a Nudi consonant and adds nothing after a Kannada letter or a bracket. Before a consonant it marks a lost glyph, as in "ಕÀಠ" for ಕಂಠ, so that text waits for a person. |
| au in Nudi glyphs | Zõ್ಞರಾಸಿ, ¸õ್ಞಖ್ಯ | ಚೌರಾಸಿ, ಸೌಖ್ಯ | A Nudi consonant, typed as a Latin letter or a Latin-1 glyph, then õ್ಞ, which an old conversion made of Nudi's ೌ. |
| avagraha typed as s | ಸೋ[s]ಹಂ, ತಥಾsಹ್ವಾನಂ | ಸೋಽಹಂ, ತಥಾಽಹ್ವಾನಂ | ಽ follows ಾ, ೇ or ೋ, or a consonant at a word's end, as in a song's ಮತ್ತಽ. After a short vowel sign the s is part of a lost glyph, as in "ಆರೂಡಿsಯ" for ಆರೂಢಿಯ and "?)ರೂಡಿs", so that text waits for a person. |
| joiner before a vowel sign | ಇದ್ದರ‍ೇ | ಇದ್ದರೇ | A zero-width joiner changes only a virama; before a vowel sign it does nothing. |
| nya typed as na and a quote | ಯಜ್ನ‘ದ | ಯಜ್ಞದ | Some Kumaravyasa pages type ಞ after ಜ್ as ನ and a quote mark. |

## Rules where the clean texts choose the letter

When a glyph was dropped rather than split, what is left could stand for more than 1 letter. The rule lists the letters the Nudi table allows, and the clean texts of the library (every line with no broken letter) decide: a reading is used only when they attest it at least twice and at least 4 times as often as any other reading. Whole words decide when any reading is a word in them. Otherwise every run of 3 aksharas that holds a repaired akshara must appear in them, and a reading counts as often as its rarest such run; runs of 2 count only when no reading has a run of 3. So 1 common run cannot carry a reading that makes no word.

| Rule | Before | After | Readings |
|---|---|---|---|
| yi or mi lost | ಕಂಡಂತಾುತ್ತಯ್ಯಾ, ಆುತ್ತು | ಕಂಡಂತಾಯಿತ್ತಯ್ಯಾ, ಆಯಿತ್ತು | Nudi's ಯಿ is ¬ and ು, and ಮಿ is « and ು. With the first glyph lost, ು follows a vowel. |
| subscript or ya | ಕೌ್ರಂಚ, ಕಾ್ದು | ಕ್ರೌಂಚ, ಕಾಯ್ದು | A virama after a vowel sign is a subscript Nudi drew after the sign, or the virama of a lost ಯ. |
| consonant as ? | ಕೊ?್ಳದೆ, ಸಚರಾಚರಂಗ?ು | ಕೊಳ್ಳದೆ, ಸಚರಾಚರಂಗಳು | A Latin-1 step turned a Nudi consonant drawn with a Latin-1 glyph (ನ ಪ ಬ ವ ಲ ಶ ಷ ಸ ಹ ಳ) into ?. Before ು it can also be ಮ. |
| Nudi glyph left | ಜಾÕನ, ಸ್ಮøತಿ, ºದಿನಾಲ್ಕು | ಜ್ಞಾನ, ಸ್ಮೃತಿ, ಹದಿನಾಲ್ಕು | A Latin-1 glyph left unconverted, read with kannadi's Nudi table. A consonant glyph counts only in a word: ± between the verses of a shloka is a mark, not ಶ. |
| mau in Nudi glyphs | ಚಂದ್ರವರಿõ್ಞಳಿ | ಚಂದ್ರಮೌಳಿ | Nudi's ಮೌ is ªÀiË, which an old conversion read as ವರಿõ್ಞ. |
| mii typed as vi and uu | ವಿೂರಿ | ಮೀರಿ | ವಿ and ೂ draw the same shape as ಮೀ. |

## Marks

| Mark | Meaning on Wikisource | What the library does |
|---|---|---|
| `_` | A line break of the printed edition, typed between words | Becomes a space. |
| `\` | A line end of the printed edition | Turned into a space. |
| `*` | Nudi's subscript ಠ (see above), or a footnote mark at the start or end of a line | Read as ಠ after ಷ; removed at a line's edge. |
| `` `...' `` and ` ``...'' ` | Quotation marks typed with the grave accent | Set as ‘…’ and “…”. A mark left without its pair is removed. A quote closed in a word, before its vowel sign, is removed with its opening mark. |
| `[ ]` | Letters and words the editors of the printed edition added | Kept, and the text's page says so once. A bracket without its pair is removed. |
