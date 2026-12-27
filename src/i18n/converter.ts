// The words on a converter page's 2 boxes and the messages under them.
import type { Lang, Plural } from "./core.ts";

export interface ConverterStrings {
  paste: string;
  upload: string;
  clear: string;
  copy: string;
  download: string;
  editor: string;
  /** The link to the page that converts the other way: "Convert Unicode to Nudi". */
  reverse: string;
  copied: string;
  copyFailed: string;
  /** Where the browser does not let the page read the clipboard. */
  pasteHere: string;
  marked: Plural;
  unicode: string;
  /** When plain text looks like it has English in it, which converts as Nudi along with the rest. */
  english: string;
  /** When Nudi glyph codes are among so much English that the text is left as it is. */
  mixed: string;
  /** After a file or text pasted from Word converts by its fonts, which an edit in the box would lose. */
  locked: string;
  opened: string;
  saved: string;
  loadFailed: string;
  handoffFailed: string;
  /** The link to a converter's measured result's method. */
  method: string;
  /** What each kind of converter page does, for its structured data; {from} names the input. */
  features: Record<"to-unicode" | "to-nudi", string[]>;
}

export const CONVERTER_EN: ConverterStrings = {
  paste: "Paste",
  upload: "Upload",
  clear: "Clear",
  copy: "Copy",
  download: "Download",
  editor: "Open in the editor",
  reverse: "Convert {from} to {to}",
  copied: "Copied.",
  copyFailed: "Could not copy. Select the text and copy it by hand.",
  pasteHere: "Press Ctrl+V, or touch and hold the box and choose Paste.",
  marked: {
    one: "{n} glyph has no Kannada letter and is marked. Open the text in the editor to fix it.",
    other: "{n} glyphs have no Kannada letter and are marked. Open the text in the editor to fix them.",
  },
  unicode: "This text is already Unicode, so it stays as it is.",
  english:
    "Words such as {word} look like English. Plain text converts as Nudi throughout, English too, so paste from Word or upload the Word file to keep English as it is.",
  mixed:
    "This text is mostly English, so it was left as it is. To convert the Nudi in it, paste from Word or upload the Word file, or open it in the editor and convert only the Nudi part.",
  locked: "You can't edit this text here, because the fonts show which parts are Kannada. To change it, choose Open in the editor. To start again, choose ✕ (Clear).",
  opened: "Opened {name}.",
  saved: "Saved {name} to your downloads.",
  loadFailed: "The converter did not load. Reload the page to try again.",
  handoffFailed: "The text could not be carried to the editor. Copy it, then paste it there.",
  method: "How it was measured",
  features: {
    "to-unicode": [
      "Converts {from} text to Unicode Kannada as you type",
      "Opens Word, PDF, text and web page files, converting only the text set in a legacy font",
      "Marks every glyph with no Kannada letter",
      "Copies the Unicode or downloads it as a Word file",
      "Runs in the browser, so files stay on the device",
    ],
    "to-nudi": [
      "Converts Unicode Kannada to Nudi ASCII as you type",
      "Opens Word, PDF, text and web page files",
      "Counts the characters that have no Nudi glyph",
      "Copies the Nudi text or downloads it as a Nudi text file",
      "Runs in the browser, so files stay on the device",
    ],
  },
};

export const CONVERTER_KN: ConverterStrings = {
  paste: "ಅಂಟಿಸು",
  upload: "ಅಪ್‌ಲೋಡ್",
  clear: "ಅಳಿಸು",
  copy: "ನಕಲಿಸು",
  download: "ಡೌನ್‌ಲೋಡ್",
  editor: "ಸಂಪಾದಕದಲ್ಲಿ ತೆರೆ",
  reverse: "{from} ಪಠ್ಯವನ್ನು {to} ಆಗಿ ಬದಲಿಸಿ",
  copied: "ನಕಲಿಸಲಾಗಿದೆ.",
  copyFailed: "ನಕಲಿಸಲು ಆಗಲಿಲ್ಲ. ಪಠ್ಯವನ್ನು ಆರಿಸಿ ನೀವೇ ನಕಲಿಸಿ.",
  pasteHere: "Ctrl+V ಒತ್ತಿ, ಅಥವಾ ಪೆಟ್ಟಿಗೆಯನ್ನು ಒತ್ತಿ ಹಿಡಿದು ಅಂಟಿಸು ಆರಿಸಿ.",
  marked: {
    other: "{n} ಗ್ಲಿಫ್‌ಗೆ ಕನ್ನಡ ಅಕ್ಷರ ಸಿಗಲಿಲ್ಲ, ಅದನ್ನು ಗುರುತಿಸಲಾಗಿದೆ. ಸರಿಪಡಿಸಲು ಪಠ್ಯವನ್ನು ಸಂಪಾದಕದಲ್ಲಿ ತೆರೆಯಿರಿ.",
  },
  unicode: "ಈ ಪಠ್ಯ ಈಗಾಗಲೇ ಯೂನಿಕೋಡ್‌ನಲ್ಲಿದೆ, ಹಾಗಾಗಿ ಹಾಗೆಯೇ ಉಳಿಯುತ್ತದೆ.",
  english:
    "{word} ಮುಂತಾದ ಪದಗಳು ಇಂಗ್ಲಿಷ್‌ನಂತೆ ಕಾಣುತ್ತವೆ. ಸಾದಾ ಪಠ್ಯವೆಲ್ಲವೂ, ಇಂಗ್ಲಿಷ್ ಕೂಡ, ನುಡಿಯಾಗಿ ಪರಿವರ್ತನೆಯಾಗುತ್ತದೆ; ಇಂಗ್ಲಿಷ್ ಹಾಗೆಯೇ ಉಳಿಯಲು Word ಫೈಲ್‌ನಿಂದ ಅಂಟಿಸಿ ಅಥವಾ Word ಫೈಲ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.",
  mixed:
    "ಈ ಪಠ್ಯದಲ್ಲಿ ಹೆಚ್ಚಿನದು ಇಂಗ್ಲಿಷ್, ಹಾಗಾಗಿ ಹಾಗೆಯೇ ಉಳಿದಿದೆ. ಇದರಲ್ಲಿನ ನುಡಿಯನ್ನು ಪರಿವರ್ತಿಸಲು Word ಫೈಲ್‌ನಿಂದ ಅಂಟಿಸಿ, Word ಫೈಲ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ, ಅಥವಾ ಸಂಪಾದಕದಲ್ಲಿ ತೆರೆದು ನುಡಿ ಭಾಗವನ್ನು ಮಾತ್ರ ಪರಿವರ್ತಿಸಿ.",
  locked: "ಈ ಪಠ್ಯವನ್ನು ಇಲ್ಲಿ ಬದಲಿಸಲು ಆಗದು, ಏಕೆಂದರೆ ಯಾವ ಭಾಗ ಕನ್ನಡ ಎಂಬುದನ್ನು ಫಾಂಟ್‌ಗಳು ತೋರಿಸುತ್ತವೆ. ಬದಲಿಸಲು ಸಂಪಾದಕದಲ್ಲಿ ತೆರೆ ಆರಿಸಿ. ಮತ್ತೆ ಮೊದಲಿನಿಂದ ಆರಂಭಿಸಲು ✕ (ಅಳಿಸು) ಆರಿಸಿ.",
  opened: "{name} ತೆರೆಯಲಾಗಿದೆ.",
  saved: "{name} ನಿಮ್ಮ ಡೌನ್‌ಲೋಡ್‌ಗಳಲ್ಲಿ ಉಳಿದಿದೆ.",
  loadFailed: "ಪರಿವರ್ತಕ ತೆರೆಯಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಲು ಪುಟವನ್ನು ರೀಲೋಡ್ ಮಾಡಿ.",
  handoffFailed: "ಪಠ್ಯವನ್ನು ಸಂಪಾದಕಕ್ಕೆ ಒಯ್ಯಲು ಆಗಲಿಲ್ಲ. ಅದನ್ನು ನಕಲಿಸಿ, ಅಲ್ಲಿ ಅಂಟಿಸಿ.",
  method: "ಅಳೆದ ವಿಧಾನ",
  features: {
    "to-unicode": [
      "{from} ಪಠ್ಯವನ್ನು ಟೈಪ್ ಮಾಡುತ್ತಿದ್ದಂತೆಯೇ ಯೂನಿಕೋಡ್ ಕನ್ನಡಕ್ಕೆ ಬದಲಿಸುತ್ತದೆ",
      "Word, PDF, ಪಠ್ಯ ಮತ್ತು ವೆಬ್ ಪುಟದ ಫೈಲ್‌ಗಳನ್ನು ತೆರೆದು, ಹಳೆಯ ಫಾಂಟ್‌ನಲ್ಲಿರುವ ಪಠ್ಯವನ್ನು ಮಾತ್ರ ಬದಲಿಸುತ್ತದೆ",
      "ಕನ್ನಡ ಅಕ್ಷರ ಸಿಗದ ಪ್ರತಿ ಗ್ಲಿಫ್ ಅನ್ನೂ ಗುರುತಿಸುತ್ತದೆ",
      "ಯೂನಿಕೋಡ್ ಅನ್ನು ನಕಲಿಸುತ್ತದೆ, ಅಥವಾ Word ಫೈಲ್ ಆಗಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡುತ್ತದೆ",
      "ಬ್ರೌಸರ್‌ನಲ್ಲೇ ನಡೆಯುತ್ತದೆ, ಹೀಗಾಗಿ ಫೈಲ್‌ಗಳು ಸಾಧನದಲ್ಲೇ ಉಳಿಯುತ್ತವೆ",
    ],
    "to-nudi": [
      "ಯೂನಿಕೋಡ್ ಕನ್ನಡವನ್ನು ಟೈಪ್ ಮಾಡುತ್ತಿದ್ದಂತೆಯೇ ನುಡಿ ಆಸ್ಕಿಗೆ ಬದಲಿಸುತ್ತದೆ",
      "Word, PDF, ಪಠ್ಯ ಮತ್ತು ವೆಬ್ ಪುಟದ ಫೈಲ್‌ಗಳನ್ನು ತೆರೆಯುತ್ತದೆ",
      "ನುಡಿ ಗ್ಲಿಫ್ ಇಲ್ಲದ ಅಕ್ಷರಗಳನ್ನು ಎಣಿಸುತ್ತದೆ",
      "ನುಡಿ ಪಠ್ಯವನ್ನು ನಕಲಿಸುತ್ತದೆ, ಅಥವಾ ನುಡಿ ಪಠ್ಯ ಫೈಲ್ ಆಗಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡುತ್ತದೆ",
      "ಬ್ರೌಸರ್‌ನಲ್ಲೇ ನಡೆಯುತ್ತದೆ, ಹೀಗಾಗಿ ಫೈಲ್‌ಗಳು ಸಾಧನದಲ್ಲೇ ಉಳಿಯುತ್ತವೆ",
    ],
  },
};

export const CONVERTER_STRINGS: Record<Lang, ConverterStrings> = { en: CONVERTER_EN, kn: CONVERTER_KN };
