// Tests for the converter box's own undo history: grouping, both ends, changes after undo and the limits: npm test
import assert from "node:assert/strict";
import { test } from "node:test";

import { BoxHistory, PAUSE, type Snapshot } from "../src/lib/box-history.ts";

const at = (value: string, state = ""): Snapshot<string> => ({ value, selection: [value.length, value.length], state });

/** Types `text` a key at a time from `start`, `gap` milliseconds apart, recording after each key. */
function type(h: BoxHistory<string>, text: string, start = 0, gap = 50): number {
  let value = h.current.value;
  let time = start;
  for (const ch of text) {
    value += ch;
    h.record(at(value), { kind: "insert", text: ch, time });
    time += gap;
  }
  return time;
}

function values(h: BoxHistory<string>, way: "undo" | "redo"): string[] {
  const seen: string[] = [];
  for (let s = h[way](); s; s = h[way]()) seen.push(s.value);
  return seen;
}

test("typing groups into words: a space, a pause or a switch to deleting starts a new snapshot", () => {
  const h = new BoxHistory(at("sample"));
  h.record(at("a"), { kind: "other" });
  let t = type(h, "bc de", 0);
  t = type(h, "f", t + PAUSE);
  h.record(at("abc def"), { kind: "insert", text: "", time: t });
  h.record(at("abc de"), { kind: "delete", time: t + 10 });
  h.record(at("abc d"), { kind: "delete", time: t + 20 });
  assert.equal(h.current.value, "abc d");
  assert.deepEqual(values(h, "undo"), ["abc def", "abc de", "abc ", "a", "sample"]);
});

test("the first snapshot is never joined by typing, so undo always gets back to it", () => {
  const h = new BoxHistory(at("sample"));
  type(h, "ab");
  assert.equal(h.size, 2);
  assert.deepEqual(values(h, "undo"), ["sample"]);
});

test("undo and redo go to both ends and stop there", () => {
  const h = new BoxHistory(at("sample"));
  for (const v of ["one", "two", "three"]) h.record(at(v));
  assert.deepEqual(values(h, "undo"), ["two", "one", "sample"]);
  assert.equal(h.undo(), null);
  assert.equal(h.current.value, "sample");
  assert.deepEqual(values(h, "redo"), ["one", "two", "three"]);
  assert.equal(h.redo(), null);
  assert.equal(h.current.value, "three");
});

test("a change after an undo drops what redo would have brought back", () => {
  const h = new BoxHistory(at("sample"));
  for (const v of ["one", "two", "three"]) h.record(at(v));
  h.undo();
  h.undo();
  h.record(at("other"));
  assert.equal(h.canRedo, false);
  assert.deepEqual(values(h, "undo"), ["one", "sample"]);
});

test("typing right after an undo starts a new snapshot rather than joining the one undo went back to", () => {
  const h = new BoxHistory(at("sample"));
  h.record(at("x"));
  type(h, "yz", 0);
  h.undo();
  h.record(at("xw"), { kind: "insert", text: "w", time: 120 });
  assert.deepEqual(values(h, "undo"), ["x", "sample"]);
});

test("snapshots keep their state, such as the clipboard the text converted by", () => {
  const h = new BoxHistory(at("sample", "none"));
  h.record(at("word paste", "fonts"));
  h.record(at("", "cleared"));
  assert.equal(h.undo()?.state, "fonts");
  assert.equal(h.undo()?.state, "none");
});

test("the oldest snapshots go past 100 steps, or sooner when their text adds up past the size limit", () => {
  const steps = new BoxHistory(at("sample"));
  for (let i = 1; i <= 150; i++) steps.record(at(String(i)));
  assert.equal(steps.size, 100);
  assert.deepEqual(values(steps, "undo").at(-1), "51");

  const chars = new BoxHistory(at("s"), { steps: 100, chars: 25 });
  for (const v of ["aaaaaaaaaa", "bbbbbbbbbb", "cccccccccc"]) chars.record(at(v));
  assert.equal(chars.size, 2);
  assert.deepEqual(values(chars, "undo"), ["bbbbbbbbbb"]);

  const huge = new BoxHistory(at("s"), { steps: 100, chars: 5 });
  huge.record(at("too long for the limit"));
  assert.equal(huge.size, 1);
  assert.equal(huge.current.value, "too long for the limit");
});

test("undo puts the cursor back where the change was made, not where the step before it ended", () => {
  const h = new BoxHistory(at("sample"));
  h.record(at("one two"));
  h.record({ value: "onex two", selection: [4, 4], state: "" }, { kind: "insert", text: "x", time: 0 }, [3, 3]);
  h.record({ value: "onexy two", selection: [5, 5], state: "" }, { kind: "insert", text: "y", time: 50 }, [4, 4]);
  assert.deepEqual(h.undo()?.selection, [3, 3]);
  assert.deepEqual(h.redo()?.selection, [5, 5]);
});
