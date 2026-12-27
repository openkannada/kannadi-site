import type { Page } from "../content/pages.ts";

export type IllustrationName = "convert" | "typing" | "letters" | "font" | "spell" | "scan" | "dictionary" | "benchmark" | "library";

export interface IllustrationProps {
  name: IllustrationName;
  from?: string;
  to?: string;
  /** The 4 letters or words on the tiles of `letters`; the first vowel signs of ಕ when unset. */
  tiles?: string[];
}

export const TILE_LETTERS = ["ಕ", "ಕಾ", "ಕಿ", "ಕೀ"];

/** Where each tile of `letters` goes: single letters large in 1 row, and words smaller, in 2 rows of wide tiles. */
export function tileLayout(tiles: string[]) {
  // A letter after a virama joins the one before it, so ಕ್ಕ is 1 letter.
  const words = tiles.some((t) => (t.match(/(?<!್)[ಅ-ಹ]/gu) ?? []).length > 1);
  return tiles.map((text, i) =>
    words
      ? { text, words, x: 36 + (i % 2) * 128, y: 54 + Math.floor(i / 2) * 70, width: 120, height: 62, baseline: 41 }
      : { text, words, x: 36 + i * 64, y: 74, width: 56, height: 92, baseline: 60 },
  );
}

/** The hero illustration that tells what a page's tool does, or null for pages with none. A converter shows its own sample. */
export function illustrationFor(page: Page): IllustrationProps | null {
  if (page.kind === "reference") return page.tiles ? { name: "letters", tiles: page.tiles } : { name: "letters" };
  if (page.kind === "project") return { name: page.art };
  if (page.kind === "practice") return { name: "typing" };
  if (page.kind === "fonts" || page.kind === "font") return { name: "font" };
  if (page.kind !== "tool") return null;
  if (page.slug.includes("typing")) return { name: "typing" };
  return { name: "convert", from: page.og.from, to: page.og.to };
}
