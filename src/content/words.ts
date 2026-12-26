// The word lists behind the small vocabulary pages. test/words.test.ts checks every word against the published
// sources in test/fixtures/word-sources.tsv.

export interface Word {
  en: string;
  kn: string;
  /** Other common words for the same thing. */
  also?: string[];
  /** A last column, where the list has one; trusted HTML. */
  note?: string;
}

export interface WordList {
  title: string;
  /** Trusted HTML. */
  lead?: string;
  /** The heading of the last column. */
  note?: string;
  words: Word[];
}

export type Topic = "months" | "days" | "fruits" | "vegetables" | "colors" | "animals";

const kn = (text: string) => `<span lang="kn">${text}</span>`;

export const WORD_LISTS: Record<Topic, WordList[]> = {
  months: [
    {
      title: "January to December",
      words: [
        { en: "January", kn: "ಜನವರಿ" }, { en: "February", kn: "ಫೆಬ್ರವರಿ" }, { en: "March", kn: "ಮಾರ್ಚ್" }, { en: "April", kn: "ಏಪ್ರಿಲ್" },
        { en: "May", kn: "ಮೇ" }, { en: "June", kn: "ಜೂನ್" }, { en: "July", kn: "ಜುಲೈ" }, { en: "August", kn: "ಆಗಸ್ಟ್" },
        { en: "September", kn: "ಸೆಪ್ಟೆಂಬರ್" }, { en: "October", kn: "ಅಕ್ಟೋಬರ್" }, { en: "November", kn: "ನವೆಂಬರ್" }, { en: "December", kn: "ಡಿಸೆಂಬರ್" },
      ],
    },
    {
      title: "The 12 months of the Hindu calendar",
      lead: `Festivals follow these months. Ugadi is the first day of ${kn("ಚೈತ್ರ")}, in March or April. Each month begins the day after a new moon, so its dates move from year to year.`,
      note: "Around",
      words: [
        { en: "Chaitra", kn: "ಚೈತ್ರ", note: "March to April" }, { en: "Vaishakha", kn: "ವೈಶಾಖ", note: "April to May" }, { en: "Jyeshtha", kn: "ಜ್ಯೇಷ್ಠ", note: "May to June" },
        { en: "Ashadha", kn: "ಆಷಾಢ", note: "June to July" }, { en: "Shravana", kn: "ಶ್ರಾವಣ", note: "July to August" }, { en: "Bhadrapada", kn: "ಭಾದ್ರಪದ", note: "August to September" },
        { en: "Ashwayuja", kn: "ಆಶ್ವಯುಜ", also: ["ಆಶ್ವೀಜ"], note: "September to October" }, { en: "Kartika", kn: "ಕಾರ್ತಿಕ", note: "October to November" }, { en: "Margashira", kn: "ಮಾರ್ಗಶಿರ", note: "November to December" },
        { en: "Pushya", kn: "ಪುಷ್ಯ", note: "December to January" }, { en: "Magha", kn: "ಮಾಘ", note: "January to February" }, { en: "Phalguna", kn: "ಫಾಲ್ಗುಣ", note: "February to March" },
      ],
    },
  ],
  days: [
    {
      title: "Sunday to Saturday",
      lead: `Each name is a planet, the sun or the moon, with ${kn("ವಾರ")} after it.`,
      note: "Named after",
      words: [
        { en: "Sunday", kn: "ಭಾನುವಾರ", also: ["ಆದಿತ್ಯವಾರ"], note: `the sun, ${kn("ಭಾನು")}` }, { en: "Monday", kn: "ಸೋಮವಾರ", note: `the moon, ${kn("ಸೋಮ")}` },
        { en: "Tuesday", kn: "ಮಂಗಳವಾರ", note: `Mars, ${kn("ಮಂಗಳ")}` }, { en: "Wednesday", kn: "ಬುಧವಾರ", note: `Mercury, ${kn("ಬುಧ")}` },
        { en: "Thursday", kn: "ಗುರುವಾರ", note: `Jupiter, ${kn("ಗುರು")}` }, { en: "Friday", kn: "ಶುಕ್ರವಾರ", note: `Venus, ${kn("ಶುಕ್ರ")}` }, { en: "Saturday", kn: "ಶನಿವಾರ", note: `Saturn, ${kn("ಶನಿ")}` },
      ],
    },
    {
      title: "Today, tomorrow and yesterday",
      words: [
        { en: "The day before yesterday", kn: "ಮೊನ್ನೆ" }, { en: "Yesterday", kn: "ನಿನ್ನೆ" }, { en: "Today", kn: "ಇಂದು" }, { en: "Tomorrow", kn: "ನಾಳೆ" }, { en: "The day after tomorrow", kn: "ನಾಡಿದ್ದು" },
      ],
    },
  ],
  fruits: [
    {
      title: "Fruit names",
      words: [
        { en: "Mango", kn: "ಮಾವು" }, { en: "Banana", kn: "ಬಾಳೆಹಣ್ಣು", also: ["ಬಾಳೆ"] }, { en: "Apple", kn: "ಸೇಬು" }, { en: "Orange", kn: "ಕಿತ್ತಳೆ" }, { en: "Grapes", kn: "ದ್ರಾಕ್ಷಿ" },
        { en: "Pomegranate", kn: "ದಾಳಿಂಬೆ" }, { en: "Guava", kn: "ಸೀಬೆ", also: ["ಪೇರಲ"] }, { en: "Papaya", kn: "ಪಪ್ಪಾಯಿ", also: ["ಪರಂಗಿ"] }, { en: "Pineapple", kn: "ಅನಾನಸ್" },
        { en: "Watermelon", kn: "ಕಲ್ಲಂಗಡಿ" }, { en: "Jackfruit", kn: "ಹಲಸು" }, { en: "Jamun", kn: "ನೇರಳೆ" }, { en: "Lemon", kn: "ನಿಂಬೆ" }, { en: "Sweet lime", kn: "ಮೋಸಂಬಿ" },
        { en: "Custard apple", kn: "ಸೀತಾಫಲ" }, { en: "Sapota", kn: "ಸಪೋಟ" }, { en: "Fig", kn: "ಅಂಜೂರ" }, { en: "Indian gooseberry", kn: "ನೆಲ್ಲಿ" }, { en: "Dates", kn: "ಖರ್ಜೂರ" },
      ],
    },
  ],
  vegetables: [
    {
      title: "Everyday vegetables",
      words: [
        { en: "Onion", kn: "ಈರುಳ್ಳಿ" }, { en: "Potato", kn: "ಆಲೂಗಡ್ಡೆ" }, { en: "Tomato", kn: "ಟೊಮೇಟೊ" }, { en: "Eggplant (brinjal)", kn: "ಬದನೆಕಾಯಿ" }, { en: "Okra (lady's finger)", kn: "ಬೆಂಡೆಕಾಯಿ" },
        { en: "Green beans", kn: "ಹುರುಳಿಕಾಯಿ" }, { en: "Peas", kn: "ಬಟಾಣಿ" }, { en: "Carrot", kn: "ಕ್ಯಾರೆಟ್", also: ["ಗಜ್ಜರಿ"] }, { en: "Radish", kn: "ಮೂಲಂಗಿ" }, { en: "Cabbage", kn: "ಎಲೆಕೋಸು" },
        { en: "Cauliflower", kn: "ಹೂಕೋಸು" }, { en: "Bell pepper (capsicum)", kn: "ದೊಣ್ಣೆ ಮೆಣಸಿನಕಾಯಿ" }, { en: "Drumstick", kn: "ನುಗ್ಗೆಕಾಯಿ" }, { en: "Sweet potato", kn: "ಸಿಹಿಗೆಣಸು" },
      ],
    },
    {
      title: "Gourds",
      words: [
        { en: "Cucumber", kn: "ಸೌತೆಕಾಯಿ" }, { en: "Pumpkin", kn: "ಕುಂಬಳಕಾಯಿ" }, { en: "Ash gourd", kn: "ಬೂದುಗುಂಬಳ" }, { en: "Bitter gourd", kn: "ಹಾಗಲಕಾಯಿ" },
        { en: "Bottle gourd", kn: "ಸೋರೆಕಾಯಿ" }, { en: "Ridge gourd", kn: "ಹೀರೆಕಾಯಿ" }, { en: "Snake gourd", kn: "ಪಡವಲಕಾಯಿ" }, { en: "Ivy gourd", kn: "ತೊಂಡೆಕಾಯಿ" },
      ],
    },
    {
      title: "For flavor",
      words: [
        { en: "Garlic", kn: "ಬೆಳ್ಳುಳ್ಳಿ" }, { en: "Ginger", kn: "ಶುಂಠಿ" }, { en: "Chili", kn: "ಮೆಣಸಿನಕಾಯಿ" }, { en: "Coriander", kn: "ಕೊತ್ತಂಬರಿ" }, { en: "Fenugreek", kn: "ಮೆಂತ್ಯ" },
      ],
    },
  ],
  colors: [
    {
      title: "Color names",
      words: [
        { en: "Red", kn: "ಕೆಂಪು" }, { en: "Yellow", kn: "ಹಳದಿ" }, { en: "Blue", kn: "ನೀಲಿ" }, { en: "Green", kn: "ಹಸಿರು" }, { en: "Black", kn: "ಕಪ್ಪು" }, { en: "White", kn: "ಬಿಳಿ" },
        { en: "Orange", kn: "ಕಿತ್ತಳೆ" }, { en: "Purple", kn: "ನೇರಳೆ" }, { en: "Pink", kn: "ಗುಲಾಬಿ" }, { en: "Brown", kn: "ಕಂದು" }, { en: "Gray", kn: "ಬೂದು" }, { en: "Saffron", kn: "ಕೇಸರಿ" },
      ],
    },
  ],
  animals: [
    {
      title: "At home and on the farm",
      words: [
        { en: "Dog", kn: "ನಾಯಿ" }, { en: "Cat", kn: "ಬೆಕ್ಕು" }, { en: "Cow", kn: "ಹಸು", also: ["ಆಕಳು"] }, { en: "Ox", kn: "ಎತ್ತು" }, { en: "Buffalo", kn: "ಎಮ್ಮೆ" }, { en: "Goat", kn: "ಮೇಕೆ", also: ["ಆಡು"] },
        { en: "Sheep", kn: "ಕುರಿ" }, { en: "Horse", kn: "ಕುದುರೆ" }, { en: "Donkey", kn: "ಕತ್ತೆ" }, { en: "Pig", kn: "ಹಂದಿ" }, { en: "Camel", kn: "ಒಂಟೆ" },
      ],
    },
    {
      title: "In the wild",
      words: [
        { en: "Elephant", kn: "ಆನೆ" }, { en: "Tiger", kn: "ಹುಲಿ" }, { en: "Lion", kn: "ಸಿಂಹ" }, { en: "Leopard", kn: "ಚಿರತೆ" }, { en: "Bear", kn: "ಕರಡಿ" }, { en: "Wolf", kn: "ತೋಳ" }, { en: "Fox, jackal", kn: "ನರಿ" },
        { en: "Deer", kn: "ಜಿಂಕೆ" }, { en: "Monkey", kn: "ಕೋತಿ", also: ["ಮಂಗ"] }, { en: "Rhinoceros", kn: "ಖಡ್ಗಮೃಗ", also: ["ಘೇಂಡಾಮೃಗ"] }, { en: "Giraffe", kn: "ಜಿರಾಫೆ" },
      ],
    },
    {
      title: "Small animals, snakes and frogs",
      words: [
        { en: "Rabbit, hare", kn: "ಮೊಲ" }, { en: "Squirrel", kn: "ಅಳಿಲು" }, { en: "Mouse, rat", kn: "ಇಲಿ" }, { en: "Mongoose", kn: "ಮುಂಗುಸಿ" }, { en: "Porcupine", kn: "ಮುಳ್ಳುಹಂದಿ" }, { en: "Bat", kn: "ಬಾವಲಿ" },
        { en: "Snake", kn: "ಹಾವು" }, { en: "Crocodile", kn: "ಮೊಸಳೆ" }, { en: "Turtle, tortoise", kn: "ಆಮೆ" }, { en: "Frog", kn: "ಕಪ್ಪೆ" },
      ],
    },
    {
      title: "Birds and fish",
      words: [
        { en: "Bird", kn: "ಹಕ್ಕಿ", also: ["ಪಕ್ಷಿ"] }, { en: "Peacock", kn: "ನವಿಲು" }, { en: "Parrot", kn: "ಗಿಳಿ" }, { en: "Crow", kn: "ಕಾಗೆ" }, { en: "Hen", kn: "ಕೋಳಿ" }, { en: "Fish", kn: "ಮೀನು" },
      ],
    },
  ],
};

const ALAR = '<a href="https://alar.ink">Alar</a>, the Kannada to English dictionary by V. Krishna';
const WIKIPEDIA = '<a href="https://kn.wikipedia.org">Kannada Wikipedia</a>';
const CLDR = '<a href="https://cldr.unicode.org">Unicode CLDR</a>, the language data phones and computers use';

/** Where each list's words are printed; trusted HTML. */
export const WORD_SOURCES: Record<Topic, string> = {
  months: `January to December are from ${CLDR}. The Hindu months are from ${ALAR}.`,
  days: `The days are from ${CLDR}, and all the words are in ${ALAR}.`,
  fruits: `The words are from ${ALAR}, and from article titles in ${WIKIPEDIA}.`,
  vegetables: `The words are from ${ALAR}, and from article titles in ${WIKIPEDIA}.`,
  colors: `The words are from ${ALAR}, and from article titles in ${WIKIPEDIA}.`,
  animals: `The words are from ${ALAR}, and from article titles in ${WIKIPEDIA}.`,
};
