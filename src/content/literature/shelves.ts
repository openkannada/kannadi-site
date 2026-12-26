// The library's shelves and paths, apart from its texts, so the build's integrations can read them cheaply.

/**
 * While false, every library page says noindex in its own markup and stays out of the sitemap, llms.txt,
 * the page fingerprints and the site's navigation, so a merge does not publish it to search engines.
 */
export const INDEXED = true;

/** The hub, with the search box. */
export const HUB = "/literature/";

export interface Shelf {
  /** The first segment of every path on the shelf. */
  id: string;
  kn: string;
  en: string;
  /** What 1 text on the shelf is called, in English, for titles: "vachana". */
  one: string;
  /** The answer-first line under the shelf's heading. */
  intro: string;
  /** A shorter intro for the search description, when the intro would not fit in it whole. */
  short?: string;
  /** Lists authors first, each with a page of their texts; otherwise the shelf lists its texts. */
  byAuthor: boolean;
  /** English and Latin words a search treats as this shelf. */
  aliases: string[];
  /** Kept off search engines, its lists included, until a person has read its texts. */
  held?: true;
  /** Its texts are too short for a page each in search: its list pages are listed and its text pages stay noindex. Only for a shelf that lists texts, not authors. */
  listsOnly?: true;
}

export const SHELVES: Shelf[] = [
  {
    id: "vachanagalu",
    kn: "ವಚನಗಳು",
    en: "Vachanas",
    one: "vachana",
    intro: "Vachanas of Basavanna, Allama Prabhu, Akka Mahadevi and the other 12th-century sharanas, and of later poets such as Tontada Siddalinga and Shanmukhaswami. The shelf also holds Sarvajna's tripadis.",
    short: "Vachanas of Basavanna, Allama Prabhu, Akka Mahadevi and other sharanas, and Sarvajna's tripadis.",
    byAuthor: true,
    aliases: ["vachana", "vachanas", "vachanagalu", "vachanagal", "tripadi", "tripadigalu", "ವಚನ", "ವಚನಗಳು", "ತ್ರಿಪದಿ"],
  },
  {
    id: "dasara-padagalu",
    kn: "ದಾಸರ ಪದಗಳು",
    en: "Dasa songs",
    one: "song",
    intro: "Songs of the Haridasas: Purandara Dasa, Kanaka Dasa and Raghavendra Tirtha.",
    byAuthor: true,
    aliases: ["dasara padagalu", "dasa", "dasara", "haridasa", "devaranama", "keerthane", "kirtane", "songs", "song", "ದಾಸರ ಪದಗಳು", "ದೇವರನಾಮ", "ಕೀರ್ತನೆ"],
  },
  {
    id: "tatvapadagalu",
    kn: "ತತ್ವಪದಗಳು",
    en: "Tatvapadas",
    one: "tatvapada",
    intro: "Tatvapadas of Shishunala Sharif, the 19th-century poet and saint of Shishunala.",
    byAuthor: true,
    aliases: ["tatvapada", "tatvapadagalu", "tattvapada", "ತತ್ವಪದ", "ತತ್ವಪದಗಳು"],
  },
  {
    id: "kumaravyasa-bharata",
    kn: "ಕುಮಾರವ್ಯಾಸ ಭಾರತ",
    en: "Kumaravyasa Bharata",
    one: "sandhi",
    intro: "Kumaravyasa's Karnata Bharata Kathamanjari, the Mahabharata in Kannada, written in the 15th century. 1 page per sandhi.",
    short: "Kumaravyasa's Mahabharata in Kannada, from the 15th century.",
    byAuthor: false,
    aliases: ["kumaravyasa", "bharata", "gadugina bharata", "karnata bharata kathamanjari", "mahabharata", "ಕುಮಾರವ್ಯಾಸ", "ಗದುಗಿನ ಭಾರತ"],
  },
  {
    id: "kavanagalu",
    kn: "ಕವನಗಳು",
    en: "Poems",
    one: "poem",
    intro: "Poems by T. P. Kailasam (1884 to 1946), the playwright and poet.",
    byAuthor: true,
    aliases: ["kavana", "kavanagalu", "kavite", "kavitegalu", "poem", "poems", "poetry", "ಕವನ", "ಕವನಗಳು", "ಕವಿತೆ"],
  },
  {
    id: "gadegalu",
    kn: "ಗಾದೆಗಳು",
    en: "Proverbs",
    one: "proverb",
    intro: "Traditional Kannada proverbs, as collected on Kannada Wikiquote.",
    byAuthor: false,
    held: true,
    listsOnly: true,
    aliases: ["gade", "gadegalu", "gaade", "gaadegalu", "proverb", "proverbs", "saying", "sayings", "ಗಾದೆ", "ಗಾದೆಗಳು", "ಗಾದೆ ಮಾತು"],
  },
];

for (const s of SHELVES) if (s.listsOnly && s.byAuthor) throw new Error(`${s.id}: a lists-only shelf must list its texts, not authors`);

/** Whether a site path is a library page. */
export function isLibraryPath(path: string): boolean {
  return path === HUB || SHELVES.some((s) => path.startsWith(`/${s.id}/`));
}

/**
 * A library page that says noindex and stays out of the sitemap, llms.txt, the markdown mirrors and the page fingerprints:
 * every library page until the library is indexed, and after that a held shelf's pages and a lists-only shelf's text pages.
 */
export function isUnlisted(path: string, indexed: boolean = INDEXED, shelves: Shelf[] = SHELVES): boolean {
  if (!path.endsWith("/")) path += "/";
  const shelf = shelves.find((s) => path.startsWith(`/${s.id}/`));
  if (path !== HUB && !shelf) return false;
  if (!indexed) return true;
  return !!shelf && (!!shelf.held || (!!shelf.listsOnly && !new RegExp(`^/${shelf.id}/(\\d+/)?$`).test(path)));
}
