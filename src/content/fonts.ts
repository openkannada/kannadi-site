// The Kannada fonts on /fonts/: the ones we host for download, and the ones we link to.

export type FontStyle = "sans" | "serif" | "handwriting" | "display";

/** Shaping results from fontqa: failing strings out of the 2,146 it shapes, by kind. */
export interface Shaping {
  /** Strings with any failure. */
  failing: number;
  /** Clusters that do not stack, among modern letters. */
  noStack: number;
  /** Clusters with ಱ or ೞ that do not stack. */
  noStackOld: number;
  /** Strings whose marks overlap another glyph, for a reader to check. */
  collisions: number;
  /** Strings that draw a letter or sign the font lacks. */
  missingStrings: number;
}

export interface Font {
  slug: string;
  name: string;
  style: FontStyle;
  /** Who made it, in a few words, for the title and the card. */
  by: string;
  /** Who designed it, as the font or its repository says. */
  designers: string;
  /** 1 or 2 sentences for the card and the font's page; trusted HTML. */
  about: string;
  version: string;
  /** The weights it has, from 100 to 900; a variable font lists its range's ends. */
  weights: number[];
  variable: boolean;
  italic: boolean;
  /** Whether it draws Latin letters too. */
  latin: boolean;
  /** A Reserved Font Name: a modified copy must not use it, so the preview is the designer's own file. */
  reservedName?: string;
  /** Where the font is made. */
  source: string;
  /** The zip on this site, or our own release on GitHub. */
  zip: string;
  /** The font files in the zip, beside its license. */
  files: string[];
  /** The preview's woff2 files under /fonts/preview/: 400, and 700 where a separate bold file exists. */
  preview: { 400: string; 700?: string };
  /** Letters it has no glyph for, as code points. */
  missing: string[];
  shaping: Shaping;
  ours?: true;
}

/** A Kannada font we cannot host: its license does not allow it, or it comes with a system. */
export interface LinkedFont {
  name: string;
  encoding: "unicode" | "legacy";
  where: string;
  /** Trusted HTML. */
  about: string;
  href: string;
  linkText: string;
  /** Its own page on this site. */
  page?: string;
}

export const SHAPING_CASES = 2146;
export const FONTQA = "https://github.com/openkannada/kannadi/tree/main/tools/fontqa";
export const FONTQA_DATA = "https://github.com/openkannada/kannadi/blob/main/tools/fontqa/results/DATACARD.md";

const NEHA = "https://github.com/openkannada/neha-fonts/releases/download/v1.000";
const GOOGLE_FONTS = "https://github.com/google/fonts/tree/cc39c4c2c304bc368c9b7c311ea2bcc6013299fe/ofl";
const pass = (failing: number, collisions: number, missingStrings: number, noStackOld = 0, noStack = 0): Shaping => ({ failing, noStack, noStackOld, collisions, missingStrings });

export const FONTS: Font[] = [
  {
    slug: "neha-sans",
    name: "Neha Sans",
    by: "Open Kannada",
    style: "sans",
    designers: "Open Kannada, from Noto Sans Kannada by Jelle Bosma and the Monotype Design Team",
    about: "Our sans serif, built from Noto Sans Kannada with a fix for <span lang=\"kn\">ರೃ</span> and the archaic shrii, U+0CDC. The Kannada on this site is set in it.",
    version: "1.000",
    weights: [100, 900],
    variable: true,
    italic: false,
    latin: false,
    source: "https://github.com/openkannada/neha-fonts",
    zip: `${NEHA}/NehaSans-1.000.zip`,
    files: ["NehaSans[wdth,wght].ttf", "36 static .ttf files: 9 weights in 4 widths"],
    preview: { 400: "" },
    missing: [],
    shaping: pass(2, 2, 0),
    ours: true,
  },
  {
    slug: "neha-serif",
    name: "Neha Serif",
    by: "Open Kannada",
    style: "serif",
    designers: "Open Kannada, from Noto Serif Kannada by Universal Thirst, Indian Type Foundry and the Monotype Design Team",
    about: "Our serif, built from Noto Serif Kannada with the same fixes as Neha Sans. It passes every shaping test we run.",
    version: "1.000",
    weights: [100, 900],
    variable: true,
    italic: false,
    latin: false,
    source: "https://github.com/openkannada/neha-fonts",
    zip: `${NEHA}/NehaSerif-1.000.zip`,
    files: ["NehaSerif[wght].ttf", "9 static .ttf files, Thin to Black"],
    preview: { 400: "" },
    missing: [],
    shaping: pass(0, 0, 0),
    ours: true,
  },
  {
    slug: "noto-sans-kannada",
    name: "Noto Sans Kannada",
    by: "Google",
    style: "sans",
    designers: "Jelle Bosma and the Monotype Design Team, for Google",
    about: "Google's Kannada sans serif in the Noto family, and the Kannada font on Android phones. It has 9 weights and narrower widths.",
    version: "2.006",
    weights: [100, 900],
    variable: true,
    italic: false,
    latin: true,
    source: `${GOOGLE_FONTS}/notosanskannada`,
    zip: "/fonts/download/noto-sans-kannada.zip",
    files: ["NotoSansKannada[wdth,wght].ttf", "NotoSansKannada-Regular.ttf", "NotoSansKannada-Bold.ttf"],
    preview: { 400: "noto-sans-kannada.woff2" },
    missing: ["U+0CDC"],
    shaping: pass(4, 2, 2),
  },
  {
    slug: "noto-serif-kannada",
    name: "Noto Serif Kannada",
    by: "Google",
    style: "serif",
    designers: "Universal Thirst, Indian Type Foundry and the Monotype Design Team, for Google",
    about: "Google's Kannada serif in the Noto family, in 9 weights, for books, documents and long reading.",
    version: "2.005",
    weights: [100, 900],
    variable: true,
    italic: false,
    latin: true,
    source: `${GOOGLE_FONTS}/notoserifkannada`,
    zip: "/fonts/download/noto-serif-kannada.zip",
    files: ["NotoSerifKannada[wght].ttf", "NotoSerifKannada-Regular.ttf", "NotoSerifKannada-Bold.ttf"],
    preview: { 400: "noto-serif-kannada.woff2" },
    missing: ["U+0CDC"],
    shaping: pass(2, 0, 2),
  },
  {
    slug: "anek-kannada",
    name: "Anek Kannada",
    by: "Ek Type",
    style: "sans",
    designers: "Vaishnavi Murthy and Maithili Shingre (Kannada) and Yesha Goshar (Latin), at Ek Type",
    about: "A sans serif from Ek Type in 8 weights, with widths from narrow to wide in the same file.",
    version: "1.003",
    weights: [100, 800],
    variable: true,
    italic: false,
    latin: true,
    source: `${GOOGLE_FONTS}/anekkannada`,
    zip: "/fonts/download/anek-kannada.zip",
    files: ["AnekKannada[wdth,wght].ttf", "AnekKannada-Regular.ttf", "AnekKannada-Bold.ttf"],
    preview: { 400: "anek-kannada.woff2" },
    missing: ["U+0CDC", "U+0CDD", "U+0CF3"],
    shaping: pass(4, 0, 4),
  },
  {
    slug: "hind-mysuru",
    name: "Hind Mysuru",
    by: "Indian Type Foundry",
    style: "sans",
    designers: "Manushi Parikh and Hitesh Malaviya, at Indian Type Foundry",
    about: "The Kannada member of Indian Type Foundry's Hind family: a plain sans serif for screens and documents, in 5 weights.",
    version: "0.703",
    weights: [300, 400, 500, 600, 700],
    variable: false,
    italic: false,
    latin: true,
    source: `${GOOGLE_FONTS}/hindmysuru`,
    zip: "/fonts/download/hind-mysuru.zip",
    files: ["HindMysuru-Light.ttf", "HindMysuru-Regular.ttf", "HindMysuru-Medium.ttf", "HindMysuru-SemiBold.ttf", "HindMysuru-Bold.ttf"],
    preview: { 400: "hind-mysuru.woff2", 700: "hind-mysuru-700.woff2" },
    missing: ["U+0C80", "U+0C84", "U+0CBD", "U+0CDC", "U+0CDD", "U+0CF1", "U+0CF2", "U+0CF3"],
    shaping: pass(9, 2, 7),
  },
  {
    slug: "kolar",
    name: "Kolar",
    by: "Indian Type Foundry",
    style: "sans",
    designers: "Ramakrishna Saiteja (Kannada) and Shiva Nallaperumal (Latin), at Indian Type Foundry",
    about: "A sans serif from Indian Type Foundry in 6 weights, from Light to ExtraBold.",
    version: "1.001",
    weights: [300, 400, 500, 600, 700, 800],
    variable: false,
    italic: false,
    latin: true,
    source: "https://github.com/itfoundry/kolar",
    zip: "/fonts/download/kolar.zip",
    files: ["Kolar-Light.ttf", "Kolar-Regular.ttf", "Kolar-Medium.ttf", "Kolar-SemiBold.ttf", "Kolar-Bold.ttf", "Kolar-ExtraBold.ttf"],
    preview: { 400: "kolar.woff2", 700: "kolar-700.woff2" },
    missing: ["U+0C80", "U+0C84", "U+0CDC", "U+0CDD", "U+0CF1", "U+0CF2", "U+0CF3"],
    shaping: pass(30, 24, 6),
  },
  {
    slug: "hubballi",
    name: "Hubballi",
    by: "Erin McLaughlin",
    style: "sans",
    designers: "Erin McLaughlin",
    about: "A sans serif for Kannada and Latin by Erin McLaughlin, in 1 weight.",
    version: "1.000",
    weights: [400],
    variable: false,
    italic: false,
    latin: true,
    source: `${GOOGLE_FONTS}/hubballi`,
    zip: "/fonts/download/hubballi.zip",
    files: ["Hubballi-Regular.ttf"],
    preview: { 400: "hubballi.woff2" },
    missing: ["U+0C80", "U+0C84", "U+0CDC", "U+0CDD", "U+0CF3"],
    shaping: pass(7, 3, 4),
  },
  {
    slug: "tiro-kannada",
    name: "Tiro Kannada",
    by: "Tiro Typeworks",
    style: "serif",
    designers: "John Hudson and Fiona Ross, at Tiro Typeworks",
    about: "A serif for books and long reading from Tiro Typeworks, with an italic.",
    version: "1.52",
    weights: [400],
    variable: false,
    italic: true,
    latin: true,
    source: `${GOOGLE_FONTS}/tirokannada`,
    zip: "/fonts/download/tiro-kannada.zip",
    files: ["TiroKannada-Regular.ttf", "TiroKannada-Italic.ttf"],
    preview: { 400: "tiro-kannada.woff2" },
    missing: ["U+0CDC", "U+0CF3"],
    shaping: pass(3, 0, 3),
  },
  {
    slug: "benne",
    name: "Benne",
    by: "John Harrington",
    style: "serif",
    designers: "John Harrington",
    about: "A serif text face by John Harrington, in 1 weight.",
    version: "1.001",
    weights: [400],
    variable: false,
    italic: false,
    latin: true,
    source: `${GOOGLE_FONTS}/benne`,
    zip: "/fonts/download/benne.zip",
    files: ["Benne-Regular.ttf"],
    preview: { 400: "benne.woff2" },
    missing: ["U+0C80", "U+0C84", "U+0CDC", "U+0CDD", "U+0CF3"],
    shaping: pass(5, 1, 4),
  },
  {
    slug: "badami",
    name: "Badami",
    by: "NLCI",
    style: "serif",
    designers: "NLCI, with Latin from Gentium by SIL International",
    about: "A serif from NLCI with bold and italic styles, and Gentium for its Latin letters.",
    version: "0.603",
    weights: [400, 700],
    variable: false,
    italic: true,
    latin: true,
    reservedName: "Badami",
    source: "https://github.com/nlci/knda-font-badami",
    zip: "/fonts/download/badami.zip",
    files: ["Badami-Regular.ttf", "Badami-Italic.ttf", "Badami-Bold.ttf", "Badami-BoldItalic.ttf"],
    preview: { 400: "badami.woff2", 700: "badami-700.woff2" },
    missing: ["U+0CDC"],
    shaping: pass(4, 2, 2),
  },
  {
    slug: "baloo-tamma-2",
    name: "Baloo Tamma 2",
    by: "Ek Type",
    style: "display",
    designers: "Divya Kowshik and Shuchita Grover, at Ek Type",
    about: "A rounded font from Ek Type in 5 weights, for headings, posters and invitations.",
    version: "1.700",
    weights: [400, 800],
    variable: true,
    italic: false,
    latin: true,
    source: `${GOOGLE_FONTS}/balootamma2`,
    zip: "/fonts/download/baloo-tamma-2.zip",
    files: ["BalooTamma2[wght].ttf", "BalooTamma2-Regular.ttf", "BalooTamma2-Bold.ttf"],
    preview: { 400: "baloo-tamma-2.woff2" },
    missing: ["U+0C80", "U+0C84", "U+0CDC", "U+0CDD", "U+0CF3"],
    shaping: pass(4, 0, 4),
  },
  {
    slug: "padyakke-expanded-one",
    name: "Padyakke Expanded One",
    by: "James Puckett",
    style: "display",
    designers: "James Puckett, at Dunwich Type Founders",
    about: "A wide serif for headings and titles by James Puckett, in 1 weight.",
    version: "1.500",
    weights: [400],
    variable: false,
    italic: false,
    latin: true,
    source: `${GOOGLE_FONTS}/padyakkeexpandedone`,
    zip: "/fonts/download/padyakke-expanded-one.zip",
    files: ["PadyakkeExpandedOne-Regular.ttf"],
    preview: { 400: "padyakke-expanded-one.woff2" },
    missing: ["U+0C80", "U+0C84", "U+0CDC", "U+0CDD", "U+0CF3"],
    shaping: pass(6, 2, 4),
  },
  {
    slug: "akaya-kanadaka",
    name: "Akaya Kanadaka",
    by: "Vaishnavi Murthy and Juan Luis Blanco",
    style: "display",
    designers: "Vaishnavi Murthy and Juan Luis Blanco",
    about: "A playful display font for headings and posters. It lacks the vocalic signs <span lang=\"kn\">ೄ ೢ ೣ</span>, and clusters with <span lang=\"kn\">ಱ</span> and <span lang=\"kn\">ೞ</span> do not stack.",
    version: "1.002",
    weights: [400],
    variable: false,
    italic: false,
    latin: true,
    source: `${GOOGLE_FONTS}/akayakanadaka`,
    zip: "/fonts/download/akaya-kanadaka.zip",
    files: ["AkayaKanadaka-Regular.ttf"],
    preview: { 400: "akaya-kanadaka.woff2" },
    missing: ["U+0C80", "U+0C81", "U+0C84", "U+0CC4", "U+0CDC", "U+0CDD", "U+0CE1", "U+0CE2", "U+0CE3", "U+0CF1", "U+0CF2", "U+0CF3"],
    shaping: pass(196, 8, 118, 70),
  },
  {
    slug: "gari",
    name: "Gari",
    by: "Open Kannada",
    style: "handwriting",
    designers: "Open Kannada, from Navilu by Aravinda VK and the Indian Institute of Science, Bangalore",
    about: "Our handwriting-style font, built on Navilu by Aravinda VK. Clusters stack in browsers and on phones, and it adds U+0CDC, <span lang=\"kn\">ೝ</span> and <span lang=\"kn\">ೳ</span>.",
    version: "1.300",
    weights: [400],
    variable: false,
    italic: false,
    latin: false,
    source: "https://github.com/openkannada/gari-font",
    zip: "https://github.com/openkannada/gari-font/releases/download/v1.300/Gari-1.300.zip",
    files: ["Gari-Regular.ttf"],
    preview: { 400: "" },
    missing: ["U+0C80", "U+0C81", "U+0C84", "U+0CBC", "U+0CBD", "U+0CE2", "U+0CE3", "U+0CF1", "U+0CF2"],
    shaping: pass(122, 8, 79, 35),
    ours: true,
  },
  {
    slug: "nanni",
    name: "Nanni",
    by: "Sunil Jayaprakash",
    style: "handwriting",
    designers: "The Nanni Project Authors, led by Sunil Jayaprakash",
    about: "A handwriting font with every Kannada letter in Unicode, including <span lang=\"kn\">ೝ</span>, <span lang=\"kn\">ೳ</span> and U+0CDC, plus the Vedic signs.",
    version: "1.004",
    weights: [400],
    variable: false,
    italic: false,
    latin: true,
    reservedName: "Nanni",
    source: "https://github.com/suniljayaprakash/nanni-indic-font",
    zip: "/fonts/download/nanni.zip",
    files: ["Nanni-Regular.ttf"],
    preview: { 400: "nanni.ttf" },
    missing: [],
    shaping: pass(5, 5, 0),
  },
  {
    slug: "karnata-gtn",
    name: "Karnata GTN",
    by: "Sanchaya",
    style: "handwriting",
    designers: "Arun C Kallappanavar, for Sanchaya",
    about: "Based on the handwriting of G. T. Narayan Rao, from Regular to Black. Clusters with <span lang=\"kn\">ಱ</span> and <span lang=\"kn\">ೞ</span> do not stack.",
    version: "1.6",
    weights: [400, 900],
    variable: true,
    italic: false,
    latin: true,
    source: "https://github.com/sanchaya/karnata-gtn-typeface",
    zip: "/fonts/download/karnata-gtn.zip",
    files: ["KarnataGTN[wght].ttf", "KarnataGTN-Regular.ttf", "KarnataGTN-Bold.ttf"],
    preview: { 400: "karnata-gtn.woff2" },
    missing: ["U+0CDC"],
    shaping: pass(72, 0, 2, 70),
  },
  {
    slug: "navilu",
    name: "Navilu",
    by: "Aravinda VK",
    style: "handwriting",
    designers: "Aravinda VK, from work by the Indian Institute of Science, Bangalore",
    about: "A handwriting-style font by Aravinda VK. It shapes Kannada the old way, and Gari is its update for browsers and phones.",
    version: "1.2",
    weights: [400],
    variable: false,
    italic: false,
    latin: false,
    source: "https://github.com/aravindavk/Navilu",
    zip: "/fonts/download/navilu.zip",
    files: ["Navilu.ttf"],
    preview: { 400: "navilu.woff2" },
    missing: ["U+0C80", "U+0C81", "U+0C84", "U+0CBC", "U+0CBD", "U+0CDC", "U+0CDD", "U+0CE2", "U+0CE3", "U+0CF1", "U+0CF2", "U+0CF3"],
    shaping: pass(125, 7, 83, 35),
  },
];

/** KaGaPa's download of every Nudi font, Unicode and legacy. */
export const NUDI_ZIP = "http://www.kagapa.in/downloads/Nudi%20files/Fonts.zip";

export const LINKED_FONTS: LinkedFont[] = [
  {
    name: "Nudi Unicode fonts",
    encoding: "unicode",
    where: "Kannada Ganaka Parishat",
    about: "The Unicode fonts that come with Nudi 6.0, such as Nudi Uni 01 e. KaGaPa gives them away free and states no license, so we link to KaGaPa.",
    href: NUDI_ZIP,
    linkText: "Download from kagapa.in",
    page: "fonts/nudi",
  },
  {
    name: "Nudi legacy fonts",
    encoding: "legacy",
    where: "Kannada Ganaka Parishat",
    about: "Nudi 01 e and the other fonts of Nudi 4 and 5, in the same download. They draw Kannada over Latin codes, so the text reads right only in these fonts.",
    href: NUDI_ZIP,
    linkText: "Download from kagapa.in",
    page: "fonts/nudi",
  },
  {
    name: "Baraha fonts",
    encoding: "legacy",
    where: "Baraha",
    about: "BRH Kannada and the other Baraha ANSI fonts, installed with Baraha. Like Nudi 01 e, they draw Kannada over Latin codes.",
    href: "https://baraha.com",
    linkText: "Get Baraha from baraha.com",
  },
  {
    name: "Nirmala UI and Tunga",
    encoding: "unicode",
    where: "Windows",
    about: "Both come with Windows, so Word and every Windows app can show Kannada without a download.",
    href: "https://learn.microsoft.com/typography/font-list/nirmala-ui",
    linkText: "About Nirmala UI",
  },
  {
    name: "Kannada Sangam MN and Kannada MN",
    encoding: "unicode",
    where: "Mac, iPhone and iPad",
    about: "Apple's Kannada fonts, built into every Mac, iPhone and iPad.",
    href: "https://developer.apple.com/fonts/system-fonts/",
    linkText: "Apple's font list",
  },
];

export const STYLE_NAMES: Record<FontStyle, string> = {
  sans: "Sans serif",
  serif: "Serif",
  handwriting: "Handwriting",
  display: "Display",
};

/** How many tests the font passes, out of 2,146. */
/** Whether a font has a bold: a variable range that reaches 700, or a 700 file. */
export const hasBold = (f: Font) => (f.variable ? f.weights.at(-1)! >= 700 : f.weights.includes(700));

export const passes = (f: Font) => SHAPING_CASES - f.shaping.failing;

/** "9 weights", "1 weight", "weights 100 to 900". */
export function weightText(f: Font): string {
  if (f.variable) return `weights ${f.weights[0]} to ${f.weights.at(-1)}`;
  return f.weights.length === 1 ? "1 weight" : `${f.weights.length} weights`;
}

/** The names of the letters a font lacks, for its page. */
export const LETTER_NAMES: Record<string, string> = {
  "U+0C80": "the spacing candrabindu <span lang=\"kn\">ಀ</span>",
  "U+0C81": "the candrabindu <span lang=\"kn\">ಁ</span>",
  "U+0C84": "the siddham sign <span lang=\"kn\">಄</span>",
  "U+0CBC": "the nukta <span lang=\"kn\">಼</span>",
  "U+0CBD": "the avagraha <span lang=\"kn\">ಽ</span>",
  "U+0CC4": "the vocalic RR sign <span lang=\"kn\">ೄ</span>",
  "U+0CDC": "the archaic shrii, U+0CDC",
  "U+0CDD": "the nakaara pollu <span lang=\"kn\">ೝ</span>",
  "U+0CE1": "the vocalic LL <span lang=\"kn\">ೡ</span>",
  "U+0CE2": "the vocalic L sign <span lang=\"kn\">ೢ</span>",
  "U+0CE3": "the vocalic LL sign <span lang=\"kn\">ೣ</span>",
  "U+0CF1": "the jihvamuliya <span lang=\"kn\">ೱ</span>",
  "U+0CF2": "the upadhmaniya <span lang=\"kn\">ೲ</span>",
  "U+0CF3": "the combining anusvara <span lang=\"kn\">ೳ</span>",
};

/** The text each preview starts with: Article 1 of the Universal Declaration of Human Rights, as googlefonts/lang gives it. */
export const SAMPLE = "ಎಲ್ಲಾ ಮಾನವರೂ ಸ್ವತಂತ್ರರಾಗಿಯೇ ಜನಿಸಿದ್ದಾರೆ. ಹಾಗೂ ಘನತೆ ಮತ್ತು ಹಕ್ಕುಗಳಲ್ಲಿ ಸಮಾನರಾಗಿದ್ದಾರೆ.";

/** Clusters that show whether a font stacks letters and places signs well. */
export const CLUSTERS = "ಶ್ರೀ ಕೃಷ್ಣ ಸ್ತ್ರೀ ಕ್ಷೇತ್ರ ಅರ್ಥ ಪೃಥ್ವಿ ಸಂಸ್ಕೃತಿ ವಿದ್ಯಾರ್ಥಿ";

/** How to install a downloaded font on each system; trusted HTML. */
export const INSTALL: { system: string; steps: string }[] = [
  {
    system: "Windows",
    steps: "Open the zip and choose <b>Extract all</b>. Double-click each .ttf file and choose <b>Install</b>. Restart Word or any app that was open.",
  },
  {
    system: "Mac",
    steps: "Double-click the zip to unpack it. Double-click each .ttf file and choose <b>Install</b> in Font Book. Restart any app that was open.",
  },
  {
    system: "Android",
    steps: "Android already shows Kannada in every app, and has no setting to add a font for the whole phone. Apps that take fonts, such as poster and photo editors, add a .ttf from their font menu: unzip the download in the Files app first.",
  },
  {
    system: "iPhone and iPad",
    steps: "iPhone and iPad already show Kannada in every app. To use another font in Pages, Keynote or Word, add it with a font app such as iFont: open the .ttf in it, install the profile it makes, then allow it in <b>Settings</b>, <b>General</b>, <b>VPN &amp; Device Management</b>.",
  },
];
