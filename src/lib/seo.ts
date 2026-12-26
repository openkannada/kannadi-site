import { CHART_SIZE, chartPath } from "../content/charts.ts";
import { ALL_PAGES, CC_BY, isEditor, isHome, type FontPage, type Page, type ProjectPage, type ScorecardPage } from "../content/pages.ts";
import { FONTS, NUDI_ZIP } from "../content/fonts.ts";
import { SCORECARD } from "../content/scorecard.ts";
import { CONVERTER_STRINGS } from "../i18n/converter.ts";
import { fmt } from "../i18n/core.ts";
import { SITE_STRINGS } from "../i18n/site.ts";
import { AUTHOR, ORG, SITE, pagePath } from "../content/site.ts";
import { WHATSAPP } from "../content/whatsapp.ts";

type Node = Record<string, unknown>;

/** Text of trusted page HTML, for JSON-LD and meta tags. */
export function plainText(html: string): string {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

const SEGMENTER = new Intl.Segmenter("kn", { granularity: "grapheme" });

/** Length as a reader sees it: a Kannada letter with its vowel sign counts once, where .length counts every code unit. */
export function graphemes(text: string): number {
  return [...SEGMENTER.segment(text)].length;
}

/** Resolves a site path against the site URL; relative to the site root while no URL is set. */
export function absolute(path: string, site: URL | null): string {
  return site ? new URL(path.replace(/^\//, ""), site).href : path;
}

/** What a page is about, by kind: its main node's id in the page. */
const MAIN: Record<Page["kind"], string> = { tool: "app", practice: "app", reference: "resource", guide: "howto", project: "project", scorecard: "dataset", fonts: "fonts", font: "font", info: "", home: "" };

/**
 * The page's JSON-LD graph: the page, what it offers (the editor with its
 * how-to, a reference chart, a project, or on the home, About and Press pages
 * the organization and its founders), FAQ, breadcrumbs, author, on the home
 * page the site, and on the editor the library's source code.
 */
export function jsonLd(page: Page, site: URL | null, home: Page): Node {
  const url = absolute(pagePath(page.slug), site);
  const root = absolute("/", site);
  const id = (name: string, base = url) => `${base}#${name}`;
  const author = { "@id": id("author", root) };
  const library = id("library", absolute(pagePath("editor"), site));
  const parent = page.parent === undefined ? undefined : ALL_PAGES.find((p) => p.slug === page.parent);
  const trail = [home, ...(parent ? [parent] : [])].map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.name, item: absolute(pagePath(p.slug), site) }));

  const graph: Node[] = [
    {
      "@type": "WebPage",
      "@id": id("page"),
      url,
      name: page.title,
      description: page.description,
      inLanguage: page.lang === "kn" ? "kn-IN" : SITE.language,
      isPartOf: { "@id": id("website", root) },
      mainEntity: { "@id": MAIN[page.kind] ? id(MAIN[page.kind]) : id("organization", root) },
      breadcrumb: { "@id": id("breadcrumb") },
      author,
    },
    ...mainNodes(page, url, id, author, root, library),
    ...(page.faq.length
      ? [
          {
            "@type": "FAQPage",
            "@id": id("faq"),
            mainEntity: page.faq.map((f) => ({
              "@type": "Question",
              name: plainText(f.q),
              acceptedAnswer: { "@type": "Answer", text: plainText(f.a) },
            })),
          },
        ]
      : []),
    {
      "@type": "BreadcrumbList",
      "@id": id("breadcrumb"),
      itemListElement: isHome(page)
        ? [{ "@type": "ListItem", position: 1, name: page.name, item: url }]
        : [...trail, { "@type": "ListItem", position: trail.length + 1, name: page.name, item: url }],
    },
    {
      "@type": "Person",
      "@id": id("author", root),
      name: AUTHOR.name,
      url: AUTHOR.url,
      sameAs: [...AUTHOR.sameAs],
    },
  ];

  if (page.kind === "home") {
    graph.push({
      "@type": "WebSite",
      "@id": id("website", root),
      url: root,
      name: ORG.name,
      inLanguage: SITE.language,
      publisher: { "@id": id("organization", root) },
    });
  }
  if (page.slug === "editor") {
    graph.push(
      {
        "@type": "SoftwareSourceCode",
        "@id": library,
        name: "kannadi",
        description: "An open-source Rust library for Kannada text: legacy font conversion, transliteration, normalization and akshara segmentation.",
        codeRepository: SITE.repository,
        programmingLanguage: ["Rust", "WebAssembly"],
        license: SITE.license,
        author,
      },
    );
  }

  return { "@context": "https://schema.org", "@graph": graph };
}

/** The editor or a practice widget as a WebApplication with its how-to, a reference page as a LearningResource, or a project as itself. */
function mainNodes(page: Page, url: string, id: (name: string, base?: string) => string, author: Node, root: string, library: string): Node[] {
  if (page.kind === "info" || page.kind === "home") return organization(id, author, root);
  if (page.kind === "project") return [project(page, url, id, author, root)];
  if (page.kind === "scorecard") return [scorecard(page, url, id, author, root)];
  if (page.kind === "fonts") {
    return [
      {
        "@type": "ItemList",
        "@id": id("fonts"),
        name: page.h1,
        numberOfItems: FONTS.length,
        itemListElement: FONTS.map((f, i) => ({ "@type": "ListItem", position: i + 1, name: f.name, url: `${root}${pagePath(`fonts/${f.slug}`).slice(1)}` })),
      },
    ];
  }
  if (page.kind === "font") return [font(page, url, id, author, root)];
  if (page.kind === "reference") {
    return [
      {
        "@type": "LearningResource",
        "@id": id("resource"),
        name: page.h1,
        url,
        description: page.description,
        learningResourceType: "Reference chart",
        teaches: page.name,
        inLanguage: ["kn", "en"],
        isAccessibleForFree: true,
        author,
        isBasedOn: { "@id": library },
        ...(page.chart && {
          image: {
            "@type": "ImageObject",
            contentUrl: `${root}${chartPath(page.chart, "png").slice(1)}`,
            caption: page.chart.alt,
            ...CHART_SIZE,
            license: CC_BY,
            acquireLicensePage: url,
            creditText: ORG.name,
            creator: author,
            copyrightNotice: `${ORG.name}, CC BY 4.0`,
          },
          encoding: { "@type": "MediaObject", contentUrl: `${root}${chartPath(page.chart, "pdf").slice(1)}`, encodingFormat: "application/pdf", license: CC_BY },
        }),
      },
    ];
  }
  if (page.kind === "guide") {
    const { phones } = WHATSAPP[page.lang ?? "en"];
    return [
      {
        "@type": "HowTo",
        "@id": id("howto"),
        name: page.h1,
        description: plainText(page.intro),
        inLanguage: page.lang === "kn" ? "kn-IN" : SITE.language,
        author,
        step: phones.flatMap((phone) => [phone.setup, ...phone.ways].map((way) => ({ phone, way }))).map(({ phone, way }, i) => ({
          "@type": "HowToSection",
          position: i + 1,
          name: `${phone.name}: ${way.title}`,
          url: `${url}#${way.id}`,
          itemListElement: way.steps.map((s, j) => ({ "@type": "HowToStep", position: j + 1, text: plainText(s.text) })),
        })),
      },
    ];
  }
  const practice = page.kind === "practice";
  const boxes = page.kind === "tool" ? page.converter : undefined;
  const features = practice
    ? page.features
    : boxes
      ? CONVERTER_STRINGS[page.lang ?? "en"].features[boxes.direction].map((f) => fmt(f, { from: boxes.from }))
      : SITE_STRINGS[page.lang ?? "en"].features;
  return [
    {
      "@type": "WebApplication",
      "@id": id("app"),
      name: isEditor(page) ? SITE_STRINGS[page.lang ?? "en"].appName : `${page.h1} by ${SITE.name}`,
      ...(boxes ? { alternateName: boxes.aka } : {}),
      url,
      description: plainText(page.intro),
      applicationCategory: practice ? "EducationalApplication" : "UtilitiesApplication",
      operatingSystem: "Any",
      browserRequirements: practice ? "Requires JavaScript" : "Requires a browser with WebAssembly",
      inLanguage: ["kn", "en"],
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
      featureList: features,
      author,
      // The practice widgets run on their own code, not on the kannadi library.
      ...(practice ? {} : { isBasedOn: { "@id": library } }),
    },
    {
      "@type": "HowTo",
      "@id": id("howto"),
      name: page.howTitle,
      step: page.steps.map((text, i) => ({ "@type": "HowToStep", position: i + 1, text: plainText(text) })),
    },
  ];
}

/** A font as a creative work, with its license and, for a font we host, the zip to download. */
function font(page: FontPage, url: string, id: (name: string, base?: string) => string, author: Node, root: string): Node {
  const f = FONTS.find((x) => x.slug === page.font);
  const base = { "@type": "CreativeWork", "@id": id("font"), name: page.h1, url, description: plainText(page.intro), genre: "Font", inLanguage: "kn", author };
  if (!f) {
    return { ...base, creator: { "@type": "Organization", name: "Kannada Ganaka Parishat", url: "https://kagapa.com" }, isAccessibleForFree: true, encoding: { "@type": "MediaObject", contentUrl: NUDI_ZIP, encodingFormat: "application/zip" } };
  }
  const zip = f.zip.startsWith("/") ? `${root}${f.zip.slice(1)}` : f.zip;
  return {
    ...base,
    creator: { "@type": "Organization", name: f.by },
    version: f.version,
    license: "https://openfontlicense.org/open-font-license-official-text/",
    isAccessibleForFree: true,
    isBasedOn: f.source,
    encoding: { "@type": "MediaObject", contentUrl: zip, encodingFormat: "application/zip" },
  };
}

/** A project page's subject: a dataset of measured results, or a work with its licenses and any released downloads. */
function project(page: ProjectPage, url: string, id: (name: string, base?: string) => string, author: Node, root: string): Node {
  const text = (p: ProjectPage["sections"][number]) => [...(p.paragraphs ?? []), ...(p.items ?? [])].map(plainText).join(" ");
  const method = page.sections.find((p) => p.id === "method");
  const license = page.licenses.length === 1 ? page.licenses[0] : page.licenses;
  return {
    "@type": page.schema,
    "@id": id("project"),
    name: page.h1,
    url,
    description: plainText(page.intro),
    inLanguage: page.lang === "kn" ? "kn-IN" : SITE.language,
    license,
    isAccessibleForFree: true,
    creator: { "@type": "Organization", "@id": id("organization", root), name: ORG.name, url: root },
    author,
    ...(page.schema === "Dataset" && method ? { measurementTechnique: text(method) } : {}),
    ...(page.releases?.length
      ? {
          hasPart: page.releases.map((r) => ({
            "@type": "CreativeWork",
            name: r.name,
            version: r.version,
            url: r.page,
            license,
            isAccessibleForFree: true,
            encoding: { "@type": "MediaObject", contentUrl: r.zip, encodingFormat: "application/zip" },
          })),
        }
      : {}),
  };
}

/** The scorecard as a Dataset: the quarter it covers, its CC BY 4.0 license, and the JSON beside the page. */
function scorecard(page: ScorecardPage, url: string, id: (name: string, base?: string) => string, author: Node, root: string): Node {
  return {
    "@type": "Dataset",
    "@id": id("dataset"),
    name: page.h1,
    url,
    description: plainText(page.description),
    inLanguage: SITE.language,
    license: CC_BY,
    isAccessibleForFree: true,
    temporalCoverage: page.quarter,
    dateModified: SCORECARD.generated_at,
    version: String(SCORECARD.edition),
    measurementTechnique: plainText(SCORECARD.index.method),
    variableMeasured: SCORECARD.tasks.map((t) => t.title),
    creator: { "@type": "Organization", "@id": id("organization", root), name: ORG.name, url: root },
    author,
    distribution: { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: `${url}${page.quarter}.json` },
  };
}

/** Open Kannada with its founders: the page author is reused by id, the others are added as people. */
function organization(id: (name: string, base?: string) => string, author: Node, root: string): Node[] {
  const personId = (name: string) => id(name.toLowerCase().replace(/\W+/g, "-"), root);
  return [
    {
      "@type": "Organization",
      "@id": id("organization", root),
      name: ORG.name,
      url: root,
      logo: `${root}icon-512.png`,
      sameAs: [ORG.github],
      founder: ORG.founders.map((f) => (f.name === AUTHOR.name ? author : { "@id": personId(f.name) })),
      sponsor: { "@type": "Organization", name: ORG.supporter.name, alternateName: ORG.supporter.alternateName, url: ORG.supporter.url },
      contactPoint: ORG.contacts.map((c) => ({ "@type": "ContactPoint", ...c })),
    },
    ...ORG.founders.filter((f) => f.name !== AUTHOR.name).map((f) => ({ "@type": "Person", "@id": personId(f.name), name: f.name, url: f.url })),
  ];
}

/**
 * hreflang links for a page with a twin in the other language: both pages and x-default (the English page),
 * as absolute URLs. Empty when the page has no twin or the site has no URL yet.
 */
export function alternates(page: Page, pages: Page[], site: URL | null): { hreflang: string; href: string }[] {
  const twin = page.twin === undefined ? undefined : pages.find((p) => p.slug === page.twin);
  if (!site || !twin) return [];
  const url = (p: Page) => absolute(pagePath(p.slug), site);
  const lang = (p: Page) => p.lang ?? "en";
  const english = lang(page) === "en" ? page : twin;
  return [
    { hreflang: lang(page), href: url(page) },
    { hreflang: lang(twin), href: url(twin) },
    { hreflang: "x-default", href: url(english) },
  ].sort((a, b) => a.hreflang.localeCompare(b.hreflang));
}

/** Twins that do not name each other back, or that name a missing page or a page in the same language. */
export function twinProblems(pages: Page[]): string[] {
  return pages.flatMap((p) => {
    if (p.twin === undefined) return [];
    const twin = pages.find((q) => q.slug === p.twin);
    if (!twin) return [`${p.slug || "home"}: twin ${p.twin} does not exist`];
    if (twin.twin !== p.slug) return [`${p.slug || "home"}: ${twin.slug || "home"} does not name it back`];
    if ((twin.lang ?? "en") === (p.lang ?? "en")) return [`${p.slug || "home"}: twin ${twin.slug || "home"} is in the same language`];
    return [];
  });
}

/** JSON for a script element: "<" is escaped so the text can never close the element. */
export function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
