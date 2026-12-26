# Agent notes for kannadi-site

Read `PRODUCT.md` for who the site is for, and `DESIGN.md` for the visual system, before changing UI.

## Rules

- Commit with my identity, signed and signed off for the DCO: `git -c user.name="Prasad Subrahmanya" -c user.email=prasadus92@gmail.com commit -S -s`. No AI attribution in commits, PR bodies or review replies. Other contributors sign off with `git commit -s` (see CONTRIBUTING.md).
- Branch from `origin/main` and open a pull request. Never push `main` or force-push.
- Every push to `main` deploys to https://openkannada.org through Cloudflare Workers Builds (see `infra/README.md`), so a merge is a release; merge only on green CI. Other branches get a noindex Preview linked from the pull request. Only maintainers deploy production by hand; contributors never run `npm run deploy`, `wrangler deploy`, `wrangler login` or `wrangler logout`. `SITE_URL` stays unset in GitHub Actions except for the smoke build at `example.org`.
- The site launched on 22 November 2026, and `LIVE.launched` in `src/content/site.ts` stays `true`. A page kept off the site is marked `held` or `needsReview` in `src/content/pages.ts`.
- Pin every dependency to an exact version, checked on the registry.
- Copy is in `src/content/pages.ts`. Plain American English, digits for numbers, no em dashes, no hype, no disclaimers. `npm run voice-lint` checks the built text.
- Every new page needs an entry in `PAGES`, except the literature library, which `src/content/literature/library.ts` describes; `npm run seo-smoke` fails on a built page with neither.
- A change to any page's text needs `npm run build && npm run page-hashes`, with `data/page-hashes.json` committed in the same pull request, so the sitemap's `lastmod` stays true; `npm run seo-smoke` fails until it is.
- The page CSP allows no inline style attributes. Put styles in CSS.
- Library changes go to openkannada/kannadi as pull requests; then update `kannadi.rev`.
- The literature library (`/literature/` and the shelf pages) is in search and the sitemap, since `INDEXED` in `src/content/literature/shelves.ts` is `true`. A shelf marked `held` there stays noindex, out of the sitemap and out of `llms.txt`; only the proverb shelf, `gadegalu`, is held. The library's texts are in `data/literature/`, with the rights basis for each source in `data/literature/RIGHTS.md`; add a source only if it meets that file's rule.

## Commands

`uvx reuse lint` (every file has a license; see REUSE.toml and LICENSING.md), `npm run wasm`, `npm run build`, `npm run check`, `npm test`, `npm run seo-smoke`, `npm run voice-lint`, `npm run page-hashes`, `npm run lighthouse`. `node scripts/literature/fetch.ts && node scripts/literature/corpus.ts` (refresh the library texts from Wikisource and Wikiquote). `npm run deploy` publishes by hand; Workers Builds deploys every push to `main`.
