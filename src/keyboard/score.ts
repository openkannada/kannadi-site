// Scores a typing test word by word against its passage, the way a timed passage test is marked.
import { words } from "./pad.ts";

export interface Score {
  /** Words finished with a space, or all of them once the test ends. */
  typed: number;
  correct: number;
  wrong: number;
  /** Correct words per minute. */
  wpm: number;
  /** Correct words as a share of the words typed, 0 to 100. */
  accuracy: number;
  /** For each word typed, whether it matches the passage. */
  marks: boolean[];
}

export function score(passage: string, typed: string, seconds: number, ended: boolean): Score {
  const want = words(passage);
  const got = words(typed);
  // The word still being typed counts only once the test ends.
  if (!ended && got.length && !/\s$/.test(typed)) got.pop();
  const marks = got.map((w, i) => w === want[i]);
  const correct = marks.filter(Boolean).length;
  const minutes = Math.max(seconds, 1) / 60;
  return {
    typed: got.length,
    correct,
    wrong: got.length - correct,
    wpm: Math.round(correct / minutes),
    accuracy: got.length ? Math.round((correct / got.length) * 100) : 0,
    marks,
  };
}
