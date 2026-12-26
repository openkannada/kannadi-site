// The undo history of a converter page's text box, owned by the page so the browser's own history never mixes in.
// Kept apart from the page script, with no DOM, so tests can run it.

/** The box at one point: its text, where the selection was, and what the page converted it by. */
export interface Snapshot<State> {
  value: string;
  selection: readonly [number, number];
  state: State;
}

/** How a change came about: typing joins the snapshot before it while it runs on; anything else starts its own. */
export type Edit = { kind: "insert"; text: string; time: number } | { kind: "delete"; time: number } | { kind: "other" };

/** Typing after a pause this long, in milliseconds, starts a new snapshot. */
export const PAUSE = 1000;
export const MAX_STEPS = 100;
/** About 20 MB, as JavaScript keeps 2 bytes for each character. */
export const MAX_CHARS = 10_000_000;

export class BoxHistory<State> {
  private steps: Snapshot<State>[];
  private at = 0;
  private chars: number;
  /** The typing the newest snapshot holds, while more typing can still join it. */
  private typing: { kind: "insert" | "delete"; time: number; ended: boolean } | null = null;

  private readonly limits: { steps: number; chars: number };

  constructor(first: Snapshot<State>, limits = { steps: MAX_STEPS, chars: MAX_CHARS }) {
    this.limits = limits;
    this.steps = [first];
    this.chars = first.value.length;
  }

  get current(): Snapshot<State> {
    return this.steps[this.at]!;
  }

  get canUndo(): boolean {
    return this.at > 0;
  }

  get canRedo(): boolean {
    return this.at < this.steps.length - 1;
  }

  get size(): number {
    return this.steps.length;
  }

  /**
   * Takes the box as it is after a change; a change after an undo drops what redo would have brought back. `from` is
   * where the selection was just before the change, so undo puts the cursor back where the change was made.
   */
  record(snapshot: Snapshot<State>, edit: Edit = { kind: "other" }, from?: readonly [number, number]): void {
    this.drop(this.at + 1);
    const typing = edit.kind === "other" ? null : edit;
    const joins =
      typing !== null &&
      this.typing !== null &&
      this.typing.kind === typing.kind &&
      !this.typing.ended &&
      typing.time - this.typing.time < PAUSE;
    if (joins) {
      this.chars += snapshot.value.length - this.current.value.length;
      this.steps[this.at] = snapshot;
    } else {
      if (from) this.steps[this.at] = { ...this.current, selection: from };
      this.steps.push(snapshot);
      this.at++;
      this.chars += snapshot.value.length;
    }
    // A space or a new line ends a group, so undo takes back a word at a time.
    this.typing = typing && { kind: typing.kind, time: typing.time, ended: typing.kind === "insert" && /\s$/.test(typing.text) };
    while (this.steps.length > 1 && (this.steps.length > this.limits.steps || this.chars > this.limits.chars)) {
      this.chars -= this.steps.shift()!.value.length;
      this.at--;
    }
  }

  /** Ends the typing group, so the next keystroke starts a snapshot of its own. */
  pause(): void {
    this.typing = null;
  }

  undo(): Snapshot<State> | null {
    if (!this.canUndo) return null;
    this.typing = null;
    return this.steps[--this.at]!;
  }

  redo(): Snapshot<State> | null {
    if (!this.canRedo) return null;
    this.typing = null;
    return this.steps[++this.at]!;
  }

  private drop(from: number): void {
    for (const s of this.steps.splice(from)) this.chars -= s.value.length;
  }
}
