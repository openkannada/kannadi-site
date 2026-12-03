import { defineRouteMiddleware } from "@astrojs/starlight/route-data";

import kannadaFont from "../fonts/neha-sans-kannada-wght.woff2?url";
import latinFont from "../fonts/noto-sans-latin-wght-normal.woff2?url";

export const onRequest = defineRouteMiddleware((context) => {
  // Starlight sets sizes and code colors in style attributes, so docs pages allow them; other pages still do not.
  type Directive = Parameters<NonNullable<typeof context.csp>["insertDirective"]>[0];
  // Astro's directive type leaves out style-src-attr, which browsers and Astro's CSP output both accept.
  context.csp?.insertDirective("style-src-attr 'unsafe-inline'" as Directive);
  const route = context.locals.starlightRoute;
  // The site writes 1 sitemap.xml, which robots.txt names; Starlight's link points at a sitemap-index.xml that does not exist.
  route.head = route.head.filter((entry) => !(entry.tag === "link" && entry.attrs?.rel === "sitemap"));
  // As on the site's other pages, so text does not jump when the fonts arrive.
  for (const href of [latinFont, kannadaFont]) {
    route.head.push({ tag: "link", attrs: { rel: "preload", href, as: "font", type: "font/woff2", crossorigin: "" }, content: "" });
  }
});
