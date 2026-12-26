// Works out where each library text that left an address went, so the old address can answer 301.
import type { Text } from "../../src/content/literature/types.ts";

import { proverbLines } from "./proverb-lines.ts";

const letters = (s: string) => s.replace(/[^\u0C80-\u0CE5\u0CF0-\u0CFF]/g, "");
const opening = (t: Text) => letters([...t.stanzas.flat(), ...(t.verses ?? []).flatMap((v) => v.lines)].join(" ")).slice(0, 30);
const path = (id: string) => `/${id}/`;
/** The text titled with the first reading of a proverb line that has a slash. */
function firstReading(texts: Text[], t: Text): Text | undefined {
  const line = t.kind === "proverb" ? t.stanzas[0]?.[0] : undefined;
  if (!line?.includes("/")) return undefined;
  const title = proverbLines(line)[0]!.replace(/[.!]+$/, "");
  return texts.find((n) => n.title === title);
}

/** 2 openings at most 2 letters apart, as a copy whose first vowel was retyped ("ಆರತವಡಗಿತ್ತೆನ್ನ", "ಅರತವಡಗಿತ್ತೆನ್ನ"). */
function close(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 2) return false;
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]! <= 2;
}
/** The list a text is on: its author's page, or the shelf for a shelf that lists texts. */
const listOf = (id: string) => path(id.split("/").slice(0, -1).join("/"));

/**
 * Old path to new path for every text in `previous` whose id is not in `next`, merged with the moves already made.
 * A text goes to the text from the same page that opens the same way, then to any text on the same list that opens
 * the same way, give or take 2 letters (a page dropped as a copy of another), then to the only text from its page,
 * then, for a proverb whose slash now gives each reading a line, to the text titled with its first reading, and otherwise to
 * the list it was on. A move whose target has since moved again is pointed at the new address.
 */
export function moves(previous: Text[], next: Text[], before: Record<string, string> = {}): Record<string, string> {
  const ids = new Set(next.map((t) => t.id));
  const lists = new Set(next.map((t) => listOf(t.id)));
  const bySource = new Map<string, Text[]>();
  for (const t of next) bySource.set(t.source.title, [...(bySource.get(t.source.title) ?? []), t]);
  const out: Record<string, string> = { ...before };
  for (const t of previous) {
    if (ids.has(t.id)) continue;
    const from = opening(t);
    const same = bySource.get(t.source.title) ?? [];
    const to =
      same.find((n) => opening(n) === from) ??
      next.find((n) => listOf(n.id) === listOf(t.id) && close(opening(n), from)) ??
      (same.length === 1 && listOf(same[0]!.id) === listOf(t.id) ? same[0] : undefined) ??
      firstReading(same, t);
    out[path(t.id)] = to ? path(to.id) : listOf(t.id);
  }
  const live = (p: string) => ids.has(p.slice(1, -1)) || lists.has(p);
  for (const [from, to] of Object.entries(out)) {
    if (ids.has(from.slice(1, -1))) delete out[from];
    else if (!live(to)) out[from] = out[to] && live(out[to]) ? out[to] : listOf(to.slice(1, -1));
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}
