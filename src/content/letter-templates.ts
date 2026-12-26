// Letter templates for the editor, each in the format a published Karnataka source teaches, with blanks in brackets.

export interface LetterTemplate {
  id: "leave" | "application" | "bank" | "informal";
  name: { en: string; kn: string };
  /** The base of the file name it saves as. */
  file: string;
  /** The published format it follows, shown in the editor; null where no official source teaches one, so it is a common format. */
  source: { short: { en: string; kn: string }; title: string; publisher: string; where: { en: string; kn: string }; url: string } | null;
  /** The letter, with each part to fill in written as [what goes there]. */
  text: string;
}

/** Each [part] to fill in, in order, as offsets into the text. */
export function blanks(text: string): { start: number; end: number; label: string }[] {
  return [...text.matchAll(/\[([^[\]\n]+)\]/g)].map((m) => ({ start: m.index, end: m.index + m[0].length, label: m[1]! }));
}

// The live DSERT site often times out, so the links go to the Internet Archive's copies of the same PDFs.
const CLASS_8 = {
  short: { en: "DSERT, class 8 Kannada learning sheets", kn: "ಡಿಎಸ್‌ಇಆರ್‌ಟಿ, 8ನೇ ತರಗತಿ ಕನ್ನಡ ಕಲಿಕಾ ಹಾಳೆಗಳು" },
  title: "ಕಲಿಕಾ ಚೇತರಿಕೆ ಕಲಿಕಾ ಹಾಳೆಗಳು 2022-23, ಪ್ರಥಮ ಭಾಷೆ ಕನ್ನಡ, 8ನೇ ತರಗತಿ",
  publisher: "DSERT and Samagra Shikshana Karnataka",
  url: "https://web.archive.org/web/20220709054613/https://dsert.karnataka.gov.in/storage/pdf-files/kalikachetarike/8thKannadaFirstLanguageLS.pdf",
};
const CLASS_10 = {
  short: { en: "DSERT, class 10 Kannada teacher's handbook", kn: "ಡಿಎಸ್‌ಇಆರ್‌ಟಿ, 10ನೇ ತರಗತಿ ಕನ್ನಡ ಶಿಕ್ಷಕರ ಕೈಪಿಡಿ" },
  title: "ಕಲಿಕಾ ಚೇತರಿಕೆ ಸೇತುಬಂಧ ಶಿಕ್ಷಕರ ಕೈಪಿಡಿ 2022-23, ಪ್ರಥಮ ಭಾಷೆ ಕನ್ನಡ, 10ನೇ ತರಗತಿ",
  publisher: "DSERT",
  url: "https://web.archive.org/web/20221007190636/https://dsert.karnataka.gov.in/storage/pdf-files/kalikachetarike/10thKanFL_THB.pdf",
};

const LEAVE = `ಇಂದ,
[ವಿದ್ಯಾರ್ಥಿಯ ಹೆಸರು],
[ತರಗತಿ ಮತ್ತು ವಿಭಾಗ],
[ಶಾಲೆಯ ಹೆಸರು],
[ತಾಲ್ಲೂಕು].

ಇವರಿಗೆ,
ಮುಖ್ಯೋಪಾಧ್ಯಾಯರು,
[ಶಾಲೆಯ ಹೆಸರು],
[ತಾಲ್ಲೂಕು].

ಮಾನ್ಯರೆ,

ವಿಷಯ: [ದಿನಗಳ ಸಂಖ್ಯೆ] ದಿನಗಳ ರಜೆ ನೀಡುವ ಕುರಿತು.

ಮೇಲಿನ ವಿಷಯಕ್ಕೆ ಸಂಬಂಧಿಸಿದಂತೆ, [ರಜೆಯ ಕಾರಣ] ಇರುವುದರಿಂದ [ಮೊದಲ ದಿನಾಂಕ] ರಿಂದ [ಕೊನೆಯ ದಿನಾಂಕ] ರವರೆಗೆ ನಾನು ಶಾಲೆಗೆ ಬರಲು ಆಗುವುದಿಲ್ಲ. ಆದ್ದರಿಂದ ಈ ದಿನಗಳ ರಜೆಯನ್ನು ಮಂಜೂರು ಮಾಡಬೇಕೆಂದು ವಿನಂತಿಸುತ್ತೇನೆ.

ವಂದನೆಗಳೊಂದಿಗೆ,

ಸ್ಥಳ: [ಊರು]
ದಿನಾಂಕ: [ದಿನಾಂಕ]

ಇಂತಿ ತಮ್ಮ ವಿಧೇಯ ವಿದ್ಯಾರ್ಥಿ,
[ಹೆಸರು]`;

const APPLICATION = `ಇವರಿಂದ,
[ನಿಮ್ಮ ಹೆಸರು],
[ಮನೆಯ ವಿಳಾಸ],
[ಊರು ಮತ್ತು ಪಿನ್ ಕೋಡ್].

ಇವರಿಗೆ,
[ಅಧಿಕಾರಿಯ ಹುದ್ದೆ],
[ಕಚೇರಿಯ ಹೆಸರು],
[ಊರು].

ಮಾನ್ಯರೆ,

ವಿಷಯ: [ಅರ್ಜಿಯ ವಿಷಯ] ಕುರಿತು.

[ನೀವು ಯಾರು, ಎಲ್ಲಿ ವಾಸವಾಗಿದ್ದೀರಿ]. [ಸಮಸ್ಯೆ ಅಥವಾ ನಿಮಗೆ ಬೇಕಾದದ್ದು, ಮತ್ತು ಅದರ ಕಾರಣ]. ದಯವಿಟ್ಟು ಈ ಬಗ್ಗೆ ಬೇಗ ಕ್ರಮ ಕೈಗೊಳ್ಳಬೇಕೆಂದು ಮನವಿ ಮಾಡುತ್ತೇನೆ.

ವಂದನೆಗಳೊಂದಿಗೆ,

ಇಂತಿ ತಮ್ಮ ವಿಶ್ವಾಸಿ,
[ಹೆಸರು ಮತ್ತು ಸಹಿ]

ದಿನಾಂಕ: [ದಿನಾಂಕ]
ಸ್ಥಳ: [ಊರು]`;

const BANK = `ಇವರಿಂದ,
[ಖಾತೆದಾರರ ಹೆಸರು],
[ಮನೆಯ ವಿಳಾಸ],
[ಊರು ಮತ್ತು ಪಿನ್ ಕೋಡ್].

ಇವರಿಗೆ,
ಶಾಖಾ ವ್ಯವಸ್ಥಾಪಕರು,
[ಬ್ಯಾಂಕಿನ ಹೆಸರು],
[ಶಾಖೆ],
[ಊರು].

ಮಾನ್ಯರೆ,

ವಿಷಯ: [ಮನವಿಯ ವಿಷಯ] ಕುರಿತು.
ಖಾತೆ ಸಂಖ್ಯೆ: [ಖಾತೆ ಸಂಖ್ಯೆ]

ನಾನು ತಮ್ಮ ಶಾಖೆಯಲ್ಲಿ [ಖಾತೆಯ ಬಗೆ] ಖಾತೆ ಹೊಂದಿದ್ದೇನೆ. [ನಿಮಗೆ ಬೇಕಾದದ್ದು ಮತ್ತು ಅದರ ಕಾರಣ]. ದಯವಿಟ್ಟು ಇದಕ್ಕೆ ಬೇಕಾದ ಕ್ರಮ ಕೈಗೊಳ್ಳಬೇಕೆಂದು ವಿನಂತಿಸುತ್ತೇನೆ.

ವಂದನೆಗಳೊಂದಿಗೆ,

ಇಂತಿ ತಮ್ಮ ವಿಶ್ವಾಸಿ,
[ಹೆಸರು ಮತ್ತು ಸಹಿ]

ದಿನಾಂಕ: [ದಿನಾಂಕ]
ಸ್ಥಳ: [ಊರು]
ದೂರವಾಣಿ: [ದೂರವಾಣಿ ಸಂಖ್ಯೆ]`;

const INFORMAL = `ಕ್ಷೇಮ        ಶ್ರೀ

ಇಂದ,
[ನಿಮ್ಮ ಹೆಸರು],
[ನಿಮ್ಮ ವಿಳಾಸ].

ದಿನಾಂಕ: [ದಿನಾಂಕ]
ಸ್ಥಳ: [ಊರು]

ಪ್ರೀತಿಯ [ಹೆಸರು],

ನಮಸ್ಕಾರಗಳು. ನಾವು ಇಲ್ಲಿ ಕ್ಷೇಮವಾಗಿದ್ದೇವೆ. ನೀವೂ ಅಲ್ಲಿ ಕ್ಷೇಮವಾಗಿದ್ದೀರೆಂದು ಭಾವಿಸುತ್ತೇನೆ.

[ಪತ್ರದ ವಿಷಯ: ಸುದ್ದಿ, ಕುಶಲ, ಆಹ್ವಾನ].

ಮನೆಯಲ್ಲಿ ಎಲ್ಲರಿಗೂ ನನ್ನ ನಮಸ್ಕಾರಗಳನ್ನು ತಿಳಿಸಿ. ಉತ್ತರ ಬರೆಯಿರಿ.

ವಂದನೆಗಳೊಂದಿಗೆ,

ಇಂತಿ ತಮ್ಮ ಪ್ರೀತಿಯ,
[ನಿಮ್ಮ ಹೆಸರು]

ಹೊರ ವಿಳಾಸ:
ಇವರಿಗೆ,
[ಹೆಸರು],
[ಮನೆ ಮತ್ತು ರಸ್ತೆ],
[ಊರು ಮತ್ತು ಜಿಲ್ಲೆ],
[ಪಿನ್ ಕೋಡ್].`;

export const LETTER_TEMPLATES: LetterTemplate[] = [
  {
    id: "leave",
    name: { en: "Leave letter to the headmaster", kn: "ರಜಾ ಅರ್ಜಿ" },
    file: "leave-letter",
    source: { ...CLASS_8, where: { en: "printed pages 118, 119 and 127", kn: "ಮುದ್ರಿತ ಪುಟಗಳು 118, 119, 127" } },
    text: LEAVE,
  },
  {
    id: "application",
    name: { en: "Application to a government office", kn: "ಮನವಿ ಪತ್ರ" },
    file: "application-letter",
    source: { ...CLASS_10, where: { en: "printed page 18", kn: "ಮುದ್ರಿತ ಪುಟ 18" } },
    text: APPLICATION,
  },
  {
    id: "bank",
    name: { en: "Letter to a bank manager", kn: "ಬ್ಯಾಂಕ್ ವ್ಯವಸ್ಥಾಪಕರಿಗೆ ಪತ್ರ" },
    file: "bank-letter",
    source: null,
    text: BANK,
  },
  {
    id: "informal",
    name: { en: "Personal letter", kn: "ವೈಯಕ್ತಿಕ ಪತ್ರ" },
    file: "personal-letter",
    source: { ...CLASS_10, where: { en: "printed pages 18 and 19", kn: "ಮುದ್ರಿತ ಪುಟಗಳು 18, 19" } },
    text: INFORMAL,
  },
];
