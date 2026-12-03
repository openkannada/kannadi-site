// Reader review on /review/: the batches waiting for a Kannada reader, and the page's copy.
// Strings are plain text. The Kannada words on the 3 answer buttons wait for a native reader.

/** Pages for invited people only: never indexed, mirrored or listed in the sitemap or llms.txt. */
export const PRIVATE_PAGES = ["/review/"] as const;

/** What kind of thing an item is; each kind has its own question and labels on the page. */
export const KINDS = ["converter", "dictionary", "analysis", "llm", "glyph"] as const;
export type Kind = (typeof KINDS)[number];

/** Each batch, by the id it is imported and exported under. A new batch, such as glyph candidates, is 1 line here. */
export const BATCHES = {
  R1: { name: "Nudi lines", kind: "converter" },
  R2: { name: "Akruti lines", kind: "converter" },
  R3: { name: "Dictionary words", kind: "dictionary" },
  R8: { name: "Word analyses", kind: "analysis" },
  R11: { name: "LLM test answers", kind: "llm" },
  R12: { name: "More converter lines", kind: "converter" },
} as const satisfies Record<string, { name: string; kind: Kind }>;
export type BatchId = keyof typeof BATCHES;

export const isBatch = (id: unknown): id is BatchId => typeof id === "string" && Object.hasOwn(BATCHES, id);

/** The rules the Worker applies; numbers, so a test can name them. */
export const REVIEW_RULES = {
  /** A Turnstile check lasts this long before the next answer asks for a fresh one. */
  checkHours: 12,
  /** A sign-in lasts this long on a device. */
  sessionDays: 180,
  /** Answers 1 reader may save in a minute. */
  answersPerMinute: 40,
  /** The longest correction, in characters. */
  maxCorrection: 2000,
  /** Items 1 import request may carry. */
  maxImport: 50,
  /** The largest picture, in bytes. */
  maxImage: 300_000,
} as const;

/** The 3 answers, as stored. */
export const VERDICTS = ["accept", "fix", "unsure"] as const;
export type Verdict = (typeof VERDICTS)[number];

/** Per kind: what the reader is asked, and what the 2 sides of an item are called. */
export const KIND_COPY: Record<Kind, { ask: string; source: string; output: string; link: string }> = {
  converter: {
    ask: "Does our text match the original line, letter for letter? Keep the original's own spelling mistakes.",
    source: "Original",
    output: "Our text",
    link: "Open the source",
  },
  dictionary: {
    ask: "Is the main word a correct, common Kannada word for the English word? If not, type a better one.",
    source: "English",
    output: "Main word on the page",
    link: "Source",
  },
  analysis: {
    ask: "Are these all the readings of the word, and is each one right? If not, type the readings as they should be, 1 a line.",
    source: "Word",
    output: "Our readings",
    link: "What the tags mean",
  },
  llm: {
    ask: "Is the marked answer the right one? If not, type the right answer.",
    source: "Question",
    output: "Marked answer",
    link: "Source",
  },
  glyph: {
    ask: "Is the new letter shape right? If not, say what is wrong.",
    source: "Current letter",
    output: "New shape",
    link: "Source",
  },
};

export const REVIEW_COPY = {
  title: "Reader review: Open Kannada",
  description: "Invited Kannada readers check lines, words and answers, 1 at a time.",
  heading: "Reader review",
  intro: "Check 1 item at a time. Your answers are saved as you go, so you can stop whenever you like.",
  invite: {
    heading: "Your invite code",
    hint: "It is in the link we sent you. On another phone or computer, type it here to carry on where you stopped.",
    label: "Invite code",
    button: "Start",
    wrong: "That code did not work. Check it and try again.",
    checking: "Checking",
  },
  batch: "Batch",
  done: "checked by you",
  left: "not yet checked by anyone",
  verdicts: {
    accept: { en: "Correct", kn: "ಸರಿ" },
    fix: { en: "Fix", kn: "ತಿದ್ದಿ" },
    unsure: { en: "Not sure", kn: "ಗೊತ್ತಿಲ್ಲ" },
  },
  correction: "The right text",
  correctionHint: "Change only what is wrong.",
  unsureNote: "Note, if you like",
  save: "Save",
  cancel: "Cancel",
  back: "Back",
  zoomHint: "Scroll sideways to see the whole line, or tap it to fit the screen.",
  noPicture: "There is no picture of this line yet. Open the source to see it.",
  question: "Question about this line",
  allDone: "You have checked every item in this batch. Thank you. Pick another batch above, or come back later.",
  saved: "Saved",
  failed: "This did not save. Check your connection and try again.",
  checkAgain: "One moment while we check this browser again.",
  checkFailed: "The check did not finish, so this was not saved. Try again.",
  slow: "That was fast. Wait a moment, then save again.",
  empty: "There is nothing for you to check yet. We will tell you when there is.",
  signOut: "Sign out on this device",
  signedInAs: "Signed in as",
  switchAsk: "You are signed in on this device as {label}. Sign in with the code in this link instead?",
  switchYes: "Use the code in this link",
  switchNo: "Stay signed in",
  keys: "Keys: 1 correct, 2 fix, 3 not sure, Backspace back.",
  closed: "Reader review is not open.",
} as const;
