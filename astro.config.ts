import starlight from "@astrojs/starlight";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

import { INTEREST } from "./src/content/interest.ts";
import { buildsDocs, ORG, SITE, siteUrl } from "./src/content/site.ts";
import { agentFiles } from "./src/integrations/agent-files.ts";
import { docsCsp } from "./src/integrations/docs-csp.ts";
import { remarkBaseLinks } from "./src/lib/remark-base-links.ts";

const site = siteUrl();
// Turnstile's script and frame are allowed only once the interest form is open.
const TURNSTILE = INTEREST.open ? "https://challenges.cloudflare.com" : null;

// The site writes its own sitemap.xml; an integration with this name stops Starlight adding a second one.
const noStarlightSitemap = { name: "@astrojs/sitemap", hooks: {} };
const docs = buildsDocs()
  ? [
      noStarlightSitemap,
      starlight({
        title: "Open Kannada docs",
        description: "Use the Open Kannada tools in 5 minutes: kannadi, kannada-spell, kannada-ocr, legacy-encodings and kannada-llm-bench.",
        logo: { src: "./src/assets/docs/logo.svg", alt: "Open Kannada" },
        favicon: "/favicon.svg",
        disable404Route: true,
        social: [{ icon: "github", label: "Open Kannada on GitHub", href: ORG.github }],
        editLink: { baseUrl: `${SITE.siteRepository}/edit/main/` },
        customCss: ["./src/styles/docs.css"],
        routeMiddleware: "./src/lib/docs-route.ts",
        expressiveCode: { themes: ["github-dark", "github-light"], useStarlightUiThemeColors: true },
        sidebar: [
          { label: "Start here", link: "/docs/" },
          { label: "kannadi", items: [{ autogenerate: { directory: "docs/kannadi" } }] },
          { label: "kannada-spell", items: [{ autogenerate: { directory: "docs/kannada-spell" } }] },
          { label: "kannada-ocr", items: [{ autogenerate: { directory: "docs/kannada-ocr" } }] },
          { label: "legacy-encodings", items: [{ autogenerate: { directory: "docs/legacy-encodings" } }] },
          { label: "kannada-llm-bench", items: [{ autogenerate: { directory: "docs/kannada-llm-bench" } }] },
        ],
      }),
      docsCsp(),
    ]
  : [];

export default defineConfig({
  ...(site ? { site: site.href, base: site.pathname } : {}),
  trailingSlash: "always",
  // Starlight turns on hover prefetch for every link, which a default-src 'none' page refuses and Firefox logs as an error.
  prefetch: false,
  build: { format: "directory" },
  integrations: [...docs, agentFiles()],
  markdown: { syntaxHighlight: false, remarkPlugins: [remarkBaseLinks(site?.pathname ?? "/")] },
  security: {
    csp: {
      directives: [
        "default-src 'none'",
        "connect-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "manifest-src 'self'",
        "base-uri 'none'",
        "form-action 'none'",
        ...(TURNSTILE ? [`frame-src ${TURNSTILE}` as const] : []),
      ],
      scriptDirective: { resources: ["'self'", "'wasm-unsafe-eval'", ...(TURNSTILE ? [TURNSTILE] : [])] },
      styleDirective: { resources: ["'self'"] },
    },
  },
  vite: {
    plugins: [tailwindcss()],
    build: { assetsInlineLimit: 0 },
    // The speller's worker is a module worker; its files are named like every other build file, name.hash.ext.
    worker: {
      format: "es",
      rollupOptions: { output: { entryFileNames: "_astro/[name].[hash].js", chunkFileNames: "_astro/[name].[hash].js", assetFileNames: "_astro/[name].[hash][extname]" } },
    },
  },
});
