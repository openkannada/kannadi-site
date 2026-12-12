// What a page's head says about it, for Shell.astro: Base.astro fills it from a PAGES entry, and the library from a text.

export interface Head {
  title: string;
  description: string;
  lang: "en" | "kn";
  /** The page's own address; null in a build with no site URL, and on a noindex page. */
  canonical: string | null;
  noindex: boolean;
  ogTitle: string;
  /** A site path such as "/og/home.png". */
  ogImage: string;
  ogImageAlt: string;
  /** The JSON-LD graph, serialized; none on a noindex page. */
  jsonLd: string | null;
  /** The markdown mirror's site path; none when the page has no mirror. */
  markdown: string | null;
  alternates: { hreflang: string; href: string }[];
}
