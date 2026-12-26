// The words on a converter page's 2 boxes and the messages under them.
import type { Plural } from "./core.ts";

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
    "Words such as {word} look like English. Plain text converts as Nudi throughout, English too, so paste from Word or upload the file to keep English as it is.",
  mixed:
    "This text is mostly English, so it was left as it is. To convert the Nudi in it, paste from Word or upload the file, or open it in the editor and convert only the Nudi part.",
  locked: "Converted by its fonts. To change the text, open it in the editor, which keeps them.",
  opened: "Opened {name}.",
  saved: "Saved {name} to your downloads.",
  loadFailed: "The converter did not load. Reload the page to try again.",
  handoffFailed: "The text could not be carried to the editor. Copy it, then paste it there.",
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

export const CONVERTER_STRINGS = { en: CONVERTER_EN };
