// Copy for every page. Strings are trusted HTML written here; FAQ answers are
// also published as plain text in the FAQPage JSON-LD.

import type { TypingMode } from "../editor/text.ts";
import type { Lang } from "../i18n/core.ts";
import type { IllustrationName } from "../lib/illustrations.ts";
import type { PageChart } from "./charts.ts";
import { TAGLINE } from "./story.ts";
import { SPELLER_CREDITS } from "./credits.ts";
import type { LessonTopic } from "./grammar.ts";
import type { Topic } from "./words.ts";
import { CONSONANTS, SIGNS, VOWELS, YOGAVAHAS } from "./letters.ts";
import { FONTQA, FONTQA_DATA, FONTS, LETTER_NAMES, NUDI_ZIP, SHAPING_CASES, STYLE_NAMES, weightText, type Font } from "./fonts.ts";

export interface Faq {
  q: string;
  a: string;
}

interface PageBase {
  /** URL path without slashes; "" is the home page. */
  slug: string;
  /** The language the page is written in; English when unset. */
  lang?: "en" | "kn";
  /** The slug of the same page in the other language, once it exists. Both pages must name each other. */
  twin?: string;
  /** Copy that waits for a native reader; the page is left out of the build until the mark is removed. */
  needsReview?: true;
  /** A page built and checked in CI but kept off the site until it is approved for publishing. */
  held?: true;
  /** Short name for navigation and breadcrumbs. */
  name: string;
  /** The slug of the page this one sits under in the breadcrumb trail. */
  parent?: string;
  title: string;
  description: string;
  h1: string;
  /** The answer-first definition under the heading. */
  intro: string;
  faq: Faq[];
  /** The Open Graph card: legacy or Latin text on the left, Kannada on the right. */
  og: { from: string; to: string };
  /** Search terms this page answers, with monthly searches in India (DataForSEO, November 2026). */
  keywords: string;
}

/** The 2 boxes a converter page opens with: what is typed or pasted on the left, the result on the right. */
export interface ConverterBoxes {
  direction: "to-unicode" | "to-nudi";
  /** The labels of the input and output boxes. */
  from: string;
  to: string;
  /** The text the input box opens with, and what it converts to; a test converts the one into the other. */
  sample: string;
  result: string;
  /** The page that converts the other way. */
  reverse?: string;
  /** The page converts both ways: the arrow switches its direction in place. */
  swap?: true;
  /** Other names people search for this converter by, for the structured data. */
  aka: string[];
  /** A result from our own published test on real documents, in plain text, and where its method is written up. */
  measured: { text: string; method: string };
}

interface ToolBase extends PageBase {
  kind: "tool";
  howTitle: string;
  steps: string[];
  chart?: "letters" | "words";
}

/** A page built around the editor, or a converter page built around its 2 boxes, which link to the editor. */
export type ToolPage = ToolBase &
  (
    | {
        /** The line inside the empty editor; trusted HTML. */
        welcome: string;
        mode: TypingMode;
        converter?: never;
      }
    | { converter: ConverterBoxes; welcome?: never; mode?: never }
  );

/** A page built around a typing widget of its own instead of the editor. */
export interface PracticePage extends PageBase {
  kind: "practice";
  widget: "keyboard" | "typing-test";
  howTitle: string;
  steps: string[];
  /** What the widget does, for the structured data. */
  features: string[];
  /** The rules of the exam the widget practices for, with their source. */
  exam?: { title: string; paragraphs: string[]; source: string };
}

/** A page to read and look things up in, with no editor. */
export interface ReferencePage extends PageBase {
  kind: "reference";
  table: "alphabet" | "kagunita" | "ottakshara" | "numbers" | Topic | LessonTopic;
  /** The 4 characters in the illustration, when the page is not about vowel signs. */
  tiles?: string[];
  chart?: PageChart;
}

/** A guide in pictures, whose words are in whatsapp.ts. */
export interface GuidePage extends PageBase {
  kind: "guide";
}

/** A page about Open Kannada itself, with no editor or chart. */
export interface InfoPage extends PageBase {
  kind: "info";
  body: "about" | "press" | "brand" | "contribute" | "privacy";
}

/** The Open Kannada home page: the tagline, the story in short, the paste box and every tool. */
export interface HomePage extends PageBase {
  kind: "home";
}

/** A measured figure shown large, with what it measures. */
export interface Stat {
  value: string;
  label: string;
}

/** A ratio with its 95% interval, for each thing measured. */
export interface RatioTable {
  rows: { name: string; ratio: number; low: number; high: number }[];
}

/** A typeface's class in ProjectPage.astro, which sets the sample in that face. */
export type Face = "neha-sans" | "neha-serif" | "gari";

/** The same Kannada text set in each font, shown before the section's paragraphs. */
export interface Specimen {
  text: string;
  clusters: string;
  faces: { name: string; face: Face }[];
}

/** A released font: its release page, its zip and its source, for the downloads and the structured data. */
export interface FontRelease {
  name: string;
  version: string;
  page: string;
  zip: string;
  source: string;
}

/** Options side by side: a heading row, then 1 row per option, named in the first cell. */
export interface Comparison {
  head: string[];
  rows: string[][];
  /** The column of our own work, set in the action color. */
  ours?: number;
}

/** 1 part of a project page; its heading comes from the site strings, so every project page reads alike. */
export interface ProjectSection {
  id: "what" | "specimen" | "based" | "fixed" | "result" | "method" | "limits" | "next" | "sources" | "downloads" | "license";
  paragraphs?: string[];
  items?: string[];
  stats?: Stat[];
  table?: RatioTable;
  specimen?: Specimen;
  compare?: Comparison;
}

/** A project of Open Kannada beyond the editor: what it does, what it measured, where to get it, its license. */
export interface ProjectPage extends PageBase {
  kind: "project";
  art: IllustrationName;
  /** The schema.org type of what the page is about. */
  schema: "Dataset" | "CreativeWork";
  /** License URLs for the structured data. */
  licenses: string[];
  sections: ProjectSection[];
  /** What a visitor can download now, as parts of the work in the structured data. */
  releases?: FontRelease[];
}

/** The fonts catalog: every font we host, with a preview of the visitor's text, a filter and downloads. */
export interface FontsPage extends PageBase {
  kind: "fonts";
}

/** 1 font: a preview, its shaping results, license, download and install steps. A font we only link to has paragraphs in place of a download. */
export interface FontPage extends PageBase {
  kind: "font";
  /** A slug in FONTS, or "nudi" for the fonts we link to on KaGaPa. */
  font: string;
  /** What the page says about a font we link to; trusted HTML. */
  body?: string[];
}

/** The Kannada readiness scorecard: 1 quarter's task scores from data/scorecard/. */
export interface ScorecardPage extends PageBase {
  kind: "scorecard";
  quarter: string;
}

export type Page = ToolPage | PracticePage | ReferencePage | GuidePage | InfoPage | HomePage | ProjectPage | ScorecardPage | FontsPage | FontPage;

const PRIVATE: Faq = {
  q: "Is my text uploaded anywhere?",
  a: "No. The converter is compiled to WebAssembly and runs on your device, so your files stay with you. There are no cookies and no analytics. Your last document is kept in this browser so it is still here when you come back.",
};
const CHECKED: Faq = {
  q: "How do I know the conversion is right?",
  a: "Every glyph the converter has no Kannada letter for is marked in the text, and so is every sign that cannot form a Kannada syllable. Select a mark to see what it is and pick a fix.",
};
/** PRIVATE for a converter page, which keeps nothing in the browser. */
const PRIVATE_BOXES: Faq = {
  q: PRIVATE.q,
  a: "No. The converter is compiled to WebAssembly and runs on your device, so your text and files stay with you. There are no cookies and no analytics.",
};
const CHECKED_BOXES: Faq = {
  q: CHECKED.q,
  a: "Every glyph the converter has no Kannada letter for is marked in rose in the result. Choose <b>Open in the editor</b> to see what each mark is and pick a fix; the editor also marks signs that cannot form a Kannada syllable. Plain text converts as Nudi throughout, English too, so the page says when it sees an English word longer than 3 letters or written in capitals; paste from Word or upload the Word file to keep English as it is.",
};
const BACK_TO_NUDI_BOXES: Faq = {
  q: "Can it convert Unicode back to Nudi?",
  a: 'Yes, with the <a href="/unicode-to-nudi/">Unicode to Nudi converter</a>. Set the result in a Nudi or BRH font.',
};
const BACK_TO_NUDI: Faq = {
  q: "Can it convert Unicode back to Nudi?",
  a: 'Yes. Choose <b>Save</b>, then <b>Nudi text</b> for a file or <b>Copy as Nudi</b> for Word, and set the result in a Nudi or BRH font. See the <a href="/unicode-to-nudi/">Unicode to Nudi converter</a>.',
};
const MANY_FILES: Faq = {
  q: "Can I convert many files at once?",
  a: `Yes, with <a href="https://github.com/openkannada/kannadi">kannadi</a>, the free command-line tool this editor is built on. <code>kannadi to-unicode old-orders/ --out converted/</code> converts every .txt, web page and Word .docx file in a folder and its subfolders, and saves the text of each PDF, Word 97-2003 .doc and RTF file as a .txt file. Nudi and Baraha text is found in all of them. Akruti text is found by its font in web pages, Word files and PDFs; for Akruti text files, add <code>--layout akruti</code>. Anything that did not convert is listed in a report next to the converted file. On macOS or Linux, install it with <code>curl --proto '=https' --tlsv1.2 -LsSf https://github.com/openkannada/kannadi/releases/latest/download/kannadi-cli-installer.sh | sh</code> or with Homebrew: <code>brew install openkannada/tap/kannadi</code>. On Windows, run <code>powershell -ExecutionPolicy Bypass -c "irm https://github.com/openkannada/kannadi/releases/latest/download/kannadi-cli-installer.ps1 | iex"</code>. With Rust 1.89 or later, <code>cargo install --locked --git https://github.com/openkannada/kannadi kannadi-cli</code> builds it from source. Downloads for each system are on the <a href="https://github.com/openkannada/kannadi/releases/latest">latest release</a>.`,
};
const OPEN_SOURCE: Faq = {
  q: "Who made this?",
  a: 'Prasad Subrahmanya, on <a href="https://github.com/openkannada/kannadi">kannadi</a>, his open-source Rust library for Kannada text, released under MIT OR Apache-2.0. The Kannada fonts are <a href="/fonts/">Neha Sans and Neha Serif</a>, with Noto Sans for Latin, all under the SIL Open Font License.',
};

const TYPING_LINK = '<a href="/english-to-kannada-typing/">English to Kannada typing</a>';

/** The credit Alar's ODbL asks for, word for word, on every page and download that uses it. */
export const ALAR_CREDIT = "Contains information from Alar by V. Krishna (<a href=\"https://alar.ink\">https://alar.ink</a>), made available under the Open Database License 1.0.";
const SPELL_REPO = "https://github.com/openkannada/kannada-spell-rs";
const SPELL_OXT = "https://github.com/openkannada/kannada-spell/releases/download/v0.1.0/kannada-spell-kn_IN-0.1.0.oxt";
const SPELLING: Faq = {
  q: "How does spell check work?",
  a: `Kannada words the spell checker does not know get a wavy underline. Select one, or press <kbd>F8</kbd>, to pick from up to 5 spellings, add the word to your dictionary on this device, or ignore it in this document. The checker knows how Kannada words change: <span lang="kn">ಮರಗಳಲ್ಲಿ</span> is right because <span lang="kn">ಮರ</span> takes <span lang="kn">ಗಳಲ್ಲಿ</span>. It runs on your device, so nothing you type is uploaded, and you can turn it off under <b>More tools</b>. The <a href="/spell-check/">spell check page</a> says how it is measured. ${SPELLER_CREDITS.join(" ")}`,
};
const SOON = "Coming soon.";
const SOON_KN = "ಶೀಘ್ರದಲ್ಲೇ ಬರಲಿದೆ.";
const MIT = "https://opensource.org/license/mit";
const APACHE = "https://www.apache.org/licenses/LICENSE-2.0";
const ODBL = "https://opendatacommons.org/licenses/odbl/1-0/";
export const CC_BY = "https://creativecommons.org/licenses/by/4.0/";
const OFL = "https://openfontlicense.org/open-font-license-official-text/";

const NEHA_RELEASE = "https://github.com/openkannada/neha-fonts/releases";
const GARI_RELEASE = "https://github.com/openkannada/gari-font/releases";
export const FONT_RELEASES: FontRelease[] = [
  { name: "Neha Sans", version: "1.000", page: `${NEHA_RELEASE}/tag/v1.000`, zip: `${NEHA_RELEASE}/download/v1.000/NehaSans-1.000.zip`, source: "https://github.com/openkannada/neha-fonts" },
  { name: "Neha Serif", version: "1.000", page: `${NEHA_RELEASE}/tag/v1.000`, zip: `${NEHA_RELEASE}/download/v1.000/NehaSerif-1.000.zip`, source: "https://github.com/openkannada/neha-fonts" },
  { name: "Gari", version: "1.300", page: `${GARI_RELEASE}/tag/v1.300`, zip: `${GARI_RELEASE}/download/v1.300/Gari-1.300.zip`, source: "https://github.com/openkannada/gari-font" },
];
const zipLink = (r: FontRelease) => `<a href="${r.zip}">${r.zip.split("/").pop()}</a>`;
const repoLink = (url: string) => `<a href="${url}">${url.replace("https://github.com/", "")}</a>`;
const [NEHA_SANS, NEHA_SERIF, GARI] = FONT_RELEASES as [FontRelease, FontRelease, FontRelease];

const FONT_SPECIMEN = {
  text: "ಎಲ್ಲಾ ಮಾನವರೂ ಸ್ವತಂತ್ರರಾಗಿಯೇ ಜನಿಸಿದ್ದಾರೆ. ಹಾಗೂ ಘನತೆ ಮತ್ತು ಹಕ್ಕುಗಳಲ್ಲಿ ಸಮಾನರಾಗಿದ್ದಾರೆ. ವಿವೇಕ ಮತ್ತು ಅಂತಃಕರಣಗಳನ್ನು ಪಡೆದವರಾದ್ದರಿಂದ ಅವರು ಪರಸ್ಪರ ಸಹೋದರ ಭಾವದಿಂದ ವರ್ತಿಸಬೇಕು.",
  clusters: "ಶ್ರೀ ಕೃಷ್ಣ ಸ್ತ್ರೀ ಕ್ಷೇತ್ರ ಅರ್ಥ ಪೃಥ್ವಿ ರೃ",
  faces: [
    { name: "Neha Sans", face: "neha-sans" },
    { name: "Neha Serif", face: "neha-serif" },
    { name: "Gari", face: "gari" },
  ],
} satisfies Specimen;
const UDHR_SOURCE = '<a href="https://github.com/googlefonts/lang">googlefonts/lang</a>';

/** The letters a font lacks, in words. */
const lacking = (f: Font) => {
  const names = f.missing.map((c) => LETTER_NAMES[c] ?? c);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]!;
};

/** The page for 1 font we host: its preview, shaping results, license, download and install steps. */
function fontPage(f: Font): FontPage {
  const h1 = /Kannada/.test(f.name) ? f.name : `${f.name} Kannada font`;
  const reserved = f.reservedName ? ` A changed copy must not be called ${f.reservedName}.` : "";
  const faq: Faq[] = [
    {
      q: `Can I use ${f.name} in commercial work?`,
      a: `Yes. ${f.name} is under the SIL Open Font License 1.1, which lets you use it in any work, printed or online, paid or free, and embed it in documents, apps and websites. The one thing it rules out is selling the font files by themselves.${reserved}`,
    },
    {
      q: `Does ${f.name} work in Word?`,
      a: f.variable
        ? `Yes. Install the Regular and Bold .ttf files from the zip, then pick ${f.name} from Word's font list. The variable file, ${f.files[0]}, holds every weight for design apps and websites.`
        : `Yes. Install the .ttf ${f.files.length > 1 ? "files" : "file"} from the zip, then pick ${f.name} from Word's font list.`,
    },
  ];
  if (f.missing.length) {
    faq.push({
      q: `Which letters does ${f.name} lack?`,
      a: `${lacking(f)[0]!.toUpperCase()}${lacking(f).slice(1)}. Text with ${f.missing.length > 1 ? "these" : "this letter"} falls back to another Kannada font on your device.`,
    });
  }
  return {
    slug: `fonts/${f.slug}`,
    parent: "fonts",
    kind: "font",
    font: f.slug,
    name: f.name,
    title: `${h1}: free download and preview`,
    description: `${f.name} is a free ${STYLE_NAMES[f.style].toLowerCase()} Kannada Unicode font by ${f.by}, in ${weightText(f)}. Preview your text in it and download it.`,
    h1,
    intro: `${f.about} Free under the SIL Open Font License.`,
    faq,
    og: { from: f.name, to: "ಕನ್ನಡ" },
    keywords: { "noto-sans-kannada": "noto sans kannada 390", "baloo-tamma-2": "baloo tamma 40" }[f.slug] ?? "",
  };
}

/** Every page, drafts included. */
export const ALL_PAGES: Page[] = [
  {
    slug: "",
    twin: "kn/home",
    kind: "home",
    name: "Home",
    title: "Open Kannada: free Kannada typing, converters and fonts",
    description:
      "Free, open-source Kannada tools: type Kannada in English letters, convert Nudi text to Unicode and Unicode to Nudi, download Kannada fonts and check spelling.",
    h1: TAGLINE.en,
    intro:
      "Open Kannada makes free, open-source tools so that Kannada works properly on computers.",
    faq: [],
    og: { from: "Kannada", to: "ಕನ್ನಡ" },
    keywords: "",
  },
  {
    slug: "editor",
    twin: "kn",
    kind: "tool",
    name: "Editor",
    title: "Kannada editor online: type, convert and save Kannada as Word",
    description:
      "A free online Kannada editor. Type Kannada in English letters, convert Nudi, Baraha and Akruti text to Unicode, and save Word files. Nothing is uploaded.",
    h1: "Kannada editor and converter",
    intro:
      "kannadi is a free online Kannada editor. Type Kannada in English letters, convert text typed in the old Nudi, Baraha and Akruti fonts to Unicode, and save Word, web, text and Nudi files, all in your browser.",
    welcome: "Type here, or paste or drop old Nudi, Baraha and Akruti text to get Unicode.",
    mode: "kannada",
    howTitle: "How to use the Kannada editor",
    steps: [
      "Paste text, open a Word, PDF, text or web page file, or start typing. Text in old Kannada fonts turns into Unicode by itself.",
      "Fix anything marked: select a mark, or press <kbd>F8</kbd>, and pick a fix.",
      "Choose <b>Save</b> for Word, plain text, a web page, or Nudi text for offices that still use Nudi fonts.",
    ],
    faq: [
      {
        q: "Which fonts does it convert?",
        a: "Nudi 1 to 5, Nudi B-Akshara, Baraha ANSI fonts such as BRH Kannada, AkrutiKndPadma, the Shree-Lipi fonts Shree-Kan-0850 and SHREE-KAN7-0850, and Kan-Eng fonts. Other old fonts can't be read yet. Text that already shows as Kannada letters is Unicode and needs no conversion.",
      },
      {
        q: "How do I type Kannada with an English keyboard?",
        a: 'Choose <b>English</b> in the toolbar and type words the way they sound: <kbd>namaskara</kbd> gives <span lang="kn">ನಮಸ್ಕಾರ</span>. Other words that sound alike appear above the word; press <kbd>Tab</kbd> or tap one to pick it. For exact spelling, choose <b>Baraha</b>: <kbd>kannaDa</kbd> gives <span lang="kn">ಕನ್ನಡ</span>. Press <kbd>Esc</kbd> to keep a word in English letters.',
      },
      {
        q: "What do Normalize and Modernize do?",
        a: 'Normalize joins vowel signs typed in 2 parts and removes doubled marks, so text that looks the same also searches the same. Modernize changes the Old Kannada letters <span lang="kn">ೞ ಱ ೝ</span> to <span lang="kn">ಳ ರ ನ್</span>.',
      },
      BACK_TO_NUDI,
      MANY_FILES,
      PRIVATE,
      CHECKED,
      SPELLING,
      OPEN_SOURCE,
    ],
    og: { from: "PÀ£ÀßqÀ", to: "ಕನ್ನಡ" },
    keywords: "kannada converter 40,500; kannada unicode 5,400; kannada unicode converter 720",
  },
  {
    slug: "nudi-to-unicode",
    twin: "kn/nudi-to-unicode",
    kind: "tool",
    name: "Nudi to Unicode",
    title: "Nudi to Unicode converter: Kannada ASCII to Unicode online",
    description:
      "Convert Nudi and Baraha Kannada ASCII to Unicode as you type, or upload a Word or PDF file. Glyphs with no Kannada letter are marked, and files stay with you.",
    h1: "Nudi to Unicode converter",
    intro:
      'Convert Nudi text, the Kannada ASCII that shows as <code>PÀ£ÀßqÀ</code>, to Unicode Kannada such as <span lang="kn">ಕನ್ನಡ</span>, which reads the same on every phone and website.',
    converter: {
      direction: "to-unicode",
      from: "Nudi",
      to: "Unicode",
      sample: "J¯Áè ªÀiÁ£ÀªÀgÀÆ ¸ÀévÀAvÀægÁVAiÉÄÃ d¤¹zÁÝgÉ. WÀ£ÀvÉ ªÀÄvÀÄÛ ºÀPÀÄÌUÀ¼À°è ¸ÀªÀiÁ£ÀgÁVzÁÝgÉ.",
      result: "ಎಲ್ಲಾ ಮಾನವರೂ ಸ್ವತಂತ್ರರಾಗಿಯೇ ಜನಿಸಿದ್ದಾರೆ. ಘನತೆ ಮತ್ತು ಹಕ್ಕುಗಳಲ್ಲಿ ಸಮಾನರಾಗಿದ್ದಾರೆ.",
      reverse: "unicode-to-nudi",
      aka: ["Kannada ASCII to Unicode converter", "Nudi converter", "Nudi font to Unicode converter"],
      measured: {
        text: "We used 9,047 words typed on 35 Karnataka government pages in 2002 to set up this converter. Converted to Unicode and then to Nudi again, 9,029 of them match what was typed, byte for byte. This doesn't check that every Unicode letter is right.",
        method: "https://github.com/openkannada/kannadi/blob/main/docs/legacy-converter.md#unicode-to-legacy",
      },
    },
    howTitle: "How to convert a Nudi file to Unicode",
    steps: [
      "Paste the Nudi text into the <b>Nudi</b> box, or choose <b>Upload</b> for a Word, PDF, text or web page file. In a Word, PDF or web page file, only the text set in an old font the converter reads, such as Nudi, Baraha or Shree-Lipi, is converted, so English stays English.",
      "Read the result in the <b>Unicode</b> box as you type. A glyph with no Kannada letter is marked in rose; choose <b>Open in the editor</b> to fix it.",
      "Choose <b>Copy</b> to paste the Unicode anywhere, or <b>Download</b> for a Word file.",
    ],
    faq: [
      {
        q: "How do I convert a Nudi Word file to Unicode?",
        a: 'Choose <b>Upload</b> and pick the file. The converter reads the font of every run of text and converts the parts set in old fonts it can read: Nudi 1 to 5, Nudi B-Akshara, Baraha ANSI fonts such as BRH Kannada, AkrutiKndPadma, the Shree-Lipi fonts Shree-Kan-0850 and SHREE-KAN7-0850, and Kan-Eng fonts. Text in other old fonts cannot be read yet, so it stays as it was. Choose <b>Download</b> for the Unicode as a Word file, or open the file in the <a href="/editor/">editor</a> to keep its formatting.',
      },
      {
        q: "How can I tell if my text is Nudi or Unicode?",
        a: "Paste a few words into a phone message or a web form. Unicode shows as Kannada letters everywhere. Nudi shows as Latin letters and symbols such as <code>PÀ£ÀßqÀ</code> unless a Nudi font is installed.",
      },
      {
        q: "How do I convert a Nudi PDF to Unicode?",
        a: 'Choose <b>Upload</b> and pick the PDF. The text set in the old fonts listed above turns into Unicode, and <b>Download</b> saves it as a Word file. A scanned PDF has no text to read, so run it through <a href="/ocr/">Kannada OCR</a> first.',
      },
      {
        q: "Why does my Kannada text show as symbols or boxes?",
        a: 'Symbols such as <code>PÀ£ÀßqÀ</code> mean the text was typed in a Nudi or Baraha font, which stores Latin codes in place of Kannada letters; convert it here and it reads as Kannada everywhere. Empty boxes mean the text is Unicode but the device has no Kannada font; install one, such as <a href="/fonts/">Neha Sans</a>.',
      },
      {
        q: "Do I need Nudi installed to convert?",
        a: "No. The converter carries the Nudi, Baraha and Akruti layouts itself, so it works on any phone or computer without the fonts.",
      },
      {
        q: "Can it translate Nudi Kannada to English?",
        a: "It changes how the Kannada is stored, and the words stay Kannada. Once the text is Unicode, translation tools and search engines can read it.",
      },
      BACK_TO_NUDI_BOXES,
      MANY_FILES,
      CHECKED_BOXES,
      PRIVATE_BOXES,
    ],
    og: { from: "PÀ£ÀßqÀ", to: "ಕನ್ನಡ" },
    keywords: "nudi to unicode 27,100; nudi to unicode converter 12,100; nudi converter 3,600",
  },
  {
    slug: "unicode-to-nudi",
    twin: "kn/unicode-to-nudi",
    kind: "tool",
    name: "Unicode to Nudi",
    title: "Unicode to Nudi converter: Kannada Unicode to Nudi ASCII",
    description:
      "Convert Unicode Kannada to Nudi ASCII as you type, for the Word files, forms and office templates still set in Nudi or Baraha fonts. It runs in your browser.",
    h1: "Unicode to Nudi converter",
    intro:
      'Convert Unicode Kannada such as <span lang="kn">ಕನ್ನಡ</span> to Nudi ASCII such as <code>PÀ£ÀßqÀ</code>, for the forms, templates and offices that still use Nudi or Baraha fonts.',
    converter: {
      direction: "to-nudi",
      from: "Unicode",
      to: "Nudi",
      sample: "ಎಲ್ಲಾ ಮಾನವರೂ ಸ್ವತಂತ್ರರಾಗಿಯೇ ಜನಿಸಿದ್ದಾರೆ. ಘನತೆ ಮತ್ತು ಹಕ್ಕುಗಳಲ್ಲಿ ಸಮಾನರಾಗಿದ್ದಾರೆ.",
      result: "J¯Áè ªÀiÁ£ÀªÀgÀÆ ¸ÀévÀAvÀægÁVAiÉÄÃ d¤¹zÁÝgÉ. WÀ£ÀvÉ ªÀÄvÀÄÛ ºÀPÀÄÌUÀ¼À°è ¸ÀªÀiÁ£ÀgÁVzÁÝgÉ.",
      reverse: "nudi-to-unicode",
      aka: ["Kannada Unicode to ASCII converter", "Unicode to Nudi font converter", "Unicode to Baraha converter"],
      measured: {
        text: "We used 9,047 words typed on 35 Karnataka government pages in 2002 to set up this converter. Converted to Unicode and then to Nudi again, 9,029 of them match what was typed, byte for byte.",
        method: "https://github.com/openkannada/kannadi/blob/main/docs/legacy-converter.md#unicode-to-legacy",
      },
    },
    howTitle: "How to convert Unicode to Nudi",
    steps: [
      "Paste or type Unicode Kannada into the <b>Unicode</b> box, or choose <b>Upload</b> for a Word, PDF, text or web page file.",
      "Choose <b>Copy</b> to paste the Nudi into Word, or <b>Download</b> for a Nudi text file.",
      "In Word, select the pasted text and choose a Nudi font, such as Nudi 01 e, or a Baraha font, such as BRH Kannada.",
    ],
    faq: [
      {
        q: "Which fonts can show the result?",
        a: "Nudi fonts up to version 5, and Baraha ANSI fonts such as BRH Kannada. They share 1 glyph layout. In any other font the text shows as Latin letters and symbols.",
      },
      {
        q: "What happens to characters Nudi cannot show?",
        a: "Characters with no glyph in the layout, such as English letters and some Old Kannada signs, stay as they were, and the converter says how many. A Nudi font draws English letters as Kannada shapes, so set English text in another font.",
      },
      {
        q: "Will the Nudi text convert back the same?",
        a: "Yes. Well-formed Kannada converts to Nudi and back to the same letters, and the encoder stores text the way typists did: we set it up with 9,047 words typed on 35 Karnataka government pages in 2002, and 9,029 of them come out in the exact bytes typed.",
      },
      {
        q: "How do I convert Tunga to Nudi?",
        a: "Tunga is a Unicode Kannada font from Microsoft, so text set in it is already Unicode. Paste it into the <b>Unicode</b> box or upload the Word file, then choose <b>Copy</b>. Text in Nirmala UI and other Unicode fonts converts the same way.",
      },
      {
        q: "How do I get Kannada digits?",
        a: "Digits are written as 0 to 9. The Nudi fonts whose names end in k draw them as Kannada digits.",
      },
      PRIVATE,
    ],
    og: { from: "ಕನ್ನಡ", to: "PÀ£ÀßqÀ" },
    keywords: "unicode to nudi 14,800; unicode to nudi converter 8,100; tunga to nudi converter 720",
  },
  {
    slug: "nudi-4-to-nudi-6",
    kind: "tool",
    name: "Nudi 4 to Nudi 6",
    title: "Nudi 4 to Nudi 6 converter: old Nudi text to Unicode",
    description:
      "Convert Nudi 4 text or Word files to the Unicode Kannada that Nudi 6 types, or switch direction to convert back. It runs in your browser.",
    h1: "Nudi 4 to Nudi 6 converter",
    intro:
      'Convert Nudi 4 text, saved as symbols such as <code>PÀ£ÀßqÀ</code>, to the Unicode Kannada that Nudi 6 types, such as <span lang="kn">ಕನ್ನಡ</span>. Choose the arrow between the boxes to convert back.',
    converter: {
      direction: "to-unicode",
      from: "Nudi 4",
      to: "Nudi 6",
      sample: "J¯Áè ªÀiÁ£ÀªÀgÀÆ ¸ÀévÀAvÀægÁVAiÉÄÃ d¤¹zÁÝgÉ. WÀ£ÀvÉ ªÀÄvÀÄÛ ºÀPÀÄÌUÀ¼À°è ¸ÀªÀiÁ£ÀgÁVzÁÝgÉ.",
      result: "ಎಲ್ಲಾ ಮಾನವರೂ ಸ್ವತಂತ್ರರಾಗಿಯೇ ಜನಿಸಿದ್ದಾರೆ. ಘನತೆ ಮತ್ತು ಹಕ್ಕುಗಳಲ್ಲಿ ಸಮಾನರಾಗಿದ್ದಾರೆ.",
      swap: true,
      aka: ["Nudi 6 to Nudi 4 converter", "Nudi 4 to Unicode converter"],
      measured: {
        text: "We used 9,047 words typed on 35 Karnataka government pages in 2002 to set up this converter. Converted to Unicode and then to Nudi again, 9,029 of them match what was typed, byte for byte. This doesn't check that every Unicode letter is right.",
        method: "https://github.com/openkannada/kannadi/blob/main/docs/legacy-converter.md#unicode-to-legacy",
      },
    },
    howTitle: "How to convert Nudi 4 to Nudi 6",
    steps: [
      "Paste the text into the <b>Nudi 4</b> box, or choose <b>Upload</b> for a Word file. In a Word file, only text in old fonts the converter knows, such as Nudi 01 e and BRH Kannada, is converted.",
      "Choose <b>Copy</b> to paste the result into Nudi 6, or <b>Download</b> for a Word file.",
      "Set the pasted text in a Unicode font, such as NudiParijatha or NudiUni01e.",
    ],
    faq: [
      {
        q: "How do I convert Nudi 6 to Nudi 4?",
        a: "Choose the arrow between the boxes, then paste or upload the Nudi 6 text. Choose <b>Copy</b> to paste the result into Word, or <b>Download</b> for a Nudi text file, and set it in a Nudi 4 font, such as Nudi 01 e.",
      },
      {
        q: "What is the difference between Nudi 4 and Nudi 6?",
        a: 'Nudi 4 stores each part of a Kannada letter as a Latin symbol, so <span lang="kn">ಕನ್ನಡ</span> is saved as <code>PÀ£ÀßqÀ</code> and only a Nudi or Baraha font shows it as Kannada. Nudi 6.0 and later type only Unicode, the standard that phones, websites and Word share, as the help file that comes with Nudi 6.5 says.',
      },
      {
        q: "How can I tell which one my file uses?",
        a: "Select some Kannada in Word and look at the font name. Nudi 01 e, Nudi 05 k and Nudi Akshar are old fonts. NudiParijatha and names with Uni in them, such as NudiUni01e, are Unicode. The font name tells you more than the version, because Nudi 6.5 installs both kinds.",
      },
      {
        q: "Why does my Nudi 4 text show as symbols in Nudi 6?",
        a: "The text still holds the old codes, and changing the font does not change them. Convert it here first, then set it in a Unicode font.",
      },
      {
        q: "Does the text stay the same if I convert it both ways?",
        a: 'Kannada words do. We converted the 30,000 commonest words on Kannada Wikipedia to Nudi 4 and back, and all came back the same. English words don\'t, because Nudi 4 uses the same codes for English letters and Kannada ones. Kannada digits turn into 0 to 9, because Nudi 4 stores both the same way. Its fonts whose names end in k, such as Nudi 01 k, draw them as <span lang="kn">೦</span> to <span lang="kn">೯</span>.',
      },
      PRIVATE_BOXES,
    ],
    og: { from: "PÀ£ÀßqÀ", to: "ಕನ್ನಡ" },
    keywords: "nudi 4 to nudi 6 converter 1,600; nudi 6 to nudi 4 converter 480",
  },
  {
    slug: "baraha-to-unicode",
    kind: "tool",
    name: "Baraha to Unicode",
    title: "Baraha to Unicode converter: BRH Kannada to Unicode",
    description:
      "Convert Kannada typed in Baraha ANSI fonts such as BRH Kannada to Unicode in your browser. Baraha shares the Nudi layout, so 1 converter reads both.",
    h1: "Baraha to Unicode converter",
    intro:
      "Convert Kannada typed in Baraha's ANSI fonts, such as BRH Kannada, to Unicode. Baraha ANSI fonts share the Nudi layout, so the same converter reads both.",
    converter: {
      direction: "to-unicode",
      from: "Baraha",
      to: "Unicode",
      sample: "¸ÀPÁðj ¥ÁæxÀ«ÄPÀ ±Á¯ÉUÀ¼À°è ²PÀëPÀjUÉ vÀgÀ¨ÉÃw ¤ÃqÀÄªÀÅzÀÄ.",
      result: "ಸರ್ಕಾರಿ ಪ್ರಾಥಮಿಕ ಶಾಲೆಗಳಲ್ಲಿ ಶಿಕ್ಷಕರಿಗೆ ತರಬೇತಿ ನೀಡುವುದು.",
      aka: ["BRH Kannada to Unicode converter", "Baraha ANSI to Unicode converter"],
      measured: {
        text: "We used 9,047 words typed on 35 Karnataka government pages in 2002 to set up this converter. Converted to Unicode and then to Baraha again, 9,029 of them match what was typed, byte for byte. This doesn't check that every Unicode letter is right.",
        method: "https://github.com/openkannada/kannadi/blob/main/docs/legacy-converter.md#unicode-to-legacy",
      },
    },
    howTitle: "How to convert Baraha text to Unicode",
    steps: [
      "Save the old page or document, or copy its text. Karnataka government pages from the early 2000s are often set in BRH Kannada.",
      "Paste the text into the <b>Baraha</b> box, or choose <b>Upload</b> and pick the saved page. Only the text set in a Baraha or Nudi font is converted.",
      "Choose <b>Copy</b>, or <b>Download</b> for a Word file. Anything marked in rose can be fixed in the editor.",
    ],
    faq: [
      {
        q: "Which Baraha fonts does it convert?",
        a: "The ANSI fonts whose names start with BRH, such as BRH Kannada. Text typed in a Baraha Unicode font is already Unicode.",
      },
      {
        q: "Old Karnataka government pages look like PÀ£ÀßqÀ. Can I convert them?",
        a: 'Yes. Upload the saved page, or copy its text and paste it here. The converter reads the font names in the page and converts only the Kannada parts. Try the 2002 sample in the <a href="/editor/">editor</a> to see it work.',
      },
      {
        q: "Is this the same as Baraha phonetic typing?",
        a: 'This page converts text that was stored in Baraha fonts. To type new Kannada with English letters the Baraha way, see <a href="/english-to-kannada-typing/">English to Kannada typing</a>.',
      },
      BACK_TO_NUDI_BOXES,
      PRIVATE_BOXES,
    ],
    og: { from: "¸ÀPÁðj", to: "ಸರ್ಕಾರಿ" },
    keywords: "baraha to unicode 170; baraha 2,900",
  },
  {
    slug: "akruti-to-unicode",
    kind: "tool",
    name: "Akruti to Unicode",
    title: "Akruti to Unicode converter: Akruti Kannada to Unicode",
    description:
      "Convert Kannada typed in Akruti fonts such as AkrutiKndPadma to Unicode in your browser. Word files, web pages and pasted text all work.",
    h1: "Akruti to Unicode converter",
    intro:
      "Convert Kannada typed in Akruti fonts, such as AkrutiKndPadma, to Unicode. Akruti stores glyphs in a layout different from Nudi's, and the converter tells the 2 apart by itself.",
    converter: {
      direction: "to-unicode",
      from: "Akruti",
      to: "Unicode",
      sample: "dâ½¸ Àâ°yâ°K Éâª±ªºyâ Àâ·Ìâ°gâÔâ°",
      result: "ಕೃಷಿ ಮತ್ತು ಸಂಬಂಧಿತ ವಲಯಗಳು",
      aka: ["AkrutiKndPadma to Unicode converter", "Akruti font converter"],
      measured: {
        text: "Measured on 35 Karnataka Acts and budget papers from 2001 to 2003: 6 of their 908,075 glyphs had no Kannada letter, and 125 lines from 5 of them, read against the page image, all came out the same.",
        method: "https://github.com/openkannada/kannadi/blob/main/docs/akruti.md",
      },
    },
    howTitle: "How to convert Akruti text to Unicode",
    steps: [
      "Paste the Akruti text into the <b>Akruti</b> box, or choose <b>Upload</b> for a Word file, PDF or web page set in AkrutiKndPadma.",
      "Pasted text is converted the way it reads best, as Akruti or as Nudi; in a file, each run of text is converted by its font.",
      "Choose <b>Copy</b>, or <b>Download</b> for a Word file.",
    ],
    faq: [
      {
        q: "Which Akruti fonts does it convert?",
        a: "AkrutiKndPadma, in its regular, demi and bold weights. Other Akruti fonts, such as AkrutiOfficeKannada, can't be read yet, and those for other scripts, such as Devanagari, use different layouts.",
      },
      {
        q: "How does it know whether text is Akruti or Nudi?",
        a: "Word and web files name their fonts, so the converter reads the layout from the font. For pasted text with no font, it converts the text both ways and keeps the reading with fewer problems.",
      },
      {
        q: "My file mixes Akruti, Nudi and English. Will it work?",
        a: "Yes. Each run of text is converted by the font it is set in, and English text in other fonts is left as it is.",
      },
      CHECKED_BOXES,
      PRIVATE_BOXES,
    ],
    og: { from: "ÉâdÖËpâ", to: "ಸರ್ಕಾರದ" },
    keywords: "akruti to unicode 2,400; akruti to unicode converter 880; akruti font converter 390",
  },
  {
    slug: "kannada-typing",
    kind: "tool",
    name: "Kannada typing",
    title: "Kannada typing online: type Kannada with an English keyboard",
    description:
      "Type Kannada online with an English or Kannada keyboard. Words turn into Kannada as you type, with a full letter chart. Free, on your phone or computer.",
    h1: "Kannada typing online",
    intro:
      "Kannada typing means writing Kannada script on a computer or phone, either with a Kannada keyboard or by typing words in English letters that turn into Kannada as you go. You can do both here.",
    welcome: 'Type <kbd>kannada</kbd> and it becomes <span lang="kn">ಕನ್ನಡ</span> as you go.',
    mode: "english",
    howTitle: "How to type in Kannada",
    steps: [
      "With a Kannada keyboard on your phone or computer, choose <b>ಕ</b> in the toolbar and type as usual.",
      "Without one, keep <b>English</b> chosen and type each word the way it sounds, then pick the right word from the suggestions. For exact spelling, <b>Baraha</b> follows the chart below.",
      "Check the akshara and word counts under the page, then choose <b>Save</b> or <b>Copy all</b>.",
    ],
    chart: "letters",
    faq: [
      {
        q: "Do I need to install a Kannada keyboard?",
        a: "No. With <b>English</b> chosen, a normal English keyboard is enough. If your phone or computer already has a Kannada keyboard, choose <b>ಕ</b> and type as usual. If you learned on Nudi, the <a href=\"/kannada-keyboard/\">Kannada keyboard</a> page has the KGP layout, and Keyman has it free for phones and computers as the <a href=\"https://keyman.com/keyboards/kannada_kgp\">Kannada KGP keyboard</a>.",
      },
      {
        q: "Can I type Kannada by voice?",
        a: "Yes, in browsers with speech recognition for Kannada, such as Chrome and Edge. The microphone appears in the toolbar where it works: select it and speak in Kannada, and the words appear where the cursor is. Voice typing uses the browser's speech service, which hears the audio. Everything else on this page stays on your device.",
      },
      {
        q: "How do I type long vowels and hard consonants?",
        a: 'With <b>English</b>, type them the way they sound and pick from the suggestions. With <b>Baraha</b>, use capital letters: <kbd>A</kbd> gives <span lang="kn">ಆ</span>, <kbd>I</kbd> gives <span lang="kn">ಈ</span>, <kbd>T</kbd> gives <span lang="kn">ಟ</span> and <kbd>D</kbd> gives <span lang="kn">ಡ</span>. The chart on this page lists every letter.',
      },
      {
        q: "How do I type Kannada in Microsoft Word?",
        a: "Type here, then choose <b>Save</b> and <b>Word document</b>, or <b>Copy all</b> and paste into Word. To type straight into Word, add a Kannada keyboard to the computer: on Windows, Settings, Time and language, Language and region, Add a language, Kannada, which includes a phonetic keyboard; on a Mac, System Settings, Keyboard, Input Sources, Kannada. Set the text in a Unicode Kannada font such as <a href=\"/fonts/\">Neha Sans</a>, Nirmala UI or Tunga.",
      },
      {
        q: "How do I type Kannada in WhatsApp?",
        a: 'Add a Kannada keyboard to your phone, once, and type right in the chat. <a href="/type-kannada-in-whatsapp/">Type Kannada in WhatsApp</a> shows it in pictures for Android and iPhone.',
      },
      {
        q: "Can I type Kannada on my phone here?",
        a: "Yes. Phone keyboards that suggest words commit each word with its space, and the word turns into Kannada at that moment.",
      },
      {
        q: "What is ISO 15919?",
        a: "A standard way to write Indian scripts in Latin letters with marks, such as <kbd>kannaḍa</kbd>. Choose <b>ISO</b> if you already type those letters.",
      },
      PRIVATE,
    ],
    og: { from: "kannaDa", to: "ಕನ್ನಡ" },
    keywords: "kannada typing 40,500; type in kannada 40,500; kannada typing online 9,900",
  },
  {
    slug: "english-to-kannada-typing",
    kind: "tool",
    name: "English to Kannada typing",
    title: "English to Kannada typing: type Kannada in English letters",
    description:
      "Type Kannada words in English letters and get Kannada script: namaskara gives ನಮಸ್ಕಾರ, with word suggestions. Free English to Kannada typing in your browser.",
    h1: "English to Kannada typing",
    intro:
      'English to Kannada typing lets you write Kannada words with English letters: type <kbd>namaskara</kbd> and get <span lang="kn">ನಮಸ್ಕಾರ</span>. It spells Kannada words in Kannada script, which is called transliteration.',
    welcome: 'Type a Kannada word the way it sounds: <kbd>namaskara</kbd> becomes <span lang="kn">ನಮಸ್ಕಾರ</span>.',
    mode: "english",
    howTitle: "How to type Kannada in English letters",
    steps: [
      "Keep <b>English</b> chosen in the toolbar. It is already on for this page.",
      'Type a word the way it sounds: <kbd>kannada</kbd> gives <span lang="kn">ಕನ್ನಡ</span>. The word turns into Kannada as you type, and words that sound alike appear above it.',
      "Press space to keep the word, <kbd>Tab</kbd> or a tap to pick another, or <kbd>Esc</kbd> to keep it in English letters.",
      "Choose <b>Save</b> for a Word file, or <b>Copy all</b> to paste the text anywhere.",
    ],
    chart: "words",
    faq: [
      {
        q: "Does it translate English words into Kannada?",
        a: "It writes the sound of a Kannada word in Kannada script. English words stay as they are, so type the Kannada word you mean.",
      },
      {
        q: "Which spelling rules does it use?",
        a: 'With <b>English</b>, none to learn: type the way the word sounds and pick from the suggestions. With <b>Baraha</b>, the Baraha phonetic scheme that many Kannada typists know, where capitals change the letter: <kbd>A</kbd> gives <span lang="kn">ಆ</span>, <kbd>T</kbd> gives <span lang="kn">ಟ</span>, and <kbd>K</kbd> gives <span lang="kn">ಖ</span>. ISO 15919 is there too, for typists who use Latin letters with marks.',
      },
      {
        q: "Where do the word suggestions come from?",
        a: 'From the 30,000 commonest words in <a href="https://kn.wikipedia.org">Kannada Wikipedia</a>, counted from the article text its contributors write. The word list is shared under the CC BY-SA 4.0 license, as the articles are. The editor matches what you type by sound, offers the commonest words first, and remembers the words you pick, on your device.',
      },
      {
        q: "How do I type a conjunct such as ಜ್ಞ or ಕ್ಷ?",
        a: "Type the consonants in order and the editor joins them: <kbd>j~ja</kbd> gives <span lang=\"kn\">ಜ್ಞ</span> and <kbd>kSha</kbd> gives <span lang=\"kn\">ಕ್ಷ</span>. The word list on this page shows more.",
      },
      {
        q: "Can I turn Kannada back into English letters?",
        a: 'The <a href="https://github.com/openkannada/kannadi">kannadi</a> library can, in Baraha, ISO 15919 and IAST spellings.',
      },
      PRIVATE,
    ],
    og: { from: "namaskAra", to: "ನಮಸ್ಕಾರ" },
    keywords: "english to kannada typing 49,500; kannada transliteration 135,000",
  },
  {
    slug: "type-kannada-in-whatsapp",
    twin: "kn/type-kannada-in-whatsapp",
    kind: "guide",
    name: "Kannada in WhatsApp",
    title: "How to type Kannada in WhatsApp on Android and iPhone",
    description:
      "How to type Kannada in WhatsApp, in pictures. Add the free Kannada keyboard your phone already has, then type in English letters, tap Kannada letters or speak.",
    h1: "How to type Kannada in WhatsApp",
    intro: "To type Kannada in WhatsApp, add a Kannada keyboard to your phone. It is free, and you do it once. Follow the pictures and tap where you see the blue ring.",
    faq: [
      {
        q: "How do I go back to English?",
        a: "On Android, press the space bar, hold it, and tap <b>English</b>. On an iPhone, press the globe, hold it, and tap <b>English</b>.",
      },
      {
        q: "Can the other person read my Kannada?",
        a: "Yes. They don't need a Kannada keyboard to read it.",
      },
      {
        q: "How do I type Kannada in WhatsApp on a computer?",
        a: 'Type it on the <a href="/kannada-typing/">Kannada typing</a> page, choose <b>Copy all</b>, and paste it into WhatsApp.',
      },
    ],
    og: { from: "namaskara", to: "ನಮಸ್ಕಾರ" },
    keywords: "how to type kannada in whatsapp 14,800",
  },
  {
    slug: "kannada-keyboard",
    kind: "practice",
    widget: "keyboard",
    name: "Kannada keyboard",
    title: "Kannada keyboard online: type Nudi Kannada on the KGP layout",
    description:
      "Type Kannada on the Nudi KGP keyboard layout in your browser, with an on-screen Kannada key for every letter. Free, nothing to install, and the text is Unicode.",
    h1: "Kannada keyboard online",
    intro:
      'Type Kannada on KGP, the keyboard layout Nudi uses, with your computer\'s keyboard or the keys on the screen. Each key types a Kannada letter: <kbd>k</kbd> <kbd>n</kbd> <kbd>f</kbd> <kbd>n</kbd> <kbd>w</kbd> gives <span lang="kn">ಕನ್ನಡ</span>.',
    howTitle: "How to type on the Kannada keyboard",
    steps: [
      "Type on your keyboard, or tap the keys on the screen. Each key types the Kannada letter shown on it, and <b>Shift</b> types the letter shown above.",
      'Type a consonant, then a vowel key for its sign: <kbd>k</kbd> then <kbd>A</kbd> gives <span lang="kn">ಕಾ</span>. For a conjunct, put <kbd>f</kbd> between the consonants: <kbd>k</kbd> <kbd>f</kbd> <kbd>k</kbd> gives <span lang="kn">ಕ್ಕ</span>.',
      "Choose <b>Copy</b> and paste the text into WhatsApp, Word or any other app.",
    ],
    features: ["Nudi KGP keyboard layout", "On-screen Kannada keyboard", "Unicode Kannada text to copy"],
    faq: [
      {
        q: "What is the KGP keyboard?",
        a: 'The Kannada keyboard layout of the Kannada Ganaka Parishat, which Nudi uses and Karnataka government typists learn. Consonants sit where English letters sound alike, such as <kbd>k</kbd> for <span lang="kn">ಕ</span> and <kbd>g</kbd> for <span lang="kn">ಗ</span>. <kbd>Shift</kbd> gives the aspirated letter, such as <kbd>K</kbd> for <span lang="kn">ಖ</span>, and <kbd>f</kbd> joins 2 consonants into a conjunct.',
      },
      {
        q: "How do I type a vowel at the start of a word?",
        a: 'Press its key at the start of a word or after a space: <kbd>a</kbd> gives <span lang="kn">ಅ</span>, <kbd>A</kbd> gives <span lang="kn">ಆ</span>, <kbd>i</kbd> gives <span lang="kn">ಇ</span> and <kbd>e</kbd> gives <span lang="kn">ಎ</span>. After a consonant, the same key adds the vowel sign.',
      },
      {
        q: "Is the text in Nudi font or Unicode?",
        a: 'Unicode, so it shows the same in WhatsApp, Gmail, Word and on any phone. To set it in a Nudi font for an old file, convert it with <a href="/unicode-to-nudi/">Unicode to Nudi</a>.',
      },
      {
        q: "How do I get the Nudi keyboard on my computer?",
        a: 'On Windows, Nudi 6.0 is a free download from <a href="https://kagapa.com">kagapa.com</a>. On Mac, Linux, Android and iPhone, the same layout is free as the <a href="https://keyman.com/keyboards/kannada_kgp">Kannada KGP keyboard</a> in Keyman.',
      },
      {
        q: "Can I practice for a Kannada typing test here?",
        a: 'Yes. The <a href="/kannada-typing-test/">Kannada typing test</a> times you on a Kannada passage with this layout and gives your words a minute and accuracy.',
      },
      {
        q: "How do I type Kannada in WhatsApp?",
        a: 'On a phone, add its Kannada keyboard and type right in the chat: <a href="/type-kannada-in-whatsapp/">Type Kannada in WhatsApp</a> shows it in pictures. On a computer, type here, choose <b>Copy</b> and paste it into WhatsApp.',
      },
      {
        q: "I do not know KGP. Can I type Kannada another way?",
        a: 'Yes. On the <a href="/kannada-typing/">Kannada typing</a> page you type words the way they sound in English letters, and they turn into Kannada.',
      },
      {
        q: "Is my text saved anywhere?",
        a: "Only in this browser, so it is still here when you come back. Nothing you type is uploaded.",
      },
    ],
    og: { from: "knfnw", to: "ಕನ್ನಡ" },
    keywords: "kannada keyboard 4,400; nudi kannada typing 4,400; kannada typing keyboard 2,400; nudi typing 880",
  },
  {
    slug: "kannada-typing-test",
    kind: "practice",
    widget: "typing-test",
    name: "Kannada typing test",
    title: "Kannada typing test online: practice speed and accuracy in Nudi",
    description:
      "Take a free Kannada typing test online. Type a Kannada passage on the Nudi KGP layout or any Kannada keyboard and get your words a minute and accuracy.",
    h1: "Kannada typing test",
    intro:
      "Type a Kannada passage against the clock and see how many words a minute you get right. Use the Nudi KGP layout on an English keyboard, or the Kannada keyboard you already have. For a court typist exam, pick an exam-length passage: it runs for 15 minutes.",
    howTitle: "How to take the Kannada typing test",
    steps: [
      "Pick a passage, a time and your keyboard. <b>Nudi KGP</b> turns your English keyboard into the Nudi layout; the <a href=\"/kannada-keyboard/\">Kannada keyboard</a> page shows every key.",
      "Start typing. The clock starts with your first key, and each word is marked once you press space.",
      "The test ends when the time is up or the passage is done. Choose <b>Start again</b> for another try.",
    ],
    features: ["Timed Kannada passages", "15-minute exam-length passages", "Words a minute and accuracy", "Nudi KGP layout on any keyboard"],
    exam: {
      title: "The Karnataka court typist exam",
      paragraphs: [
        "In the typist recruitment of the Kalaburagi District Court, notified in 2026, the skill test is a passage dictated for 15 minutes, once in Kannada and once in English, typed on a typewriter or a computer. Each language is marked out of 100, and a candidate needs at least 50 in both. An interview adds 10 marks. Candidates need the Senior Grade typewriting certificate from KSEEB in Kannada and in English.",
        'The Bengaluru Rural District Court gives candidates a <a href="https://cdnbbsr.s3waas.gov.in/s3ec0224ec8468b67314c2013d215b7703/uploads/2025/03/2025032155.pdf">keyboard chart for its skill test</a>. It shows the Kannada typewriter layout, where w types ತ and q types ಶ. On Nudi KGP, t types ತ and Shift and s type ಶ. Check which layout your exam uses: this test takes Nudi KGP, or any Kannada keyboard set up on your device.',
        "To practice, pick one of the exam-length passages. The time switches to 15 minutes. Here the passage is on screen rather than read out, so type it at the pace you would take down dictation.",
      ],
      source: 'Karnataka Gazette, 25 August 2026: <a href="https://cdnbbsr.s3waas.gov.in/s3ec03ca793d8b79c1b6665cf109d6077a/uploads/2026/08/2026082812.pdf">Kalaburagi District Court, notification 03/2026</a> (PDF).',
    },
    faq: [
      {
        q: "How is my speed counted?",
        a: "Your speed is the words you typed right, divided by the minutes you took. Accuracy is the share of the words you typed that match the passage. A word counts only when it matches letter for letter.",
      },
      {
        q: "Is this like the Karnataka government typing exam?",
        a: 'Its exam-length passages run for 15 minutes, as the dictated passage in the Karnataka court typist test does. <a href="#exam-heading">The court exam</a> on this page gives the rules, the keyboard layout and their sources.',
      },
      {
        q: "Where do the passages come from?",
        a: 'From <a href="https://kn.wikipedia.org">Kannada Wikipedia</a> articles, shared under CC BY-SA 4.0. Each passage links to its article under the test.',
      },
      {
        q: "Can I take the test on my phone?",
        a: "Yes, with your phone's Kannada keyboard. For KGP practice, use a computer or a tablet with a keyboard.",
      },
      {
        q: "How do I get faster at Kannada typing?",
        a: 'Learn where each letter sits on the <a href="/kannada-keyboard/">Kannada keyboard</a> first, then take a 1-minute test every day and aim for accuracy before speed. Speed follows once you stop looking at the keys.',
      },
      {
        q: "Is my score saved anywhere?",
        a: "No. The test runs in your browser and nothing you type is uploaded.",
      },
    ],
    og: { from: "Test", to: "ಪರೀಕ್ಷೆ" },
    keywords: "kannada typing test 1,600; kannada typing practice 720; kannada typing test online 320; kannada typing speed test 170",
  },
  {
    slug: "kannada-alphabet",
    kind: "reference",
    name: "Kannada alphabet",
    title: "Kannada alphabet (varnamale): vowels, consonants and a chart to print",
    description:
      "The Kannada alphabet in 1 page: 13 vowels (swaragalu), 2 yogavahas and 34 consonants (vyanjanagalu), with a chart to print as a PDF or image.",
    h1: "Kannada alphabet",
    intro:
      'The Kannada alphabet, or varnamale (<span lang="kn">ವರ್ಣಮಾಲೆ</span>), has 49 letters in common use: 13 vowels, 2 yogavahas written <span lang="kn">ಅಂ</span> and <span lang="kn">ಅಃ</span>, and 34 consonants. Each letter below shows how to type it in Baraha letters and how it is written in ISO 15919.',
    table: "alphabet",
    chart: {
      file: "kannada-alphabet-chart",
      heading: "Kannada alphabet chart to print",
      text: "All 49 letters and the 10 digits on 1 A4 page, each letter with its ISO 15919 spelling. Free to print and share.",
      alt: "Kannada alphabet chart (varnamale): 13 vowels, 2 yogavahas, 34 consonants in their groups and the digits 0 to 9, each with its spelling in English letters",
    },
    faq: [
      {
        q: "What is the Kannada alphabet called in Kannada?",
        a: 'Varnamale, written <span lang="kn">ವರ್ಣಮಾಲೆ</span>. The vowels are the swaragalu (<span lang="kn">ಸ್ವರಗಳು</span>) and the consonants are the vyanjanagalu (<span lang="kn">ವ್ಯಂಜನಗಳು</span>).',
      },
      {
        q: "How many letters are in the Kannada alphabet?",
        a: "49 in common use: 13 vowels (<span lang=\"kn\">ಸ್ವರಗಳು</span>), 2 yogavahas (<span lang=\"kn\">ಯೋಗವಾಹಗಳು</span>) and 34 consonants (<span lang=\"kn\">ವ್ಯಂಜನಗಳು</span>). Older lists add letters that are rare today, such as <span lang=\"kn\">ೠ</span>, <span lang=\"kn\">ಌ</span>, <span lang=\"kn\">ೞ</span> and <span lang=\"kn\">ಱ</span>.",
      },
      {
        q: "What are structured and unstructured consonants?",
        a: 'The 25 structured consonants (<span lang="kn">ವರ್ಗೀಯ ವ್ಯಂಜನಗಳು</span>) form 5 groups of 5, by where in the mouth they are said, from <span lang="kn">ಕ</span> at the throat to <span lang="kn">ಪ</span> at the lips. The other 9, from <span lang="kn">ಯ</span> to <span lang="kn">ಳ</span>, are the unstructured consonants (<span lang="kn">ಅವರ್ಗೀಯ ವ್ಯಂಜನಗಳು</span>).',
      },
      {
        q: "What are ಅಂ and ಅಃ?",
        a: 'The anusvara <span lang="kn">ಂ</span> and the visarga <span lang="kn">ಃ</span>, shown on <span lang="kn">ಅ</span>. They follow a vowel sound, as in <span lang="kn">ಕಂ</span> and <span lang="kn">ಕಃ</span>, and are called yogavahas.',
      },
      {
        q: "How do I type these letters?",
        a: 'In the editor, choose <b>Baraha</b> and type the spelling under each letter, such as <kbd>A</kbd> for <span lang="kn">ಆ</span>. To type whole words the way they sound, see '+TYPING_LINK+'.',
      },
      {
        q: "How are consonants and vowels combined?",
        a: 'Each consonant takes a vowel sign: <span lang="kn">ಕ</span> becomes <span lang="kn">ಕಾ</span>, <span lang="kn">ಕಿ</span>, <span lang="kn">ಕೀ</span> and so on. The full table of these is the <a href="/kagunita/">kagunita</a>.',
      },
    ],
    og: { from: "a ā i ka", to: "ಅ ಆ ಇ ಕ" },
    keywords: "kannada alphabet 60,500; kannada letters 60,500",
  },
  {
    slug: "kagunita",
    kind: "reference",
    name: "Kagunita",
    title: "Kannada kagunita chart: every letter, with a PDF to print",
    description:
      "The full Kannada kagunita chart: all 34 consonants with every vowel sign, ಂ, ಃ and the virama. Print it as an A4 PDF or save the image.",
    h1: "Kannada kagunita",
    intro:
      'The Kannada kagunita, <span lang="kn">ಕಾಗುಣಿತ</span>, is the table of every consonant joined with every vowel sign and the yogavahas: <span lang="kn">ಕ</span>, <span lang="kn">ಕಾ</span>, <span lang="kn">ಕಿ</span>, <span lang="kn">ಕೀ</span> and on to <span lang="kn">ಕಃ</span> and <span lang="kn">ಕ್</span>. The chart below has all 34 consonants, each letter with its Baraha spelling for typing.',
    table: "kagunita",
    chart: {
      file: "kannada-kagunita-chart",
      heading: "Kagunita chart to print",
      text: "All 34 consonants with every vowel sign on 1 A4 page. Read across for 1 consonant and down for 1 vowel. Free to print and share.",
      alt: "Kannada kagunita chart: every consonant from ಕ to ಳ with each vowel sign, ಂ, ಃ and the virama",
    },
    faq: [
      {
        q: "What is kagunita?",
        a: 'The table of consonants written with each vowel sign, beginning <span lang="kn">ಕ ಕಾ ಕಿ ಕೀ</span>. Each consonant with a vowel sign is a <span lang="kn">ಗುಣಿತಾಕ್ಷರ</span>, and the consonant alone, with the virama, is <span lang="kn">ಕ್</span>.',
      },
      {
        q: "How many letters are in each row?",
        a: 'This chart has 16: the consonant, the 12 vowel signs, <span lang="kn">ಂ</span>, <span lang="kn">ಃ</span>, and the consonant alone with the virama <span lang="kn">್</span>, as in <span lang="kn">ಕ್</span>.',
      },
      {
        q: "How do I type a kagunita letter?",
        a: 'Choose <b>Baraha</b> in the editor and type the spelling under the letter: <kbd>kA</kbd> gives <span lang="kn">ಕಾ</span> and <kbd>kai</kbd> gives <span lang="kn">ಕೈ</span>. To type whole words the way they sound, see '+TYPING_LINK+'.',
      },
      {
        q: "Where are the vowels?",
        a: 'The vowels, yogavahas and consonants are in the <a href="/kannada-alphabet/">Kannada alphabet</a>.',
      },
    ],
    og: { from: "ka kā ki kī", to: "ಕ ಕಾ ಕಿ ಕೀ" },
    keywords: "kannada kagunita 27,100; kagunita 8,100",
  },
  {
    slug: "ottakshara",
    kind: "reference",
    name: "Ottakshara",
    title: "Kannada ottakshara chart: all 34, with words that use each",
    description:
      "The Kannada ottakshara of all 34 consonants, with everyday words that use each one, how to write them, the arkavattu, and a chart to print as an A4 PDF.",
    h1: "Kannada ottakshara",
    intro:
      'A Kannada ottakshara, <span lang="kn">ಒತ್ತಕ್ಷರ</span>, is the small form a consonant takes under another consonant when no vowel comes between them, like the second <span lang="kn">ಕ</span> in <span lang="kn">ಅಕ್ಕಿ</span>, rice. Each of the 34 consonants has 1.',
    table: "ottakshara",
    tiles: ["ಕ್ಕ", "ತ್ತ", "ನ್ನ", "ಲ್ಲ"],
    chart: {
      file: "kannada-ottakshara-chart",
      heading: "Ottakshara chart to print",
      text: "All 34 ottaksharas and the arkavattu on 1 A4 page, each with a word that uses it. Free to print and share.",
      alt: "Kannada ottakshara chart: the 34 consonants from ಕ to ಳ, each with its subscript form and a word that uses it, and the arkavattu for ರ್",
    },
    faq: [
      {
        q: "What is the difference between an ottakshara and a kagunita letter?",
        a: 'An ottakshara joins 2 consonants: <span lang="kn">ಕ್</span> and <span lang="kn">ಕ</span> make <span lang="kn">ಕ್ಕ</span>. A <a href="/kagunita/">kagunita</a> letter joins a consonant and a vowel: <span lang="kn">ಕ್</span> and <span lang="kn">ಇ</span> make <span lang="kn">ಕಿ</span>. <span lang="kn">ಕ್ಕಿ</span> has both.',
      },
      {
        q: "Which ottaksharas are rare?",
        a: 'Those of <span lang="kn">ಝ</span>, <span lang="kn">ಢ</span> and <span lang="kn">ಹ</span> are in only a few words, and we found no word with that of <span lang="kn">ಙ</span>. The others are in everyday words.',
      },
      {
        q: "Why do 2 consonants meet when words join?",
        a: 'Often a letter changes to match the next one: <span lang="kn">ಸತ್ + ಜನ</span> gives <span lang="kn">ಸಜ್ಜನ</span>, a good person. This is called sandhi, and the <a href="/kannada-sandhi/">Kannada sandhi</a> page has the rules.',
      },
      {
        q: "How do I type an ottakshara?",
        a: 'Type the consonants with no vowel between them. In the editor, choose <b>Baraha</b>: <kbd>akki</kbd> gives <span lang="kn">ಅಕ್ಕಿ</span>, <kbd>pustaka</kbd> gives <span lang="kn">ಪುಸ್ತಕ</span> and <kbd>sUrya</kbd> gives <span lang="kn">ಸೂರ್ಯ</span>. To type whole words the way they sound, see '+TYPING_LINK+'.',
      },
      {
        q: "Where are the full letters?",
        a: 'The vowels and consonants are on the <a href="/kannada-alphabet/">Kannada alphabet</a> page.',
      },
    ],
    og: { from: "akki amma", to: "ಅಕ್ಕಿ ಅಮ್ಮ" },
    keywords: "ottakshara and kannada ottakshara 12,300",
  },
  {
    slug: "kannada-numbers",
    kind: "reference",
    name: "Kannada numbers",
    title: "Kannada numbers 1 to 100: digits, words and how to say them",
    description:
      "Kannada numbers from 1 to 100, each in Kannada digits, in words and in English letters to say it, then how the numbers above 100 are formed, up to 1 crore.",
    h1: "Kannada numbers 1 to 100",
    intro:
      'Here are the Kannada numbers from 1 to 100, each with its digits, its word and how to say it. 1 is <span lang="kn">೧</span>, <span lang="kn">ಒಂದು</span>, said ondu, and 100 is <span lang="kn">೧೦೦</span>, <span lang="kn">ನೂರು</span>, said nūru.',
    table: "numbers",
    tiles: ["೧", "೨", "೩", "೪"],
    faq: [
      {
        q: "What is 0 in Kannada?",
        a: '0 is <span lang="kn">೦</span>, and its word is <span lang="kn">ಸೊನ್ನೆ</span>, said sonne.',
      },
      {
        q: "How do I count people in Kannada?",
        a: 'People have number words of a different form: <span lang="kn">ಒಬ್ಬ</span> for 1 person, <span lang="kn">ಇಬ್ಬರು</span> for 2, <span lang="kn">ಮೂವರು</span> for 3, <span lang="kn">ನಾಲ್ವರು</span> for 4 and <span lang="kn">ಐವರು</span> for 5. For a larger number, put <span lang="kn">ಜನ</span>, people, after it: <span lang="kn">ಹತ್ತು ಜನ</span> is 10 people.',
      },
      {
        q: "How do I say 1st, 2nd and 3rd?",
        a: 'Replace the final <span lang="kn">ು</span> with <span lang="kn">ನೇ</span>: <span lang="kn">ಎರಡು</span> becomes <span lang="kn">ಎರಡನೇ</span>, 2nd, and <span lang="kn">ಮೂರು</span> becomes <span lang="kn">ಮೂರನೇ</span>, 3rd. 1st is usually <span lang="kn">ಮೊದಲನೇ</span>, and <span lang="kn">ಒಂದನೇ</span> is also used.',
      },
      {
        q: "Where are the Kannada letters?",
        a: 'The vowels and consonants are on the <a href="/kannada-alphabet/">Kannada alphabet</a> page, and every consonant with every vowel sign is on the <a href="/kagunita/">kagunita</a> page.',
      },
      {
        q: "Where are more Kannada words?",
        a: 'See <a href="/days-in-kannada/">days</a>, <a href="/months-in-kannada/">months</a>, <a href="/colors-in-kannada/">colors</a>, <a href="/fruits-in-kannada/">fruits</a>, <a href="/vegetables-in-kannada/">vegetables</a> and <a href="/animals-in-kannada/">animals</a>.',
      },
    ],
    og: { from: "1 2 3 100", to: "೧ ೨ ೩ ೧೦೦" },
    keywords: "kannada numbers 22,200; kannada numbers 1 to 100 5,400",
  },
  {
    slug: "months-in-kannada",
    kind: "reference",
    name: "Months",
    title: "Months in Kannada: January to December and the Hindu months",
    description:
      "The 12 months in Kannada, January to December, and the 12 months of the Hindu calendar from Chaitra to Phalguna, each in Kannada script with how to say it.",
    h1: "Months in Kannada",
    intro:
      'The months in Kannada are the English names written in Kannada script, from <span lang="kn">ಜನವರಿ</span>, January, to <span lang="kn">ಡಿಸೆಂಬರ್</span>, December. Below them are the months of the Hindu calendar, from <span lang="kn">ಚೈತ್ರ</span> to <span lang="kn">ಫಾಲ್ಗುಣ</span>. A month is <span lang="kn">ತಿಂಗಳು</span>, said tiṅgaḷu.',
    table: "months",
    tiles: ["ಚೈತ್ರ", "ವೈಶಾಖ", "ಶ್ರಾವಣ", "ಕಾರ್ತಿಕ"],
    faq: [
      {
        q: "How do I say this month in Kannada?",
        a: 'Say <span lang="kn">ಈ ತಿಂಗಳು</span>, ī tiṅgaḷu.',
      },
      {
        q: "Which Hindu month is Ugadi in?",
        a: 'Ugadi is the first day of <span lang="kn">ಚೈತ್ರ</span>, the first month, in March or April.',
      },
      {
        q: "What are the days of the week?",
        a: 'They are on the <a href="/days-in-kannada/">days in Kannada</a> page, from Sunday to Saturday.',
      },
    ],
    og: { from: "January", to: "ಜನವರಿ" },
    keywords: "months in kannada 4,400",
  },
  {
    slug: "days-in-kannada",
    kind: "reference",
    name: "Days of the week",
    title: "Days of the week in Kannada, Sunday to Saturday",
    description:
      "The 7 days of the week in Kannada, from ಭಾನುವಾರ, Sunday, to ಶನಿವಾರ, Saturday, with how to say each one, what it is named after, and today, tomorrow and yesterday.",
    h1: "Days of the week in Kannada",
    intro:
      'The days of the week in Kannada all end in <span lang="kn">ವಾರ</span>, from <span lang="kn">ಭಾನುವಾರ</span>, Sunday, to <span lang="kn">ಶನಿವಾರ</span>, Saturday. <span lang="kn">ವಾರ</span> by itself also means a week.',
    table: "days",
    tiles: ["ಭಾನು", "ಸೋಮ", "ಬುಧ", "ಶನಿ"],
    faq: [
      {
        q: "What is the first day of the week?",
        a: 'Sunday, <span lang="kn">ಭಾನುವಾರ</span>. Saturday, <span lang="kn">ಶನಿವಾರ</span>, is the 7th.',
      },
      {
        q: "Why does Sunday have 2 names?",
        a: 'Both begin with a word for the sun: <span lang="kn">ಭಾನು</span> and <span lang="kn">ಆದಿತ್ಯ</span>. <span lang="kn">ಭಾನುವಾರ</span> is the one phones and calendars show.',
      },
      {
        q: "What are the months?",
        a: 'January to December and the 12 Hindu months are on the <a href="/months-in-kannada/">months in Kannada</a> page.',
      },
    ],
    og: { from: "Sunday", to: "ಭಾನುವಾರ" },
    keywords: "days in kannada 1,900",
  },
  {
    slug: "fruits-in-kannada",
    kind: "reference",
    name: "Fruits",
    title: "Fruit names in Kannada and English, with how to say them",
    description:
      "Fruit names in Kannada and English: mango is ಮಾವು, apple is ಸೇಬು and watermelon is ಕಲ್ಲಂಗಡಿ. 19 fruits in Kannada script, each with how to say it.",
    h1: "Fruit names in Kannada",
    intro:
      'Here are 19 fruit names in Kannada, with how to say each one. A ripe fruit is <span lang="kn">ಹಣ್ಣು</span>, said haṇṇu.',
    table: "fruits",
    tiles: ["ಮಾವು", "ಸೇಬು", "ಹಲಸು", "ನಿಂಬೆ"],
    faq: [
      {
        q: "When do I add ಹಣ್ಣು to a name?",
        a: 'To speak of the fruit rather than the tree: <span lang="kn">ಬಾಳೆ</span> is the banana plant or its fruit, and <span lang="kn">ಬಾಳೆಹಣ್ಣು</span> is the fruit. Mango becomes <span lang="kn">ಮಾವಿನ ಹಣ್ಣು</span>, māvina haṇṇu.',
      },
      {
        q: "What is a raw fruit called?",
        a: '<span lang="kn">ಕಾಯಿ</span>, said kāyi. The same word ends many vegetable names, such as <span lang="kn">ಸೌತೆಕಾಯಿ</span>, cucumber.',
      },
      {
        q: "Where are the vegetables?",
        a: 'On the <a href="/vegetables-in-kannada/">vegetable names in Kannada</a> page.',
      },
    ],
    og: { from: "Mango", to: "ಮಾವು" },
    keywords: "fruits name in kannada 2,900",
  },
  {
    slug: "vegetables-in-kannada",
    kind: "reference",
    name: "Vegetables",
    title: "Vegetable names in Kannada and English, with how to say them",
    description:
      "Vegetable names in Kannada and English: onion is ಈರುಳ್ಳಿ, potato is ಆಲೂಗಡ್ಡೆ and okra is ಬೆಂಡೆಕಾಯಿ. 27 vegetables in Kannada script, each with how to say it.",
    h1: "Vegetable names in Kannada",
    intro:
      'Here are 27 vegetable names in Kannada, with how to say each one. A vegetable is <span lang="kn">ತರಕಾರಿ</span>, said tarakāri.',
    table: "vegetables",
    tiles: ["ಕೋಸು", "ಬದನೆ", "ಬೆಂಡೆ", "ಶುಂಠಿ"],
    faq: [
      {
        q: "Why do so many names end in ಕಾಯಿ?",
        a: '<span lang="kn">ಕಾಯಿ</span> is an unripe fruit or a pod. Vegetables that grow as one have it at the end: <span lang="kn">ಬದನೆಕಾಯಿ</span>, eggplant, and <span lang="kn">ನುಗ್ಗೆಕಾಯಿ</span>, drumstick. Many people also say the short name, such as <span lang="kn">ಬದನೆ</span>.',
      },
      {
        q: "Where are the fruits?",
        a: 'On the <a href="/fruits-in-kannada/">fruit names in Kannada</a> page.',
      },
    ],
    og: { from: "Onion", to: "ಈರುಳ್ಳಿ" },
    keywords: "vegetables name in kannada 2,400",
  },
  {
    slug: "colors-in-kannada",
    kind: "reference",
    name: "Colors",
    title: "Colors in Kannada and English, with how to say them",
    description:
      "Colors in Kannada and English: red is ಕೆಂಪು, blue is ನೀಲಿ and green is ಹಸಿರು. 12 color names in Kannada script, each with how to say it and use it.",
    h1: "Colors in Kannada",
    intro:
      'Here are 12 colors in Kannada, with how to say each one. A color is <span lang="kn">ಬಣ್ಣ</span>, said baṇṇa.',
    table: "colors",
    tiles: ["ಕೆಂಪು", "ನೀಲಿ", "ಬಿಳಿ", "ಕಪ್ಪು"],
    faq: [
      {
        q: "How do I use a color with a noun?",
        a: 'Put it before the noun, as in English: <span lang="kn">ಕೆಂಪು ಹೂವು</span>, kempu hūvu, is a red flower.',
      },
      {
        q: "Which colors take the word ಬಣ್ಣ?",
        a: 'The ones named after a fruit or a flower. <span lang="kn">ಕಿತ್ತಳೆ</span> is also the orange, <span lang="kn">ನೇರಳೆ</span> the jamun and <span lang="kn">ಗುಲಾಬಿ</span> the rose, so <span lang="kn">ಕಿತ್ತಳೆ ಬಣ್ಣ</span>, kittaḷe baṇṇa, makes it clear you mean the color.',
      },
      {
        q: "Where are more Kannada words?",
        a: 'See <a href="/fruits-in-kannada/">fruits</a>, <a href="/animals-in-kannada/">animals</a>, <a href="/days-in-kannada/">days</a> and <a href="/kannada-numbers/">numbers</a>.',
      },
    ],
    og: { from: "Red", to: "ಕೆಂಪು" },
    keywords: "colours in kannada 1,300",
  },
  {
    slug: "animals-in-kannada",
    kind: "reference",
    name: "Animals",
    title: "Animal names in Kannada and English, with how to say them",
    description:
      "Animal names in Kannada and English: dog is ನಾಯಿ, cat is ಬೆಕ್ಕು and elephant is ಆನೆ. 38 animals and birds in Kannada script, each with how to say it.",
    h1: "Animal names in Kannada",
    intro:
      'Here are 38 animal names in Kannada, birds and fish included, with how to say each one. An animal is <span lang="kn">ಪ್ರಾಣಿ</span>, said prāṇi.',
    table: "animals",
    tiles: ["ಆನೆ", "ಹುಲಿ", "ನಾಯಿ", "ಹಸು"],
    faq: [
      {
        q: "How do I say more than 1 animal?",
        a: 'Add <span lang="kn">ಗಳು</span>: <span lang="kn">ಆನೆ</span> is an elephant and <span lang="kn">ಆನೆಗಳು</span>, ānegaḷu, are elephants.',
      },
      {
        q: "What is a young animal called?",
        a: '<span lang="kn">ಮರಿ</span>, said mari, for most animals: <span lang="kn">ಆನೆ ಮರಿ</span> is a baby elephant. A calf is <span lang="kn">ಕರು</span>, karu.',
      },
      {
        q: "Where are more Kannada words?",
        a: 'See <a href="/colors-in-kannada/">colors</a>, <a href="/fruits-in-kannada/">fruits</a>, <a href="/vegetables-in-kannada/">vegetables</a> and <a href="/kannada-numbers/">numbers</a>.',
      },
    ],
    og: { from: "Elephant", to: "ಆನೆ" },
    keywords: "animals name in kannada 1,000",
  },
  {
    slug: "opposite-words-in-kannada",
    kind: "reference",
    name: "Opposite words",
    title: "Opposite words in Kannada, with English meanings",
    description:
      "Opposite words in Kannada with English meanings: ದೊಡ್ಡ is big and ಚಿಕ್ಕ is small, ಹಗಲು is day and ರಾತ್ರಿ is night. 51 pairs, with how to say each word and a short test.",
    h1: "Opposite words in Kannada",
    intro:
      'Each pair of opposite words in Kannada here has its meaning and how to say it. In school the opposite of a word is its <span lang="kn">ವಿರುದ್ಧಾರ್ಥಕ ಪದ</span>, said viruddhārthaka pada.',
    table: "opposites",
    tiles: ["ದೂರ", "ಹತ್ತಿರ", "ಮೇಲೆ", "ಕೆಳಗೆ"],
    faq: [
      {
        q: "Can a word have more than 1 opposite?",
        a: 'Yes. <span lang="kn">ಆದಿ</span>, beginning, has <span lang="kn">ಅಂತ್ಯ</span>, end, and also <span lang="kn">ಅನಾದಿ</span>, without a beginning. The class 5 textbook gives <span lang="kn">ಅನಾದಿ</span>.',
      },
      {
        q: "Does every word starting with ಅ mean the opposite of something?",
        a: 'No. In <span lang="kn">ಅರಮನೆ</span>, palace, and <span lang="kn">ಅಡವಿ</span>, forest, the <span lang="kn">ಅ</span> is part of the word.',
      },
      {
        q: "Where are words with the same meaning?",
        a: 'On the <a href="/synonyms-in-kannada/">synonyms in Kannada</a> page.',
      },
    ],
    og: { from: "Big, small", to: "ದೊಡ್ಡ, ಚಿಕ್ಕ" },
    keywords: "opposite words in kannada 5,400",
  },
  {
    slug: "synonyms-in-kannada",
    kind: "reference",
    name: "Synonyms",
    title: "Synonyms in Kannada: words with the same meaning",
    description:
      "Synonyms in Kannada for 37 everyday words: the sun is ಸೂರ್ಯ, ರವಿ and ನೇಸರು, and a flower is ಹೂವು, ಪುಷ್ಪ and ಕುಸುಮ. With how to say each word and a short test.",
    h1: "Synonyms in Kannada",
    intro:
      'These synonyms in Kannada are for everyday words, grouped by subject. A word with the same meaning as another is a <span lang="kn">ಸಮಾನಾರ್ಥಕ ಪದ</span>. The everyday word comes first in each group.',
    table: "synonyms",
    tiles: ["ಸೂರ್ಯ", "ರವಿ", "ನೀರು", "ಜಲ"],
    faq: [
      {
        q: "Why does Kannada have so many words for 1 thing?",
        a: 'Many came from Sanskrit and are used next to the Kannada word: <span lang="kn">ಮರ</span> is Kannada and <span lang="kn">ವೃಕ್ಷ</span> is Sanskrit, and both are a tree.',
      },
      {
        q: "Can I swap one for another in a sentence?",
        a: 'Often, but the tone changes. <span lang="kn">ನೀರು</span> is the water you drink. <span lang="kn">ಜಲ</span> and <span lang="kn">ಉದಕ</span> are for poems, prayers and formal writing.',
      },
      {
        q: "Where are words with the opposite meaning?",
        a: 'On the <a href="/opposite-words-in-kannada/">opposite words in Kannada</a> page.',
      },
    ],
    og: { from: "Flower", to: "ಹೂವು, ಪುಷ್ಪ" },
    keywords: "synonyms in kannada 1,000",
  },
  {
    slug: "kannada-sandhi",
    kind: "reference",
    name: "Sandhi",
    title: "Kannada sandhi: the 10 kinds, with rules and examples",
    description:
      "Kannada sandhi explained in plain English: ಲೋಪ, ಆಗಮ and ಆದೇಶ, and the 7 Sanskrit sandhis, each with its rule, worked examples and a short test.",
    h1: "Kannada sandhi",
    intro:
      'Kannada sandhi is the change in sound when 2 words or parts of words join: <span lang="kn">ಮಳೆ</span>, rain, and <span lang="kn">ಕಾಲ</span>, season, make <span lang="kn">ಮಳೆಗಾಲ</span>. School grammar has 10 kinds, 3 Kannada and 7 Sanskrit.',
    table: "sandhi",
    tiles: ["ಲೋಪ", "ಆಗಮ", "ಗುಣ", "ಯಣ್"],
    faq: [
      {
        q: "Which sandhis are vowel sandhis?",
        a: '6 of them: <span lang="kn">ಲೋಪ, ಆಗಮ, ಸವರ್ಣದೀರ್ಘ, ಗುಣ, ವೃದ್ಧಿ</span> and <span lang="kn">ಯಣ್</span>. They are called <span lang="kn">ಸ್ವರಸಂಧಿ</span>. The other 4, <span lang="kn">ಆದೇಶ, ಜಶ್ತ್ವ, ಶ್ಚುತ್ವ</span> and <span lang="kn">ಅನುನಾಸಿಕ</span>, are consonant sandhis, <span lang="kn">ವ್ಯಂಜನಸಂಧಿ</span>.',
      },
      {
        q: "What is the difference between ಆದೇಶ and ಜಶ್ತ್ವ?",
        a: 'Look at which word changes. In <span lang="kn">ಆದೇಶ</span> it is the start of the second word: <span lang="kn">ಮಳೆ + ಕಾಲ = ಮಳೆಗಾಲ</span>. In <span lang="kn">ಜಶ್ತ್ವ</span> it is the end of the first: <span lang="kn">ವಾಕ್ + ದೇವಿ = ವಾಗ್ದೇವಿ</span>.',
      },
      {
        q: "What is the difference between sandhi and samasa?",
        a: 'Sandhi is about the sounds where 2 words meet. <a href="/kannada-samasa/">Samasa</a> is about the meaning of the new word. 1 word can show both: <span lang="kn">ಮಳೆಗಾಲ</span> is an <span lang="kn">ಆದೇಶಸಂಧಿ</span> and a <span lang="kn">ತತ್ಪುರುಷ ಸಮಾಸ</span>.',
      },
    ],
    og: { from: "ಮಳೆ + ಕಾಲ", to: "ಮಳೆಗಾಲ" },
    keywords: "kannada sandhi 1,900",
  },
  {
    slug: "kannada-samasa",
    kind: "reference",
    name: "Samasa",
    title: "Kannada samasa: the 8 kinds, with rules and examples",
    description:
      "Kannada samasa explained in plain English: the 8 kinds from ತತ್ಪುರುಷ to ಗಮಕ, how to split a compound word, worked examples and a short test.",
    h1: "Kannada samasa",
    intro:
      'A Kannada samasa is 2 or more words joined into 1 by their meaning: <span lang="kn">ಅರಸನ ಮನೆ</span>, the king\'s house, becomes <span lang="kn">ಅರಮನೆ</span>, a palace. School grammar has 8 kinds.',
    table: "samasa",
    tiles: ["ಅರ", "ಮನೆ", "ಅಂ", "ಗೈ"],
    faq: [
      {
        q: "How do I tell ದ್ವಿಗು from ಬಹುವ್ರೀಹಿ when both start with a number?",
        a: 'Ask what the word names. <span lang="kn">ಮುಕ್ಕಣ್ಣು</span>, 3 eyes, names the eyes, so it is <span lang="kn">ದ್ವಿಗು</span>. <span lang="kn">ಮುಕ್ಕಣ್ಣ</span>, the one with 3 eyes, names Shiva, so it is <span lang="kn">ಬಹುವ್ರೀಹಿ</span>.',
      },
      {
        q: "How do I tell ತತ್ಪುರುಷ from ಕರ್ಮಧಾರಯ?",
        a: 'Split the word. If the first part is a noun with a case ending, such as <span lang="kn">ಅರಸನ</span>, it is <span lang="kn">ತತ್ಪುರುಷ</span>. If it describes the second part, such as <span lang="kn">ಹಿರಿದು</span>, big, it is <span lang="kn">ಕರ್ಮಧಾರಯ</span>.',
      },
      {
        q: "Why do the letters change when the words join?",
        a: 'That is <a href="/kannada-sandhi/">sandhi</a>. In <span lang="kn">ಹೊಸಗನ್ನಡ</span> the <span lang="kn">ಕ</span> of <span lang="kn">ಕನ್ನಡ</span> becomes <span lang="kn">ಗ</span>.',
      },
    ],
    og: { from: "ಅರಸನ + ಮನೆ", to: "ಅರಮನೆ" },
    keywords: "samasa in kannada 1,000",
  },
  {
    slug: "fonts",
    twin: "kn/fonts",
    kind: "fonts",
    name: "Fonts",
    title: `Kannada fonts: free download of ${FONTS.length} Unicode fonts, with a live preview`,
    description: `Free Kannada fonts to download: ${FONTS.length} Unicode fonts in sans serif, serif, handwriting and display styles, with a preview of your text and install steps.`,
    h1: "Kannada fonts",
    intro: `${FONTS.length} free Kannada Unicode fonts under the SIL Open Font License. Type in the box to see your text in each one, filter by style, and download the ones you like.`,
    faq: [
      {
        q: "How do I install a Kannada font?",
        a: "Download the zip and unpack it. On Windows, double-click each .ttf file and choose <b>Install</b>. On a Mac, double-click it and choose <b>Install</b> in Font Book. Restart Word or any app that was open, and the font appears in its font list. The steps for Android and iPhone are on this page.",
      },
      {
        q: "Which Kannada font should I use in Word?",
        a: "Any Unicode Kannada font. Noto Sans Kannada, Neha Sans and Hind Mysuru read well on screen; Noto Serif Kannada, Neha Serif and Tiro Kannada suit printed letters and books. Nirmala UI and Tunga come with Windows. Text set in a Unicode font stays Kannada when you send it, search it or open it on a phone.",
      },
      {
        q: "Where can I find stylish Kannada fonts?",
        a: "Choose <b>Display</b> or <b>Handwriting</b> above the list. Baloo Tamma 2, Padyakke Expanded One and Akaya Kanadaka are made for headings, posters and invitations, and Gari, Nanni, Karnata GTN and Navilu look handwritten. All of them are free to use in print, videos and on the web.",
      },
      {
        q: "Can I use these fonts in commercial work?",
        a: "Yes. Every font here is under the SIL Open Font License 1.1, which lets you use it in any work, printed or online, paid or free, and embed it in documents, apps and websites. The one thing it rules out is selling the font files by themselves.",
      },
      {
        q: "Why does Kannada show as boxes or symbols?",
        a: 'Empty boxes mean the device has no Kannada font for Unicode text; install one of these. Symbols such as <code>PÀ£ÀßqÀ</code> mean the text was typed in an old Nudi or Baraha font, which stores Latin codes in place of Kannada letters; the <a href="/nudi-to-unicode/">Nudi to Unicode converter</a> turns it into Kannada that any Unicode font can show.',
      },
      {
        q: "Are Nudi fonts Unicode?",
        a: 'Some are. Nudi 01 e and the other fonts of Nudi 4 and 5, and the Baraha ANSI fonts such as BRH Kannada, draw Kannada shapes over Latin codes, so the text only reads right in those fonts. The Nudi Unicode fonts that come with Nudi 6.0 are Unicode. The <a href="/fonts/nudi/">Nudi fonts page</a> says where to get both and how to convert old text.',
      },
      {
        q: "Where can I download Nudi 6.0?",
        a: 'From <a href="https://kagapa.com">kagapa.com</a>, the site of the Kannada Ganaka Parishat, which makes Nudi. To type on the same KGP layout without installing anything, use the <a href="/kannada-keyboard/">Kannada keyboard</a>. Keyman has it free for Windows, Mac, Linux, Android and iPhone as the <a href="https://keyman.com/keyboards/kannada_kgp">Kannada KGP keyboard</a>.',
      },
      {
        q: "What do the shaping tests check?",
        a: `Our test tool, <a href="${FONTQA}">fontqa</a>, sets ${SHAPING_CASES.toLocaleString("en-US")} Kannada strings in each font with HarfBuzz, the text engine in Chrome, Firefox, Android and LibreOffice. It checks that every letter has a glyph, every cluster stacks as an ottakshara, and no marks collide. A collision is for a reader to check, since some designs join strokes on purpose. Every result is in the <a href="${FONTQA_DATA}">fontqa dataset</a>.`,
      },
    ],
    og: { from: "Kannada", to: "ಕನ್ನಡ" },
    keywords: "kannada font 18,100; kannada fonts 18,100; kannada fonts download 8,100; kannada font download 8,100; kannada unicode font 6,600; kannada stylish fonts 1,900",
  },
  ...FONTS.map(fontPage),
  {
    slug: "fonts/nudi",
    parent: "fonts",
    kind: "font",
    font: "nudi",
    name: "Nudi fonts",
    title: "Nudi font download: the Nudi Unicode and legacy Kannada fonts",
    description: "Where to download the Nudi Kannada fonts from KaGaPa, how Nudi Uni 01 e differs from Nudi 01 e, and how to convert old Nudi text to Unicode.",
    h1: "Nudi fonts",
    intro: "The Nudi fonts come from the Kannada Ganaka Parishat (KaGaPa), with the Nudi typing software. The Unicode ones, such as Nudi Uni 01 e, work like any Kannada font. The legacy ones, such as Nudi 01 e, store Latin codes, so their text needs converting before other fonts or search engines can read it.",
    body: [
      `KaGaPa offers every Nudi font in 1 free download, <a href="${NUDI_ZIP}">Fonts.zip on kagapa.in</a>, and the Nudi 6.0 typing software on <a href="https://kagapa.com">kagapa.com</a>. The fonts state no license, so we link to KaGaPa instead of hosting them.`,
      "<b>Unicode Nudi fonts</b> have Uni in the name: NUDI UNI 01E to NUDI UNI 20K, and NudiUni01e to NudiUni10k. Text set in them is ordinary Kannada Unicode, the same as in any font on this page, so you can change the font, search the text and open it on a phone.",
      '<b>Legacy Nudi fonts</b> have no Uni in the name: Nudi 01 e to Nudi 18 k, NUDI 19 E to NUDI 28 K, and Nudi B Akshara. They were made for Nudi 4 and 5, which typed Latin codes that only these fonts draw as Kannada. Open such a file in another font and you see letters like <code>PÀ£ÀßqÀ</code>. The <a href="/nudi-to-unicode/">Nudi to Unicode converter</a> turns that text into Unicode, and the <a href="/unicode-to-nudi/">Unicode to Nudi converter</a> goes the other way for offices that still need it.',
      `We ran our ${SHAPING_CASES.toLocaleString("en-US")} shaping tests on the Unicode Nudi fonts. Most pass between 2,077 and 2,133 of them; the misses are strings drawn exactly like another string, marks that touch, and the newest letters U+0CDC, <span lang="kn">ೝ</span> and <span lang="kn">ೳ</span>. NudiParijatha is the exception: its clusters do not stack in browsers or on Android, though they may in Mac apps. The <a href="${FONTQA_DATA}">fontqa dataset</a> has every result.`,
      'To type in KGP, the Nudi layout, without installing anything, use the <a href="/kannada-keyboard/">Kannada keyboard</a>.',
    ],
    faq: [
      {
        q: "Is Nudi a Unicode font?",
        a: "Nudi Uni 01 e and the other fonts with Uni in the name are Unicode. Nudi 01 e and the other fonts of Nudi 4 and 5 are not: they draw Kannada over Latin codes, so the text reads right only in a Nudi font.",
      },
      {
        q: "How do I convert Nudi text to Unicode?",
        a: 'Paste it or open the Word, PDF or text file in the <a href="/nudi-to-unicode/">Nudi to Unicode converter</a>. It runs in your browser, so the file stays on your device, and it marks anything it could not convert.',
      },
      {
        q: "Which free Kannada font can replace Nudi?",
        a: 'For text that is already Unicode, any font on the <a href="/fonts/">fonts page</a>: Noto Sans Kannada or Neha Sans for a plain look, Noto Serif Kannada or Tiro Kannada for print. They are free under the SIL Open Font License.',
      },
    ],
    og: { from: "Nudi 01 e", to: "ನುಡಿ" },
    keywords: "nudi font 720; nudi font download 480",
  },
  {
    slug: "spell-check",
    twin: "kn/spell-check",
    kind: "project",
    name: "Spell check",
    title: "Kannada spell check: a Hunspell dictionary for LibreOffice and Firefox",
    description:
      "A Kannada spell-check dictionary for LibreOffice and Firefox that accepts 90.2% of the words in Kannada Wikipedia text.",
    h1: "Kannada spell check",
    intro:
      'A Kannada Hunspell dictionary for LibreOffice and Firefox, with an analyzer, a stemmer and sound-alike keys generated from the same paradigm rules. The <a href="/editor/">Kannada editor</a> checks spelling with it as you type.',
    art: "spell",
    schema: "CreativeWork",
    licenses: [MIT, APACHE, ODBL, CC_BY],
    sections: [
      {
        id: "what",
        paragraphs: [
          "In LibreOffice and Firefox it underlines the Kannada words it does not know and suggests spellings for them.",
          `The <a href="/editor/">editor</a> uses the same dictionary and word forms. Words it does not know get a wavy underline; select one for up to 5 spellings, or add it to your dictionary on this device. It runs on your device, and nothing you type is uploaded. The engine is ${repoLink(SPELL_REPO)}, compiled to WebAssembly.`,
        ],
      },
      {
        id: "result",
        paragraphs: ["It accepts 90.2% of held-out words. hunspell-kn 1.0.3, the dictionary Fedora ships, from 2009, accepts 65.7%."],
        stats: [
          { value: "90.2%", label: "Open Kannada kn_IN" },
          { value: "65.7%", label: "hunspell-kn 1.0.3, from 2009" },
        ],
      },
      {
        id: "method",
        paragraphs: [
          "Every 10th article of the Kannada Wikipedia dump of 1 November 2026 is held out, 2.2 million words, and the dictionaries are built from the other articles.",
        ],
      },
      {
        id: "downloads",
        items: [
          `<b>LibreOffice:</b> download <a href="${SPELL_OXT}">kannada-spell-kn_IN-0.1.0.oxt</a>, add it with Tools &gt; Extensions &gt; Add, and restart LibreOffice. Open Tools &gt; Options (on a Mac, LibreOffice &gt; Preferences), then Languages and Locales &gt; General. Turn on Complex text layout and choose Kannada. For a document you already have, select the text and choose Kannada in Tools &gt; Language &gt; For Selection.`,
          "<b>Firefox:</b> the add-on will come through addons.mozilla.org, because Firefox only installs add-ons that Mozilla has signed.",
          `<b>Hunspell:</b> <a href="https://github.com/openkannada/kannada-spell/tree/main/dict">kn_IN.aff, kn_IN.dic, kn_IN-wikipedia.dic and kn_IN-government.dic</a>. Load the 3 word lists together with <code>-d kn_IN,kn_IN-wikipedia,kn_IN-government</code>. The source is ${repoLink("https://github.com/openkannada/kannada-spell")}.`,
        ],
      },
      {
        id: "license",
        items: [
          "Code: MIT OR Apache-2.0.",
          "The dictionary, <code>kn_IN</code>: ODbL-1.0, derived from Alar by V. Krishna.",
          "The Wikipedia word list: CC BY 4.0.",
          "The government word list: CC BY 4.0.",
          "The speller the editor loads, built from all 3 lists: ODbL-1.0 as a whole.",
          ...SPELLER_CREDITS,
        ],
      },
    ],
    faq: [],
    og: { from: "ಬಾಷೆ", to: "ಭಾಷೆ" },
    keywords: "",
  },
  {
    slug: "dictionary",
    twin: "kn/dictionary",
    kind: "project",
    name: "Dictionary",
    title: "English to Kannada dictionary: Kannada words, spellings and meanings",
    description:
      "An English to Kannada dictionary: the Kannada words for each English word, with ISO 15919 and Baraha spellings, part of speech and meanings from Alar.",
    h1: "English to Kannada dictionary",
    intro:
      "An English to Kannada dictionary, with 1 page per English word. Each page gives the Kannada words with their ISO 15919 and Baraha spellings, the part of speech, and what each Kannada word means in English, from the Alar dictionary.",
    art: "dictionary",
    schema: "CreativeWork",
    licenses: [ODBL, MIT, APACHE],
    sections: [
      {
        id: "what",
        paragraphs: [
          'The page for an English word, such as <i>village</i>, lists the Kannada words for it, such as <span lang="kn">ಹಳ್ಳಿ</span>, each with its ISO 15919 spelling, <kbd>haḷḷi</kbd>, and the Baraha spelling to type it, <kbd>haLLi</kbd>. The meanings come from the Alar dictionary by V. Krishna.',
          'The dictionary\'s search takes English or Kannada. It finds words that sound alike, and it finds a Kannada word from its inflected forms: <span lang="kn">ಹಳ್ಳಿಗಳಲ್ಲಿ</span>, in the villages, finds the page for <i>village</i>.',
        ],
      },
      {
        id: "result",
        stats: [
          { value: "47.8%", label: "of Kannada words in running text find a page, with inflected forms" },
          { value: "3,798", label: "English word pages" },
          { value: "13,887", label: "distinct Kannada words on those pages" },
        ],
      },
      {
        id: "method",
        paragraphs: [
          'The text is the 2.2 million held-out words of Kannada Wikipedia that the <a href="/spell-check/">spell checker</a> is measured on. By the exact word alone, 21.7% of its running words find a page. Counted once each, 1.6% of distinct words find a page by the exact word, and 21.6% with forms. Search matches each page\'s main Kannada word and the next 4, 10,827 Kannada words in all.',
          "The main Kannada word of 100 pages was checked in 2 independent reviews.",
        ],
      },
      {
        id: "limits",
        items: [
          'About 1 page in 4 leads with a Kannada word whose modern meaning differs, such as <span lang="kn">ವರ್ತನೆ</span> for <i>profession</i>. In the 2 reviews, the main word was judged fine on 27 and 28 pages, and wrong on 25 and 24.',
          "86 of the 400 most frequent English words, such as <i>house</i> and <i>water</i>, have a page: the words where Alar and Ziegler's 1876 dictionary give the same main Kannada word. The rest, such as <i>home</i>, have none yet.",
        ],
      },
      {
        id: "next",
        items: [
          "A Kannada reader's check of the main word on the most searched pages.",
          "Example sentences, only from an openly licensed source and with attribution. None are made up, and none are on the site yet.",
          'Words from 2 public-domain dictionaries: Ziegler\'s English-Kannada school dictionary of 1876 and Kittel\'s Kannada-English dictionary of 1894. In a pilot on 20 pages of each, <a href="/ocr/">Open Kannada OCR</a> v0.2 misread 7.6% of Kannada characters in Ziegler, against 12.4% for Tesseract\'s stock Kannada model, and 22.7% in Kittel, against 30.1%. These are first measurements, on 60 lines of each book transcribed from the scans. A Kannada reader has not checked those transcriptions yet.',
          'Ziegler comes first, since its Kannada reads well enough to proofread. Kittel needs a model trained on its old letters, such as <span lang="kn">ಱ</span> and <span lang="kn">ೞ</span>, and its type. English headwords with pronunciation marks come out exactly right fewer than 1 time in 10 so far, 6.2% in Ziegler and 7.5% in Kittel, because Tesseract\'s English model lacks the marks.',
        ],
      },
      {
        id: "sources",
        items: [
          'Meanings and Kannada words: <a href="https://alar.ink">Alar</a>, the Kannada-English dictionary by V. Krishna, under ODbL-1.0. The English to Kannada index built from it is ODbL-1.0 too.',
          'Inflected-form search: the <a href="/spell-check/">spell checker</a>\'s analyzer, compiled to WebAssembly, under MIT OR Apache-2.0. Its stem list is derived from Alar and is ODbL-1.0.',
          "Sound-alike search: the spell checker's sound-alike keys, under MIT OR Apache-2.0.",
          'ISO 15919 and Baraha spellings: <a href="https://github.com/openkannada/kannadi">kannadi</a>, under MIT OR Apache-2.0.',
          "The order of meanings: word counts from Kannada Wikipedia. Only the counts are used; Wikipedia's text is CC BY-SA 4.0.",
          'The choice of English words: ranks from <a href="https://github.com/hermitdave/FrequencyWords">FrequencyWords</a> by Hermit Dave, under CC BY-SA 4.0. Only the ranks are used.',
          "Confirming the main word on everyday pages: Ziegler's English-Kannada school dictionary of 1876, public domain, read with OCR and not proofread. Its index is CC BY 4.0. Nothing on a page comes from it.",
        ],
      },
      { id: "downloads", paragraphs: [SOON] },
      {
        id: "license",
        items: ["Data: ODbL-1.0.", "Code: MIT OR Apache-2.0.", ALAR_CREDIT],
      },
    ],
    faq: [],
    og: { from: "village", to: "ಹಳ್ಳಿ" },
    keywords: "",
  },
  {
    slug: "ocr",
    twin: "kn/ocr",
    kind: "project",
    name: "OCR",
    title: "Kannada OCR: a Tesseract model for old Kannada print",
    description:
      "A Tesseract model that turns old printed Kannada books into text and misreads fewer characters than stock Tesseract.",
    h1: "Kannada OCR",
    intro:
      "A fine-tuned Tesseract model for Kannada print, especially old print. On old printed books it reads fewer characters wrong than stock Tesseract.",
    art: "scan",
    schema: "CreativeWork",
    licenses: [MIT, APACHE],
    sections: [
      {
        id: "what",
        paragraphs: [
          "OCR turns a scanned page into text you can search, copy and edit. This model is Tesseract, trained further on Kannada print, especially old print.",
        ],
      },
      {
        id: "result",
        paragraphs: ["The share of characters read wrong, lower is better, for version 0.3 of the model against stock Tesseract for Kannada:"],
        compare: {
          head: ["Test set", "Open Kannada 0.3", "Stock Tesseract"],
          rows: [
            ["Old printed books, 60 Wikisource pages", "5.8%", "8.7%"],
            ["Degraded words, 400", "14.8%", "24.4%"],
            ["MILE pages from IISc, 30", "5.5%", "7.3%"],
            ["MILE lines from IISc, 600", "2.7%", "3.8%"],
          ],
          ours: 1,
        },
        items: [
          '<b>English words in Kannada text:</b> the model has no Latin letters, so <code>kocr read</code> reads each page again with Tesseract\'s English model and keeps the words that are clearly English. On 122 test lines that mix English words with Kannada, it reads 9.9% of characters wrong, against 27.4% for the model alone. On 39 whole test pages with English words, it reads 6.5% wrong, against 7.9%. <a href="https://github.com/openkannada/kannada-ocr#pages-with-english-words">How to run it</a>.',
        ],
      },
      {
        id: "method",
        items: ["Tesseract fine-tuned on Wikisource lines and on synthetic lines in openly licensed fonts, including 2 revivals of 19th-century Kannada metal type, with the character error rate measured on held-out samples with Tesseract 5.5.5 on 3 December 2026."],
      },
      { id: "downloads", items: [`<b>kan_ft_ofl4 0.3.0:</b> <a href="https://github.com/openkannada/kannada-ocr/releases/download/v0.3.0/kan_ft_ofl4.traineddata">kan_ft_ofl4.traineddata</a>, for Tesseract 5, from the <a href="https://github.com/openkannada/kannada-ocr/releases/tag/v0.3.0">0.3.0 release</a>. The source is ${repoLink("https://github.com/openkannada/kannada-ocr")}.`] },
      { id: "license", items: ["Code: MIT OR Apache-2.0.", "The model: Apache-2.0."] },
    ],
    faq: [],
    og: { from: "Print", to: "ಕನ್ನಡ ಪುಸ್ತಕ" },
    keywords: "",
  },
  {
    slug: "ai-benchmark",
    twin: "kn/ai-benchmark",
    kind: "project",
    name: "AI benchmark",
    title: "The Kannada token tax: what Kannada costs in AI tokenizers",
    description:
      "The same text costs between 1.1 and 8.3 times as many tokens in Kannada as in English, depending on the AI tokenizer.",
    h1: "The Kannada token tax",
    intro:
      "The token tax is how many tokens Kannada text costs compared with the same text in English. In public tokenizers, Kannada costs between 1.1 and 8.3 times as many.",
    art: "benchmark",
    schema: "Dataset",
    licenses: [CC_BY],
    sections: [
      {
        id: "what",
        paragraphs: [
          "AI models read and write text as tokens. This benchmark counts the tokens that public tokenizers spend on Kannada text and on the same text in English. The result is a ratio, Kannada tokens per English token: at 2, the Kannada text takes twice as many tokens.",
        ],
      },
      {
        id: "result",
        paragraphs: [
          "Kannada costs between 1.1 and 8.3 times as many tokens as English, depending on the tokenizer. The benchmark covers 12 distinct tokenizers; the table shows 7 of them, with the 95% interval of each ratio.",
        ],
        table: {
          rows: [
            { name: "cl100k", ratio: 8.27, low: 8.06, high: 8.48 },
            { name: "Qwen 2.5", ratio: 6.52, low: 6.37, high: 6.68 },
            { name: "Kimi", ratio: 3.42, low: 3.35, high: 3.5 },
            { name: "o200k", ratio: 1.83, low: 1.8, high: 1.87 },
            { name: "Gemma 4", ratio: 1.7, low: 1.65, high: 1.74 },
            { name: "Sarvam", ratio: 1.35, low: 1.32, high: 1.38 },
            { name: "Sarvam-1", ratio: 1.14, low: 1.12, high: 1.17 },
          ],
        },
      },
      {
        id: "method",
        items: [
          "960 English segments from WMT24++, with professional Kannada translations, from 170 documents.",
          "23,778 Kannada words and 32,262 English words.",
          "Tokens are counted without special tokens.",
          "The 95% intervals come from resampling whole documents.",
          "Measured on 16 November 2026.",
        ],
      },
      {
        id: "limits",
        items: [
          "All the text comes from 1 source.",
          "Tokens are not price.",
          "Claude and Gemini are not measured, because their tokenizers are not public.",
          "Llama 3.1, Llama 4, Gemma 3 and Tiny Aya are not measured, because their tokenizers are gated.",
        ],
      },
      { id: "downloads", items: [`The token counts, the test suite with answer keys, and the scripts that rerun both: ${repoLink("https://github.com/openkannada/kannada-llm-bench")}.`] },
      { id: "license", paragraphs: ["The results: CC BY 4.0."] },
    ],
    faq: [],
    og: { from: "English", to: "ಕನ್ನಡ" },
    keywords: "",
  },
  {
    slug: "about",
    twin: "kn/about",
    kind: "info",
    name: "About",
    title: "About Open Kannada: free, open-source tools for Kannada",
    description:
      "Open Kannada makes free, open-source tools so that Kannada works properly on computers: conversion of old documents, typing, fonts, spelling and OCR.",
    h1: "About Open Kannada",
    intro:
      "Open Kannada makes free, open-source tools so that Kannada works properly on computers. That covers converting old documents to Unicode, typing in Kannada, fonts that draw every letter correctly, spelling, and reading old printed books with OCR. Everything is free to use, and the code is open for anyone to read, check and improve.",
    body: "about",
    faq: [],
    og: { from: "Kannada", to: "ಕನ್ನಡ" },
    keywords: "",
  },
  {
    slug: "contribute",
    twin: "kn/contribute",
    kind: "info",
    name: "Contribute",
    title: "Contribute to Open Kannada: conversions, reading, type and code",
    description:
      "How to help Open Kannada: report a bad conversion, check Kannada text, draw letters for open fonts, or send code to kannadi on GitHub.",
    h1: "Contribute",
    intro:
      "Open Kannada needs people who read, write, type and build in Kannada. Here is how to help, from a fix of 1 word to a new font.",
    body: "contribute",
    faq: [],
    og: { from: "Help", to: "ನೆರವು" },
    keywords: "",
  },
  {
    slug: "press",
    twin: "kn/press",
    kind: "info",
    name: "Press kit",
    title: "Open Kannada press kit: logos, descriptions and facts",
    description:
      "Logos, colors, short descriptions, bios of the founding members, screenshots and sourced facts about Open Kannada and kannadi, for articles and talks.",
    h1: "Press kit",
    intro:
      "Logos, descriptions, bios, screenshots and facts about Open Kannada and its first project, the kannadi editor. Use them as they are, with no need to ask.",
    body: "press",
    faq: [],
    og: { from: "Open Kannada", to: "ಕನ್ನಡ" },
    keywords: "",
  },
  {
    slug: "brand",
    twin: "kn/brand",
    kind: "info",
    name: "Brand",
    title: "Open Kannada names and logos: how to refer to the project",
    description:
      "Anyone may say their work is built with kannadi. Here is how to use the Open Kannada and kannadi names and logos, and which license covers each part.",
    h1: "Names and logos",
    intro:
      "Anyone may use our code and data, and the fonts we ship, under their licenses, and say that their work is built with kannadi. The names and logos say who made something, so they stay with this project.",
    body: "brand",
    faq: [],
    og: { from: "kannadi", to: "ಕನ್ನಡಿ" },
    keywords: "",
  },
  {
    slug: "privacy",
    kind: "info",
    name: "Privacy",
    title: "Privacy at Open Kannada: your files stay on your device",
    description:
      "The Open Kannada editor converts files in your browser and uploads nothing. No analytics, no cookies outside reader review, and what the contribute form keeps.",
    h1: "Privacy",
    intro:
      "The editor converts your files on your device, and the site runs no analytics. Only invited reviewers get a cookie. The only personal details kept are what you type into the contribute form, and the answers of invited reviewers.",
    body: "privacy",
    faq: [],
    og: { from: "Privacy", to: "ಖಾಸಗಿತನ" },
    keywords: "",
  },
  {
    slug: "scorecard",
    kind: "scorecard",
    held: true,
    quarter: "2026-Q4",
    name: "Scorecard",
    title: "Kannada readiness scorecard: how hard is computing in Kannada?",
    description: "12 everyday computer tasks, each scored for how close Kannada is to English, updated every quarter.",
    h1: "Kannada readiness scorecard",
    intro: "The Kannada readiness scorecard measures how much harder 12 everyday computer tasks are in Kannada than in English, from typing a letter to asking an AI model.",
    faq: [],
    og: { from: "English", to: "ಕನ್ನಡ" },
    keywords: "",
  },
  // Kannada pages, each the twin of an English page.
  {
    slug: "kn/nudi-to-unicode",
    lang: "kn",
    twin: "nudi-to-unicode",
    needsReview: true,
    kind: "tool",
    name: "ನುಡಿಯಿಂದ ಯೂನಿಕೋಡ್",
    title: "ನುಡಿಯಿಂದ ಯೂನಿಕೋಡ್ ಪರಿವರ್ತಕ: ಕನ್ನಡ ಆಸ್ಕಿ ಪಠ್ಯವನ್ನು ಯೂನಿಕೋಡ್‌ಗೆ",
    description:
      "ನುಡಿ ಮತ್ತು ಬರಹ ಫಾಂಟ್‌ಗಳ ಕನ್ನಡ ಆಸ್ಕಿ ಪಠ್ಯವನ್ನು ಟೈಪ್ ಮಾಡುತ್ತಿದ್ದಂತೆ ಯೂನಿಕೋಡ್‌ಗೆ ಬದಲಿಸಿ, ಇಲ್ಲವೇ Word ಅಥವಾ PDF ಫೈಲ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ. ಫೈಲ್‌ಗಳು ನಿಮ್ಮ ಬಳಿಯೇ ಉಳಿಯುತ್ತವೆ.",
    h1: "ನುಡಿಯಿಂದ ಯೂನಿಕೋಡ್ ಪರಿವರ್ತಕ",
    intro:
      'ನುಡಿ ಪಠ್ಯವನ್ನು, ಅಂದರೆ <code>PÀ£ÀßqÀ</code> ಎಂದು ಕಾಣುವ ಕನ್ನಡ ಆಸ್ಕಿಯನ್ನು, ಕನ್ನಡ ಎಂಬಂತೆ ಯೂನಿಕೋಡ್‌ಗೆ ಬದಲಿಸಿ.',
    converter: {
      direction: "to-unicode",
      from: "ನುಡಿ",
      to: "ಯೂನಿಕೋಡ್",
      sample: "J¯Áè ªÀiÁ£ÀªÀgÀÆ ¸ÀévÀAvÀægÁVAiÉÄÃ d¤¹zÁÝgÉ. WÀ£ÀvÉ ªÀÄvÀÄÛ ºÀPÀÄÌUÀ¼À°è ¸ÀªÀiÁ£ÀgÁVzÁÝgÉ.",
      result: "ಎಲ್ಲಾ ಮಾನವರೂ ಸ್ವತಂತ್ರರಾಗಿಯೇ ಜನಿಸಿದ್ದಾರೆ. ಘನತೆ ಮತ್ತು ಹಕ್ಕುಗಳಲ್ಲಿ ಸಮಾನರಾಗಿದ್ದಾರೆ.",
      reverse: "kn/unicode-to-nudi",
      aka: ["ಆಸ್ಕಿಯಿಂದ ಯೂನಿಕೋಡ್ ಪರಿವರ್ತಕ", "ನುಡಿ ಯೂನಿಕೋಡ್ ಪರಿವರ್ತಕ", "Nudi to Unicode converter"],
      measured: {
        text: "2002ರಲ್ಲಿ 35 ಕರ್ನಾಟಕ ಸರ್ಕಾರಿ ಪುಟಗಳಲ್ಲಿ ಟೈಪ್ ಮಾಡಿದ 9,047 ಪದಗಳನ್ನು ಬಳಸಿ ಈ ಪರಿವರ್ತಕವನ್ನು ಸಿದ್ಧಪಡಿಸಿದ್ದೇವೆ. ಯೂನಿಕೋಡ್‌ಗೆ ಪರಿವರ್ತಿಸಿ ಮತ್ತೆ ಹಿಂದಕ್ಕೆ ತಂದಾಗ, ಅವುಗಳಲ್ಲಿ 9,029 ಪದಗಳು ಟೈಪ್ ಮಾಡಿದಂತೆಯೇ, ಬೈಟ್‌ಗೆ ಬೈಟ್ ಹೊಂದುತ್ತವೆ. ಯೂನಿಕೋಡ್‌ನ ಪ್ರತಿ ಅಕ್ಷರ ಸರಿಯಿದೆಯೇ ಎಂಬುದನ್ನು ಇದು ಪರೀಕ್ಷಿಸುವುದಿಲ್ಲ.",
        method: "https://github.com/openkannada/kannadi/blob/main/docs/legacy-converter.md#unicode-to-legacy",
      },
    },
    howTitle: "ನುಡಿ ಫೈಲ್ ಅನ್ನು ಯೂನಿಕೋಡ್‌ಗೆ ಬದಲಿಸುವ ವಿಧಾನ",
    steps: [
      "ನುಡಿ ಪಠ್ಯವನ್ನು <b>ನುಡಿ</b> ಪೆಟ್ಟಿಗೆಯಲ್ಲಿ ಅಂಟಿಸಿ, ಇಲ್ಲವೇ Word, PDF, ಪಠ್ಯ ಅಥವಾ ವೆಬ್ ಪುಟದ ಫೈಲ್‌ಗಾಗಿ <b>ಅಪ್‌ಲೋಡ್</b> ಆರಿಸಿ. Word, PDF ಅಥವಾ ವೆಬ್ ಪುಟದ ಫೈಲ್‌ನಲ್ಲಿ ನುಡಿ, ಬರಹ, ಶ್ರೀಲಿಪಿ ಮುಂತಾದ, ಪರಿವರ್ತಕ ಓದಬಲ್ಲ ಹಳೆಯ ಫಾಂಟ್‌ಗಳಲ್ಲಿರುವ ಪಠ್ಯ ಮಾತ್ರ ಬದಲಾಗುತ್ತದೆ, ಇಂಗ್ಲಿಷ್ ಇಂಗ್ಲಿಷಾಗಿಯೇ ಉಳಿಯುತ್ತದೆ.",
      "ನೀವು ಟೈಪ್ ಮಾಡುತ್ತಿದ್ದಂತೆ <b>ಯೂನಿಕೋಡ್</b> ಪೆಟ್ಟಿಗೆಯಲ್ಲಿ ಫಲಿತಾಂಶ ಕಾಣುತ್ತದೆ. ಕನ್ನಡ ಅಕ್ಷರ ಸಿಗದ ಗ್ಲಿಫ್ ಗುಲಾಬಿ ಬಣ್ಣದಲ್ಲಿ ಗುರುತಾಗುತ್ತದೆ; ಅದನ್ನು ಸರಿಪಡಿಸಲು <b>ಸಂಪಾದಕದಲ್ಲಿ ತೆರೆ</b> ಆರಿಸಿ.",
      "ಯೂನಿಕೋಡ್ ಅನ್ನು ಎಲ್ಲಿ ಬೇಕಾದರೂ ಅಂಟಿಸಲು <b>ನಕಲಿಸು</b>, ಅಥವಾ Word ಫೈಲ್‌ಗಾಗಿ <b>ಡೌನ್‌ಲೋಡ್</b> ಆರಿಸಿ.",
    ],
    faq: [
      {
        q: "ಇದು ಯಾವ ಫಾಂಟ್‌ಗಳನ್ನು ಪರಿವರ್ತಿಸುತ್ತದೆ?",
        a: "ನುಡಿ 1 ರಿಂದ 5, ನುಡಿ ಬಿ-ಅಕ್ಷರ, BRH Kannada ಮುಂತಾದ ಬರಹ ANSI ಫಾಂಟ್‌ಗಳು, AkrutiKndPadma, ಶ್ರೀಲಿಪಿಯ Shree-Kan-0850 ಮತ್ತು SHREE-KAN7-0850, ಮತ್ತು Kan-Eng ಫಾಂಟ್‌ಗಳು. ಬೇರೆ ಹಳೆಯ ಫಾಂಟ್‌ಗಳನ್ನು ಇದು ಇನ್ನೂ ಓದುವುದಿಲ್ಲ. ಈಗಾಗಲೇ ಕನ್ನಡ ಅಕ್ಷರಗಳಾಗಿ ಕಾಣುವ ಪಠ್ಯ ಯೂನಿಕೋಡ್‌ನಲ್ಲೇ ಇದೆ, ಅದಕ್ಕೆ ಪರಿವರ್ತನೆ ಬೇಕಿಲ್ಲ.",
      },
      {
        q: "ಯೂನಿಕೋಡ್ ಪಠ್ಯವನ್ನು ಮತ್ತೆ ನುಡಿಗೆ ಬದಲಿಸಬಹುದೇ?",
        a: 'ಹೌದು, <a href="/kn/unicode-to-nudi/">ಯೂನಿಕೋಡ್‌ನಿಂದ ನುಡಿ ಪರಿವರ್ತಕ</a>ದಲ್ಲಿ. ಫಲಿತಾಂಶವನ್ನು ನುಡಿ ಅಥವಾ BRH ಫಾಂಟ್‌ನಲ್ಲಿ ಹಾಕಿ.',
      },
      {
        q: "ಪರಿವರ್ತನೆ ಸರಿಯಾಗಿದೆ ಎಂದು ತಿಳಿಯುವುದು ಹೇಗೆ?",
        a: "ಪರಿವರ್ತಕಕ್ಕೆ ಕನ್ನಡ ಅಕ್ಷರ ಸಿಗದ ಪ್ರತಿ ಗ್ಲಿಫ್ ಅನ್ನೂ ಫಲಿತಾಂಶದಲ್ಲಿ ಗುಲಾಬಿ ಬಣ್ಣದಲ್ಲಿ ಗುರುತಿಸಲಾಗುತ್ತದೆ. ಪ್ರತಿ ಗುರುತು ಏನು ಎಂದು ನೋಡಿ ಸರಿಪಡಿಕೆಯನ್ನು ಆರಿಸಲು <b>ಸಂಪಾದಕದಲ್ಲಿ ತೆರೆ</b> ಆರಿಸಿ. ಸಾದಾ ಪಠ್ಯದಲ್ಲಿರುವ ಇಂಗ್ಲಿಷ್ ಕೂಡ ನುಡಿಯಾಗಿಯೇ ಪರಿವರ್ತನೆಯಾಗುತ್ತದೆ, ಹಾಗಾಗಿ 3 ಅಕ್ಷರಕ್ಕಿಂತ ಉದ್ದದ ಅಥವಾ ದೊಡ್ಡಕ್ಷರಗಳಲ್ಲಿರುವ ಇಂಗ್ಲಿಷ್ ಪದ ಕಂಡರೆ ಪುಟ ತಿಳಿಸುತ್ತದೆ; ಇಂಗ್ಲಿಷ್ ಹಾಗೆಯೇ ಉಳಿಯಲು Word ಫೈಲ್‌ನಿಂದ ಅಂಟಿಸಿ ಅಥವಾ Word ಫೈಲ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.",
      },
      {
        q: "ನನ್ನ ಪಠ್ಯ ಎಲ್ಲಿಗಾದರೂ ಅಪ್‌ಲೋಡ್ ಆಗುತ್ತದೆಯೇ?",
        a: "ಇಲ್ಲ. ಪರಿವರ್ತಕ WebAssembly ಆಗಿ ನಿಮ್ಮ ಸಾಧನದಲ್ಲೇ ನಡೆಯುತ್ತದೆ, ಹೀಗಾಗಿ ನಿಮ್ಮ ಪಠ್ಯ ಮತ್ತು ಫೈಲ್‌ಗಳು ನಿಮ್ಮ ಬಳಿಯೇ ಉಳಿಯುತ್ತವೆ. ಕುಕೀಗಳಿಲ್ಲ, ಅನಾಲಿಟಿಕ್ಸ್ ಇಲ್ಲ.",
      },
    ],
    og: { from: "PÀ£ÀßqÀ", to: "ಕನ್ನಡ" },
    keywords: "",
  },
  {
    slug: "kn/unicode-to-nudi",
    lang: "kn",
    twin: "unicode-to-nudi",
    needsReview: true,
    kind: "tool",
    name: "ಯೂನಿಕೋಡ್‌ನಿಂದ ನುಡಿ",
    title: "ಯೂನಿಕೋಡ್‌ನಿಂದ ನುಡಿ ಪರಿವರ್ತಕ: ಯೂನಿಕೋಡ್ ಕನ್ನಡವನ್ನು ನುಡಿ ಆಸ್ಕಿಗೆ",
    description:
      "ಇನ್ನೂ ನುಡಿ ಅಥವಾ ಬರಹ ಫಾಂಟ್ ಬಳಸುವ Word ಫೈಲ್, ಅರ್ಜಿ ನಮೂನೆ ಮತ್ತು ಕಚೇರಿ ಟೆಂಪ್ಲೇಟ್‌ಗಳಿಗಾಗಿ, ಯೂನಿಕೋಡ್ ಕನ್ನಡವನ್ನು ಟೈಪ್ ಮಾಡುತ್ತಿದ್ದಂತೆಯೇ ನುಡಿ ಆಸ್ಕಿಗೆ ಬದಲಿಸಿ.",
    h1: "ಯೂನಿಕೋಡ್‌ನಿಂದ ನುಡಿ ಪರಿವರ್ತಕ",
    intro:
      'ನುಡಿ ಫಾಂಟ್ ಬಳಸುವ ಕಚೇರಿಗಳಿಗಾಗಿ, ಕನ್ನಡ ಎಂಬಂತಹ ಯೂನಿಕೋಡ್ ಪಠ್ಯವನ್ನು <code>PÀ£ÀßqÀ</code> ಎಂಬಂತಹ ನುಡಿ ಆಸ್ಕಿಗೆ ಬದಲಿಸಿ.',
    converter: {
      direction: "to-nudi",
      from: "ಯೂನಿಕೋಡ್",
      to: "ನುಡಿ",
      sample: "ಎಲ್ಲಾ ಮಾನವರೂ ಸ್ವತಂತ್ರರಾಗಿಯೇ ಜನಿಸಿದ್ದಾರೆ. ಘನತೆ ಮತ್ತು ಹಕ್ಕುಗಳಲ್ಲಿ ಸಮಾನರಾಗಿದ್ದಾರೆ.",
      result: "J¯Áè ªÀiÁ£ÀªÀgÀÆ ¸ÀévÀAvÀægÁVAiÉÄÃ d¤¹zÁÝgÉ. WÀ£ÀvÉ ªÀÄvÀÄÛ ºÀPÀÄÌUÀ¼À°è ¸ÀªÀiÁ£ÀgÁVzÁÝgÉ.",
      reverse: "kn/nudi-to-unicode",
      aka: ["ಯೂನಿಕೋಡ್‌ನಿಂದ ಆಸ್ಕಿ ಪರಿವರ್ತಕ", "Unicode to Nudi converter"],
      measured: {
        text: "2002ರಲ್ಲಿ 35 ಕರ್ನಾಟಕ ಸರ್ಕಾರಿ ಪುಟಗಳಲ್ಲಿ ಟೈಪ್ ಮಾಡಿದ 9,047 ಪದಗಳನ್ನು ಬಳಸಿ ಈ ಪರಿವರ್ತಕವನ್ನು ಸಿದ್ಧಪಡಿಸಿದ್ದೇವೆ. ಯೂನಿಕೋಡ್‌ಗೆ ಪರಿವರ್ತಿಸಿ ಮತ್ತೆ ಹಿಂದಕ್ಕೆ ತಂದಾಗ, ಅವುಗಳಲ್ಲಿ 9,029 ಪದಗಳು ಟೈಪ್ ಮಾಡಿದಂತೆಯೇ, ಬೈಟ್‌ಗೆ ಬೈಟ್ ಹೊಂದುತ್ತವೆ.",
        method: "https://github.com/openkannada/kannadi/blob/main/docs/legacy-converter.md#unicode-to-legacy",
      },
    },
    howTitle: "ಯೂನಿಕೋಡ್ ಅನ್ನು ನುಡಿಗೆ ಬದಲಿಸುವ ವಿಧಾನ",
    steps: [
      "ಯೂನಿಕೋಡ್ ಕನ್ನಡವನ್ನು <b>ಯೂನಿಕೋಡ್</b> ಪೆಟ್ಟಿಗೆಯಲ್ಲಿ ಅಂಟಿಸಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ, ಇಲ್ಲವೇ Word, PDF, ಪಠ್ಯ ಅಥವಾ ವೆಬ್ ಪುಟದ ಫೈಲ್‌ಗಾಗಿ <b>ಅಪ್‌ಲೋಡ್</b> ಆರಿಸಿ.",
      "ನುಡಿ ಪಠ್ಯವನ್ನು Word ನಲ್ಲಿ ಅಂಟಿಸಲು <b>ನಕಲಿಸು</b>, ಅಥವಾ ನುಡಿ ಪಠ್ಯ ಫೈಲ್‌ಗಾಗಿ <b>ಡೌನ್‌ಲೋಡ್</b> ಆರಿಸಿ.",
      "Word ನಲ್ಲಿ ಅಂಟಿಸಿದ ಪಠ್ಯವನ್ನು ಆರಿಸಿ, Nudi 01 e ಅಂತಹ ನುಡಿ ಫಾಂಟ್ ಅಥವಾ BRH Kannada ಅಂತಹ ಬರಹ ಫಾಂಟ್ ಆರಿಸಿ.",
    ],
    faq: [
      {
        q: "ಫಲಿತಾಂಶವನ್ನು ಯಾವ ಫಾಂಟ್‌ಗಳು ತೋರಿಸುತ್ತವೆ?",
        a: "ಆವೃತ್ತಿ 5 ರವರೆಗಿನ ನುಡಿ ಫಾಂಟ್‌ಗಳು, ಮತ್ತು BRH Kannada ಮುಂತಾದ ಬರಹ ANSI ಫಾಂಟ್‌ಗಳು. ಇವೆಲ್ಲವೂ ಒಂದೇ ಗ್ಲಿಫ್ ವಿನ್ಯಾಸ ಬಳಸುತ್ತವೆ. ಬೇರೆ ಯಾವುದೇ ಫಾಂಟ್‌ನಲ್ಲಿ ಪಠ್ಯ ಲ್ಯಾಟಿನ್ ಅಕ್ಷರ ಮತ್ತು ಚಿಹ್ನೆಗಳಾಗಿ ಕಾಣುತ್ತದೆ.",
      },
      {
        q: "ನುಡಿಯಲ್ಲಿ ತೋರಿಸಲಾಗದ ಅಕ್ಷರಗಳಿಗೆ ಏನಾಗುತ್ತದೆ?",
        a: "ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳು ಮತ್ತು ಕೆಲವು ಹಳಗನ್ನಡ ಚಿಹ್ನೆಗಳಂತೆ ವಿನ್ಯಾಸದಲ್ಲಿ ಗ್ಲಿಫ್ ಇಲ್ಲದ ಅಕ್ಷರಗಳು ಹಾಗೆಯೇ ಉಳಿಯುತ್ತವೆ, ಮತ್ತು ಅವು ಎಷ್ಟು ಎಂದು ಪರಿವರ್ತಕ ಹೇಳುತ್ತದೆ. ನುಡಿ ಫಾಂಟ್ ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳನ್ನು ಕನ್ನಡ ಆಕಾರಗಳಾಗಿ ತೋರಿಸುತ್ತದೆ, ಹೀಗಾಗಿ ಇಂಗ್ಲಿಷ್ ಪಠ್ಯವನ್ನು ಬೇರೆ ಫಾಂಟ್‌ನಲ್ಲಿ ಹಾಕಿ.",
      },
      {
        q: "ನುಡಿ ಪಠ್ಯವನ್ನು ಮತ್ತೆ ಯೂನಿಕೋಡ್‌ಗೆ ಬದಲಿಸಬಹುದೇ?",
        a: 'ಹೌದು, <a href="/kn/nudi-to-unicode/">ನುಡಿಯಿಂದ ಯೂನಿಕೋಡ್ ಪರಿವರ್ತಕ</a>ದಲ್ಲಿ. ಸರಿಯಾಗಿ ರೂಪುಗೊಂಡ ಕನ್ನಡ ನುಡಿಗೆ ಹೋಗಿ ಮತ್ತೆ ಅದೇ ಅಕ್ಷರಗಳಾಗಿ ಹಿಂತಿರುಗುತ್ತದೆ.',
      },
      {
        q: "ನನ್ನ ಪಠ್ಯ ಎಲ್ಲಿಗಾದರೂ ಅಪ್‌ಲೋಡ್ ಆಗುತ್ತದೆಯೇ?",
        a: "ಇಲ್ಲ. ಪರಿವರ್ತಕ WebAssembly ಆಗಿ ನಿಮ್ಮ ಸಾಧನದಲ್ಲೇ ನಡೆಯುತ್ತದೆ, ಹೀಗಾಗಿ ನಿಮ್ಮ ಪಠ್ಯ ಮತ್ತು ಫೈಲ್‌ಗಳು ನಿಮ್ಮ ಬಳಿಯೇ ಉಳಿಯುತ್ತವೆ. ಕುಕೀಗಳಿಲ್ಲ, ಅನಾಲಿಟಿಕ್ಸ್ ಇಲ್ಲ.",
      },
    ],
    og: { from: "ಕನ್ನಡ", to: "PÀ£ÀßqÀ" },
    keywords: "",
  },
  {
    slug: "kn",
    lang: "kn",
    twin: "editor",
    kind: "tool",
    name: "ಸಂಪಾದಕ",
    title: "ಕನ್ನಡ ಸಂಪಾದಕ ಮತ್ತು ಪರಿವರ್ತಕ: ನುಡಿಯಿಂದ ಯೂನಿಕೋಡ್, ಟೈಪಿಂಗ್ ಮತ್ತು ಇನ್ನಷ್ಟು",
    description:
      "ಬ್ರೌಸರ್‌ನಲ್ಲೇ ಉಚಿತ ಕನ್ನಡ ಸಂಪಾದಕ. ನುಡಿ, ಬರಹ, ಆಕೃತಿ ಪಠ್ಯವನ್ನು ಯೂನಿಕೋಡ್‌ಗೆ ಬದಲಿಸಿ, ಉಳಿದ ದೋಷಗಳನ್ನು ಸರಿಪಡಿಸಿ, ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳಲ್ಲಿ ಕನ್ನಡ ಟೈಪ್ ಮಾಡಿ.",
    h1: "ಕನ್ನಡ ಸಂಪಾದಕ ಮತ್ತು ಪರಿವರ್ತಕ",
    intro:
      "ಕನ್ನಡಿ ಉಚಿತ ಕನ್ನಡ ಸಂಪಾದಕ: ಹಳೆಯ ನುಡಿ, ಬರಹ ಮತ್ತು ಆಕೃತಿ ಫಾಂಟ್‌ಗಳಲ್ಲಿ ಟೈಪ್ ಮಾಡಿದ ಪಠ್ಯವನ್ನು ಯೂನಿಕೋಡ್‌ಗೆ ಬದಲಿಸುತ್ತದೆ, ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳಿಂದ ಕನ್ನಡ ಟೈಪ್ ಮಾಡಿಸುತ್ತದೆ, ಮತ್ತು Word, ವೆಬ್, ಪಠ್ಯ ಹಾಗೂ ನುಡಿ ಫೈಲ್‌ಗಳಾಗಿ ಉಳಿಸುತ್ತದೆ, ಎಲ್ಲವೂ ನಿಮ್ಮ ಬ್ರೌಸರ್‌ನಲ್ಲೇ.",
    welcome: "ಇಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ, ಅಥವಾ ಹಳೆಯ ನುಡಿ, ಬರಹ, ಆಕೃತಿ ಪಠ್ಯವನ್ನು ಅಂಟಿಸಿ ಇಲ್ಲವೇ ಇಲ್ಲಿಗೆ ಎಳೆದು ಬಿಡಿ. ಯೂನಿಕೋಡ್ ಸಿಗುತ್ತದೆ.",
    mode: "kannada",
    howTitle: "ಕನ್ನಡ ಸಂಪಾದಕವನ್ನು ಬಳಸುವ ವಿಧಾನ",
    steps: [
      "ಪಠ್ಯವನ್ನು ಅಂಟಿಸಿ, TXT, Word ಅಥವಾ HTML ಫೈಲ್ ತೆರೆಯಿರಿ, ಇಲ್ಲವೇ ಟೈಪ್ ಮಾಡಲು ಶುರು ಮಾಡಿ. ಹಳೆಯ ಕನ್ನಡ ಫಾಂಟ್‌ಗಳ ಪಠ್ಯ ತಾನಾಗಿಯೇ ಯೂನಿಕೋಡ್ ಆಗುತ್ತದೆ.",
      "ಗುರುತಿಸಿದ್ದನ್ನು ಸರಿಪಡಿಸಿ: ಗುರುತನ್ನು ಆರಿಸಿ, ಅಥವಾ <kbd>F8</kbd> ಒತ್ತಿ, ಸರಿಪಡಿಕೆಯನ್ನು ಆರಿಸಿ.",
      "Word, ಸಾದಾ ಪಠ್ಯ, ವೆಬ್ ಪುಟ, ಅಥವಾ ಇನ್ನೂ ನುಡಿ ಫಾಂಟ್ ಬಳಸುವ ಕಚೇರಿಗಳಿಗಾಗಿ ನುಡಿ ಪಠ್ಯವಾಗಿ ಉಳಿಸಲು <b>ಉಳಿಸು</b> ಆರಿಸಿ.",
    ],
    faq: [
      {
        q: "ಇದು ಯಾವ ಫಾಂಟ್‌ಗಳನ್ನು ಪರಿವರ್ತಿಸುತ್ತದೆ?",
        a: "ನುಡಿ 1 ರಿಂದ 5, ನುಡಿ ಬಿ-ಅಕ್ಷರ, BRH Kannada ಮುಂತಾದ ಬರಹ ANSI ಫಾಂಟ್‌ಗಳು, AkrutiKndPadma, ಶ್ರೀಲಿಪಿಯ Shree-Kan-0850 ಮತ್ತು SHREE-KAN7-0850, ಮತ್ತು Kan-Eng ಫಾಂಟ್‌ಗಳು. ಬೇರೆ ಹಳೆಯ ಫಾಂಟ್‌ಗಳನ್ನು ಇದು ಇನ್ನೂ ಓದುವುದಿಲ್ಲ. ಈಗಾಗಲೇ ಕನ್ನಡ ಅಕ್ಷರಗಳಾಗಿ ಕಾಣುವ ಪಠ್ಯ ಯೂನಿಕೋಡ್‌ನಲ್ಲೇ ಇದೆ, ಅದಕ್ಕೆ ಪರಿವರ್ತನೆ ಬೇಕಿಲ್ಲ.",
      },
      {
        q: "ಇಂಗ್ಲಿಷ್ ಕೀಬೋರ್ಡ್‌ನಲ್ಲಿ ಕನ್ನಡ ಟೈಪ್ ಮಾಡುವುದು ಹೇಗೆ?",
        a: 'ಟೂಲ್‌ಬಾರ್‌ನಲ್ಲಿ <b>ಇಂಗ್ಲಿಷ್</b> ಆರಿಸಿ, ಪದಗಳು ಕೇಳಿಸುವಂತೆಯೇ ಟೈಪ್ ಮಾಡಿ: <kbd>namaskara</kbd> ಎಂದರೆ ನಮಸ್ಕಾರ. ಅದೇ ರೀತಿ ಕೇಳಿಸುವ ಬೇರೆ ಪದಗಳು ಪದದ ಮೇಲೆ ಕಾಣುತ್ತವೆ; ಬೇಕಾದದ್ದನ್ನು ಆರಿಸಲು <kbd>Tab</kbd> ಒತ್ತಿ ಅಥವಾ ಅದನ್ನು ತಟ್ಟಿ. ನಿಖರವಾದ ಕಾಗುಣಿತಕ್ಕೆ <b>ಬರಹ</b> ಆರಿಸಿ: <kbd>kannaDa</kbd> ಎಂದರೆ ಕನ್ನಡ. ಪದವನ್ನು ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳಲ್ಲೇ ಉಳಿಸಲು <kbd>Esc</kbd> ಒತ್ತಿ.',
      },
      {
        q: "ಏಕರೂಪಗೊಳಿಸು ಮತ್ತು ಆಧುನಿಕಗೊಳಿಸು ಏನು ಮಾಡುತ್ತವೆ?",
        a: "ಏಕರೂಪಗೊಳಿಸು, 2 ಭಾಗಗಳಾಗಿ ಟೈಪ್ ಮಾಡಿದ ಸ್ವರಚಿಹ್ನೆಗಳನ್ನು ಜೋಡಿಸುತ್ತದೆ ಮತ್ತು 2 ಸಲ ಬಂದ ಗುರುತುಗಳನ್ನು ತೆಗೆಯುತ್ತದೆ. ಹೀಗಾಗಿ ನೋಡಲು ಒಂದೇ ರೀತಿ ಇರುವ ಪಠ್ಯ ಹುಡುಕಾಟದಲ್ಲೂ ಒಂದೇ ಆಗುತ್ತದೆ. ಆಧುನಿಕಗೊಳಿಸು, ಹಳಗನ್ನಡದ ೞ ಱ ೝ ಅಕ್ಷರಗಳನ್ನು ಳ ರ ನ್ ಆಗಿ ಬದಲಿಸುತ್ತದೆ.",
      },
      {
        q: "ಯೂನಿಕೋಡ್ ಪಠ್ಯವನ್ನು ಮತ್ತೆ ನುಡಿಗೆ ಬದಲಿಸಬಹುದೇ?",
        a: 'ಹೌದು. <b>ಉಳಿಸು</b> ಆರಿಸಿ, ಫೈಲ್‌ಗಾಗಿ <b>ನುಡಿ ಪಠ್ಯ</b>, ಅಥವಾ Word ಗಾಗಿ <b>ನುಡಿಯಾಗಿ ನಕಲಿಸು</b> ಆರಿಸಿ. ನಂತರ ಅದನ್ನು ನುಡಿ ಅಥವಾ BRH ಫಾಂಟ್‌ನಲ್ಲಿ ಹಾಕಿ. <a href="/unicode-to-nudi/" lang="en">Unicode to Nudi</a> ಪರಿವರ್ತಕವನ್ನೂ ನೋಡಿ.',
      },
      {
        q: "ನನ್ನ ಪಠ್ಯ ಎಲ್ಲಿಗಾದರೂ ಅಪ್‌ಲೋಡ್ ಆಗುತ್ತದೆಯೇ?",
        a: "ಇಲ್ಲ. ಪರಿವರ್ತಕ WebAssembly ಆಗಿ ನಿಮ್ಮ ಸಾಧನದಲ್ಲೇ ನಡೆಯುತ್ತದೆ, ಹೀಗಾಗಿ ನಿಮ್ಮ ಫೈಲ್‌ಗಳು ನಿಮ್ಮ ಬಳಿಯೇ ಉಳಿಯುತ್ತವೆ. ಕುಕೀಗಳಿಲ್ಲ, ಅನಾಲಿಟಿಕ್ಸ್ ಇಲ್ಲ. ನಿಮ್ಮ ಕೊನೆಯ ದಾಖಲೆ ಈ ಬ್ರೌಸರ್‌ನಲ್ಲೇ ಉಳಿಯುತ್ತದೆ, ಹೀಗಾಗಿ ಮತ್ತೆ ಬಂದಾಗಲೂ ಅದು ಇಲ್ಲೇ ಇರುತ್ತದೆ.",
      },
      {
        q: "ಪರಿವರ್ತನೆ ಸರಿಯಾಗಿದೆ ಎಂದು ತಿಳಿಯುವುದು ಹೇಗೆ?",
        a: "ಪರಿವರ್ತಕಕ್ಕೆ ಕನ್ನಡ ಅಕ್ಷರ ಸಿಗದ ಪ್ರತಿ ಗ್ಲಿಫ್ ಅನ್ನೂ, ಕನ್ನಡ ಅಕ್ಷರವಾಗಲಾರದ ಪ್ರತಿ ಚಿಹ್ನೆಯನ್ನೂ ಪಠ್ಯದಲ್ಲಿ ಗುರುತಿಸಲಾಗುತ್ತದೆ. ಗುರುತನ್ನು ಆರಿಸಿದರೆ ಅದು ಏನು ಎಂದು ಕಾಣುತ್ತದೆ, ಸರಿಪಡಿಕೆಯನ್ನು ಆರಿಸಬಹುದು.",
      },
      // Spell check, not yet read by a native reader.
      {
        q: "ಕಾಗುಣಿತ ಪರೀಕ್ಷೆ ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ?",
        a: `ಕಾಗುಣಿತ ಪರೀಕ್ಷಕಕ್ಕೆ ತಿಳಿಯದ ಕನ್ನಡ ಪದಗಳ ಕೆಳಗೆ ಅಲೆಯಂಥ ಗೆರೆ ಬರುತ್ತದೆ. ಅಂಥ ಪದವನ್ನು ಆರಿಸಿ, ಅಥವಾ <kbd>F8</kbd> ಒತ್ತಿ, 5 ರವರೆಗಿನ ಕಾಗುಣಿತಗಳಿಂದ ಒಂದನ್ನು ಆರಿಸಿ, ಪದವನ್ನು ಈ ಸಾಧನದಲ್ಲಿರುವ ನಿಮ್ಮ ನಿಘಂಟಿಗೆ ಸೇರಿಸಿ, ಅಥವಾ ಈ ದಾಖಲೆಯಲ್ಲಿ ಕಡೆಗಣಿಸಿ. ಪರೀಕ್ಷಕಕ್ಕೆ ಕನ್ನಡ ಪದರೂಪಗಳು ತಿಳಿದಿವೆ: ಮರ ಎಂಬುದಕ್ಕೆ ಗಳಲ್ಲಿ ಸೇರುವುದರಿಂದ ಮರಗಳಲ್ಲಿ ಸರಿ. ಇದು ನಿಮ್ಮ ಸಾಧನದಲ್ಲೇ ನಡೆಯುತ್ತದೆ, ಹೀಗಾಗಿ ನೀವು ಟೈಪ್ ಮಾಡಿದ್ದು ಅಪ್‌ಲೋಡ್ ಆಗುವುದಿಲ್ಲ; <b>ಇನ್ನಷ್ಟು ಉಪಕರಣಗಳು</b> ಅಡಿಯಲ್ಲಿ ಇದನ್ನು ನಿಲ್ಲಿಸಬಹುದು. <span lang="en">${SPELLER_CREDITS.join(" ")}</span>`,
      },
      {
        q: "ಇದನ್ನು ಮಾಡಿದವರು ಯಾರು?",
        a: 'ಪ್ರಸಾದ್ ಸುಬ್ರಹ್ಮಣ್ಯ, ಕನ್ನಡ ಪಠ್ಯಕ್ಕಾಗಿ ಅವರು ಬರೆದ ಮುಕ್ತ ಮೂಲದ Rust ಲೈಬ್ರರಿ <a href="https://github.com/openkannada/kannadi">ಕನ್ನಡಿ</a> ಯನ್ನು ಬಳಸಿ. ಅದು MIT ಅಥವಾ Apache-2.0 ಲೈಸೆನ್ಸ್ ಅಡಿಯಲ್ಲಿದೆ. ಕನ್ನಡ ಫಾಂಟ್‌ಗಳು <a href="/fonts/">Neha Sans ಮತ್ತು Neha Serif</a>, ಲ್ಯಾಟಿನ್ ಅಕ್ಷರಗಳಿಗೆ Noto Sans. ಎಲ್ಲವೂ SIL Open Font License ಅಡಿಯಲ್ಲಿ.',
      },
    ],
    og: { from: "PÀ£ÀßqÀ", to: "ಕನ್ನಡ" },
    keywords: "",
  },
  {
    slug: "kn/about",
    lang: "kn",
    twin: "about",
    kind: "info",
    name: "ನಮ್ಮ ಬಗ್ಗೆ",
    title: "ಓಪನ್ ಕನ್ನಡದ ಬಗ್ಗೆ: ಕನ್ನಡಕ್ಕಾಗಿ ಉಚಿತ, ಮುಕ್ತ ಮೂಲದ ಸಾಧನಗಳು",
    description:
      "ಕಂಪ್ಯೂಟರ್‌ನಲ್ಲಿ ಕನ್ನಡ ಸರಿಯಾಗಿ ಕೆಲಸ ಮಾಡಲೆಂದು ಓಪನ್ ಕನ್ನಡ ಉಚಿತ, ಮುಕ್ತ ಮೂಲದ ಸಾಧನಗಳನ್ನು ಮಾಡುತ್ತದೆ: ಹಳೆಯ ದಾಖಲೆಗಳ ಪರಿವರ್ತನೆ, ಟೈಪಿಂಗ್, ಫಾಂಟ್‌ಗಳು, ಕಾಗುಣಿತ, OCR.",
    h1: "ಓಪನ್ ಕನ್ನಡದ ಬಗ್ಗೆ",
    intro:
      "ಕಂಪ್ಯೂಟರ್‌ನಲ್ಲಿ ಕನ್ನಡ ಸರಿಯಾಗಿ ಕೆಲಸ ಮಾಡಲೆಂದು ಓಪನ್ ಕನ್ನಡ ಉಚಿತ, ಮುಕ್ತ ಮೂಲದ ಸಾಧನಗಳನ್ನು ಮಾಡುತ್ತದೆ. ಹಳೆಯ ದಾಖಲೆಗಳನ್ನು ಯೂನಿಕೋಡ್‌ಗೆ ಬದಲಿಸುವುದು, ಕನ್ನಡದಲ್ಲಿ ಟೈಪ್ ಮಾಡುವುದು, ಪ್ರತಿ ಅಕ್ಷರವನ್ನೂ ಸರಿಯಾಗಿ ತೋರಿಸುವ ಫಾಂಟ್‌ಗಳು, ಕಾಗುಣಿತ, ಮತ್ತು ಹಳೆಯ ಮುದ್ರಿತ ಪುಸ್ತಕಗಳನ್ನು OCR ಮೂಲಕ ಓದುವುದು ಇದರಲ್ಲಿ ಸೇರಿವೆ. ಎಲ್ಲವನ್ನೂ ಉಚಿತವಾಗಿ ಬಳಸಬಹುದು, ಮತ್ತು ಕೋಡ್ ಯಾರು ಬೇಕಾದರೂ ಓದಲು, ಪರಿಶೀಲಿಸಲು ಮತ್ತು ಸುಧಾರಿಸಲು ತೆರೆದಿದೆ.",
    body: "about",
    faq: [],
    og: { from: "Kannada", to: "ಕನ್ನಡ" },
    keywords: "",
  },
  {
    slug: "kn/press",
    lang: "kn",
    twin: "press",
    kind: "info",
    name: "ಪತ್ರಿಕಾ ಕಿಟ್",
    title: "ಓಪನ್ ಕನ್ನಡ ಪತ್ರಿಕಾ ಕಿಟ್: ಲೋಗೊಗಳು, ಪರಿಚಯಗಳು ಮತ್ತು ಮಾಹಿತಿ",
    description:
      "ಲೇಖನಗಳು ಮತ್ತು ಭಾಷಣಗಳಿಗಾಗಿ ಓಪನ್ ಕನ್ನಡ ಮತ್ತು ಕನ್ನಡಿಯ ಲೋಗೊಗಳು, ಬಣ್ಣಗಳು, ಸಣ್ಣ ಪರಿಚಯಗಳು, ಸ್ಥಾಪಕ ಸದಸ್ಯರ ಪರಿಚಯ, ಸ್ಕ್ರೀನ್‌ಶಾಟ್‌ಗಳು ಮತ್ತು ಆಧಾರ ಸಹಿತ ಮಾಹಿತಿ.",
    h1: "ಪತ್ರಿಕಾ ಕಿಟ್",
    intro:
      "ಓಪನ್ ಕನ್ನಡ ಮತ್ತು ಅದರ ಮೊದಲ ಯೋಜನೆಯಾದ ಕನ್ನಡಿ ಸಂಪಾದಕದ ಲೋಗೊಗಳು, ಪರಿಚಯಗಳು, ಸ್ಥಾಪಕ ಸದಸ್ಯರ ಪರಿಚಯ, ಸ್ಕ್ರೀನ್‌ಶಾಟ್‌ಗಳು ಮತ್ತು ಮಾಹಿತಿ. ಇವನ್ನು ಇದ್ದಂತೆಯೇ, ಕೇಳದೆಯೇ ಬಳಸಿ.",
    body: "press",
    faq: [],
    og: { from: "Open Kannada", to: "ಕನ್ನಡ" },
    keywords: "",
  },
  {
    slug: "kn/brand",
    lang: "kn",
    twin: "brand",
    kind: "info",
    name: "ಹೆಸರುಗಳು ಮತ್ತು ಲೋಗೊಗಳು",
    title: "ಓಪನ್ ಕನ್ನಡದ ಹೆಸರುಗಳು ಮತ್ತು ಲೋಗೊಗಳು: ಯೋಜನೆಯನ್ನು ಉಲ್ಲೇಖಿಸುವ ವಿಧಾನ",
    description:
      "ತಮ್ಮ ಕೆಲಸ ಕನ್ನಡಿಯಿಂದ ಮಾಡಿದ್ದು ಎಂದು ಯಾರು ಬೇಕಾದರೂ ಹೇಳಬಹುದು. ಓಪನ್ ಕನ್ನಡ ಮತ್ತು ಕನ್ನಡಿಯ ಹೆಸರು, ಲೋಗೊಗಳನ್ನು ಬಳಸುವ ರೀತಿ ಮತ್ತು ಯಾವ ಭಾಗಕ್ಕೆ ಯಾವ ಲೈಸೆನ್ಸ್ ಎಂಬುದು ಇಲ್ಲಿದೆ.",
    h1: "ಹೆಸರುಗಳು ಮತ್ತು ಲೋಗೊಗಳು",
    intro:
      "ನಮ್ಮ ಕೋಡ್, ಡೇಟಾ ಮತ್ತು ನಾವು ಬಳಸುವ ಫಾಂಟ್‌ಗಳನ್ನು ಅವುಗಳ ಲೈಸೆನ್ಸ್‌ಗಳ ಅಡಿಯಲ್ಲಿ ಯಾರು ಬೇಕಾದರೂ ಬಳಸಬಹುದು, ಮತ್ತು ತಮ್ಮ ಕೆಲಸ ಕನ್ನಡಿಯಿಂದ ಮಾಡಿದ್ದು ಎಂದು ಹೇಳಬಹುದು. ಹೆಸರುಗಳು ಮತ್ತು ಲೋಗೊಗಳು ಯಾರು ಮಾಡಿದ್ದು ಎಂದು ಹೇಳುತ್ತವೆ, ಹೀಗಾಗಿ ಅವು ಈ ಯೋಜನೆಯಲ್ಲೇ ಉಳಿಯುತ್ತವೆ.",
    body: "brand",
    faq: [],
    og: { from: "kannadi", to: "ಕನ್ನಡಿ" },
    keywords: "",
  },
  // Drafts that wait for a native reader. Once read, the Kannada home takes /kn/ and the Kannada editor moves to /kn/editor/.
  {
    slug: "kn/home",
    lang: "kn",
    twin: "",
    needsReview: true,
    kind: "home",
    name: "ಮುಖಪುಟ",
    title: "ಓಪನ್ ಕನ್ನಡ: ಕಂಪ್ಯೂಟರ್‌ನಲ್ಲಿ ಕನ್ನಡಕ್ಕಾಗಿ ಉಚಿತ, ಮುಕ್ತ ಮೂಲದ ಸಾಧನಗಳು",
    description:
      "ಕಂಪ್ಯೂಟರ್‌ನಲ್ಲಿ ಕನ್ನಡ ಸರಿಯಾಗಿ ಕೆಲಸ ಮಾಡಲು ಉಚಿತ, ಮುಕ್ತ ಮೂಲದ ಸಾಧನಗಳು: ನುಡಿ ಮತ್ತು ಬರಹ ಪಠ್ಯವನ್ನು ಪರಿವರ್ತಿಸುವ ಸಂಪಾದಕ, ಫಾಂಟ್‌ಗಳು, ಕಾಗುಣಿತ ಪರೀಕ್ಷೆ, ನಿಘಂಟು ಮತ್ತು OCR.",
    h1: TAGLINE.kn,
    intro:
      "ಕಂಪ್ಯೂಟರ್‌ನಲ್ಲಿ ಕನ್ನಡ ಸರಿಯಾಗಿ ಕೆಲಸ ಮಾಡಲೆಂದು ಓಪನ್ ಕನ್ನಡ ಉಚಿತ, ಮುಕ್ತ ಮೂಲದ ಸಾಧನಗಳನ್ನು ಮಾಡುತ್ತದೆ.",
    faq: [],
    og: { from: "Kannada", to: "ಕನ್ನಡ" },
    keywords: "",
  },
  {
    slug: "kn/fonts",
    lang: "kn",
    twin: "fonts",
    needsReview: true,
    kind: "project",
    name: "ಫಾಂಟ್‌ಗಳು",
    title: "ಕನ್ನಡ ಫಾಂಟ್‌ಗಳು: Neha Sans, Neha Serif ಮತ್ತು Gari ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ",
    description:
      "SIL Open Font License ಅಡಿಯಲ್ಲಿರುವ 3 ಮುಕ್ತ ಕನ್ನಡ ಫಾಂಟ್‌ಗಳಾದ Neha Sans, Neha Serif ಮತ್ತು Gari ಅನ್ನು ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ. Neha, Noto ಆಧರಿಸಿದೆ. Gari, Navilu ಆಧರಿಸಿದೆ.",
    h1: "ಕನ್ನಡ ಫಾಂಟ್‌ಗಳು",
    intro:
      "Neha Sans, Neha Serif ಮತ್ತು Gari ಮುಕ್ತ ಕನ್ನಡ ಫಾಂಟ್‌ಗಳು. ಇವು ಬಿಡುಗಡೆಯಾಗಿವೆ, SIL Open Font License ಅಡಿಯಲ್ಲಿ ಉಚಿತವಾಗಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡಬಹುದು. ಈ ತಾಣದ ಕನ್ನಡ ಪಠ್ಯ Neha Sans ನಲ್ಲಿದೆ.",
    art: "font",
    schema: "CreativeWork",
    licenses: [OFL],
    releases: FONT_RELEASES,
    sections: [
      {
        id: "specimen",
        specimen: FONT_SPECIMEN,
        paragraphs: [`ಈ ಪಠ್ಯ ಮಾನವ ಹಕ್ಕುಗಳ ಸಾರ್ವತ್ರಿಕ ಘೋಷಣೆಯ 1ನೇ ವಿಧಿ, ${UDHR_SOURCE} ನೀಡಿರುವಂತೆ.`],
      },
      {
        id: "based",
        items: [
          "<b>Neha Sans</b> ಮತ್ತು <b>Neha Serif</b>, Google ನ Noto Sans Kannada ಮತ್ತು Noto Serif Kannada ಆಧರಿಸಿವೆ. ಓಪನ್ ಕನ್ನಡದ ಸ್ಥಾಪಕ ಸದಸ್ಯೆ ನೇಹಾ ಪ್ರಸಾದ್ ಅವರ ಹೆಸರನ್ನು ಇವುಗಳಿಗೆ ಇಡಲಾಗಿದೆ.",
          "<b>Gari</b>, Aravinda VK ಅವರ Navilu ಆಧರಿಸಿದ ಕೈಬರಹ ಶೈಲಿಯ ಫಾಂಟ್. Navilu, ಬೆಂಗಳೂರಿನ IISc ಯ ಕೆಲಸವನ್ನು ಆಧರಿಸಿದೆ.",
        ],
        compare: {
          head: ["ಫಾಂಟ್", "ಶೈಲಿ", "ಆಧಾರ", "ತೂಕಗಳು", "ಆವೃತ್ತಿ"],
          rows: [
            ["Neha Sans", "ಸ್ಯಾನ್ಸ್ ಸೆರಿಫ್", "Noto Sans Kannada", "100 ರಿಂದ 900", NEHA_SANS.version],
            ["Neha Serif", "ಸೆರಿಫ್", "Noto Serif Kannada", "100 ರಿಂದ 900", NEHA_SERIF.version],
            ["Gari", "ಕೈಬರಹ", "Navilu", "400", GARI.version],
          ],
        },
      },
      {
        id: "fixed",
        items: [
          "<b>Neha Sans ಮತ್ತು Neha Serif:</b> ರ ಜೊತೆ ಋ ಸ್ವರಚಿಹ್ನೆ ಸೇರಿದ ರೃ, ಸ್ವರಚಿಹ್ನೆ ಸಹಿತ ರ ಆಗಿಯೇ ಉಳಿಯುತ್ತದೆ. Noto ಅದನ್ನು ರೇಫ ಸಹಿತ ಋ ಆಗಿ ಬರೆದಿತ್ತು. ಪ್ರಾಚೀನ ಶ್ರೀ ಚಿಹ್ನೆ U+0CDC ಎಲ್ಲ ತೂಕಗಳಲ್ಲೂ ಸೇರಿದೆ.",
          "<b>Gari:</b> ಹೊಸ ಕ್ರಮದ ಕನ್ನಡ ಶೇಪಿಂಗ್. ಹಾಗಾಗಿ HarfBuzz ಮತ್ತು ಇತರ ಹೊಸ ಕ್ರಮದ ಶೇಪರ್‌ಗಳಲ್ಲಿ ಒತ್ತಕ್ಷರಗಳು ಸರಿಯಾಗಿ ಮೂಡುತ್ತವೆ. ಜೊತೆಗೆ U+0CDC, U+0CDD ಮತ್ತು U+0CF3 ಅಕ್ಷರಗಳೂ ಇವೆ.",
        ],
      },
      {
        id: "limits",
        items: [
          "U+0CDC ದಪ್ಪ ತೂಕಗಳಲ್ಲಿ ಇನ್ನೂ ಕರಡು ರೂಪದಲ್ಲಿದೆ: Neha Sans ನಲ್ಲಿ Medium ನಿಂದ, Neha Serif ನಲ್ಲಿ ExtraBold ನಿಂದ.",
          "Gari ಯಲ್ಲಿ ನುಕ್ತ (U+0CBC), ಅವಗ್ರಹ (U+0CBD), ಲೃ ಸ್ವರಚಿಹ್ನೆಗಳು (U+0CE2 ಮತ್ತು U+0CE3), U+0C80, U+0C81, U+0C84, U+0CF1, U+0CF2 ಮತ್ತು ದಂಡಗಳು (U+0964 ಮತ್ತು U+0965) ಇಲ್ಲ.",
        ],
      },
      {
        id: "downloads",
        items: [
          `<b>Neha Sans ಮತ್ತು Neha Serif ${NEHA_SANS.version}:</b> ${zipLink(NEHA_SANS)} ಮತ್ತು ${zipLink(NEHA_SERIF)}, <a href="${NEHA_SANS.page}">Neha ${NEHA_SANS.version} ಬಿಡುಗಡೆ</a> ಪುಟದಿಂದ. ಮೂಲ ಕೋಡ್: ${repoLink(NEHA_SANS.source)}.`,
          `<b>Gari ${GARI.version}:</b> ${zipLink(GARI)}, <a href="${GARI.page}">Gari ${GARI.version} ಬಿಡುಗಡೆ</a> ಪುಟದಿಂದ. ಮೂಲ ಕೋಡ್: ${repoLink(GARI.source)}.`,
        ],
        paragraphs: ["ಜಿಪ್ ಫೈಲ್‌ಗಳನ್ನು GitHub ನಿಂದ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ. ಡೌನ್‌ಲೋಡ್ ಸರಿಯಾಗಿದೆಯೇ ಎಂದು ನೋಡಲು, ಪ್ರತಿ ಜಿಪ್‌ನ ಬಿಡುಗಡೆ ಪುಟದಲ್ಲಿ ಅದರ ಪಕ್ಕದಲ್ಲೇ SHA-256 ಫೈಲ್ ಇದೆ."],
      },
      {
        id: "license",
        paragraphs: ["3 ಫಾಂಟ್‌ಗಳೂ SIL Open Font License 1.1 ಅಡಿಯಲ್ಲಿವೆ. ಉಚಿತ ಅಥವಾ ಹಣ ಪಡೆಯುವ ಕೆಲಸದಲ್ಲಿ ಇವನ್ನು ಬಳಸಿ, ಅಳವಡಿಸಿ, ಹಂಚಿಕೊಳ್ಳಿ."],
      },
    ],
    faq: [],
    og: { from: "Neha Sans", to: "ರೃ" },
    keywords: "",
  },
  {
    slug: "kn/spell-check",
    lang: "kn",
    twin: "spell-check",
    needsReview: true,
    kind: "project",
    name: "ಕಾಗುಣಿತ ಪರೀಕ್ಷೆ",
    title: "ಕನ್ನಡ ಕಾಗುಣಿತ ಪರೀಕ್ಷೆ: LibreOffice ಮತ್ತು Firefox ಗಾಗಿ Hunspell ನಿಘಂಟು",
    description:
      "ಕನ್ನಡ ವಿಕಿಪೀಡಿಯ ಪಠ್ಯದ 90.2% ಪದಗಳನ್ನು ಒಪ್ಪುವ, LibreOffice ಮತ್ತು Firefox ಗಾಗಿ ಕನ್ನಡ Hunspell ನಿಘಂಟು.",
    h1: "ಕನ್ನಡ ಕಾಗುಣಿತ ಪರೀಕ್ಷೆ",
    intro:
      'LibreOffice ಮತ್ತು Firefox ಗಾಗಿ ಕನ್ನಡ Hunspell ನಿಘಂಟು. ಅದರ ಜೊತೆಗೆ ಒಂದು ಪದ ವಿಶ್ಲೇಷಕ, ಒಂದು ಪದಮೂಲ ಶೋಧಕ ಮತ್ತು ಉಚ್ಚಾರ ಹೋಲಿಕೆಯ ಕೀಲಿಗಳು ಇವೆ, ಎಲ್ಲವೂ ಒಂದೇ ರೂಪನಿಯಮಗಳಿಂದ ರಚಿತವಾದವು. ಈಗ ಇದು <a href="/kn/">ಕನ್ನಡ ಸಂಪಾದಕ</a>ದಲ್ಲಿ ನೀವು ಟೈಪ್ ಮಾಡುತ್ತಿದ್ದಂತೆ ಕಾಗುಣಿತವನ್ನೂ ಪರೀಕ್ಷಿಸುತ್ತದೆ.',
    art: "spell",
    schema: "CreativeWork",
    licenses: [MIT, APACHE, ODBL, CC_BY],
    sections: [
      {
        id: "what",
        paragraphs: [
          "ಈ ನಿಘಂಟು LibreOffice ಮತ್ತು Firefox ನಲ್ಲಿ ಕನ್ನಡ ಕಾಗುಣಿತವನ್ನು ಪರೀಕ್ಷಿಸುತ್ತದೆ. ಪದ ವಿಶ್ಲೇಷಕ, ಪದಮೂಲ ಶೋಧಕ ಮತ್ತು ಉಚ್ಚಾರ ಹೋಲಿಕೆಯ ಕೀಲಿಗಳು ನಿಘಂಟಿನ ರೂಪನಿಯಮಗಳಿಂದಲೇ ರಚಿತವಾಗಿವೆ.",
          `<a href="/kn/">ಸಂಪಾದಕ</a> ಇದೇ ನಿಘಂಟು ಮತ್ತು ಇದರ ಪದರೂಪಗಳೊಂದಿಗೆ ಕಾಗುಣಿತ ಪರೀಕ್ಷಿಸುತ್ತದೆ. ಅದಕ್ಕೆ ತಿಳಿಯದ ಪದಗಳ ಕೆಳಗೆ ಅಲೆಯಂಥ ಗೆರೆ ಬರುತ್ತದೆ; ಅಂಥ ಪದವನ್ನು ಆರಿಸಿದರೆ 5 ರವರೆಗೆ ಕಾಗುಣಿತಗಳು ಕಾಣುತ್ತವೆ, ಅಥವಾ ಅದನ್ನು ನಿಮ್ಮ ನಿಘಂಟಿಗೆ ಸೇರಿಸಬಹುದು. ಇದು ನಿಮ್ಮ ಸಾಧನದಲ್ಲೇ ನಡೆಯುತ್ತದೆ, ನೀವು ಟೈಪ್ ಮಾಡಿದ್ದು ಎಲ್ಲಿಗೂ ಅಪ್‌ಲೋಡ್ ಆಗುವುದಿಲ್ಲ. ಇದರ ಎಂಜಿನ್ ${repoLink(SPELL_REPO)}, WebAssembly ಆಗಿ ಕಂಪೈಲ್ ಮಾಡಿದ್ದು.`,
        ],
      },
      {
        id: "result",
        paragraphs: ["ಇದು ಹೊರಗಿಟ್ಟ ಪದಗಳಲ್ಲಿ 90.2% ಅನ್ನು ಒಪ್ಪುತ್ತದೆ. ಹೆಚ್ಚಿನ ವ್ಯವಸ್ಥೆಗಳು ಬಳಸುವ 2009ರ ನಿಘಂಟು hunspell-kn 1.0.3, 65.7% ಒಪ್ಪುತ್ತದೆ."],
        stats: [
          { value: "90.2%", label: "ಓಪನ್ ಕನ್ನಡ kn_IN" },
          { value: "65.7%", label: "hunspell-kn 1.0.3, 2009ರದ್ದು" },
        ],
      },
      {
        id: "method",
        paragraphs: [
          "1 ನವೆಂಬರ್ 2026ರ ಕನ್ನಡ ವಿಕಿಪೀಡಿಯ ಡಂಪ್‌ನ ಪ್ರತಿ 10ನೇ ಲೇಖನವನ್ನು ಪರೀಕ್ಷೆಗಾಗಿ ಹೊರಗಿಡಲಾಗಿದೆ, ಒಟ್ಟು 22 ಲಕ್ಷ ಪದಗಳು. ನಿಘಂಟುಗಳನ್ನು ಉಳಿದ ಲೇಖನಗಳಿಂದ ಕಟ್ಟಲಾಗಿದೆ.",
        ],
      },
      { id: "downloads", items: [`<b>LibreOffice:</b> <a href="${SPELL_OXT}">kannada-spell-kn_IN-0.1.0.oxt</a>.`, `<b>Hunspell:</b> <a href="https://github.com/openkannada/kannada-spell/tree/main/dict">kn_IN.aff, kn_IN.dic, kn_IN-wikipedia.dic ಮತ್ತು kn_IN-government.dic</a>. ಈ 3 ಪಟ್ಟಿಗಳನ್ನು ಒಟ್ಟಿಗೆ ಬಳಸಿ. ಮೂಲ ಕೋಡ್: ${repoLink("https://github.com/openkannada/kannada-spell")}.`] },
      {
        id: "license",
        items: [
          "ಕೋಡ್: MIT OR Apache-2.0.",
          "ನಿಘಂಟು <code>kn_IN</code>: ODbL-1.0, ವಿ. ಕೃಷ್ಣ ಅವರ ಅಲರ್ ನಿಘಂಟಿನಿಂದ ಪಡೆದದ್ದು.",
          "ವಿಕಿಪೀಡಿಯ ಪದಪಟ್ಟಿ: CC BY 4.0.",
          "ಸರ್ಕಾರಿ ಪದಪಟ್ಟಿ: CC BY 4.0.",
          "ಸಂಪಾದಕ ಬಳಸುವ, ಈ 3 ಪಟ್ಟಿಗಳಿಂದ ಕಟ್ಟಿದ ಕಾಗುಣಿತ ಪರೀಕ್ಷಕ: ಒಟ್ಟಾರೆಯಾಗಿ ODbL-1.0.",
          ...SPELLER_CREDITS,
        ],
      },
    ],
    faq: [],
    og: { from: "ಬಾಷೆ", to: "ಭಾಷೆ" },
    keywords: "",
  },
  {
    slug: "kn/dictionary",
    lang: "kn",
    twin: "dictionary",
    needsReview: true,
    kind: "project",
    name: "ನಿಘಂಟು",
    title: "ಇಂಗ್ಲಿಷ್-ಕನ್ನಡ ನಿಘಂಟು: ಕನ್ನಡ ಪದಗಳು, ಲಿಪ್ಯಂತರ ಮತ್ತು ಅರ್ಥಗಳು",
    description:
      "ಇಂಗ್ಲಿಷ್-ಕನ್ನಡ ನಿಘಂಟು: ಪ್ರತಿ ಇಂಗ್ಲಿಷ್ ಪದಕ್ಕೆ ಕನ್ನಡ ಪದಗಳು, ISO 15919 ಮತ್ತು ಬರಹ ಲಿಪ್ಯಂತರ, ಪದವರ್ಗ ಮತ್ತು ಅಲರ್‌ನಿಂದ ಇಂಗ್ಲಿಷ್ ಅರ್ಥಗಳು.",
    h1: "ಇಂಗ್ಲಿಷ್-ಕನ್ನಡ ನಿಘಂಟು",
    intro:
      "ಪ್ರತಿ ಇಂಗ್ಲಿಷ್ ಪದಕ್ಕೆ 1 ಪುಟವಿರುವ ಇಂಗ್ಲಿಷ್-ಕನ್ನಡ ನಿಘಂಟು. ಪ್ರತಿ ಪುಟದಲ್ಲಿ ಕನ್ನಡ ಪದಗಳು, ಅವುಗಳ ISO 15919 ಮತ್ತು ಬರಹ ಲಿಪ್ಯಂತರ, ಪದವರ್ಗ, ಮತ್ತು ಅಲರ್ ನಿಘಂಟಿನಿಂದ ಪಡೆದ ಇಂಗ್ಲಿಷ್ ಅರ್ಥಗಳು ಇರುತ್ತವೆ.",
    art: "dictionary",
    schema: "CreativeWork",
    licenses: [ODBL, MIT, APACHE],
    sections: [
      {
        id: "what",
        paragraphs: [
          '<i lang="en">village</i> ನಂತಹ ಇಂಗ್ಲಿಷ್ ಪದದ ಪುಟದಲ್ಲಿ ಹಳ್ಳಿ ನಂತಹ ಕನ್ನಡ ಪದಗಳಿರುತ್ತವೆ. ಪ್ರತಿ ಪದದ ಜೊತೆ ಅದರ ISO 15919 ರೂಪ <kbd>haḷḷi</kbd>, ಮತ್ತು ಅದನ್ನು ಟೈಪ್ ಮಾಡಲು ಬರಹ ರೂಪ <kbd>haLLi</kbd> ಇರುತ್ತದೆ. ಅರ್ಥಗಳು ವಿ. ಕೃಷ್ಣ ಅವರ ಅಲರ್ ನಿಘಂಟಿನಿಂದ ಬಂದಿವೆ.',
          'ನಿಘಂಟಿನ ಹುಡುಕಾಟ ಇಂಗ್ಲಿಷ್ ಅಥವಾ ಕನ್ನಡ ಪದವನ್ನು ಸ್ವೀಕರಿಸುತ್ತದೆ. ಅದು ಉಚ್ಚಾರದಲ್ಲಿ ಹೋಲುವ ಪದಗಳನ್ನು ಹುಡುಕುತ್ತದೆ, ಮತ್ತು ಪದದ ರೂಪಾಂತರಗಳಿಂದ ಮೂಲ ಪದವನ್ನು ಗುರುತಿಸುತ್ತದೆ: ಹಳ್ಳಿಗಳಲ್ಲಿ ಎಂಬ ರೂಪದಿಂದ <i lang="en">village</i> ಪುಟ ಸಿಗುತ್ತದೆ.',
        ],
      },
      {
        id: "result",
        stats: [
          { value: "47.8%", label: "ಪಠ್ಯದ ಕನ್ನಡ ಪದಗಳಿಗೆ, ರೂಪಾಂತರಗಳೂ ಸೇರಿ, ಪುಟ ಸಿಗುತ್ತದೆ" },
          { value: "3,798", label: "ಇಂಗ್ಲಿಷ್ ಪದ ಪುಟಗಳು" },
          { value: "13,887", label: "ಆ ಪುಟಗಳಲ್ಲಿರುವ ಬೇರೆ ಬೇರೆ ಕನ್ನಡ ಪದಗಳು" },
        ],
      },
      {
        id: "method",
        paragraphs: [
          'ಅಳತೆಗೆ ಬಳಸಿದ ಪಠ್ಯ, <a href="/kn/spell-check/">ಕಾಗುಣಿತ ಪರೀಕ್ಷಕ</a>ವನ್ನು ಅಳೆಯಲು ಪರೀಕ್ಷೆಗಾಗಿ ಹೊರಗಿಟ್ಟ ಕನ್ನಡ ವಿಕಿಪೀಡಿಯದ ಅದೇ 22 ಲಕ್ಷ ಪದಗಳು. ಪದವನ್ನು ಇದ್ದಂತೆಯೇ ಹುಡುಕಿದರೆ ಈ ಪಠ್ಯದ 21.7% ಪದಗಳಿಗೆ ಪುಟ ಸಿಗುತ್ತದೆ. ಪ್ರತಿ ಪದವನ್ನು ಒಮ್ಮೆ ಮಾತ್ರ ಎಣಿಸಿದರೆ, ಇದ್ದಂತೆಯೇ ಹುಡುಕಿದಾಗ 1.6% ಮತ್ತು ರೂಪಾಂತರಗಳೂ ಸೇರಿ 21.6% ಪದಗಳಿಗೆ ಪುಟ ಸಿಗುತ್ತದೆ. ಹುಡುಕಾಟವು ಪ್ರತಿ ಪುಟದ ಮುಖ್ಯ ಕನ್ನಡ ಪದ ಮತ್ತು ಅದರ ನಂತರದ 4 ಪದಗಳೊಂದಿಗೆ ಹೋಲಿಸುತ್ತದೆ, ಒಟ್ಟು 10,827 ಕನ್ನಡ ಪದಗಳು.',
          "100 ಪುಟಗಳ ಮುಖ್ಯ ಕನ್ನಡ ಪದವನ್ನು 2 ಸ್ವತಂತ್ರ ಪರಿಶೀಲನೆಗಳಲ್ಲಿ ಪರಿಶೀಲಿಸಲಾಗಿದೆ.",
        ],
      },
      {
        id: "limits",
        items: [
          'ಸುಮಾರು 4 ಪುಟಗಳಲ್ಲಿ 1 ಪುಟ, ಇಂದಿನ ಅರ್ಥ ಬೇರೆಯಾಗಿರುವ ಕನ್ನಡ ಪದದಿಂದ ಆರಂಭವಾಗುತ್ತದೆ, ಉದಾಹರಣೆಗೆ <i lang="en">profession</i> ಗೆ ವರ್ತನೆ. 2 ಪರಿಶೀಲನೆಗಳಲ್ಲಿ ಮುಖ್ಯ ಪದ 27 ಮತ್ತು 28 ಪುಟಗಳಲ್ಲಿ ಸರಿ ಎಂದು, 25 ಮತ್ತು 24 ಪುಟಗಳಲ್ಲಿ ತಪ್ಪು ಎಂದು ತೀರ್ಮಾನವಾಯಿತು.',
          'ಅತಿ ಹೆಚ್ಚು ಬಳಕೆಯ 400 ಇಂಗ್ಲಿಷ್ ಪದಗಳಲ್ಲಿ, <i lang="en">house</i>, <i lang="en">water</i> ಸೇರಿದಂತೆ 86 ಪದಗಳಿಗೆ ಪುಟವಿದೆ. ಅಲರ್ ಮತ್ತು 1876ರ ಜೀಗ್ಲರ್ ನಿಘಂಟು ಒಂದೇ ಮುಖ್ಯ ಕನ್ನಡ ಪದವನ್ನು ಕೊಡುವ ಪದಗಳು ಇವು. <i lang="en">home</i> ನಂತಹ ಉಳಿದ ಪದಗಳಿಗೆ ಇನ್ನೂ ಪುಟವಿಲ್ಲ.',
        ],
      },
      {
        id: "next",
        items: [
          "ಹೆಚ್ಚು ಹುಡುಕಲಾಗುವ ಪುಟಗಳ ಮುಖ್ಯ ಪದವನ್ನು ಕನ್ನಡ ಓದುಗರೊಬ್ಬರು ಪರಿಶೀಲಿಸುವುದು.",
          "ಉದಾಹರಣೆ ವಾಕ್ಯಗಳು, ಮುಕ್ತ ಲೈಸೆನ್ಸ್ ಇರುವ ಮೂಲದಿಂದ ಮಾತ್ರ, ಮೂಲದ ಉಲ್ಲೇಖದೊಂದಿಗೆ. ಯಾವುದನ್ನೂ ಕಲ್ಪಿಸಿ ಬರೆಯುವುದಿಲ್ಲ, ಮತ್ತು ಇನ್ನೂ ಯಾವುದೂ ತಾಣದಲ್ಲಿಲ್ಲ.",
          'ಸಾರ್ವಜನಿಕ ಸ್ವತ್ತಾಗಿರುವ 2 ನಿಘಂಟುಗಳ ಪದಗಳು: 1876ರ ಜೀಗ್ಲರ್ ಅವರ ಇಂಗ್ಲಿಷ್-ಕನ್ನಡ ಶಾಲಾ ನಿಘಂಟು ಮತ್ತು 1894ರ ಕಿಟ್ಟೆಲ್ ಅವರ ಕನ್ನಡ-ಇಂಗ್ಲಿಷ್ ನಿಘಂಟು. ಪ್ರತಿಯೊಂದರ 20 ಪುಟಗಳ ಪ್ರಾಯೋಗಿಕ ಓದಿನಲ್ಲಿ, <a href="/kn/ocr/">ಓಪನ್ ಕನ್ನಡ OCR</a> 0.2 ಜೀಗ್ಲರ್‌ನಲ್ಲಿ 7.6% ಕನ್ನಡ ಅಕ್ಷರಗಳನ್ನು ತಪ್ಪಾಗಿ ಓದಿತು; Tesseract ನ ಸಾಮಾನ್ಯ ಕನ್ನಡ ಮಾದರಿ 12.4% ತಪ್ಪಾಗಿ ಓದಿತು. ಕಿಟ್ಟೆಲ್‌ನಲ್ಲಿ ಇವು 22.7% ಮತ್ತು 30.1%. ಇವು ಮೊದಲ ಅಳತೆಗಳು, ಸ್ಕ್ಯಾನ್‌ಗಳಿಂದ ಬರೆದುಕೊಂಡ ಪ್ರತಿ ಪುಸ್ತಕದ 60 ಸಾಲುಗಳ ಮೇಲೆ. ಆ ಪ್ರತಿಗಳನ್ನು ಕನ್ನಡ ಓದುಗರೊಬ್ಬರು ಇನ್ನೂ ಪರಿಶೀಲಿಸಿಲ್ಲ.',
          "ಜೀಗ್ಲರ್ ಮೊದಲು, ಏಕೆಂದರೆ ಅದರ ಕನ್ನಡವನ್ನು ತಿದ್ದುವಷ್ಟು ಚೆನ್ನಾಗಿ ಓದಬಹುದು. ಕಿಟ್ಟೆಲ್‌ಗೆ ಱ, ೞ ನಂತಹ ಅದರ ಹಳೆಯ ಅಕ್ಷರಗಳ ಮೇಲೆ ಮತ್ತು ಅದರ ಅಚ್ಚಿನ ಮೇಲೆ ತರಬೇತಿ ಪಡೆದ ಮಾದರಿ ಬೇಕು. ಉಚ್ಚಾರ ಚಿಹ್ನೆಗಳಿರುವ ಇಂಗ್ಲಿಷ್ ಮುಖ್ಯ ಪದಗಳು ಸದ್ಯಕ್ಕೆ 10ರಲ್ಲಿ 1 ಸಲಕ್ಕಿಂತ ಕಡಿಮೆ ಬಾರಿ ಪೂರ್ತಿ ಸರಿಯಾಗಿ ಬರುತ್ತವೆ, ಜೀಗ್ಲರ್‌ನಲ್ಲಿ 6.2% ಮತ್ತು ಕಿಟ್ಟೆಲ್‌ನಲ್ಲಿ 7.5%, ಏಕೆಂದರೆ Tesseract ನ ಇಂಗ್ಲಿಷ್ ಮಾದರಿಯಲ್ಲಿ ಆ ಚಿಹ್ನೆಗಳಿಲ್ಲ.",
        ],
      },
      {
        id: "sources",
        items: [
          'ಅರ್ಥಗಳು ಮತ್ತು ಕನ್ನಡ ಪದಗಳು: ವಿ. ಕೃಷ್ಣ ಅವರ ಕನ್ನಡ-ಇಂಗ್ಲಿಷ್ ನಿಘಂಟು <a href="https://alar.ink">ಅಲರ್</a>, ODbL-1.0 ಅಡಿಯಲ್ಲಿ. ಅದರಿಂದ ಕಟ್ಟಿದ ಇಂಗ್ಲಿಷ್-ಕನ್ನಡ ಸೂಚಿಯೂ ODbL-1.0.',
          'ರೂಪಾಂತರಗಳ ಹುಡುಕಾಟ: <a href="/kn/spell-check/">ಕಾಗುಣಿತ ಪರೀಕ್ಷಕ</a>ದ ಪದ ವಿಶ್ಲೇಷಕ, WebAssembly ಆಗಿ, MIT OR Apache-2.0 ಅಡಿಯಲ್ಲಿ. ಅದರ ಪದಮೂಲ ಪಟ್ಟಿ ಅಲರ್‌ನಿಂದ ಪಡೆದದ್ದು, ODbL-1.0.',
          "ಉಚ್ಚಾರ ಹೋಲಿಕೆಯ ಹುಡುಕಾಟ: ಕಾಗುಣಿತ ಪರೀಕ್ಷಕದ ಉಚ್ಚಾರ ಹೋಲಿಕೆಯ ಕೀಲಿಗಳು, MIT OR Apache-2.0 ಅಡಿಯಲ್ಲಿ.",
          'ISO 15919 ಮತ್ತು ಬರಹ ರೂಪಗಳು: <a href="https://github.com/openkannada/kannadi">ಕನ್ನಡಿ</a>, MIT OR Apache-2.0 ಅಡಿಯಲ್ಲಿ.',
          "ಅರ್ಥಗಳ ಕ್ರಮ: ಕನ್ನಡ ವಿಕಿಪೀಡಿಯದ ಪದ ಎಣಿಕೆಗಳು. ಎಣಿಕೆಗಳನ್ನು ಮಾತ್ರ ಬಳಸಲಾಗಿದೆ; ವಿಕಿಪೀಡಿಯದ ಪಠ್ಯ CC BY-SA 4.0.",
          'ಇಂಗ್ಲಿಷ್ ಪದಗಳ ಆಯ್ಕೆ: Hermit Dave ಅವರ <a href="https://github.com/hermitdave/FrequencyWords">FrequencyWords</a> ನ ಕ್ರಮಾಂಕಗಳು, CC BY-SA 4.0 ಅಡಿಯಲ್ಲಿ. ಕ್ರಮಾಂಕಗಳನ್ನು ಮಾತ್ರ ಬಳಸಲಾಗಿದೆ.',
          "ದಿನನಿತ್ಯದ ಪದಗಳ ಪುಟಗಳಲ್ಲಿ ಮುಖ್ಯ ಪದವನ್ನು ಖಚಿತಪಡಿಸಲು: 1876ರ ಜೀಗ್ಲರ್ ಅವರ ಇಂಗ್ಲಿಷ್-ಕನ್ನಡ ಶಾಲಾ ನಿಘಂಟು, ಸಾರ್ವಜನಿಕ ಸ್ವತ್ತು, OCR ಮೂಲಕ ಓದಿದ್ದು, ತಿದ್ದಿಲ್ಲ. ಅದರ ಸೂಚಿ CC BY 4.0. ಪುಟಗಳಲ್ಲಿರುವ ಯಾವುದೂ ಅದರಿಂದ ಬಂದಿಲ್ಲ.",
        ],
      },
      { id: "downloads", paragraphs: [SOON_KN] },
      {
        id: "license",
        items: ["ಡೇಟಾ: ODbL-1.0.", "ಕೋಡ್: MIT OR Apache-2.0.", ALAR_CREDIT],
      },
    ],
    faq: [],
    og: { from: "village", to: "ಹಳ್ಳಿ" },
    keywords: "",
  },
  {
    slug: "kn/ocr",
    lang: "kn",
    twin: "ocr",
    needsReview: true,
    kind: "project",
    name: "OCR",
    title: "ಕನ್ನಡ OCR: ಹಳೆಯ ಕನ್ನಡ ಮುದ್ರಣಕ್ಕಾಗಿ Tesseract ಮಾದರಿ",
    description:
      "ಹಳೆಯ ಮುದ್ರಿತ ಕನ್ನಡ ಪುಸ್ತಕಗಳನ್ನು ಪಠ್ಯವಾಗಿ ಓದುವ Tesseract ಮಾದರಿ. ಅವುಗಳಲ್ಲಿ ಅದು ಸಾಮಾನ್ಯ Tesseract ಗಿಂತ ಕಡಿಮೆ ಅಕ್ಷರಗಳನ್ನು ತಪ್ಪಾಗಿ ಓದುತ್ತದೆ.",
    h1: "ಕನ್ನಡ OCR",
    intro:
      "ಕನ್ನಡ ಮುದ್ರಣಕ್ಕಾಗಿ, ಅದರಲ್ಲೂ ಹಳೆಯ ಮುದ್ರಣಕ್ಕಾಗಿ, ಹೆಚ್ಚಿನ ತರಬೇತಿ ನೀಡಿದ Tesseract ಮಾದರಿ. ಹಳೆಯ ಮುದ್ರಿತ ಪುಸ್ತಕಗಳಲ್ಲಿ ಅದು ಸಾಮಾನ್ಯ Tesseract ಗಿಂತ ಕಡಿಮೆ ಅಕ್ಷರಗಳನ್ನು ತಪ್ಪಾಗಿ ಓದುತ್ತದೆ.",
    art: "scan",
    schema: "CreativeWork",
    licenses: [MIT, APACHE],
    sections: [
      {
        id: "what",
        paragraphs: [
          "OCR ಸ್ಕ್ಯಾನ್ ಮಾಡಿದ ಪುಟವನ್ನು ಹುಡುಕಬಹುದಾದ, ನಕಲಿಸಬಹುದಾದ ಮತ್ತು ತಿದ್ದಬಹುದಾದ ಪಠ್ಯವಾಗಿ ಬದಲಿಸುತ್ತದೆ. ಈ ಮಾದರಿ, ಕನ್ನಡ ಮುದ್ರಣದ ಮೇಲೆ, ಅದರಲ್ಲೂ ಹಳೆಯ ಮುದ್ರಣದ ಮೇಲೆ, ಹೆಚ್ಚಿನ ತರಬೇತಿ ಪಡೆದ Tesseract.",
        ],
      },
      {
        id: "result",
        paragraphs: ["ತಪ್ಪಾಗಿ ಓದಿದ ಅಕ್ಷರಗಳ ಪ್ರಮಾಣ, ಕಡಿಮೆ ಇದ್ದಷ್ಟೂ ಒಳ್ಳೆಯದು, ಮಾದರಿಯ 0.3 ಆವೃತ್ತಿಗೆ, ಕನ್ನಡಕ್ಕಾಗಿ ಸಾಮಾನ್ಯ Tesseract ಗೆ ಹೋಲಿಸಿದರೆ:"],
        compare: {
          head: ["ಪರೀಕ್ಷಾ ಸೆಟ್", "ಓಪನ್ ಕನ್ನಡ 0.3", "ಸಾಮಾನ್ಯ Tesseract"],
          rows: [
            ["ಹಳೆಯ ಮುದ್ರಿತ ಪುಸ್ತಕಗಳು, ವಿಕಿಸೋರ್ಸ್‌ನ 60 ಪುಟಗಳು", "5.8%", "8.7%"],
            ["ಮಸುಕಾದ ಪದಗಳು, 400", "14.8%", "24.4%"],
            ["IISc ಯ MILE ಪುಟಗಳು, 30", "5.5%", "7.3%"],
            ["IISc ಯ MILE ಸಾಲುಗಳು, 600", "2.7%", "3.8%"],
          ],
          ours: 1,
        },
        items: [
          '<b>ಕನ್ನಡ ಪಠ್ಯದಲ್ಲಿ ಇಂಗ್ಲಿಷ್ ಪದಗಳು:</b> ಮಾದರಿಯಲ್ಲಿ ಲ್ಯಾಟಿನ್ ಅಕ್ಷರಗಳಿಲ್ಲ, ಹಾಗಾಗಿ <code>kocr read</code> ಪ್ರತಿ ಪುಟವನ್ನು Tesseract ನ ಇಂಗ್ಲಿಷ್ ಮಾದರಿಯಿಂದ ಮತ್ತೆ ಓದಿ, ಸ್ಪಷ್ಟವಾಗಿ ಇಂಗ್ಲಿಷ್ ಆಗಿರುವ ಪದಗಳನ್ನು ಉಳಿಸಿಕೊಳ್ಳುತ್ತದೆ. ಕನ್ನಡದ ನಡುವೆ ಇಂಗ್ಲಿಷ್ ಪದಗಳಿರುವ 122 ಪರೀಕ್ಷಾ ಸಾಲುಗಳಲ್ಲಿ ಇದು 9.9% ಅಕ್ಷರಗಳನ್ನು ತಪ್ಪಾಗಿ ಓದುತ್ತದೆ; ಮಾದರಿ ಒಂದೇ 27.4% ತಪ್ಪಾಗಿ ಓದುತ್ತದೆ. ಇಂಗ್ಲಿಷ್ ಪದಗಳಿರುವ 39 ಪೂರ್ತಿ ಪರೀಕ್ಷಾ ಪುಟಗಳಲ್ಲಿ ಇದು 6.5% ತಪ್ಪಾಗಿ ಓದುತ್ತದೆ; ಮಾದರಿ ಒಂದೇ 7.9%. <a href="https://github.com/openkannada/kannada-ocr#pages-with-english-words">ಚಲಾಯಿಸುವ ವಿಧಾನ</a>.',
        ],
      },
      {
        id: "method",
        items: ["ವಿಕಿಸೋರ್ಸ್ ಸಾಲುಗಳ ಮೇಲೆ ಮತ್ತು ಮುಕ್ತ ಲೈಸೆನ್ಸ್‌ನ ಫಾಂಟ್‌ಗಳಲ್ಲಿ ರಚಿಸಿದ ಸಾಲುಗಳ ಮೇಲೆ Tesseract ಅನ್ನು ಮತ್ತಷ್ಟು ತರಬೇತಿಗೊಳಿಸಲಾಗಿದೆ; ತಪ್ಪು ಅಕ್ಷರಗಳ ಪ್ರಮಾಣವನ್ನು ತರಬೇತಿಗೆ ಬಳಸದ ಮಾದರಿಗಳ ಮೇಲೆ 3 ಡಿಸೆಂಬರ್ 2026 ರಂದು ಅಳೆಯಲಾಗಿದೆ."],
      },
      { id: "downloads", items: [`<b>kan_ft_ofl4 0.3.0:</b> <a href="https://github.com/openkannada/kannada-ocr/releases/download/v0.3.0/kan_ft_ofl4.traineddata">kan_ft_ofl4.traineddata</a>, Tesseract 5ಕ್ಕೆ, <a href="https://github.com/openkannada/kannada-ocr/releases/tag/v0.3.0">0.3.0 ಬಿಡುಗಡೆ</a> ಪುಟದಿಂದ. ಮೂಲ ಕೋಡ್: ${repoLink("https://github.com/openkannada/kannada-ocr")}.`] },
      { id: "license", items: ["ಕೋಡ್: MIT OR Apache-2.0.", "ಮಾದರಿ: Apache-2.0."] },
    ],
    faq: [],
    og: { from: "Print", to: "ಕನ್ನಡ ಪುಸ್ತಕ" },
    keywords: "",
  },
  {
    slug: "kn/ai-benchmark",
    lang: "kn",
    twin: "ai-benchmark",
    needsReview: true,
    kind: "project",
    name: "AI ಮಾನದಂಡ",
    title: "ಕನ್ನಡದ ಟೋಕನ್ ತೆರಿಗೆ: AI ಟೋಕನೈಸರ್‌ಗಳಲ್ಲಿ ಕನ್ನಡಕ್ಕೆ ತಗಲುವ ವೆಚ್ಚ",
    description:
      "ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿರುವ ಪಠ್ಯಕ್ಕೆ ಹೋಲಿಸಿದರೆ ಅದೇ ಪಠ್ಯಕ್ಕೆ ಕನ್ನಡದಲ್ಲಿ 1.1 ರಿಂದ 8.3 ಪಟ್ಟು ಟೋಕನ್‌ಗಳು ಬೇಕು, AI ಟೋಕನೈಸರ್‌ಗೆ ಅನುಗುಣವಾಗಿ.",
    h1: "ಕನ್ನಡದ ಟೋಕನ್ ತೆರಿಗೆ",
    intro:
      "ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿರುವ ಅದೇ ಪಠ್ಯಕ್ಕೆ ಹೋಲಿಸಿದರೆ ಕನ್ನಡ ಪಠ್ಯಕ್ಕೆ ಎಷ್ಟು ಟೋಕನ್‌ಗಳು ಬೇಕು ಎಂಬುದೇ ಟೋಕನ್ ತೆರಿಗೆ. ಸಾರ್ವಜನಿಕ ಟೋಕನೈಸರ್‌ಗಳಲ್ಲಿ ಕನ್ನಡಕ್ಕೆ 1.1 ರಿಂದ 8.3 ಪಟ್ಟು ಟೋಕನ್‌ಗಳು ಬೇಕು.",
    art: "benchmark",
    schema: "Dataset",
    licenses: [CC_BY],
    sections: [
      {
        id: "what",
        paragraphs: [
          "AI ಮಾದರಿಗಳು ಪಠ್ಯವನ್ನು ಟೋಕನ್‌ಗಳಾಗಿ ಓದುತ್ತವೆ ಮತ್ತು ಬರೆಯುತ್ತವೆ. ಸಾರ್ವಜನಿಕ ಟೋಕನೈಸರ್‌ಗಳು ಕನ್ನಡ ಪಠ್ಯಕ್ಕೂ, ಅದೇ ಪಠ್ಯದ ಇಂಗ್ಲಿಷ್ ರೂಪಕ್ಕೂ ಎಷ್ಟು ಟೋಕನ್‌ಗಳನ್ನು ಬಳಸುತ್ತವೆ ಎಂದು ಈ ಮಾನದಂಡ ಎಣಿಸುತ್ತದೆ. ಫಲಿತಾಂಶ ಒಂದು ಅನುಪಾತ: ಪ್ರತಿ ಇಂಗ್ಲಿಷ್ ಟೋಕನ್‌ಗೆ ಎಷ್ಟು ಕನ್ನಡ ಟೋಕನ್‌ಗಳು. ಅನುಪಾತ 2 ಆದರೆ, ಕನ್ನಡ ಪಠ್ಯಕ್ಕೆ 2 ಪಟ್ಟು ಟೋಕನ್‌ಗಳು ಬೇಕು.",
        ],
      },
      {
        id: "result",
        paragraphs: [
          "ಟೋಕನೈಸರ್‌ಗೆ ಅನುಗುಣವಾಗಿ, ಕನ್ನಡಕ್ಕೆ ಇಂಗ್ಲಿಷ್‌ಗಿಂತ 1.1 ರಿಂದ 8.3 ಪಟ್ಟು ಟೋಕನ್‌ಗಳು ಬೇಕು. ಮಾನದಂಡದಲ್ಲಿ 12 ಬೇರೆ ಬೇರೆ ಟೋಕನೈಸರ್‌ಗಳಿವೆ; ಕೋಷ್ಟಕದಲ್ಲಿ ಅವುಗಳಲ್ಲಿ 7 ಇವೆ, ಪ್ರತಿ ಅನುಪಾತದ 95% ವಿಶ್ವಾಸಾಂತರದೊಂದಿಗೆ.",
        ],
        table: {
          rows: [
            { name: "cl100k", ratio: 8.27, low: 8.06, high: 8.48 },
            { name: "Qwen 2.5", ratio: 6.52, low: 6.37, high: 6.68 },
            { name: "Kimi", ratio: 3.42, low: 3.35, high: 3.5 },
            { name: "o200k", ratio: 1.83, low: 1.8, high: 1.87 },
            { name: "Gemma 4", ratio: 1.7, low: 1.65, high: 1.74 },
            { name: "Sarvam", ratio: 1.35, low: 1.32, high: 1.38 },
            { name: "Sarvam-1", ratio: 1.14, low: 1.12, high: 1.17 },
          ],
        },
      },
      {
        id: "method",
        items: [
          "WMT24++ ನಿಂದ 170 ದಾಖಲೆಗಳ 960 ಇಂಗ್ಲಿಷ್ ಭಾಗಗಳು, ಅವುಗಳ ವೃತ್ತಿಪರ ಕನ್ನಡ ಅನುವಾದಗಳೊಂದಿಗೆ.",
          "23,778 ಕನ್ನಡ ಪದಗಳು ಮತ್ತು 32,262 ಇಂಗ್ಲಿಷ್ ಪದಗಳು.",
          "ವಿಶೇಷ ಟೋಕನ್‌ಗಳನ್ನು ಬಿಟ್ಟು ಟೋಕನ್‌ಗಳನ್ನು ಎಣಿಸಲಾಗಿದೆ.",
          "95% ವಿಶ್ವಾಸಾಂತರಗಳು ಇಡೀ ದಾಖಲೆಗಳನ್ನು ಮರುಮಾದರಿ ಮಾಡುವುದರಿಂದ ಬಂದಿವೆ.",
          "16 ನವೆಂಬರ್ 2026 ರಂದು ಅಳೆಯಲಾಗಿದೆ.",
        ],
      },
      {
        id: "limits",
        items: [
          "ಎಲ್ಲ ಪಠ್ಯವೂ 1 ಮೂಲದಿಂದ ಬಂದಿದೆ.",
          "ಟೋಕನ್‌ಗಳ ಸಂಖ್ಯೆ ಬೆಲೆಯಲ್ಲ.",
          "Claude ಮತ್ತು Gemini ಅನ್ನು ಅಳೆದಿಲ್ಲ, ಏಕೆಂದರೆ ಅವುಗಳ ಟೋಕನೈಸರ್‌ಗಳು ಸಾರ್ವಜನಿಕವಾಗಿಲ್ಲ.",
          "Llama 3.1, Llama 4, Gemma 3 ಮತ್ತು Tiny Aya ಅನ್ನು ಅಳೆದಿಲ್ಲ, ಏಕೆಂದರೆ ಅವುಗಳ ಟೋಕನೈಸರ್‌ಗಳು ಅನುಮತಿ ಪಡೆದವರಿಗೆ ಮಾತ್ರ ಸಿಗುತ್ತವೆ.",
        ],
      },
      { id: "downloads", items: [`ಟೋಕನ್ ಎಣಿಕೆಗಳು, ಉತ್ತರಗಳ ಸಹಿತ ಪರೀಕ್ಷಾ ಸಂಗ್ರಹ ಮತ್ತು ಅವನ್ನು ಮತ್ತೆ ನಡೆಸುವ ಸ್ಕ್ರಿಪ್ಟ್‌ಗಳು: ${repoLink("https://github.com/openkannada/kannada-llm-bench")}.`] },
      { id: "license", paragraphs: ["ಫಲಿತಾಂಶಗಳು: CC BY 4.0."] },
    ],
    faq: [],
    og: { from: "English", to: "ಕನ್ನಡ" },
    keywords: "",
  },
  {
    slug: "kn/type-kannada-in-whatsapp",
    lang: "kn",
    twin: "type-kannada-in-whatsapp",
    needsReview: true,
    kind: "guide",
    name: "WhatsAppನಲ್ಲಿ ಕನ್ನಡ",
    title: "WhatsAppನಲ್ಲಿ ಕನ್ನಡ ಟೈಪ್ ಮಾಡುವುದು ಹೇಗೆ: Android ಮತ್ತು iPhone",
    description:
      "WhatsAppನಲ್ಲಿ ಕನ್ನಡ ಟೈಪ್ ಮಾಡುವುದು ಹೇಗೆ ಎಂದು ಚಿತ್ರಗಳಲ್ಲಿ ನೋಡಿ. ನಿಮ್ಮ ಫೋನ್‌ಗೆ ಉಚಿತ ಕನ್ನಡ ಕೀಬೋರ್ಡ್ ಸೇರಿಸಿ. ನಂತರ ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ, ಕನ್ನಡ ಅಕ್ಷರಗಳನ್ನು ಒತ್ತಿ, ಅಥವಾ ಮಾತನಾಡಿ.",
    h1: "WhatsAppನಲ್ಲಿ ಕನ್ನಡ ಟೈಪ್ ಮಾಡುವುದು ಹೇಗೆ",
    intro: "WhatsAppನಲ್ಲಿ ಕನ್ನಡ ಟೈಪ್ ಮಾಡಲು ನಿಮ್ಮ ಫೋನ್‌ಗೆ ಕನ್ನಡ ಕೀಬೋರ್ಡ್ ಸೇರಿಸಿ. ಇದು ಉಚಿತ, ಒಮ್ಮೆ ಮಾಡಿದರೆ ಸಾಕು. ಚಿತ್ರಗಳನ್ನು ನೋಡಿ, ನೀಲಿ ಗೆರೆ ಇರುವ ಕಡೆ ಒತ್ತಿ.",
    faq: [
      {
        q: "ಮತ್ತೆ ಇಂಗ್ಲಿಷ್‌ಗೆ ಹೋಗುವುದು ಹೇಗೆ?",
        a: 'Androidನಲ್ಲಿ ಸ್ಪೇಸ್ ಬಾರ್ ಒತ್ತಿ ಹಿಡಿದು <b lang="en">English</b> ಒತ್ತಿ. iPhoneನಲ್ಲಿ ಭೂಗೋಳದ ಗುರುತನ್ನು ಒತ್ತಿ ಹಿಡಿದು <b lang="en">English</b> ಒತ್ತಿ.',
      },
      {
        q: "ನಾನು ಕಳುಹಿಸಿದ ಕನ್ನಡವನ್ನು ಬೇರೆಯವರು ಓದಬಹುದೇ?",
        a: "ಹೌದು. ಓದಲು ಅವರ ಫೋನ್‌ನಲ್ಲಿ ಕನ್ನಡ ಕೀಬೋರ್ಡ್ ಇರಬೇಕಾಗಿಲ್ಲ.",
      },
      {
        q: "ಕಂಪ್ಯೂಟರ್‌ನಲ್ಲಿ WhatsAppನಲ್ಲಿ ಕನ್ನಡ ಟೈಪ್ ಮಾಡುವುದು ಹೇಗೆ?",
        a: '<a href="/kn/">ಸಂಪಾದಕದಲ್ಲಿ</a> ಟೈಪ್ ಮಾಡಿ, ಎಲ್ಲವನ್ನೂ ನಕಲಿಸಿ, WhatsAppನಲ್ಲಿ ಅಂಟಿಸಿ.',
      },
    ],
    og: { from: "namaskara", to: "ನಮಸ್ಕಾರ" },
    keywords: "",
  },
  {
    slug: "kn/contribute",
    lang: "kn",
    twin: "contribute",
    needsReview: true,
    kind: "info",
    name: "ಕೊಡುಗೆ ನೀಡಿ",
    title: "ಓಪನ್ ಕನ್ನಡಕ್ಕೆ ಕೊಡುಗೆ ನೀಡಿ: ಪರಿವರ್ತನೆ, ಓದು, ಅಕ್ಷರವಿನ್ಯಾಸ ಮತ್ತು ಕೋಡ್",
    description:
      "ಓಪನ್ ಕನ್ನಡಕ್ಕೆ ನೆರವಾಗುವ ವಿಧಾನ: ತಪ್ಪು ಪರಿವರ್ತನೆಯನ್ನು ತಿಳಿಸಿ, ಕನ್ನಡ ಪಠ್ಯ ಪರಿಶೀಲಿಸಿ, ಮುಕ್ತ ಫಾಂಟ್‌ಗಳಿಗೆ ಅಕ್ಷರ ಬರೆಯಿರಿ, ಅಥವಾ GitHub ನಲ್ಲಿ ಕನ್ನಡಿಗೆ ಕೋಡ್ ಕಳುಹಿಸಿ.",
    h1: "ಕೊಡುಗೆ ನೀಡಿ",
    intro:
      "ಕನ್ನಡದಲ್ಲಿ ಓದುವ, ಬರೆಯುವ, ಟೈಪ್ ಮಾಡುವ ಮತ್ತು ತಂತ್ರಾಂಶ ಕಟ್ಟುವ ಜನರು ಓಪನ್ ಕನ್ನಡಕ್ಕೆ ಬೇಕು. 1 ಪದದ ತಿದ್ದುಪಡಿಯಿಂದ ಹೊಸ ಫಾಂಟ್‌ವರೆಗೆ, ನೆರವಾಗುವ ವಿಧಾನ ಇಲ್ಲಿದೆ.",
    body: "contribute",
    faq: [],
    og: { from: "Help", to: "ನೆರವು" },
    keywords: "",
  },
];

/** A page kept off the site: Kannada waiting for a native reader, or a page waiting for approval. */
export function isDraft(page: { needsReview?: true; held?: true }): boolean {
  return !!(page.needsReview || page.held);
}

/**
 * The pages to build: drafts that wait for a native reader or for approval are left out, and so are links to them from their twins.
 * KANNADA_DRAFTS=1 keeps them, to read them in a local build.
 */
export function published(pages: Page[], drafts: boolean): Page[] {
  if (drafts) return pages;
  const kept = pages.filter((p) => !isDraft(p));
  const slugs = new Set(kept.map((p) => p.slug));
  return kept.map((p) => {
    if (p.twin === undefined || slugs.has(p.twin)) return p;
    const { twin: _, ...rest } = p;
    return rest as Page;
  });
}

export const PAGES: Page[] = published(ALL_PAGES, typeof process !== "undefined" && process.env?.KANNADA_DRAFTS === "1");

export const HOME = PAGES.find((p): p is HomePage => p.kind === "home" && p.slug === "")!;

/** The editor, where the home page sends pasted text. */
export const EDITOR = PAGES.find((p): p is ToolPage => p.kind === "tool" && p.slug === "editor")!;

/** The home page in each language, built or not. The Kannada editor stays the Kannada home until the Kannada home page is read. */
export const HOMES: Record<Lang, Page> = {
  en: HOME,
  kn: ALL_PAGES.find((p) => p.slug === "kn")!,
};

/** Whether the page is the home page of its language, which has no breadcrumb trail and no Ask AI menu. */
export function isHome(page: Page): boolean {
  return page.kind === "home" || page.slug === "kn";
}

/** The editor in either language, named as the app in the structured data. */
export function isEditor(page: Page): boolean {
  return page.slug === "editor" || page.slug === "kn";
}

/** The English pages in each menu, in order. The header shows the first 3; the footer and the phone menu show all. */
export const NAV = {
  tools: ["editor", "fonts", "spell-check", "dictionary", "ocr", "ai-benchmark"],
  converters: ["nudi-to-unicode", "unicode-to-nudi", "baraha-to-unicode", "akruti-to-unicode", "nudi-4-to-nudi-6"],
  typing: ["type-kannada-in-whatsapp", "kannada-typing", "english-to-kannada-typing", "kannada-keyboard", "kannada-typing-test"],
  learn: ["kannada-alphabet", "kagunita", "ottakshara", "kannada-numbers", "months-in-kannada", "days-in-kannada", "fruits-in-kannada", "vegetables-in-kannada", "colors-in-kannada", "animals-in-kannada", "opposite-words-in-kannada", "synonyms-in-kannada", "kannada-sandhi", "kannada-samasa"],
  org: ["about", "contribute", "press", "brand", "privacy"],
} as const satisfies Record<string, readonly string[]>;

/** The page for an English slug in the reader's language: its Kannada twin once built, or else the English page. */
export function inLanguage(slug: string, lang: Lang, pages: Page[] = PAGES): Page | undefined {
  const page = pages.find((p) => p.slug === slug);
  if (!page || lang === "en" || page.twin === undefined) return page;
  return pages.find((p) => p.slug === page.twin) ?? page;
}

/** Kannada words shown with their Baraha and ISO 15919 spellings. */
export const EXAMPLE_WORDS = ["ಕನ್ನಡ", "ನಮಸ್ಕಾರ", "ಕರ್ನಾಟಕ", "ಬೆಂಗಳೂರು", "ಮೈಸೂರು", "ಜ್ಞಾನ", "ಶ್ರೀ", "ಹೃದಯ", "ಅಮ್ಮ", "ಊರು"];

/** Letters in the typing chart, in the order of the Kannada alphabet. */
export const CHART: Record<string, string[]> = {
  Vowels: [...VOWELS, ...YOGAVAHAS],
  Consonants: CONSONANTS,
  "Vowel signs on ಕ": SIGNS.map((sign) => `ಕ${sign}`),
};
