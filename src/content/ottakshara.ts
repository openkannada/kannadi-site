// The ottakshara of every consonant, with words that use it. Words and meanings are checked against the Alar dictionary.

export interface Ottakshara {
  letter: string;
  /** The first is the one on the printable chart. */
  words: { kn: string; en: string }[];
  /** No everyday word has it. */
  rare?: true;
}

export const OTTAKSHARAS: Ottakshara[] = [
  { letter: "ಕ", words: [{ kn: "ಅಕ್ಕಿ", en: "rice" }, { kn: "ನಾಲ್ಕು", en: "4" }] },
  { letter: "ಖ", words: [{ kn: "ಉತ್ಖನನ", en: "excavation" }] },
  { letter: "ಗ", words: [{ kn: "ಹಗ್ಗ", en: "rope" }, { kn: "ಸುಗ್ಗಿ", en: "harvest" }] },
  { letter: "ಘ", words: [{ kn: "ಉದ್ಘಾಟನೆ", en: "opening" }] },
  { letter: "ಙ", words: [], rare: true },
  { letter: "ಚ", words: [{ kn: "ಪಶ್ಚಿಮ", en: "west" }, { kn: "ಮೆಚ್ಚುಗೆ", en: "liking, praise" }] },
  { letter: "ಛ", words: [{ kn: "ಇಚ್ಛೆ", en: "wish" }, { kn: "ಸ್ವಚ್ಛ", en: "pure, clean" }] },
  { letter: "ಜ", words: [{ kn: "ಅಜ್ಜಿ", en: "grandmother" }, { kn: "ಹೆಜ್ಜೆ", en: "footstep" }] },
  { letter: "ಝ", words: [{ kn: "ಉಜ್ಝಿತ", en: "abandoned" }], rare: true },
  { letter: "ಞ", words: [{ kn: "ಜ್ಞಾನ", en: "knowledge" }, { kn: "ವಿಜ್ಞಾನ", en: "science" }] },
  { letter: "ಟ", words: [{ kn: "ಬೆಟ್ಟ", en: "hill" }, { kn: "ಕಷ್ಟ", en: "difficulty" }] },
  { letter: "ಠ", words: [{ kn: "ಶ್ರೇಷ್ಠ", en: "best" }, { kn: "ನಿಷ್ಠೆ", en: "loyalty" }] },
  { letter: "ಡ", words: [{ kn: "ದೊಡ್ಡ", en: "big" }, { kn: "ಗುಡ್ಡ", en: "hillock" }] },
  { letter: "ಢ", words: [{ kn: "ಅಸಡ್ಢಾಳ", en: "disorder" }], rare: true },
  { letter: "ಣ", words: [{ kn: "ಹಣ್ಣು", en: "fruit" }, { kn: "ಬಣ್ಣ", en: "color" }] },
  { letter: "ತ", words: [{ kn: "ಪುಸ್ತಕ", en: "book" }, { kn: "ಹತ್ತು", en: "10" }] },
  { letter: "ಥ", words: [{ kn: "ಸ್ಥಳ", en: "place" }, { kn: "ಸಂಸ್ಥೆ", en: "organization" }] },
  { letter: "ದ", words: [{ kn: "ಶಬ್ದ", en: "sound" }, { kn: "ಉದ್ದ", en: "length" }] },
  { letter: "ಧ", words: [{ kn: "ಬುದ್ಧಿ", en: "intelligence" }, { kn: "ಯುದ್ಧ", en: "war" }] },
  { letter: "ನ", words: [{ kn: "ಅನ್ನ", en: "cooked rice" }, { kn: "ಪ್ರಶ್ನೆ", en: "question" }] },
  { letter: "ಪ", words: [{ kn: "ಉಪ್ಪು", en: "salt" }, { kn: "ಪುಷ್ಪ", en: "flower" }] },
  { letter: "ಫ", words: [{ kn: "ಸ್ಫಟಿಕ", en: "crystal" }] },
  { letter: "ಬ", words: [{ kn: "ಹಬ್ಬ", en: "festival" }, { kn: "ಒಬ್ಬ", en: "1 person" }] },
  { letter: "ಭ", words: [{ kn: "ಅದ್ಭುತ", en: "wonderful" }, { kn: "ಉದ್ಭವ", en: "origin" }] },
  { letter: "ಮ", words: [{ kn: "ಅಮ್ಮ", en: "mother" }, { kn: "ಆತ್ಮ", en: "soul" }] },
  { letter: "ಯ", words: [{ kn: "ರಾಜ್ಯ", en: "state" }, { kn: "ಮುಖ್ಯ", en: "important" }] },
  { letter: "ರ", words: [{ kn: "ಚಿತ್ರ", en: "picture" }, { kn: "ಚಕ್ರ", en: "wheel" }] },
  { letter: "ಲ", words: [{ kn: "ಕಲ್ಲು", en: "stone" }, { kn: "ಬೆಲ್ಲ", en: "jaggery" }] },
  { letter: "ವ", words: [{ kn: "ವಿಶ್ವ", en: "universe" }, { kn: "ಸ್ವರ", en: "vowel" }] },
  { letter: "ಶ", words: [{ kn: "ನಿಶ್ಶಬ್ದ", en: "silence" }, { kn: "ಮನಶ್ಶಾಸ್ತ್ರ", en: "psychology" }] },
  { letter: "ಷ", words: [{ kn: "ಅಕ್ಷರ", en: "letter" }, { kn: "ಪಕ್ಷಿ", en: "bird" }] },
  { letter: "ಸ", words: [{ kn: "ಉತ್ಸವ", en: "celebration" }, { kn: "ವಯಸ್ಸು", en: "age" }] },
  { letter: "ಹ", words: [{ kn: "ಕಲ್ಹಾರ", en: "water lily" }], rare: true },
  { letter: "ಳ", words: [{ kn: "ಹಳ್ಳಿ", en: "village" }, { kn: "ಬೆಳ್ಳಿ", en: "silver" }] },
];

/** The ottaksharas that look unlike their letter. */
export const UNLIKE = ["ತ", "ನ", "ಮ", "ಯ", "ರ", "ಲ"];

/** Words where ರ್ comes before another consonant, written as the arkavattu. */
export const ARKAVATTU_WORDS = [
  { kn: "ಸೂರ್ಯ", en: "sun" },
  { kn: "ಮಾರ್ಗ", en: "road" },
  { kn: "ಅರ್ಥ", en: "meaning" },
  { kn: "ವರ್ಷ", en: "year" },
];

/** A consonant's ottakshara, shown under a dotted circle. */
export function ottakshara(letter: string): string {
  return `◌್${letter}`;
}
