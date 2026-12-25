import type { Page } from "../content/pages.ts";

export type IllustrationName = "convert" | "typing" | "letters" | "font" | "spell" | "scan" | "dictionary" | "benchmark" | "library";

export interface IllustrationProps {
  name: IllustrationName;
  from?: string;
  to?: string;
}

/** The hero illustration that tells what a page's tool does, or null for pages with none. A converter shows its own sample. */
export function illustrationFor(page: Page): IllustrationProps | null {
  if (page.kind === "reference") return { name: "letters" };
  if (page.kind === "project") return { name: page.art };
  if (page.kind === "practice") return { name: "typing" };
  if (page.kind === "fonts" || page.kind === "font") return { name: "font" };
  if (page.kind !== "tool") return null;
  if (page.slug.includes("typing")) return { name: "typing" };
  return { name: "convert", from: page.og.from, to: page.og.to };
}
