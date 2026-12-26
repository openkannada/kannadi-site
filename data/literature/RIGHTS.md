# Rights basis for the literature library

The library publishes only texts whose authors died more than 60 years ago, or that have no author. In India, copyright in a literary work runs for the author's life and 60 years from the year after the author's death (Copyright Act 1957, section 22), so in 2026 a work is in the public domain when its author died in 1965 or earlier. `src/content/literature/authors.ts` records each author's year of death, and `scripts/literature/corpus.ts` stops with an error if a text's author is not in the public domain.

The texts are transcriptions by the contributors of Kannada Wikisource and Kannada Wikiquote, published there under CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). The JSON files in this folder are adapted from those transcriptions and are under the same license. Each text carries the page title and revision it was taken from, and each page on the site links to that revision.

## Changes made

- Wiki markup, editors' notes, references, footnotes, navigation lines and ornaments removed; dashes set as hyphens.
- Text normalized to Unicode with the legacy form of kannadi's normalization profile, which also corrects the digit ೦ typed for the anusvara ಂ.
- Letters broken by an old Nudi font conversion repaired, and layout marks removed, by the rules in `REPAIRS.md`. A text those rules cannot settle is left out until a person has read it.
- Exact duplicates removed, keeping the first.
- Explanations, meanings and transliterations next to proverbs and songs removed.

## Sources

| File | Source | Authors and dates | Basis |
|---|---|---|---|
| `vachana.json` | Kannada Wikisource, category ವಚನ ಸಾಹಿತ್ಯ and its subcategories | Basavanna, Allama Prabhu, Akka Mahadevi, Chennabasavanna and other sharanas of the 12th century; Balasangayya (15th century); Tontada Siddalinga (15th to 16th century); Sarvajna (16th century); Shanmukhaswami (died 1711) | Public domain works. CC BY-SA 4.0 transcription. |
| `song.json` | Kannada Wikisource, category ದಾಸ ಸಾಹಿತ್ಯ | Purandara Dasa (died 1564), Kanaka Dasa (died 1609), Raghavendra Tirtha (died 1671), Shishunala Sharif (died 1889) | Public domain works. CC BY-SA 4.0 transcription. |
| `kumaravyasa.json` | Kannada Wikisource, category ಕುಮಾರವ್ಯಾಸ ಭಾರತ | Kumaravyasa (15th century) | Public domain work. The Wikisource text follows the Karnata Bharata Kathamanjari edited by Kuvempu and Masti Venkatesha Iyengar and published in 1958 by the state's Department of Kannada and Culture, which the Wikisource page cites as copyright free (ಕಾಪಿರೈಟ್ ಮುಕ್ತ). A government work is protected for 60 years from its first publication (section 28), so that edition has been free since 2019; the poem itself is Kumaravyasa's. Pages with a modern commentary (ಸಟೀಕಾ) and Sanskrit shlokas quoted between verses are left out. |
| `poem.json` | Kannada Wikisource, ಕೈಲಾಸಂ ಚುಟುಕಗಳು and ಕೋಳಿಕೆ ರಂಗ | T. P. Kailasam (died 1946) | Public domain in India since 2007. Only his own Kannada lines are taken; English lines and translations by others are left out. |
| `proverb.json` | Kannada Wikiquote, 6 pages of ಗಾದೆಗಳು | Traditional, no author | Proverbs are traditional sayings with no author. Only the proverbs are taken, without the explanations some pages add. Some pages name a book, blogs or a magazine where contributors found the proverbs; the proverbs themselves are traditional, and no other text from those sources is used. Each page's list of sources is left out, and so are the new sayings contributors added to the main page (about office, TV, computers and elections), a few translated aphorisms and a song line, since those are recent compositions or not proverbs. |

## Left out

- Modern poets and writers who died after 1965, including D. V. Gundappa, Kuvempu, D. R. Bendre and K. S. Narasimhaswamy.
- Pages with no named author, and pages whose author is not in `authors.ts`.
- Recordings and pages that credit a modern singer or arranger.
- Translations and commentaries.

`report.json` lists every page and line left out and why.

## Requests

To ask for a text to be removed or credited differently, write to hello@openkannada.org.
