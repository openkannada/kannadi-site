// The export the fixture repositories take in: 1 row per item with its outcome, or 1 row per answer.
import type { AnswerRow } from "./store.ts";

/** An item's outcome from its answers. "Not sure" answers count toward nothing but `unsure`. */
export type Status = "open" | "accepted" | "fixed" | "conflict" | "unsure";

const cell = (v: unknown) => String(v ?? "").replace(/[\t\r\n]+/g, " ");
const line = (cells: unknown[]) => `${cells.map(cell).join("\t")}\n`;

export const ITEM_COLUMNS = ["key", "batch", "kind", "ref", "output", "status", "answer", "accepts", "fixes", "unsure", "readers", "notes"] as const;
export const ANSWER_COLUMNS = ["key", "batch", "kind", "ref", "output", "reader", "verdict", "correction", "answered_at"] as const;

/** An item's outcome. Corrections are compared as stored, already normalized by saveAnswer. */
export function outcome(output: string, answers: { verdict: string; correction: string }[]): { status: Status; answer: string } {
  const accepts = answers.filter((a) => a.verdict === "accept").length;
  const fixes = [...new Set(answers.filter((a) => a.verdict === "fix").map((a) => a.correction))];
  if (!answers.length) return { status: "open", answer: "" };
  if (accepts && !fixes.length) return { status: "accepted", answer: output };
  if (!accepts && fixes.length === 1) return { status: "fixed", answer: fixes[0]! };
  if (!accepts && !fixes.length) return { status: "unsure", answer: "" };
  return { status: "conflict", answer: "" };
}

/** 1 row per item. Multi-line text, such as a word's readings, is joined with " | " to keep 1 row a line. */
export function itemsTsv(rows: AnswerRow[]): string {
  const join = (s: string) => s.replace(/\n/g, " | ");
  const groups = new Map<string, AnswerRow[]>();
  for (const r of rows) groups.set(r.key, [...(groups.get(r.key) ?? []), r]);
  let out = line([...ITEM_COLUMNS]);
  for (const [key, g] of groups) {
    const first = g[0]!;
    const answers = g.filter((r) => r.verdict).map((r) => ({ verdict: r.verdict!, correction: r.correction ?? "", label: r.label ?? "" }));
    const { status, answer } = outcome(first.output_text, answers);
    const notes = answers.filter((a) => a.verdict === "unsure" && a.correction).map((a) => `${a.label}: ${a.correction}`);
    out += line([
      key,
      first.batch,
      first.kind,
      first.ref,
      join(first.output_text),
      status,
      join(answer),
      answers.filter((a) => a.verdict === "accept").length,
      answers.filter((a) => a.verdict === "fix").length,
      answers.filter((a) => a.verdict === "unsure").length,
      answers.map((a) => a.label).join(", "),
      join(notes.join("; ")),
    ]);
  }
  return out;
}

/** 1 row per answer; items with no answer are left out. */
export function answersTsv(rows: AnswerRow[]): string {
  const join = (s: string) => s.replace(/\n/g, " | ");
  let out = line([...ANSWER_COLUMNS]);
  for (const r of rows) {
    if (!r.verdict) continue;
    out += line([r.key, r.batch, r.kind, r.ref, join(r.output_text), r.label, r.verdict, join(r.correction ?? ""), r.answered_at]);
  }
  return out;
}
