// A line in each legacy font layout besides Nudi and Akruti, with what it converts to. The lines and their readings
// are from kannadi's test fixtures.

export interface FontLine {
  font: string;
  layout: "nudi-b" | "kan-eng" | "shree-lipi" | "shree-lipi-7";
  codes: Uint8Array;
  /** The codes as a Word file or a web page holds them, in Windows-1252. */
  typed: string;
  kannada: string;
}

const line = (font: string, layout: FontLine["layout"], hex: string, kannada: string): FontLine => {
  const codes = Uint8Array.from(hex.split(" "), (h) => parseInt(h, 16));
  return { font, layout, codes, typed: new TextDecoder("windows-1252").decode(codes), kannada };
};

export const FONT_LINES: FontLine[] = [
  line("Shree-Kan-0850", "shree-lipi", "57 DC C5 ED A5 DD C6 BF E1 A8 DC C8 C9 20 D6 E6 E3 D3 DC 20 B1 DC E2 D3 DC A4 50 DC 57 DC D9 DC 20 B1 DC C5 A8 DC CD DC EC AE DC", "ಗ್ರಂಥಾಲಯದಲ್ಲಿ ಹೊಸ ಪುಸ್ತಕಗಳ ಪ್ರದರ್ಶನ"),
  line("SHREE-KAN7-0850", "shree-lipi-7", "C3 E6 E7 F1 DC C3 DC E1 20 44 20 CA DC D0 DC EC 20 4A D9 E6 DB BF E1 20 B6 DC C6 20 B1 DC 76 E6 A8 DC C3 DC E1 2E", "ರೈತರು ಈ ವರ್ಷ ಒಳ್ಳೆಯ ಫಲ ಪಡೆದರು."),
  line("Kan-EngPraja", "kan-eng", "C9 DC E1 B0 DC E1 E8 20 F2 E1 B3 E5 AD", "ಮತ್ತು ಉಣ್ಣೆ"),
  line("NudiB-Akshar", "nudi-b", "BB D0 91 D0 F9 20 BE B0 D1 2E A4 D1 2E 91 D1 81", "ಪಕ್ಷ ಭಾ.ರಾ.ಕಾಂ"),
];
