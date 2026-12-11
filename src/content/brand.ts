// Copy for the names and logos page. Strings are trusted HTML. The Kannada waits for a native reader.
import type { Lang } from "../i18n/core.ts";
import { SPELLER_CREDITS } from "./credits.ts";

/** The speller in the editor and its notices. */
const SPELLER_LICENSE = `The spell checker in the editor: ODbL 1.0. ${SPELLER_CREDITS.join(" ")}`;

const BRAND_EN = {
  sections: [
    {
      heading: "What you may do",
      items: [
        "Use, change and share our code and data under their licenses, in free or paid work, and the fonts we ship under the SIL Open Font License.",
        "Say that your work is built with kannadi or uses Open Kannada data, and link to us.",
        "Use our logos, unchanged, to refer to the project in articles, talks, lists and slides. The files are in the <a href=\"/press/\">press kit</a>.",
      ],
    },
    {
      heading: "What we ask",
      items: [
        "Do not name a product, fork or service Open Kannada, kannadi or Neha Sans, or use our logos as its own. Forks are welcome under a name of their own.",
        "Keep our copyright notices, as every license here requires.",
        "The licenses cover copying and changing the work. They grant no rights in the names or in the logos as marks of this project.",
      ],
    },
    {
      heading: "Licenses",
      items: [
        "Code: MIT OR Apache-2.0, at your choice.",
        "Page copy, documents and the images we make: CC BY 4.0. Credit Open Kannada and link to the page you used.",
        "The word list behind the suggestions, from Kannada Wikipedia: CC BY-SA 4.0.",
        "The typing model we are trying for English letters, adapted from Aksharantar by AI4Bharat, the Dakshina lexicons by Google and Kannada Wikipedia: CC BY-SA 4.0.",
        SPELLER_LICENSE,
        "Fonts: the SIL Open Font License 1.1.",
      ],
    },
  ],
  owner:
    "Contributors keep the copyright to their work and license it under the project's licenses. The Open Kannada and kannadi names and logos are covered by <a href=\"https://github.com/openkannada/.github/blob/main/TRADEMARKS.md\">TRADEMARKS.md</a>.",
  removal:
    'To ask for something to be removed or credited, write to <a href="mailto:hello@openkannada.org">hello@openkannada.org</a>.',
};

type Brand = typeof BRAND_EN;

const BRAND_KN: Brand = {
  sections: [
    {
      heading: "ನೀವು ಏನು ಮಾಡಬಹುದು",
      items: [
        "ನಮ್ಮ ಕೋಡ್ ಮತ್ತು ಡೇಟಾವನ್ನು ಅವುಗಳ ಲೈಸೆನ್ಸ್‌ಗಳ ಅಡಿಯಲ್ಲಿ, ಉಚಿತ ಅಥವಾ ಹಣ ಪಡೆಯುವ ಕೆಲಸದಲ್ಲಿ ಬಳಸಿ, ಬದಲಿಸಿ, ಹಂಚಿಕೊಳ್ಳಿ. ನಾವು ಬಳಸುವ ಫಾಂಟ್‌ಗಳನ್ನು SIL Open Font License ಅಡಿಯಲ್ಲಿ ಬಳಸಿ.",
        "ನಿಮ್ಮ ಕೆಲಸ ಕನ್ನಡಿಯಿಂದ ಮಾಡಿದ್ದು ಅಥವಾ ಓಪನ್ ಕನ್ನಡದ ಡೇಟಾ ಬಳಸುತ್ತದೆ ಎಂದು ಹೇಳಿ, ನಮಗೆ ಲಿಂಕ್ ಕೊಡಿ.",
        "ಲೇಖನಗಳು, ಭಾಷಣಗಳು, ಪಟ್ಟಿಗಳು ಮತ್ತು ಸ್ಲೈಡ್‌ಗಳಲ್ಲಿ ಈ ಯೋಜನೆಯನ್ನು ಉಲ್ಲೇಖಿಸಲು ನಮ್ಮ ಲೋಗೊಗಳನ್ನು ಬದಲಿಸದೆ ಬಳಸಿ. ಫೈಲ್‌ಗಳು <a href=\"/kn/press/\">ಪತ್ರಿಕಾ ಕಿಟ್</a> ನಲ್ಲಿವೆ.",
      ],
    },
    {
      heading: "ನಮ್ಮ ಕೋರಿಕೆ",
      items: [
        "ಯಾವುದೇ ಉತ್ಪನ್ನ, ಫೋರ್ಕ್ ಅಥವಾ ಸೇವೆಗೆ ಓಪನ್ ಕನ್ನಡ, ಕನ್ನಡಿ ಅಥವಾ Neha Sans ಎಂದು ಹೆಸರಿಡಬೇಡಿ, ನಮ್ಮ ಲೋಗೊಗಳನ್ನು ಅದರದ್ದೆಂದು ಬಳಸಬೇಡಿ. ಸ್ವಂತ ಹೆಸರಿನಲ್ಲಿ ಫೋರ್ಕ್‌ಗಳಿಗೆ ಸ್ವಾಗತ.",
        "ಪ್ರತಿ ಲೈಸೆನ್ಸ್ ಕೇಳುವಂತೆ, ನಮ್ಮ ಕೃತಿಸ್ವಾಮ್ಯ ಸೂಚನೆಗಳನ್ನು ಉಳಿಸಿ.",
        "ಲೈಸೆನ್ಸ್‌ಗಳು ಕೃತಿಯನ್ನು ನಕಲಿಸುವುದು ಮತ್ತು ಬದಲಿಸುವುದನ್ನು ಒಳಗೊಳ್ಳುತ್ತವೆ. ಈ ಯೋಜನೆಯ ಗುರುತುಗಳಾಗಿ ಹೆಸರುಗಳು ಅಥವಾ ಲೋಗೊಗಳ ಮೇಲೆ ಅವು ಯಾವ ಹಕ್ಕನ್ನೂ ಕೊಡುವುದಿಲ್ಲ.",
      ],
    },
    {
      heading: "ಲೈಸೆನ್ಸ್‌ಗಳು",
      items: [
        "ಕೋಡ್: MIT OR Apache-2.0, ನಿಮ್ಮ ಆಯ್ಕೆಯಂತೆ.",
        "ಪುಟದ ಬರಹ, ದಾಖಲೆಗಳು ಮತ್ತು ನಾವು ಮಾಡುವ ಚಿತ್ರಗಳು: CC BY 4.0. ಓಪನ್ ಕನ್ನಡವನ್ನು ಉಲ್ಲೇಖಿಸಿ, ನೀವು ಬಳಸಿದ ಪುಟಕ್ಕೆ ಲಿಂಕ್ ಕೊಡಿ.",
        "ಸಲಹೆಗಳ ಹಿಂದಿನ, ಕನ್ನಡ ವಿಕಿಪೀಡಿಯದಿಂದ ಬಂದ ಪದಪಟ್ಟಿ: CC BY-SA 4.0.",
        "ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳಿಗಾಗಿ ನಾವು ಪ್ರಯತ್ನಿಸುತ್ತಿರುವ ಟೈಪಿಂಗ್ ಮಾದರಿ, AI4Bharat ಅವರ Aksharantar, Google ಅವರ Dakshina ಮತ್ತು ಕನ್ನಡ ವಿಕಿಪೀಡಿಯದಿಂದ ಅಳವಡಿಸಿದ್ದು: CC BY-SA 4.0.",
        `ಸಂಪಾದಕದ ಕಾಗುಣಿತ ಪರೀಕ್ಷಕ: ODbL 1.0. <span lang="en">${SPELLER_LICENSE}</span>`,
        "ಫಾಂಟ್‌ಗಳು: SIL Open Font License 1.1.",
      ],
    },
  ],
  owner:
    "ಕೊಡುಗೆದಾರರು ತಮ್ಮ ಕೆಲಸದ ಕೃತಿಸ್ವಾಮ್ಯವನ್ನು ಉಳಿಸಿಕೊಳ್ಳುತ್ತಾರೆ ಮತ್ತು ಆ ಕೆಲಸವನ್ನು ಯೋಜನೆಯ ಲೈಸೆನ್ಸ್‌ಗಳ ಅಡಿಯಲ್ಲಿ ನೀಡುತ್ತಾರೆ. ಓಪನ್ ಕನ್ನಡ ಮತ್ತು ಕನ್ನಡಿ ಹೆಸರುಗಳು ಹಾಗೂ ಲೋಗೊಗಳಿಗೆ <a href=\"https://github.com/openkannada/.github/blob/main/TRADEMARKS.md\">TRADEMARKS.md</a> ಅನ್ವಯಿಸುತ್ತದೆ.",
  removal:
    'ಏನನ್ನಾದರೂ ತೆಗೆಯಲು ಅಥವಾ ಉಲ್ಲೇಖಿಸಲು ಕೇಳಬೇಕಾದರೆ <a href="mailto:hello@openkannada.org">hello@openkannada.org</a> ಗೆ ಬರೆಯಿರಿ.',
};

export const BRAND: Record<Lang, Brand> = { en: BRAND_EN, kn: BRAND_KN };
