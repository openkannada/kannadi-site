// The school grammar lessons. test/grammar.test.ts applies each sandhi rule to its examples and checks every word
// against the published sources in test/fixtures/grammar-sources.tsv.

export interface Term {
  kn: string;
  en: string;
}

/** Words that join, and what they become. */
export interface Join {
  parts: string[];
  whole: string;
  en: string;
  /** What changes where they meet, for sandhi; trusted HTML. */
  change?: string;
}

export interface Lesson {
  sections: {
    title: string;
    /** Trusted HTML paragraphs. */
    text?: string[];
    kinds?: { id: string; title: string; text: string; joins: Join[] }[];
    pairs?: [Term, Term][];
    sets?: { en: string; words: string[] }[];
  }[];
  test: { q: string; a: string }[];
  sources: string;
}

export type LessonTopic = "opposites" | "synonyms" | "sandhi" | "samasa";

const kn = (text: string) => `<span lang="kn">${text}</span>`;
const pair = (a: string, en: string, b: string, en2: string): [Term, Term] => [{ kn: a, en }, { kn: b, en: en2 }];
const join = (parts: string, whole: string, en: string, change?: string): Join => ({ parts: parts.split(" + "), whole, en, ...(change && { change }) });
const set = (en: string, words: string) => ({ en, words: words.split(" ") });

const BOOK = (grade: number, year = 2017) => `<a href="https://archive.org/details/ktbs-${grade}th-First-language-kannada-${year}">class ${grade}</a>`;
const SPENCER = '<a href="https://archive.org/details/in.ernet.dli.2015.238546">A Kanarese Grammar</a> by Harold Spencer';

/** The sandhi a test word shows, how it splits and why. */
export interface SandhiQuestion extends Join {
  kind: string;
}

const kinds = {
  lopa: {
    title: `Lopa sandhi, ${kn("ಲೋಪಸಂಧಿ")}: a vowel drops`,
    text: "2 vowels meet. The vowel at the end of the first word drops, as long as the meaning stays clear.",
    joins: [
      join("ಬೇರೆ + ಒಂದು", "ಬೇರೊಂದು", "another one", `${kn("ಎ")} drops`),
      join("ಮಾತು + ಇಲ್ಲ", "ಮಾತಿಲ್ಲ", "there are no words", `${kn("ಉ")} drops`),
      join("ಅಲ್ಲಿ + ಇಂದ", "ಅಲ್ಲಿಂದ", "from there", `${kn("ಇ")} drops`),
    ],
  },
  agama: {
    title: `Agama sandhi, ${kn("ಆಗಮಸಂಧಿ")}: a letter is added`,
    text: `2 vowels meet, and ${kn("ಯ")} or ${kn("ವ")} comes in between them. ${kn("ಯ")} comes after ${kn("ಇ, ಈ, ಎ, ಏ")} and ${kn("ಐ")}. ${kn("ವ")} comes after ${kn("ಅ, ಉ, ಊ")} and ${kn("ಓ")}.`,
    joins: [
      join("ಶಾಲೆ + ಇಂದ", "ಶಾಲೆಯಿಂದ", "from school", `${kn("ಯ")} is added`),
      join("ಹಣ + ಇಲ್ಲ", "ಹಣವಿಲ್ಲ", "there is no money", `${kn("ವ")} is added`),
      join("ಮಗು + ಇಗೆ", "ಮಗುವಿಗೆ", "to the child", `${kn("ವ")} is added`),
    ],
  },
  adesha: {
    title: `Adesha sandhi, ${kn("ಆದೇಶಸಂಧಿ")}: a letter changes`,
    text: `The first consonant of the second word changes: ${kn("ಕ")} to ${kn("ಗ")}, ${kn("ತ")} to ${kn("ದ")} and ${kn("ಪ")} to ${kn("ಬ")}. Sometimes ${kn("ಪ, ಬ")} or ${kn("ಮ")} changes to ${kn("ವ")}.`,
    joins: [
      join("ಚಳಿ + ಕಾಲ", "ಚಳಿಗಾಲ", "winter", `${kn("ಕ")} becomes ${kn("ಗ")}`),
      join("ಹೂ + ತೋಟ", "ಹೂದೋಟ", "flower garden", `${kn("ತ")} becomes ${kn("ದ")}`),
      join("ಕಣ್ + ಪನಿ", "ಕಂಬನಿ", "tear", `${kn("ಪ")} becomes ${kn("ಬ")}`),
      join("ನೀರ್ + ಪನಿ", "ನೀರ್ವನಿ", "drop of water", `${kn("ಪ")} becomes ${kn("ವ")}`),
    ],
  },
  savarna: {
    title: `Savarnadirgha sandhi, ${kn("ಸವರ್ಣದೀರ್ಘಸಂಧಿ")}: 2 like vowels make 1 long vowel`,
    text: `${kn("ಅ")} or ${kn("ಆ")} meets ${kn("ಅ")} or ${kn("ಆ")}, ${kn("ಇ")} or ${kn("ಈ")} meets ${kn("ಇ")} or ${kn("ಈ")}, or ${kn("ಉ")} or ${kn("ಊ")} meets ${kn("ಉ")} or ${kn("ಊ")}. The long vowel takes the place of both.`,
    joins: [
      join("ವಿದ್ಯಾ + ಅರ್ಥಿ", "ವಿದ್ಯಾರ್ಥಿ", "student", `${kn("ಆ")} + ${kn("ಅ")} = ${kn("ಆ")}`),
      join("ಗಿರಿ + ಈಶ", "ಗಿರೀಶ", "Girisha, lord of the mountain", `${kn("ಇ")} + ${kn("ಈ")} = ${kn("ಈ")}`),
      join("ಗುರು + ಉಪದೇಶ", "ಗುರೂಪದೇಶ", "a teacher's advice", `${kn("ಉ")} + ${kn("ಉ")} = ${kn("ಊ")}`),
    ],
  },
  guna: {
    title: `Guna sandhi, ${kn("ಗುಣಸಂಧಿ")}: ${kn("ಏ, ಓ")} or ${kn("ಅರ್")}`,
    text: `${kn("ಅ")} or ${kn("ಆ")} meets a different vowel. With ${kn("ಇ")} or ${kn("ಈ")} it makes ${kn("ಏ")}, with ${kn("ಉ")} or ${kn("ಊ")} it makes ${kn("ಓ")}, and with ${kn("ಋ")} it makes ${kn("ಅರ್")}.`,
    joins: [
      join("ಪರಮ + ಈಶ್ವರ", "ಪರಮೇಶ್ವರ", "Parameshwara, a name of Shiva", `${kn("ಅ")} + ${kn("ಈ")} = ${kn("ಏ")}`),
      join("ಮಹಾ + ಉತ್ಸವ", "ಮಹೋತ್ಸವ", "great festival", `${kn("ಆ")} + ${kn("ಉ")} = ${kn("ಓ")}`),
      join("ಮಹಾ + ಋಷಿ", "ಮಹರ್ಷಿ", "great sage", `${kn("ಆ")} + ${kn("ಋ")} = ${kn("ಅರ್")}`),
    ],
  },
  vriddhi: {
    title: `Vriddhi sandhi, ${kn("ವೃದ್ಧಿಸಂಧಿ")}: ${kn("ಐ")} or ${kn("ಔ")}`,
    text: `${kn("ಅ")} or ${kn("ಆ")} meets ${kn("ಏ")} or ${kn("ಐ")} and makes ${kn("ಐ")}, or meets ${kn("ಓ")} or ${kn("ಔ")} and makes ${kn("ಔ")}.`,
    joins: [
      join("ಏಕ + ಏಕ", "ಏಕೈಕ", "one and only", `${kn("ಅ")} + ${kn("ಏ")} = ${kn("ಐ")}`),
      join("ಅಷ್ಟ + ಐಶ್ವರ್ಯ", "ಅಷ್ಟೈಶ್ವರ್ಯ", "the 8 kinds of wealth", `${kn("ಅ")} + ${kn("ಐ")} = ${kn("ಐ")}`),
      join("ವನ + ಓಷಧ", "ವನೌಷಧ", "forest medicine", `${kn("ಅ")} + ${kn("ಓ")} = ${kn("ಔ")}`),
    ],
  },
  yan: {
    title: `Yan sandhi, ${kn("ಯಣ್‌ಸಂಧಿ")}: ${kn("ಯ, ವ")} or ${kn("ರ")}`,
    text: `A vowel turns into a consonant before a different vowel: ${kn("ಇ")} or ${kn("ಈ")} into ${kn("ಯ")}, ${kn("ಉ")} or ${kn("ಊ")} into ${kn("ವ")}, and ${kn("ಋ")} into ${kn("ರ")}.`,
    joins: [
      join("ಪ್ರತಿ + ಏಕ", "ಪ್ರತ್ಯೇಕ", "separate", `${kn("ಇ")} becomes ${kn("ಯ")}`),
      join("ಮನು + ಅಂತರ", "ಮನ್ವಂತರ", "the age of a Manu", `${kn("ಉ")} becomes ${kn("ವ")}`),
      join("ಪಿತೃ + ಆರ್ಜಿತ", "ಪಿತ್ರಾರ್ಜಿತ", "inherited from the father", `${kn("ಋ")} becomes ${kn("ರ")}`),
    ],
  },
  jashtva: {
    title: `Jashtva sandhi, ${kn("ಜಶ್ತ್ವಸಂಧಿ")}: ${kn("ಗ, ಜ, ಡ, ದ, ಬ")}`,
    text: `${kn("ಕ್, ಚ್, ಟ್, ತ್")} or ${kn("ಪ್")} at the end of the first word, before a vowel or a consonant such as ${kn("ಗ, ದ, ಬ")} or ${kn("ವ")}, changes to the third letter of its row in the alphabet: ${kn("ಗ್, ಜ್, ಡ್, ದ್")} or ${kn("ಬ್")}.`,
    joins: [
      join("ದಿಕ್ + ಅಂತ", "ದಿಗಂತ", "horizon", `${kn("ಕ್")} becomes ${kn("ಗ್")}`),
      join("ಷಟ್ + ಆನನ", "ಷಡಾನನ", "Shadanana, the god with 6 faces", `${kn("ಟ್")} becomes ${kn("ಡ್")}`),
      join("ಸತ್ + ಆಚಾರ", "ಸದಾಚಾರ", "good conduct", `${kn("ತ್")} becomes ${kn("ದ್")}`),
    ],
  },
  shchutva: {
    title: `Shchutva sandhi, ${kn("ಶ್ಚುತ್ವಸಂಧಿ")}: ${kn("ಶ, ಚ, ಜ")}`,
    text: `${kn("ಸ್")} changes to ${kn("ಶ್")} before ${kn("ಶ")}, and ${kn("ತ್")} changes to ${kn("ಚ್")} before ${kn("ಚ")} or to ${kn("ಜ್")} before ${kn("ಜ")}.`,
    joins: [
      join("ಸತ್ + ಜನ", "ಸಜ್ಜನ", "good person", `${kn("ತ್")} becomes ${kn("ಜ್")}`),
      join("ಶರತ್ + ಚಂದ್ರ", "ಶರಚ್ಚಂದ್ರ", "autumn moon", `${kn("ತ್")} becomes ${kn("ಚ್")}`),
      join("ಮನಸ್ + ಶುದ್ಧಿ", "ಮನಶ್ಶುದ್ಧಿ", "purity of mind", `${kn("ಸ್")} becomes ${kn("ಶ್")}`),
    ],
  },
  anunasika: {
    title: `Anunasika sandhi, ${kn("ಅನುನಾಸಿಕಸಂಧಿ")}: ${kn("ಙ, ಞ, ಣ, ನ, ಮ")}`,
    text: `The first letter of a row in the alphabet changes to the nasal letter at the end of the same row, when ${kn("ನ")} or ${kn("ಮ")} follows it.`,
    joins: [
      join("ಜಗತ್ + ನಾಥ", "ಜಗನ್ನಾಥ", "Jagannatha, lord of the world", `${kn("ತ್")} becomes ${kn("ನ್")}`),
      join("ಷಟ್ + ಮುಖ", "ಷಣ್ಮುಖ", "Shanmukha, the god with 6 faces", `${kn("ಟ್")} becomes ${kn("ಣ್")}`),
      join("ವಾಕ್ + ಮಯ", "ವಾಙ್ಮಯ", "literature", `${kn("ಕ್")} becomes ${kn("ಙ್")}`),
    ],
  },
};

export const SANDHI = kinds;
const some = (...ids: (keyof typeof kinds)[]) => ids.map((id) => ({ id, ...kinds[id] }));

const ask = (kind: string, name: string, parts: string, whole: string, en: string, change: string): SandhiQuestion & { name: string } => ({ kind, name, ...join(parts, whole, en, change) });
export const SANDHI_TEST = [
  ask("lopa", "Lopa sandhi", "ಮತ್ತೆ + ಒಂದು", "ಮತ್ತೊಂದು", "one more", `${kn("ಎ")} drops`),
  ask("adesha", "Adesha sandhi", "ಮಳೆ + ಕಾಲ", "ಮಳೆಗಾಲ", "rainy season", `${kn("ಕ")} becomes ${kn("ಗ")}`),
  ask("agama", "Agama sandhi", "ಮರ + ಅನ್ನು", "ಮರವನ್ನು", "the tree, as an object", `${kn("ವ")} is added`),
  ask("guna", "Guna sandhi", "ಸೂರ್ಯ + ಉದಯ", "ಸೂರ್ಯೋದಯ", "sunrise", `${kn("ಅ")} + ${kn("ಉ")} = ${kn("ಓ")}`),
  ask("savarna", "Savarnadirgha sandhi", "ದೇವ + ಆಲಯ", "ದೇವಾಲಯ", "temple", `${kn("ಅ")} + ${kn("ಆ")} = ${kn("ಆ")}`),
  ask("yan", "Yan sandhi", "ಅತಿ + ಅಂತ", "ಅತ್ಯಂತ", "extremely", `${kn("ಇ")} becomes ${kn("ಯ")}`),
  ask("jashtva", "Jashtva sandhi", "ವಾಕ್ + ದೇವಿ", "ವಾಗ್ದೇವಿ", "goddess of speech", `${kn("ಕ್")} becomes ${kn("ಗ್")}`),
  ask("anunasika", "Anunasika sandhi", "ಸತ್ + ಮಾನ", "ಸನ್ಮಾನ", "honor", `${kn("ತ್")} becomes ${kn("ನ್")}`),
];

const samasa = (id: string, name: string, script: string, says: string, text: string, joins: Join[]) => ({ id, title: `${name}, ${kn(script)}: ${says}`, text, joins });

export const LESSONS: Record<LessonTopic, Lesson> = {
  opposites: {
    sections: [
      {
        title: "Describing words",
        pairs: [
          pair("ದೊಡ್ಡ", "big", "ಚಿಕ್ಕ", "small"), pair("ಹೊಸ", "new", "ಹಳೆಯ", "old"), pair("ಬಿಸಿ", "hot", "ತಂಪು", "cool"), pair("ಉದ್ದ", "long", "ಗಿಡ್ಡ", "short"),
          pair("ದಪ್ಪ", "thick", "ತೆಳು", "thin"), pair("ಗಟ್ಟಿ", "hard", "ಮೃದು", "soft"), pair("ಒಣ", "dry", "ಒದ್ದೆ", "wet"), pair("ಸಿಹಿ", "sweet", "ಕಹಿ", "bitter"),
          pair("ಸುಲಭ", "easy", "ಕಷ್ಟ", "difficult"), pair("ಹೆಚ್ಚು", "more", "ಕಡಿಮೆ", "less"), pair("ಸರಿ", "right", "ತಪ್ಪು", "wrong"), pair("ಹಿರಿಯ", "elder", "ಕಿರಿಯ", "younger"),
        ],
      },
      {
        title: "Place and time",
        pairs: [
          pair("ಮೇಲೆ", "above", "ಕೆಳಗೆ", "below"), pair("ಒಳಗೆ", "inside", "ಹೊರಗೆ", "outside"), pair("ಮುಂದೆ", "in front", "ಹಿಂದೆ", "behind"), pair("ದೂರ", "far", "ಹತ್ತಿರ", "near"),
          pair("ಎಡ", "left", "ಬಲ", "right"), pair("ಹಗಲು", "day", "ರಾತ್ರಿ", "night"), pair("ಬೆಳಕು", "light", "ಕತ್ತಲೆ", "darkness"), pair("ಆದಿ", "beginning", "ಅಂತ್ಯ", "end"),
        ],
      },
      {
        title: "Actions",
        pairs: [
          pair("ಹೋಗು", "go", "ಬಾ", "come"), pair("ತೆರೆ", "open", "ಮುಚ್ಚು", "close"), pair("ನಗು", "laugh", "ಅಳು", "cry"),
          pair("ಮಲಗು", "lie down", "ಏಳು", "get up"), pair("ಏರು", "climb", "ಇಳಿ", "come down"), pair("ಕೊಳ್ಳು", "buy", "ಮಾರು", "sell"),
        ],
      },
      {
        title: "Things and feelings",
        pairs: [
          pair("ಪ್ರಶ್ನೆ", "question", "ಉತ್ತರ", "answer"), pair("ಸತ್ಯ", "truth", "ಸುಳ್ಳು", "lie"), pair("ಹುಟ್ಟು", "birth", "ಸಾವು", "death"), pair("ಗೆಲುವು", "victory", "ಸೋಲು", "defeat"),
          pair("ಲಾಭ", "profit", "ನಷ್ಟ", "loss"), pair("ಸುಖ", "happiness", "ದುಃಖ", "sorrow"), pair("ನೋವು", "pain", "ನಲಿವು", "joy"), pair("ಪ್ರೀತಿ", "love", "ದ್ವೇಷ", "hatred"),
          pair("ಮಿತ್ರ", "friend", "ಶತ್ರು", "enemy"), pair("ಪುಣ್ಯ", "merit", "ಪಾಪ", "sin"), pair("ಸ್ವರ್ಗ", "heaven", "ನರಕ", "hell"), pair("ಶಾಂತಿ", "peace", "ಯುದ್ಧ", "war"),
        ],
      },
      {
        title: "Opposites made with a prefix",
        text: [
          `Many words that came from Sanskrit make their opposite with a small part at the front. ${kn("ಅ")} goes before a consonant and ${kn("ಅನ್")} before a vowel. ${kn("ನಿರ್")} means without. ${kn("ಅಪ")} and ${kn("ಅವ")} mean bad or down, and ${kn("ದುರ್")} means bad. Some pairs change the part at the front: ${kn("ಉನ್ನತಿ")} and ${kn("ಅವನತಿ")}, ${kn("ಸಜ್ಜನ")} and ${kn("ದುರ್ಜನ")}.`,
        ],
        pairs: [
          pair("ನ್ಯಾಯ", "justice", "ಅನ್ಯಾಯ", "injustice"), pair("ಸಾಧ್ಯ", "possible", "ಅಸಾಧ್ಯ", "impossible"), pair("ಜ್ಞಾನ", "knowledge", "ಅಜ್ಞಾನ", "ignorance"), pair("ಶುದ್ಧ", "pure", "ಅಶುದ್ಧ", "impure"),
          pair("ಧರ್ಮ", "right conduct", "ಅಧರ್ಮ", "wrong conduct"), pair("ಅನುಭವ", "experience", "ಅನನುಭವ", "lack of experience"), pair("ಆರೋಗ್ಯ", "health", "ಅನಾರೋಗ್ಯ", "ill health"),
          pair("ಆಶ್ರಯ", "shelter", "ನಿರಾಶ್ರಯ", "lack of shelter"), pair("ಉಪಯೋಗ", "use", "ನಿರುಪಯೋಗ", "uselessness"), pair("ಮಾನ", "honor", "ಅವಮಾನ", "insult"),
          pair("ಕೀರ್ತಿ", "fame", "ಅಪಕೀರ್ತಿ", "bad name"), pair("ಉನ್ನತಿ", "rise", "ಅವನತಿ", "decline"), pair("ಸಜ್ಜನ", "good person", "ದುರ್ಜನ", "bad person"),
        ],
      },
    ],
    test: [
      { q: `What is the opposite of ${kn("ಬಿಸಿ")}?`, a: `${kn("ತಂಪು")}, cool.` },
      { q: `What is the opposite of ${kn("ಒಳಗೆ")}?`, a: `${kn("ಹೊರಗೆ")}, outside.` },
      { q: `What is the opposite of ${kn("ಪ್ರಶ್ನೆ")}?`, a: `${kn("ಉತ್ತರ")}, answer.` },
      { q: `What is the opposite of ${kn("ಲಾಭ")}?`, a: `${kn("ನಷ್ಟ")}, loss.` },
      { q: `Which prefix makes the opposite of ${kn("ನ್ಯಾಯ")}?`, a: `${kn("ಅ")}: ${kn("ಅನ್ಯಾಯ")}, injustice.` },
      { q: `Why is it ${kn("ಅನಾರೋಗ್ಯ")}, with an ${kn("ನ")} in it?`, a: `${kn("ಆರೋಗ್ಯ")} begins with a vowel, so the prefix is ${kn("ಅನ್")}.` },
    ],
    sources: `The meanings are checked in Alar, and 3 of the pairs in the Karnataka state's Kannada textbook for ${BOOK(5, 2015)}.`,
  },
  synonyms: {
    sections: [
      {
        title: "Nature",
        sets: [
          set("Sun", "ಸೂರ್ಯ ರವಿ ನೇಸರು ಭಾನು"), set("Moon", "ಚಂದ್ರ ಶಶಿ ತಿಂಗಳು ಇಂದು"), set("Sky", "ಆಕಾಶ ಬಾನು ಗಗನ ಮುಗಿಲು"), set("Earth", "ಭೂಮಿ ಧರೆ ಪೃಥ್ವಿ ಇಳೆ"),
          set("Water", "ನೀರು ಜಲ ಉದಕ"), set("Wind", "ಗಾಳಿ ವಾಯು ಪವನ"), set("Fire", "ಬೆಂಕಿ ಅಗ್ನಿ ಕಿಚ್ಚು"), set("Sea", "ಸಮುದ್ರ ಕಡಲು ಸಾಗರ"), set("River", "ನದಿ ಹೊಳೆ ತೊರೆ"),
          set("Forest", "ಕಾಡು ಅರಣ್ಯ ಅಡವಿ ವನ"), set("Hill, mountain", "ಬೆಟ್ಟ ಪರ್ವತ ಗಿರಿ"), set("Tree", "ಮರ ವೃಕ್ಷ ತರು"), set("Flower", "ಹೂವು ಪುಷ್ಪ ಕುಸುಮ"), set("Lotus", "ತಾವರೆ ಕಮಲ ಪದ್ಮ ಸರೋಜ"),
        ],
      },
      { title: "Birds and animals", sets: [set("Bird", "ಹಕ್ಕಿ ಪಕ್ಷಿ ಖಗ"), set("Elephant", "ಆನೆ ಗಜ ಕರಿ"), set("Horse", "ಕುದುರೆ ಅಶ್ವ ತುರಗ"), set("Snake", "ಹಾವು ಸರ್ಪ ಉರಗ")] },
      {
        title: "People",
        sets: [
          set("Mother", "ತಾಯಿ ಅಮ್ಮ ಮಾತೆ ಜನನಿ"), set("Father", "ತಂದೆ ಅಪ್ಪ ಪಿತ ಜನಕ"), set("Son", "ಮಗ ಪುತ್ರ ಸುತ"), set("Daughter", "ಮಗಳು ಪುತ್ರಿ ಸುತೆ"),
          set("Child", "ಮಗು ಕೂಸು ಶಿಶು"), set("Friend", "ಸ್ನೇಹಿತ ಗೆಳೆಯ ಮಿತ್ರ"), set("Teacher", "ಶಿಕ್ಷಕ ಗುರು ಉಪಾಧ್ಯಾಯ"), set("King", "ರಾಜ ಅರಸ ದೊರೆ"),
        ],
      },
      {
        title: "Everyday words",
        sets: [
          set("Eye", "ಕಣ್ಣು ನಯನ ನೇತ್ರ"), set("Face", "ಮುಖ ಮೊಗ ವದನ"), set("Blood", "ರಕ್ತ ನೆತ್ತರು"), set("House", "ಮನೆ ಗೃಹ ನಿವಾಸ"), set("Road", "ದಾರಿ ಹಾದಿ ಮಾರ್ಗ"),
          set("Cloth", "ಬಟ್ಟೆ ಅರಿವೆ ವಸ್ತ್ರ"), set("Flag", "ಬಾವುಟ ಧ್ವಜ ಪತಾಕೆ"), set("Gold", "ಚಿನ್ನ ಬಂಗಾರ ಹೊನ್ನು"), set("Work", "ಕೆಲಸ ಕಾಯಕ ಉದ್ಯೋಗ ದುಡಿಮೆ"), set("Speech", "ಮಾತು ನುಡಿ ವಚನ"), set("Joy", "ಸಂತೋಷ ಆನಂದ ಹರ್ಷ"),
        ],
      },
      {
        title: "Words with more than 1 meaning",
        text: [
          `Some of these words mean something else too, so the sentence decides. ${kn("ತಿಂಗಳು")} is the moon and a month. ${kn("ಕರಿ")} is an elephant and the color black. ${kn("ಗುರು")} is a teacher and the planet Jupiter. A word like this is called ${kn("ನಾನಾರ್ಥಕ ಪದ")}.`,
        ],
      },
    ],
    test: [
      { q: `Which word for the sun is also a first name: ${kn("ನೇಸರು")} or ${kn("ರವಿ")}?`, a: `${kn("ರವಿ")}, Ravi.` },
      { q: `Give another word for ${kn("ಹೂವು")}.`, a: `${kn("ಪುಷ್ಪ")} or ${kn("ಕುಸುಮ")}.` },
      { q: `Give another word for ${kn("ಕಾಡು")}.`, a: `${kn("ಅರಣ್ಯ")}, ${kn("ಅಡವಿ")} or ${kn("ವನ")}.` },
      { q: `${kn("ಕಡಲು")}, ${kn("ಸಾಗರ")} and ${kn("ಹೊಳೆ")}: which one is not the sea?`, a: `${kn("ಹೊಳೆ")}, which is a river.` },
      { q: `Give another word for ${kn("ಗೆಳೆಯ")}.`, a: `${kn("ಸ್ನೇಹಿತ")} or ${kn("ಮಿತ್ರ")}.` },
      { q: `What are the 2 meanings of ${kn("ತಿಂಗಳು")}?`, a: "The moon and a month." },
    ],
    sources: `The words are checked in Alar. The definitions, and the sets for lotus, work and speech, are checked in the Karnataka state's Kannada textbook for ${BOOK(5, 2015)}.`,
  },
  sandhi: {
    sections: [
      {
        title: "How to find the sandhi in a word",
        text: [
          `Split the word into the 2 words that made it. The first is the ${kn("ಪೂರ್ವಪದ")} and the second is the ${kn("ಉತ್ತರಪದ")}. Then look at the letters where they meet. A letter has dropped, a letter has been added, or a letter has changed.`,
          `If both words are from Sanskrit, it is a Sanskrit sandhi. If 1 or both are Kannada, it is a Kannada sandhi.`,
        ],
      },
      { title: "Kannada sandhis", kinds: some("lopa", "agama", "adesha") },
      { title: "Sanskrit vowel sandhis", kinds: some("savarna", "guna", "vriddhi", "yan") },
      { title: "Sanskrit consonant sandhis", kinds: some("jashtva", "shchutva", "anunasika") },
      {
        title: "When there is no sandhi",
        text: [
          `Some words stay apart even when 2 vowels meet. This is ${kn("ಪ್ರಕೃತಿಭಾವ")}. It happens after ${kn("ಆ")} meaning that, as in ${kn("ಆ ಊರು")}, that town. It also happens after a cry such as ${kn("ಅಯ್ಯೋ")}, and after a name you call out with a long vowel.`,
        ],
      },
    ],
    test: SANDHI_TEST.map((t) => ({
      q: `Which sandhi is ${kn(t.whole)}?`,
      a: `${t.name}: ${kn(t.parts.join(" + "))}. ${t.change}. It means ${t.en}.`,
    })),
    sources: `The rules and examples are checked in the Karnataka state's Kannada textbooks for ${BOOK(8)}, ${BOOK(9)} and ${BOOK(10)}, and in ${SPENCER}.`,
  },
  samasa: {
    sections: [
      {
        title: "How to split a samasa",
        text: [
          `The first word is the ${kn("ಪೂರ್ವಪದ")} and the second is the ${kn("ಉತ್ತರಪದ")}. Writing them out again with the ending that dropped is the ${kn("ವಿಗ್ರಹವಾಕ್ಯ")}: ${kn("ತಲೆನೋವು")} is ${kn("ತಲೆಯಲ್ಲಿ + ನೋವು")}, pain in the head.`,
          "Then ask which word the meaning rests on: the second, the first, all of them, or a word that is not there.",
        ],
      },
      {
        title: "The kinds of samasa",
        kinds: [
          samasa("tatpurusha", "Tatpurusha", "ತತ್ಪುರುಷ", "2 nouns, and an ending drops", "The case ending of the first noun drops. The meaning rests on the second noun.", [
            join("ತಲೆಯಲ್ಲಿ + ನೋವು", "ತಲೆನೋವು", "headache"), join("ಅರಸನ + ಮನೆ", "ಅರಮನೆ", "palace, the king's house"), join("ಹಗಲಿನಲ್ಲಿ + ಕನಸು", "ಹಗಲುಗನಸು", "daydream"),
          ]),
          samasa("karmadharaya", "Karmadharaya", "ಕರ್ಮಧಾರಯ", "a describing word and a noun", "The first word describes the second, and the meaning rests on the second.", [
            join("ಹಿರಿದು + ದಾರಿ", "ಹೆದ್ದಾರಿ", "highway"), join("ಹಿರಿದು + ಮರ", "ಹೆಮ್ಮರ", "big tree"), join("ಹೊಸದು + ಕನ್ನಡ", "ಹೊಸಗನ್ನಡ", "modern Kannada"),
          ]),
          samasa("dvigu", "Dvigu", "ದ್ವಿಗು", "a number and a noun", "The first word is a number.", [
            join("ಎರಡು + ಮಡಿ", "ಇಮ್ಮಡಿ", "double"), join("ಮೂರು + ಮಡಿ", "ಮುಮ್ಮಡಿ", "triple"), join("ಪಂಚ + ಇಂದ್ರಿಯ", "ಪಂಚೇಂದ್ರಿಯ", "the 5 senses"),
          ]),
          samasa("amshi", "Amshi", "ಅಂಶಿ", "a whole and its part", `The first word is the whole and the second is a part of it. The meaning rests on the first. It is also called ${kn("ಅವ್ಯಯೀಭಾವ")}.`, [
            join("ಕೈಯ + ಅಡಿ", "ಅಂಗೈ", "palm of the hand"), join("ಕಾಲಿನ + ಅಡಿ", "ಅಂಗಾಲು", "sole of the foot"), join("ತಲೆಯ + ಹಿಂದು", "ಹಿಂದಲೆ", "back of the head"),
          ]),
          samasa("dvandva", "Dvandva", "ದ್ವಂದ್ವ", "this and that", "2 or more nouns stand side by side, and the meaning rests on all of them.", [
            join("ಗಿಡವೂ + ಮರವೂ + ಬಳ್ಳಿಯೂ", "ಗಿಡಮರಬಳ್ಳಿಗಳು", "plants, trees and creepers"), join("ಕೆರೆಯೂ + ಕಟ್ಟೆಯೂ + ಬಾವಿಯೂ", "ಕೆರೆಕಟ್ಟೆಬಾವಿಗಳು", "lakes, ponds and wells"), join("ಸೂರ್ಯನೂ + ಚಂದ್ರನೂ", "ಸೂರ್ಯಚಂದ್ರರು", "sun and moon"),
          ]),
          samasa("bahuvrihi", "Bahuvrihi", "ಬಹುವ್ರೀಹಿ", "it names someone else", "The meaning rests on neither word. Together they name a person who has the thing.", [
            join("ಮೂರು + ಕಣ್ಣು ಉಳ್ಳವನು", "ಮುಕ್ಕಣ್ಣ", "the one with 3 eyes: Shiva"), join("ಚಕ್ರವು + ಪಾಣಿಯಲ್ಲಿ ಉಳ್ಳವನು", "ಚಕ್ರಪಾಣಿ", "the one with a discus in his hand: Vishnu"), join("ನಾಲ್ಕು + ಮೊಗ ಉಳ್ಳವನು", "ನಾಲ್ಮೊಗ", "the one with 4 faces: Brahma"),
          ]),
          samasa("kriya", "Kriya", "ಕ್ರಿಯಾ", "a noun and a verb", `The first word is a noun, most often with ${kn("ಅನ್ನು")}, and the second is a verb.`, [
            join("ಕೈಯನ್ನು + ಮುಗಿ", "ಕೈಮುಗಿ", "to fold your hands in greeting"), join("ಮೈಯನ್ನು + ಮರೆ", "ಮೈಮರೆ", "to forget yourself"), join("ಕೈಯನ್ನು + ಹಿಡಿ", "ಕೈಹಿಡಿ", "to take someone's hand"),
          ]),
          samasa("gamaka", "Gamaka", "ಗಮಕ", "this, that, or a word made from a verb", `The first word is ${kn("ಆ")} or ${kn("ಈ")}, or a word made from a verb. The second is a noun.`, [
            join("ಅದು + ಮನೆ", "ಆ ಮನೆ", "that house"), join("ಇದು + ಬೆಕ್ಕು", "ಈ ಬೆಕ್ಕು", "this cat"), join("ನೆಯ್ದುದು + ವಸ್ತ್ರ", "ನೆಯ್ದವಸ್ತ್ರ", "woven cloth"),
          ]),
        ],
      },
      {
        title: "Arisamasa: the join to avoid",
        text: [
          `A Kannada word joins a Kannada word, and a Sanskrit word joins a Sanskrit word. Mixing them is called ${kn("ಅರಿಸಮಾಸ")} and counts as a mistake. It is allowed in kriya and gamaka samasa, in titles, and where older poets have used it.`,
        ],
      },
    ],
    test: [
      { q: `Which samasa is ${kn("ಬೆಟ್ಟದಾವರೆ")}?`, a: `Tatpurusha: ${kn("ಬೆಟ್ಟದ + ತಾವರೆ")}, a lotus of the hill.` },
      { q: `Which samasa is ${kn("ಹೆಜ್ಜೇನು")}?`, a: `Karmadharaya: ${kn("ಹಿರಿದು + ಜೇನು")}, a big honeybee.` },
      { q: `Which samasa is ${kn("ಮುಂಗಾಲು")}?`, a: `Amshi: ${kn("ಕಾಲಿನ + ಮುಂದು")}, the front of the foot.` },
      { q: `Which samasa is ${kn("ಹಣೆಗಣ್ಣ")}?`, a: `Bahuvrihi: ${kn("ಹಣೆಯಲ್ಲಿ ಕಣ್ಣು ಉಳ್ಳವನು")}, the one with an eye in his forehead, Shiva.` },
      { q: `Which samasa is ${kn("ಆ ಹುಡುಗ")}?`, a: `Gamaka: ${kn("ಅವನು + ಹುಡುಗ")}, that boy.` },
      { q: `Which samasa is ${kn("ಸಪ್ತಸ್ವರಗಳು")}?`, a: `Dvigu: ${kn("ಸಪ್ತ")} is 7, and ${kn("ಸ್ವರಗಳು")} are the notes of music.` },
    ],
    sources: `The rules and examples are checked in the Karnataka state's Kannada textbooks for ${BOOK(8)}, ${BOOK(9)} and ${BOOK(10)}.`,
  },
};
