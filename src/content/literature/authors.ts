// The authors in the library. Dates are the commonly given ones; a century where no year is agreed.

export type Genre = "vachana" | "tripadi" | "pada" | "tatvapada" | "kavya" | "poem";

export interface Author {
  /** URL slug, in Latin letters. */
  id: string;
  kn: string;
  en: string;
  /** When the author lived, as shown on the page. */
  lived: string;
  /** The year the author died, or the last year of the century, for the public domain check. */
  died: number;
  genre: Genre;
  /** The Wikisource name and category spellings that mean this author. */
  match: string[];
  /** Other names people search for, in Latin letters and in Kannada. */
  aliases: string[];
  /** The ankita (signature) that ends this author's vachanas or songs. */
  ankita?: string;
}

export const AUTHORS: Author[] = [
  {
    id: "basavanna",
    kn: "ಬಸವಣ್ಣ",
    en: "Basavanna",
    lived: "12th century",
    died: 1196,
    genre: "vachana",
    match: ["ಬಸವಣ್ಣ", "Basavanna", "ಬಸವಣ್ಣನವರ ವಚನಗಳು", "ಬಸವೇಶ್ವರ"],
    aliases: ["basava", "basaveshwara", "basavanna", "ಬಸವ", "ಬಸವೇಶ್ವರ", "ಬಸವಣ್ಣನವರು"],
    ankita: "ಕೂಡಲಸಂಗಮದೇವ",
  },
  {
    id: "allama-prabhu",
    kn: "ಅಲ್ಲಮಪ್ರಭು",
    en: "Allama Prabhu",
    lived: "12th century",
    died: 1200,
    genre: "vachana",
    match: ["ಅಲ್ಲಮ ಪ್ರಭು", "ಅಲ್ಲಮಪ್ರಭು ವಚನಗಳು"],
    aliases: ["allama", "allamaprabhu", "prabhudeva", "ಅಲ್ಲಮ", "ಪ್ರಭುದೇವ"],
    ankita: "ಗುಹೇಶ್ವರ",
  },
  {
    id: "akka-mahadevi",
    kn: "ಅಕ್ಕಮಹಾದೇವಿ",
    en: "Akka Mahadevi",
    lived: "12th century",
    died: 1200,
    genre: "vachana",
    match: ["ಅಕ್ಕ ಮಹಾದೇವಿ", "ಅಕ್ಕಮಹಾದೇವಿಯವರ ವಚನಗಳು"],
    aliases: ["akka", "mahadevi", "akkamahadevi", "mahadeviyakka", "ಅಕ್ಕ", "ಮಹಾದೇವಿಯಕ್ಕ"],
    ankita: "ಚೆನ್ನಮಲ್ಲಿಕಾರ್ಜುನ",
  },
  {
    id: "chennabasavanna",
    kn: "ಚೆನ್ನಬಸವಣ್ಣ",
    en: "Chennabasavanna",
    lived: "12th century",
    died: 1200,
    genre: "vachana",
    match: ["ಚೆನ್ನಬಸವಣ್ಣ", "ಚೆನ್ನಬಸವಣ್ಣನವರ ವಚನಗಳು"],
    aliases: ["channabasavanna", "chennabasava", "ಚನ್ನಬಸವಣ್ಣ"],
    ankita: "ಕೂಡಲಚೆನ್ನಸಂಗಮದೇವ",
  },
  {
    id: "siddharama",
    kn: "ಸೊನ್ನಲಿಗೆ ಸಿದ್ಧರಾಮ",
    en: "Siddharama of Sonnalige",
    lived: "12th century",
    died: 1200,
    genre: "vachana",
    match: ["ಸೊನ್ನಲಿಗೆ ಸಿದ್ಧರಾಮ", "ಸೊನ್ನಲಿಗೆ ಸಿದ್ಧರಾಮ ವಚನಗಳು", "ಸಿದ್ಧರಾಮೇಶ್ವರ ವಚನಗಳು"],
    aliases: ["siddarama", "siddharameshwara", "ಸಿದ್ಧರಾಮೇಶ್ವರ"],
    ankita: "ಕಪಿಲಸಿದ್ಧಮಲ್ಲಿಕಾರ್ಜುನ",
  },
  {
    id: "ekanta-ramitande",
    kn: "ಏಕಾಂತ ರಾಮಿತಂದೆ",
    en: "Ekanta Ramitande",
    lived: "12th century",
    died: 1200,
    genre: "vachana",
    match: ["ಏಕಾಂತ ರಾಮಿ ತಂದೆ", "ಏಕಾಂತರಾಮಿತಂದೆ ವಚನಗಳು"],
    aliases: ["ekantada ramayya", "ಏಕಾಂತದ ರಾಮಯ್ಯ"],
  },
  {
    id: "angasonkina-lingatande",
    kn: "ಅಂಗಸೋಂಕಿನ ಲಿಂಗತಂದೆ",
    en: "Angasonkina Lingatande",
    lived: "12th century",
    died: 1200,
    genre: "vachana",
    match: ["ಅಂಗಸೋಂಕಿನ ಲಿಂಗತಂದೆ", "ಅಂಗಸೋಂಕಿನ ಲಿಂಗತಂದೆ ವಚನಗಳು"],
    aliases: [],
  },
  {
    id: "hadapada-appanna",
    kn: "ಹಡಪದ ಅಪ್ಪಣ್ಣ",
    en: "Hadapada Appanna",
    lived: "12th century",
    died: 1200,
    genre: "vachana",
    match: ["ಹಡಪದ ಅಪ್ಪಣ್ಣ"],
    aliases: [],
  },
  {
    id: "balasangayya",
    kn: "ಬಾಲಸಂಗಯ್ಯ ಅಪ್ರಮಾಣದೇವ",
    en: "Balasangayya Apramanadeva",
    lived: "15th century",
    died: 1500,
    genre: "vachana",
    match: ["ಬಾಲಸಂಗಯ್ಯ ಅಪ್ರಮಾಣ ದೇವ", "ಬಾಳಯ್ಯ ಸಂಗಯ್ಯ ಅಪ್ರಮಾಣದೇವ", "ಬಾಲಸಂಗಯ್ಯ ಅಪ್ರಮಾಣ ದೇವ ವಚನಗಳು"],
    aliases: [],
  },
  {
    id: "tontada-siddalinga",
    kn: "ತೋಂಟದ ಸಿದ್ಧಲಿಂಗ ಶಿವಯೋಗಿ",
    en: "Tontada Siddalinga Shivayogi",
    lived: "15th to 16th century",
    died: 1600,
    genre: "vachana",
    match: ["ತೊಂಟದ ಸಿದ್ಧಲಿಂಗೇಶ್ವರ ಶಿವಯೋಗಿಗಳು", "ತೋಂಟದ ಸಿದ್ಧಲಿಂಗ ಶಿವಯೋಗಿಗಳ ವಚನಗಳು", "ತೋಂಟದ ಸಿದ್ಧಲಿಂಗ ಶಿವಯೋಗಿಗಳುನವರ ವಚನಗಳು"],
    aliases: ["tontada siddalingeshwara", "siddalinga yati", "ತೋಂಟದ ಸಿದ್ಧಲಿಂಗೇಶ್ವರ"],
    ankita: "ಮಹಾಲಿಂಗಗುರು ಶಿವಸಿದ್ಧೇಶ್ವರ",
  },
  {
    id: "shanmukhaswami",
    kn: "ಷಣ್ಮುಖಸ್ವಾಮಿ",
    en: "Shanmukhaswami",
    lived: "1639 to 1711",
    died: 1711,
    genre: "vachana",
    match: ["ಷಣ್ಮುಖಸ್ವಾಮಿ", "ಷಣ್ಮುಖಸ್ವಾಮಿ ವಚನಗಳು"],
    aliases: ["shanmukha swamy", "ಷಣ್ಮುಖ ಶಿವಯೋಗಿ"],
    ankita: "ಅಖಂಡೇಶ್ವರ",
  },
  {
    id: "sarvajna",
    kn: "ಸರ್ವಜ್ಞ",
    en: "Sarvajna",
    lived: "16th century",
    died: 1600,
    genre: "tripadi",
    match: ["ಸರ್ವಜ್ಞ", "ಸರ್ವಜ್ಞನ ವಚನಗಳು"],
    aliases: ["sarvagna", "sarvagnya", "sarvajnana vachanagalu", "ಸರ್ವಜ್ಞನ"],
  },
  {
    id: "purandara-dasa",
    kn: "ಪುರಂದರದಾಸ",
    en: "Purandara Dasa",
    lived: "1484 to 1564",
    died: 1564,
    genre: "pada",
    match: ["ಪುರಂದರದಾಸ ಸಾಹಿತ್ಯ"],
    aliases: ["purandaradasa", "purandara dasaru", "ಪುರಂದರದಾಸರು", "ಪುರಂದರ"],
    ankita: "ಪುರಂದರವಿಠಲ",
  },
  {
    id: "kanaka-dasa",
    kn: "ಕನಕದಾಸ",
    en: "Kanaka Dasa",
    lived: "1509 to 1609",
    died: 1609,
    genre: "pada",
    match: ["ಕನಕದಾಸ ಸಾಹಿತ್ಯ"],
    aliases: ["kanakadasa", "kanaka dasaru", "ಕನಕದಾಸರು", "ಕನಕ"],
    ankita: "ಕಾಗಿನೆಲೆಯಾದಿಕೇಶವ",
  },
  {
    id: "raghavendra-tirtha",
    kn: "ರಾಘವೇಂದ್ರ ತೀರ್ಥ",
    en: "Raghavendra Tirtha",
    lived: "1595 to 1671",
    died: 1671,
    genre: "pada",
    match: ["ರಾಘವೇಂದ್ರ ತೀರ್ಥರ ಸಾಹಿತ್ಯ"],
    aliases: ["raghavendra swamy", "rayaru", "ರಾಘವೇಂದ್ರ ಸ್ವಾಮಿ", "ರಾಯರು"],
  },
  {
    id: "shishunala-sharif",
    kn: "ಶಿಶುನಾಳ ಶರೀಫ",
    en: "Shishunala Sharif",
    lived: "1819 to 1889",
    died: 1889,
    genre: "tatvapada",
    match: ["ಶರೀಫ ಸಾಹಿತ್ಯ"],
    aliases: ["sharif", "shareef", "shishunala shareef", "santa shishunala sharifa", "ಶರೀಫ", "ಶಿಶುನಾಳ ಶರೀಫರು"],
  },
  {
    id: "kumaravyasa",
    kn: "ಕುಮಾರವ್ಯಾಸ",
    en: "Kumaravyasa",
    lived: "15th century",
    died: 1500,
    genre: "kavya",
    match: ["ಕುಮಾರವ್ಯಾಸ"],
    aliases: ["naranappa", "gadugina narayanappa", "ನಾರಣಪ್ಪ", "ಗದುಗಿನ ನಾರಣಪ್ಪ"],
  },
  {
    id: "kailasam",
    kn: "ಟಿ. ಪಿ. ಕೈಲಾಸಂ",
    en: "T. P. Kailasam",
    lived: "1884 to 1946",
    died: 1946,
    genre: "poem",
    match: ["ಕೈಲಾಸಂ"],
    aliases: ["kailasam", "tp kailasam", "ಕೈಲಾಸಂ"],
  },
];

/** In India copyright lasts 60 years from the start of the year after the author's death (section 22). */
export function isPublicDomain(author: Author, year = new Date().getUTCFullYear()): boolean {
  return author.died + 61 <= year;
}

export function authorById(id: string): Author {
  const a = AUTHORS.find((x) => x.id === id);
  if (!a) throw new Error(`No author ${id}`);
  return a;
}

/** The author a Wikisource name or category means, if any. */
export function authorFor(names: string[]): Author | undefined {
  const wanted = names.map((n) => n.trim());
  return AUTHORS.find((a) => a.match.some((m) => wanted.includes(m)));
}
