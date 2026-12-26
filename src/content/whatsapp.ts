// The words of the WhatsApp guide, in the order they are read. 1 action to a picture. The pictures are in
// whatsapp-shots.ts, and the layout is in WhatsAppGuide.astro. The Kannada waits for a native reader.
import type { Lang } from "../i18n/core.ts";
import type { ShotName } from "./whatsapp-shots.ts";

/** A plain drawn chat, for the steps that happen in WhatsApp. */
export interface Chat {
  /** What is in the message box; the box shows its hint when unset. */
  box?: string;
  /** What to tap. */
  ring?: "box" | "mic" | "send";
}

export interface Step {
  /** Trusted HTML. */
  text: string;
  chat?: Chat;
  shot?: ShotName;
}

export interface Way {
  id: string;
  title: string;
  /** Trusted HTML. */
  lead?: string;
  steps: Step[];
}

export interface Phone {
  id: "android" | "iphone";
  name: string;
  setup: Way;
  ways: Way[];
}

export interface Guide {
  pick: string;
  share: string;
  /** The message the share button puts in WhatsApp, before the link. */
  shareText: string;
  sheet: string;
  hint: string;
  send: Way;
  phones: Phone[];
  /** Trusted HTML. */
  sources: string;
}

export const SHEET = "/print/type-kannada-in-whatsapp.pdf";

/** Google's and Apple's own pages, which the menu names were checked against. */
export const HELP = {
  gboard: "https://support.google.com/gboard/answer/6380730",
  gboardVoice: "https://support.google.com/gboard/answer/2781851",
  iphone: "https://support.apple.com/guide/iphone/add-or-change-keyboards-iph73b71eb/ios",
  iphoneFeatures: "https://www.apple.com/ios/feature-availability/",
  voiceMessage: "https://faq.whatsapp.com/657157755756612/",
};

const kn = (text: string) => `<span lang="kn">${text}</span>`;

const EN: Guide = {
  pick: "Which phone do you have?",
  share: "Share this page on WhatsApp",
  shareText: "How to type Kannada in WhatsApp, with pictures:",
  sheet: "Print the A4 sheet",
  hint: "Message",
  send: {
    id: "send",
    title: "Send it",
    steps: [{ text: "Tap the arrow. Your Kannada message is sent.", chat: { box: "ನಮಸ್ಕಾರ", ring: "send" } }],
  },
  phones: [
    {
      id: "android",
      name: "Android phone",
      setup: {
        id: "android-setup",
        title: "Add the Kannada keyboard",
        lead: "You do this once.",
        steps: [
          { text: "Open a chat in WhatsApp. Tap the message box.", chat: { ring: "box" } },
          { text: "Tap the gear above the letters.", shot: "android-gear" },
          { text: "Tap <b>Languages</b>.", shot: "android-languages" },
          { text: "Tap <b>Add keyboard</b>.", shot: "android-add" },
          { text: "Tap the magnifying glass. Type <kbd>Kannada</kbd>.", shot: "android-search" },
          { text: `Tap <b>${kn("ಕನ್ನಡ (ಭಾರತ)")}</b>. Skip Kannada (Latin).`, shot: "android-kannada" },
          { text: "Tap both, so each has a tick.", shot: "android-layouts" },
          { text: "Tap <b>Done</b>. Go back to your chat.", shot: "android-done" },
        ],
      },
      ways: [
        {
          id: "android-english",
          title: "Type in English letters",
          lead: `Type a Kannada word the way it sounds. It turns into Kannada.`,
          steps: [
            { text: "Press the space bar and hold it.", shot: "android-space" },
            { text: `Tap the ${kn("ಕನ್ನಡ")} that has <b>abc</b> under it.`, shot: "android-menu" },
            { text: `Type <kbd>namaskara</kbd>. You get ${kn("ನಮಸ್ಕಾರ")}. If the word is wrong, tap another one above the letters.`, chat: { box: "ನಮಸ್ಕಾರ" }, shot: "android-type" },
          ],
        },
        {
          id: "android-letters",
          title: "Type on a Kannada keyboard",
          steps: [
            { text: "Press the space bar and hold it.", shot: "android-space" },
            { text: `Tap the ${kn("ಕನ್ನಡ")} at the bottom.`, shot: "android-menu-letters" },
            { text: `Tap a letter, such as ${kn("ಮ")}. The top 2 rows change to ${kn("ಮಾ")}, ${kn("ಮಿ")}, ${kn("ಮೀ")}. Tap the one you want.`, chat: { box: "ಮ" }, shot: "android-letters" },
          ],
        },
        {
          id: "android-speak",
          title: "Speak",
          lead: "The phone writes what you say in Kannada.",
          steps: [
            { text: "Open a Kannada keyboard, as above. Tap the microphone.", shot: "android-mic" },
            { text: "The first time, tap <b>While using the app</b>.", shot: "android-allow" },
            { text: `When you see ${kn("ಈಗ ಮಾತನಾಡಿ")}, speak in Kannada.`, shot: "android-speak" },
          ],
        },
      ],
    },
    {
      id: "iphone",
      name: "iPhone",
      setup: {
        id: "iphone-setup",
        title: "Add the Kannada keyboard",
        lead: "You do this once.",
        steps: [
          { text: "Open <b>Settings</b>. Tap <b>General</b>.", shot: "iphone-general" },
          { text: "Tap <b>Keyboard</b>.", shot: "iphone-keyboard" },
          { text: "Tap <b>Keyboards</b>.", shot: "iphone-keyboards" },
          { text: "Tap <b>Add New Keyboard</b>.", shot: "iphone-add" },
          { text: "Find <b>Kannada</b> in the list and tap it.", shot: "iphone-kannada" },
          { text: "Tap <b>Transliteration</b>.", shot: "iphone-translit" },
          { text: "Tap the blue tick.", shot: "iphone-tick" },
        ],
      },
      ways: [
        {
          id: "iphone-english",
          title: "Type in English letters",
          lead: "Type a Kannada word the way it sounds. It turns into Kannada.",
          steps: [
            { text: "In your chat, press the globe and hold it.", shot: "iphone-globe" },
            { text: `Tap <b>${kn("ಕನ್ನಡ (A→ಅ)")}</b>.`, shot: "iphone-menu" },
            { text: `Type <kbd>namaskara</kbd>. Tap ${kn("ನಮಸ್ಕಾರ")} above the letters.`, chat: { box: "namaskara" }, shot: "iphone-type" },
          ],
        },
        {
          id: "iphone-letters",
          title: "Type on a Kannada keyboard",
          steps: [
            { text: "Add 1 more keyboard. Go to <b>Add New Keyboard</b> and <b>Kannada</b> again, as above. Tap <b>Alphabetical</b>, then the blue tick.", shot: "iphone-alphabetical" },
            { text: `In your chat, press the globe and hold it. Tap <b>${kn("ಕನ್ನಡ")}</b>.`, shot: "iphone-menu-letters" },
            { text: `Tap a letter, such as ${kn("ಮ")}. The right side changes to ${kn("ಮಾ")}, ${kn("ಮಿ")}, ${kn("ಮೀ")}. Tap the one you want.`, chat: { box: "ಮ" }, shot: "iphone-letters" },
          ],
        },
        {
          id: "iphone-speak",
          title: "Speak",
          lead: "An iPhone can't write down spoken Kannada yet. Send your voice instead.",
          steps: [{ text: "In your chat, press the microphone and hold it. Speak. Let go, and your voice message is sent.", chat: { ring: "mic" } }],
        },
      ],
    },
  ],
  sources: `The pictures are from Android 16 with Google's keyboard, Gboard 15.1, and from an iPhone with iOS 27. The steps match the help pages of <a href="${HELP.gboard}">Google</a>, <a href="${HELP.iphone}">Apple</a> and <a href="${HELP.voiceMessage}">WhatsApp</a> in December 2026.`,
};

const KN: Guide = {
  pick: "ನಿಮ್ಮ ಫೋನ್ ಯಾವುದು?",
  share: "ಈ ಪುಟವನ್ನು WhatsAppನಲ್ಲಿ ಕಳುಹಿಸಿ",
  shareText: "WhatsAppನಲ್ಲಿ ಕನ್ನಡ ಟೈಪ್ ಮಾಡುವುದು ಹೇಗೆ, ಚಿತ್ರಗಳೊಂದಿಗೆ:",
  sheet: "A4 ಹಾಳೆಯನ್ನು ಪ್ರಿಂಟ್ ಮಾಡಿ",
  hint: "ಸಂದೇಶ",
  send: {
    id: "send",
    title: "ಕಳುಹಿಸಿ",
    steps: [{ text: "ಬಾಣದ ಗುರುತನ್ನು ಒತ್ತಿ. ನಿಮ್ಮ ಕನ್ನಡ ಸಂದೇಶ ಹೋಗುತ್ತದೆ.", chat: { box: "ನಮಸ್ಕಾರ", ring: "send" } }],
  },
  phones: [
    {
      id: "android",
      name: "Android ಫೋನ್",
      setup: {
        id: "android-setup",
        title: "ಕನ್ನಡ ಕೀಬೋರ್ಡ್ ಸೇರಿಸಿ",
        lead: "ಇದನ್ನು ಒಮ್ಮೆ ಮಾಡಿದರೆ ಸಾಕು.",
        steps: [
          { text: "WhatsAppನಲ್ಲಿ ಒಂದು ಚಾಟ್ ತೆರೆಯಿರಿ. ಸಂದೇಶ ಬರೆಯುವ ಜಾಗವನ್ನು ಒತ್ತಿ.", chat: { ring: "box" } },
          { text: "ಅಕ್ಷರಗಳ ಮೇಲಿರುವ ಚಕ್ರದ ಗುರುತನ್ನು ಒತ್ತಿ.", shot: "android-gear" },
          { text: '<b lang="en">Languages</b> ಒತ್ತಿ.', shot: "android-languages" },
          { text: '<b lang="en">Add keyboard</b> ಒತ್ತಿ.', shot: "android-add" },
          { text: 'ಭೂತಗನ್ನಡಿಯ ಗುರುತನ್ನು ಒತ್ತಿ. <kbd>Kannada</kbd> ಎಂದು ಟೈಪ್ ಮಾಡಿ.', shot: "android-search" },
          { text: '<b>ಕನ್ನಡ (ಭಾರತ)</b> ಒತ್ತಿ. <span lang="en">Kannada (Latin)</span> ಬೇಡ.', shot: "android-kannada" },
          { text: "ಎರಡನ್ನೂ ಒತ್ತಿ. ಎರಡರಲ್ಲೂ ಸರಿ ಗುರುತು ಬರಬೇಕು.", shot: "android-layouts" },
          { text: '<b lang="en">Done</b> ಒತ್ತಿ. ನಿಮ್ಮ ಚಾಟ್‌ಗೆ ಹಿಂದಿರುಗಿ.', shot: "android-done" },
        ],
      },
      ways: [
        {
          id: "android-english",
          title: "ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ",
          lead: "ಕನ್ನಡ ಪದವನ್ನು ಕೇಳಿಸುವ ಹಾಗೆ ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ. ಅದು ಕನ್ನಡಕ್ಕೆ ಬದಲಾಗುತ್ತದೆ.",
          steps: [
            { text: "ಸ್ಪೇಸ್ ಬಾರ್ ಅನ್ನು ಒತ್ತಿ ಹಿಡಿಯಿರಿ.", shot: "android-space" },
            { text: "ಕೆಳಗೆ <b>abc</b> ಎಂದಿರುವ ಕನ್ನಡವನ್ನು ಒತ್ತಿ.", shot: "android-menu" },
            { text: "<kbd>namaskara</kbd> ಎಂದು ಟೈಪ್ ಮಾಡಿ. ನಮಸ್ಕಾರ ಎಂದು ಬರುತ್ತದೆ. ಪದ ತಪ್ಪಾಗಿದ್ದರೆ, ಅಕ್ಷರಗಳ ಮೇಲಿರುವ ಬೇರೆ ಪದವನ್ನು ಒತ್ತಿ.", chat: { box: "ನಮಸ್ಕಾರ" }, shot: "android-type" },
          ],
        },
        {
          id: "android-letters",
          title: "ಕನ್ನಡ ಕೀಬೋರ್ಡ್‌ನಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ",
          steps: [
            { text: "ಸ್ಪೇಸ್ ಬಾರ್ ಅನ್ನು ಒತ್ತಿ ಹಿಡಿಯಿರಿ.", shot: "android-space" },
            { text: "ಕೊನೆಯಲ್ಲಿರುವ ಕನ್ನಡವನ್ನು ಒತ್ತಿ.", shot: "android-menu-letters" },
            { text: "ಒಂದು ಅಕ್ಷರವನ್ನು ಒತ್ತಿ, ಉದಾಹರಣೆಗೆ ಮ. ಮೇಲಿನ 2 ಸಾಲುಗಳು ಮಾ, ಮಿ, ಮೀ ಎಂದು ಬದಲಾಗುತ್ತವೆ. ಬೇಕಾದದ್ದನ್ನು ಒತ್ತಿ.", chat: { box: "ಮ" }, shot: "android-letters" },
          ],
        },
        {
          id: "android-speak",
          title: "ಮಾತನಾಡಿ",
          lead: "ನೀವು ಕನ್ನಡದಲ್ಲಿ ಹೇಳಿದ್ದನ್ನು ಫೋನ್ ಬರೆಯುತ್ತದೆ.",
          steps: [
            { text: "ಮೇಲೆ ಹೇಳಿದಂತೆ ಕನ್ನಡ ಕೀಬೋರ್ಡ್ ತೆರೆಯಿರಿ. ಮೈಕ್ ಗುರುತನ್ನು ಒತ್ತಿ.", shot: "android-mic" },
            { text: 'ಮೊದಲ ಸಲ <b lang="en">While using the app</b> ಒತ್ತಿ.', shot: "android-allow" },
            { text: "ಈಗ ಮಾತನಾಡಿ ಎಂದು ಕಂಡಾಗ ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ.", shot: "android-speak" },
          ],
        },
      ],
    },
    {
      id: "iphone",
      name: "iPhone",
      setup: {
        id: "iphone-setup",
        title: "ಕನ್ನಡ ಕೀಬೋರ್ಡ್ ಸೇರಿಸಿ",
        lead: "ಇದನ್ನು ಒಮ್ಮೆ ಮಾಡಿದರೆ ಸಾಕು.",
        steps: [
          { text: '<b lang="en">Settings</b> ತೆರೆಯಿರಿ. <b lang="en">General</b> ಒತ್ತಿ.', shot: "iphone-general" },
          { text: '<b lang="en">Keyboard</b> ಒತ್ತಿ.', shot: "iphone-keyboard" },
          { text: '<b lang="en">Keyboards</b> ಒತ್ತಿ.', shot: "iphone-keyboards" },
          { text: '<b lang="en">Add New Keyboard</b> ಒತ್ತಿ.', shot: "iphone-add" },
          { text: 'ಪಟ್ಟಿಯಲ್ಲಿ <b lang="en">Kannada</b> ಹುಡುಕಿ ಒತ್ತಿ.', shot: "iphone-kannada" },
          { text: '<b lang="en">Transliteration</b> ಒತ್ತಿ.', shot: "iphone-translit" },
          { text: "ನೀಲಿ ಬಣ್ಣದ ಸರಿ ಗುರುತನ್ನು ಒತ್ತಿ.", shot: "iphone-tick" },
        ],
      },
      ways: [
        {
          id: "iphone-english",
          title: "ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ",
          lead: "ಕನ್ನಡ ಪದವನ್ನು ಕೇಳಿಸುವ ಹಾಗೆ ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ. ಅದು ಕನ್ನಡಕ್ಕೆ ಬದಲಾಗುತ್ತದೆ.",
          steps: [
            { text: "ನಿಮ್ಮ ಚಾಟ್‌ನಲ್ಲಿ ಭೂಗೋಳದ ಗುರುತನ್ನು ಒತ್ತಿ ಹಿಡಿಯಿರಿ.", shot: "iphone-globe" },
            { text: "<b>ಕನ್ನಡ (A→ಅ)</b> ಒತ್ತಿ.", shot: "iphone-menu" },
            { text: "<kbd>namaskara</kbd> ಎಂದು ಟೈಪ್ ಮಾಡಿ. ಅಕ್ಷರಗಳ ಮೇಲಿರುವ ನಮಸ್ಕಾರ ಒತ್ತಿ.", chat: { box: "namaskara" }, shot: "iphone-type" },
          ],
        },
        {
          id: "iphone-letters",
          title: "ಕನ್ನಡ ಕೀಬೋರ್ಡ್‌ನಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ",
          steps: [
            { text: 'ಇನ್ನೊಂದು ಕೀಬೋರ್ಡ್ ಸೇರಿಸಿ. ಮೇಲೆ ಮಾಡಿದಂತೆ <b lang="en">Add New Keyboard</b> ಮತ್ತು <b lang="en">Kannada</b> ಒತ್ತಿ. ನಂತರ <b lang="en">Alphabetical</b> ಮತ್ತು ನೀಲಿ ಸರಿ ಗುರುತನ್ನು ಒತ್ತಿ.', shot: "iphone-alphabetical" },
            { text: "ನಿಮ್ಮ ಚಾಟ್‌ನಲ್ಲಿ ಭೂಗೋಳದ ಗುರುತನ್ನು ಒತ್ತಿ ಹಿಡಿಯಿರಿ. <b>ಕನ್ನಡ</b> ಒತ್ತಿ.", shot: "iphone-menu-letters" },
            { text: "ಒಂದು ಅಕ್ಷರವನ್ನು ಒತ್ತಿ, ಉದಾಹರಣೆಗೆ ಮ. ಬಲಭಾಗ ಮಾ, ಮಿ, ಮೀ ಎಂದು ಬದಲಾಗುತ್ತದೆ. ಬೇಕಾದದ್ದನ್ನು ಒತ್ತಿ.", chat: { box: "ಮ" }, shot: "iphone-letters" },
          ],
        },
        {
          id: "iphone-speak",
          title: "ಮಾತನಾಡಿ",
          lead: "ಕನ್ನಡದಲ್ಲಿ ಹೇಳಿದ್ದನ್ನು ಬರೆಯಲು iPhoneಗೆ ಇನ್ನೂ ಬರುವುದಿಲ್ಲ. ಬದಲಿಗೆ ನಿಮ್ಮ ಧ್ವನಿಯನ್ನೇ ಕಳುಹಿಸಿ.",
          steps: [{ text: "ನಿಮ್ಮ ಚಾಟ್‌ನಲ್ಲಿ ಮೈಕ್ ಗುರುತನ್ನು ಒತ್ತಿ ಹಿಡಿದು ಮಾತನಾಡಿ. ಬೆರಳು ಬಿಟ್ಟಾಗ ನಿಮ್ಮ ಧ್ವನಿ ಸಂದೇಶ ಹೋಗುತ್ತದೆ.", chat: { ring: "mic" } }],
        },
      ],
    },
  ],
  sources: `ಚಿತ್ರಗಳು Android 16 ಮತ್ತು Gboard 15.1 ಇರುವ ಫೋನ್‌ನಿಂದ, ಹಾಗೂ iOS 27 ಇರುವ iPhoneನಿಂದ. ಹಂತಗಳು 2026ರ ಡಿಸೆಂಬರ್‌ನಲ್ಲಿ <a href="${HELP.gboard}">Google</a>, <a href="${HELP.iphone}">Apple</a> ಮತ್ತು <a href="${HELP.voiceMessage}">WhatsApp</a> ಸಹಾಯ ಪುಟಗಳಂತೆಯೇ ಇವೆ.`,
};

export const WHATSAPP: Record<Lang, Guide> = { en: EN, kn: KN };

/** Opens WhatsApp with the page's link ready to send. */
export function shareLink(guide: Guide, url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${guide.shareText} ${url}`)}`;
}
