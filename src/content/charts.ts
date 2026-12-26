// The printable charts: which pages have one and where its files are. src/lib/charts.ts draws them.

/** A chart of a page's letters, as public/charts/<file>.png and .pdf. */
export interface PageChart {
  file: string;
  heading: string;
  text: string;
  /** What the picture shows, for readers who can't see it and for image search. */
  alt: string;
}

/** The size of every chart image: A4 at 192 dots per inch. */
export const CHART_SIZE = { width: 1588, height: 2246 } as const;

/** The width of the smaller copy the page shows, so a phone loads the chart quickly. */
export const PREVIEW_WIDTH = 640;

export function previewPath(chart: PageChart): string {
  return `/charts/${chart.file}-preview.webp`;
}

export function chartPath(chart: PageChart, type: "png" | "pdf"): string {
  return `/charts/${chart.file}.${type}`;
}
