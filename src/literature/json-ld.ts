// The JSON-LD graph of a library page, in the shape the site's other pages use: the page and its trail, and on a text page the text itself.
import type { Crumb } from "../components/Breadcrumbs.astro";

const LICENSE = "https://creativecommons.org/licenses/by-sa/4.0/";

export interface Work {
  /** The text's Kannada heading. */
  name: string;
  /** The author's English name; a proverb has none. */
  author?: string | undefined;
  /** The wiki revision the text was taken from. */
  source: string;
}

/** `trail` starts at the home page; `url` resolves a site path to the page address. */
export function libraryJsonLd(page: { path: string; title: string; description: string; trail: Crumb[]; work?: Work | undefined }, url: (path: string) => string): Record<string, unknown> {
  const self = url(page.path);
  const id = (name: string, base = self) => `${base}#${name}`;
  const root = url("/");
  const graph: Record<string, unknown>[] = [
    {
      "@type": page.work ? "WebPage" : "CollectionPage",
      "@id": id("page"),
      url: self,
      name: page.title,
      description: page.description,
      inLanguage: "en",
      isPartOf: { "@id": id("website", root) },
      breadcrumb: { "@id": id("breadcrumb") },
      ...(page.work ? { mainEntity: { "@id": id("work") } } : {}),
    },
    {
      "@type": "BreadcrumbList",
      "@id": id("breadcrumb"),
      itemListElement: page.trail.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: c.path ? url(c.path) : self })),
    },
  ];
  if (page.work) {
    graph.push({
      "@type": "CreativeWork",
      "@id": id("work"),
      name: page.work.name,
      inLanguage: "kn",
      ...(page.work.author ? { author: { "@type": "Person", name: page.work.author } } : {}),
      isBasedOn: page.work.source,
      license: LICENSE,
      isAccessibleForFree: true,
    });
  }
  return { "@context": "https://schema.org", "@graph": graph };
}
