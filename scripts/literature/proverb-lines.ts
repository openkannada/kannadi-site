// The lines of a proverb whose source line offers a second reading after a slash.

// Proverb lines whose slash joins 2 whole sayings, not 2 words: each saying is a line of its own.
const TWO_SAYINGS = new Set(["ಓಡಿ ಹೋಗುತ್ತಿರುವವನನ್ನು ಕಿತ್ತು ಕೊಂಡಷ್ಟೇ ಬಂತು/ಓಡ್ಹೋಗುವನ ಚಡ್ಡಿ ಹರಕಂಡಷ್ಟೆ ಲಾಭ.", "ಕೋಲು ಕೊಟ್ಟು ಹೊಡೆಸಿಕೊಂಡಂತೆ/ಹಗ್ಗ ಕೊಟ್ಟು ಕೈ ಕಾಲು ಕಟ್ಟಿಹಾಕಿಸಿಕೊಂಡಂತೆ."]);

/**
 * A proverb's lines. A slash offers a second reading: of a word, "ಪರರಿಗೆ/ಮಂದಿಗೆ", which gives the saying with each
 * word, or of the whole saying, as listed in TWO_SAYINGS. A slash at the end is dropped.
 */
export function proverbLines(line: string): string[] {
  const text = line.replace(/\s*\/$/, "");
  if (!text.includes("/")) return [text];
  if (TWO_SAYINGS.has(text)) return text.split("/").map((l) => l.trim());
  const m = text.match(/^(.*?)(\S+)\/(\S+)(.*)$/u)!;
  return [`${m[1]}${m[2]}${m[4]}`, `${m[1]}${m[3]}${m[4]}`];
}
