// The time a typing test passage runs for, set to the court typist exam for exam-length passages.

/** The dictated passage in the court typist skill test lasts 15 minutes. */
export const EXAM_SECONDS = 900;
export const PRACTICE_SECONDS = 300;

export interface Passage {
  title: string;
  revision: number;
  text: string;
  /** Long enough to type for the length of the exam. */
  exam?: boolean;
}

export const startSeconds = (p: Passage): number => (p.exam ? EXAM_SECONDS : PRACTICE_SECONDS);
