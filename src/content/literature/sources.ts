// Where the library's texts come from, and why each may be published.

export interface Source {
  id: string;
  /** The wiki's host, such as kn.wikisource.org. */
  wiki: string;
  /** Categories whose pages, and whose subcategories' pages, are fetched. */
  categories?: string[];
  /** Pages fetched by title. */
  titles?: string[];
  /** Pages left out by title. */
  exclude?: string[];
  /** The license of the transcription on the wiki. */
  license: "CC BY-SA 4.0";
  /** Why the text itself is free to publish. */
  rights: string;
}

const SA = "CC BY-SA 4.0" as const;

export const SOURCES: Source[] = [
  {
    id: "vachana",
    wiki: "kn.wikisource.org",
    categories: ["ವಚನ ಸಾಹಿತ್ಯ"],
    license: SA,
    rights:
      "Vachanas of the 12th to 16th centuries. Every author died more than 400 years ago, so the texts are in the public domain; the Wikisource transcription is CC BY-SA 4.0.",
  },
  {
    id: "dasa",
    wiki: "kn.wikisource.org",
    categories: ["ದಾಸ ಸಾಹಿತ್ಯ"],
    license: SA,
    rights:
      "Songs of the Haridasas, from Purandara Dasa and Kanaka Dasa in the 16th century to Jagannatha Dasa, who died in 1809. Public domain texts in a CC BY-SA 4.0 transcription.",
  },
  {
    id: "kumaravyasa",
    wiki: "kn.wikisource.org",
    categories: ["ಕುಮಾರವ್ಯಾಸ ಭಾರತ"],
    license: SA,
    rights:
      "Kumaravyasa's Karnata Bharata Kathamanjari, written in the 15th century. The text on Wikisource follows the Mysore government edition, which the page records as free of copyright; the transcription is CC BY-SA 4.0. Pages with a modern commentary are left out.",
  },
  {
    id: "kailasam",
    wiki: "kn.wikisource.org",
    titles: ["ಕೈಲಾಸಂ ಚುಟುಕಗಳು", "ಕೋಳಿಕೆ ರಂಗ..."],
    license: SA,
    rights: "T. P. Kailasam died in 1946, so his work entered the public domain in India in 2007. The transcription is CC BY-SA 4.0.",
  },
  {
    id: "gade",
    wiki: "kn.wikiquote.org",
    titles: [
      "ಗಾದೆಗಳು",
      "ಅಡುಗೆಮನೆ ಗಾದೆಗಳು",
      "ಮಳೆ ಗಾದೆಗಳು",
      "ಉತ್ತರ ಕನ್ನಡದ ಗಾದೆಗಳು",
      "ಉತ್ತರ ಕರ್ನಾಟಕದ ಗಾದೆಗಳು ಪುಸ್ತಕದಿಂದ ಗಾದೆಗಳು",
      "ದಕ್ಷಿಣ ಕನ್ನಡ ಪ್ರಾಂತ್ಯದ ಹವ್ಯಕ ಭಾಷೆಯ ಗಾದೆಗಳು",
    ],
    license: SA,
    rights:
      "Traditional proverbs with no author. Only the proverbs are taken, without the explanations some pages add, from Wikiquote's CC BY-SA 4.0 lists.",
  },
];

/** The page a text came from, for its credit line. */
export function sourceUrl(wiki: string, title: string, revid?: number): string {
  const page = `https://${wiki}/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`;
  return revid ? `https://${wiki}/w/index.php?oldid=${revid}` : page;
}
