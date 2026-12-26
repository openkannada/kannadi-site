# Hosting

openkannada.org runs on Cloudflare Workers with static assets, in my personal Cloudflare account (`47ac3abdfba61feac39847f19ee678b1`). Everything the hosting needs is declared in code:

| What | Where |
|---|---|
| The Worker, its account, its static files and its 404 page | `wrangler.jsonc` |
| The 4 domains, as custom domains: openkannada.org, www.openkannada.org, openkannada.com, www.openkannada.com | `wrangler.jsonc`, `routes` |
| No `*.workers.dev` address for production | `wrangler.jsonc`, `workers_dev` |
| Branch Previews on workers.dev, served as themselves and noindex | `wrangler.jsonc`, `preview_urls` and `previews`; Cloudflare marks every Preview response noindex, and `PREVIEW` in `src/lib/edge.ts` does too on the Worker's paths |
| A 301 from every other host, and from http, to https://openkannada.org, with the path and query kept | Cloudflare, before the Worker runs, as listed under "In the dashboard only"; also `src/lib/edge.ts`, for the paths that run the Worker |
| Which paths run the Worker | `wrangler.jsonc`, `assets.run_worker_first`: only `/api/*`, `/review` and `/review/*` |
| Moved pages, and a 301 for a page's missing slash | `dist/_redirects`, written by the build from `redirectsFile` in `src/lib/edge.ts` |
| Markdown on request (`Accept: text/markdown`) | A URL Rewrite Rule on the openkannada.org zone, under "The markdown rule" below; `MARKDOWN_REWRITE` in `src/lib/edge.ts` |
| Indexable pages since launch; `X-Robots-Tag: noindex` before it | `LIVE.launched` in `src/content/site.ts` |
| Security, cache and content-type headers | `public/_headers` |
| Deploys | Cloudflare Workers Builds, on every push to `main`: `scripts/cf-build.sh`, then `node scripts/deploy.ts publish` |

## Deploys

Workers Builds, Cloudflare's CI for Workers, is connected to this repository through the Cloudflare Workers and Pages GitHub app, which can see this repository only. Its settings are in the dashboard under the Worker's **Settings > Build**:

| Setting | Value |
|---|---|
| Production branch | `main` |
| Build command | `scripts/cf-build.sh` |
| Deploy command | `node scripts/deploy.ts publish` |
| Preview builds | On, for every other branch |
| Preview command | `npx wrangler preview` |
| Build cache | On (npm's cache) |

The build image has Node.js but no Rust, so `scripts/cf-build.sh` installs the stable toolchain with rustup and the wasm-bindgen release that kannadi's `Cargo.lock` names, checked against the SHA-256 in `scripts/wasm-bindgen.sha256`. kannada-spell-rs must use the same wasm-bindgen version, or `npm run wasm` stops and says so. A `kannadi.rev` bump that moves wasm-bindgen adds its line there, from the release's `.sha256sum` file; the pull request's Preview build fails until it does. The build also fetches the full git history, since the sitemap dates each page from it, and fails on a shallow clone. It then runs the build phase of `scripts/deploy.ts`: the WebAssembly packages from kannadi at `kannadi.rev` and kannada-spell-rs at `kannada-spell.rev`, with the speller file built from the data at that commit, the type check, the unit tests, the build for https://openkannada.org, the page check, the writing check and, after launch, the placeholder check. A failing step fails the build, and nothing is published.

On `main` the deploy command then runs the publish phase, below under "Build files across a deploy", and the live check; after launch it also sends the changed pages to IndexNow. It refuses any other branch. On other branches the Preview command publishes a branch Preview at `<branch>-openkannada.prasad-personal.workers.dev`, and Workers Builds posts its address on the pull request. A Preview runs with `PREVIEW=1`, so the Worker answers its own paths on the Preview's host instead of redirecting to openkannada.org. Cloudflare marks every response on a Preview noindex.

GitHub Actions still runs every check on pull requests and on `main`, including the browser tests, layout, typing and Lighthouse. Merge only on green CI: Workers Builds does not wait for it.

On the free plan Workers Builds allows 3,000 build minutes a month, 1 build at a time and 20 minutes a build.

## Secrets

- Workers Builds deploys with an API token it created for this account, kept in Cloudflare. GitHub holds no Cloudflare token.
- On my Mac, a token in the keychain: service `openkannada.cloudflare.api`, account `prasadus92`. `npm run deploy` reads it there and never prints it.
- That token holds Workers Scripts, Pages and Account Settings on the account, and Workers Routes, DNS and Zone Read on the 2 zones.

## In the dashboard only

These are not in code and change rarely:
- The registrar, the domain registrations and auto-renew for openkannada.org and openkannada.com.
- The zones themselves, on Cloudflare nameservers. The zones, their TLS settings and the 4 custom domains are also in OpenTofu, in the private repository openkannada/infra.
- Zone settings: AI Crawl Control and the managed robots.txt, which stays off so the site's own `robots.txt` is served.
- The redirects to https://openkannada.org: "Always Use HTTPS" on the openkannada.org zone, and 1 Redirect Rule on each zone, "www to openkannada.org" and "openkannada.com to openkannada.org". They cover every page and file, and cost no Worker requests.
- The URL Rewrite Rule for markdown, under "The markdown rule" below.
- Email routing, when the project gets its own address.
- The Workers Builds connection and its settings, listed under "Deploys" above.

## Requests

Only `/api/*`, `/review` and `/review/*` run the Worker first: the interest form, reader review and the review page. Every other page and file, every redirect and the 404 page come straight from the asset server, which bills no Worker request. The Workers free plan allows 100,000 Worker requests a day, counted over every Worker in the account and reset at 00:00 UTC. Over it, the paths that run the Worker answer Cloudflare's error 1027 and the rest of the site keeps working. `npm test` fails if a page or a file in `public/` would run the Worker, and `npm run seo-smoke` fails if a page in the sitemap would. Check pages in bulk against a local build, never against the live site.

What the asset server does without the Worker:

- **Moved pages.** The build writes `dist/_redirects`. Each library text in `data/literature/moved.json` redirects from its path, its path without the slash and its `index.md`: a 301, or a 302 for a text held for a reader, which goes to its list and may come back. `/names-and-logos/` and `/kn/names-and-logos/` redirect with a 301 from their path without the slash and from every path under them. The query is kept. Cloudflare reads at most 2,000 static and 100 dynamic lines, and the build fails past that.
- **A missing slash.** `_redirects` also has a 301 from each page's path without the slash. The library's text pages are too many for the file, so for them the asset server answers its own 307. Links, canonical tags and the sitemap all use the slash, so search engines keep the same addresses.
- **Other hosts and http.** The Redirect Rules and "Always Use HTTPS" under "In the dashboard only".
- **Markdown on request.** The URL Rewrite Rule below answers a page's address with its `index.md` when the request names `text/markdown`, and `_headers` marks pages and mirrors `Vary: Accept`. The mirror's headers come with it, `X-Robots-Tag: noindex` among them, which no search engine sees, since none asks for markdown. Unlike the old Worker, the rule does not weigh q-values: a request that names `text/markdown` below `text/html` gets markdown too. The library's text pages have no mirror and are left out, as are each list's pages after the first. Without the rule a page's address always answers HTML, and `index.md` still works.
- **Previews.** Cloudflare marks every response on a workers.dev Preview `X-Robots-Tag: noindex`.
- **Not found.** The 404 page, with status 404.

### The markdown rule

On the openkannada.org zone, under Rules, Transform Rules, URL Rewrite Rules, 1 rule with a custom filter expression:

```
any(lower(http.request.headers["accept"][*])[*] contains "text/markdown") and ends_with(http.request.uri.path, "/") and not starts_with(http.request.uri.path, "/api/") and not starts_with(http.request.uri.path, "/review/") and not http.request.uri.path wildcard "/vachanagalu/*/*/" and not http.request.uri.path wildcard "/dasara-padagalu/*/*/" and not http.request.uri.path wildcard "/tatvapadagalu/*/*/" and not http.request.uri.path wildcard "/kumaravyasa-bharata/*/" and not http.request.uri.path wildcard "/kavanagalu/*/*/" and not http.request.uri.path wildcard "/gadegalu/*/"
```

Path: Rewrite to, Dynamic, `concat(http.request.uri.path, "index.md")`. Query: Preserve. The free plan allows 10 Transform Rules but no regular expressions, which this rule does not need. `MARKDOWN_REWRITE` in `src/lib/edge.ts` builds the same expression from the shelves, and a test fails if this file differs from it, so a new shelf means changing the rule here and in the dashboard. To check it: `curl -sI -H 'Accept: text/markdown' https://openkannada.org/brand/` answers `text/markdown`, and the same request without the header answers `text/html`.

### Changing which paths run the Worker by hand

A deploy from `main` sets `run_worker_first` from `wrangler.jsonc`. To change it on the live site before then, for example to bring back pages that answer error 1027, use the API with the token in the keychain:

1. Read the Worker's id: `GET https://api.cloudflare.com/client/v4/accounts/47ac3abdfba61feac39847f19ee678b1/workers/workers/openkannada`, field `result.id`.
2. `PATCH .../accounts/47ac3abdfba61feac39847f19ee678b1/workers/workers/<worker id>/versions/latest` with `Content-Type: application/merge-patch+json` and only the change, such as `{"assets":{"config":{"run_worker_first":["/api/*","/review","/review/*"]}}}`. This makes a new version with the latest version's code, files and every other setting, and does not deploy it; `result.id` is its id. An upload with `keep_assets` would keep the old asset settings, so use this call.
3. Check the new version at its own address, `https://<first 8 characters of the version id>-openkannada.prasad-personal.workers.dev/`: a page, a moved address, `/api/interest` and `/review/`. Cloudflare marks that address noindex.
4. Deploy it: `POST .../accounts/47ac3abdfba61feac39847f19ee678b1/workers/scripts/openkannada/deployments` with `{"strategy":"percentage","versions":[{"version_id":"<version id>","percentage":100}]}`. Then check https://openkannada.org/ itself.

The next deploy from `main` replaces that version, so put the lasting change in `wrangler.jsonc`.

A deploy needs the live HTML of every page. Each publish therefore puts all of it in 1 compressed file, `/_deploy/live-html.zst` (`scripts/live-html.ts`, about 6 MB for 9,000 pages), which also skips the Worker, and the next deploy reads that file. Without it, as on a first deploy, the deploy asks for each page once, and stops if any answers something other than the page or a 404. A launched site that does not answer stops the deploy too; `--first` is for a site that is not live yet.

## Build files across a deploy

Build files under `/_astro/` are named by a hash of their content, and a deploy replaces them. A page already open, or HTML a cache still holds, asks for the previous names, so before each publish `scripts/live-html.ts` reads the live HTML and `scripts/keep-assets.ts` copies every build file the live pages name, and the files those name, into the new upload. They stay until the deploy after, so a tab opened 2 deploys back can still miss them. The live check then fails if a build file named by the pages it checks, or kept by the deploy, does not answer 200.

Build files are cached for a year as `immutable`. That header also applies to a 404, and for up to a minute after a publish the edge can still miss a new file, so a browser could keep a 404 for a file that exists moments later. A deploy therefore goes out in 2 steps (`scripts/stage.ts`):
1. The new build is published with the live HTML and the live 404 page in place of the new. Every build file that HTML names goes out with it, so it names nothing missing. Pages new in this build show the 404 page until step 2.
2. Once every build file answers 200 here, plus 30 seconds for other locations, the new build is published as is.

If a file never answers, step 2 does not run. Step 1's build stays live: the old HTML with the new Worker, markdown mirrors, llms files and sitemap. It is consistent, and the next deploy starts from it.

The word list is served as `text/plain`, so the edge compresses it.

## Rolling back

`npx wrangler rollback` returns to the previous version of the Worker, with its files. A revert merged to `main` then makes it permanent.

## Launch

The site launched on 22 November 2026: `LIVE.launched` is `true`, so pages carry no noindex header and every deploy runs the placeholder check before it publishes. Since 25 November 2026 (`INDEXNOW.enabled` in `src/content/site.ts`), IndexNow gets the changed pages after the live check; its key file is served at https://openkannada.org/3601f9fcb12d8a620b36768a880d87ae.txt.

Never run `wrangler login` or `wrangler logout` on my Mac: the login there belongs to another account.

## The interest form

The form on /contribute/ is open. Submissions go to the D1 database `openkannada-interest`, bound as `DB` in `wrangler.jsonc`, after the Worker checks a Turnstile token from the widget named `openkannada.org` (managed mode, for openkannada.org and www.openkannada.org). The widget's site key is `INTEREST.turnstileSiteKey` in `src/content/interest.ts`; its secret is the Worker secret `TURNSTILE_SECRET`, which deploys keep. The endpoint takes only JSON from https://openkannada.org (or localhost), under 8 KB, with a Turnstile token solved on that host.

To close it, set `INTEREST.open` to `false` and change the test in `test/interest.test.ts` that expects it open: the button then says the form opens soon, the page loads no Turnstile script and drops `https://challenges.cloudflare.com` from its script and frame sources, and `POST /api/interest` answers 503 without reading the request.

To test a change locally, use Cloudflare's Turnstile test keys: set `turnstileSiteKey` to `1x00000000000000000000AA` for that build only, put `TURNSTILE_SECRET=1x0000000000000000000000000000000AA` in `.dev.vars` (ignored by Git), apply the migration with `npx wrangler d1 migrations apply openkannada-interest --local`, then run `npm run build && npx wrangler dev` and open /contribute/. The page gets a token and posts it, but test tokens report the host `example.com`, so the Worker answers 403 and stores nothing; that still shows the page's CSP and the request path. A stored row needs the real widget, which allows only the 2 production hosts.

Read submissions with `npx wrangler d1 execute openkannada-interest --remote --command "SELECT * FROM interest ORDER BY created_at DESC"`. To delete someone's details, `DELETE FROM interest WHERE email = '<their email>'`.

## Reader review

`/review/` is where invited Kannada readers check the lines, words and answers that wait on a reader, 1 at a time: converter lines against their original, dictionary words, the analyzer's readings and the LLM suite's answer keys. Each reader answers Correct, Fix (with the right text) or Not sure (with an optional note). The page is in no sitemap, menu, `llms.txt` or markdown mirror, and is always served noindex.

It uses what the interest form already has: the D1 database `openkannada-interest` (bound as `DB`, tables from `migrations/0002_review.sql` and `0003_review_retire.sql`) and the Turnstile widget `openkannada.org` with its secret `TURNSTILE_SECRET`. Review stays closed until the Worker also has the secret `REVIEW_SECRET`: until then `/review/` is the 404 page and every `/api/review/` request answers 503.

- **Sign-in:** an invite code per reader, 80 random bits, sent as a link (`/review/#invite=CODE`). The code stays after `#`, so it never reaches a server log. The database keeps only its SHA-256. On another device the reader types the code. Each sign-in passes a Turnstile check, and the browser keeps a signed, HttpOnly cookie for 180 days. The Worker refuses a cookie signed more than 180 days ago; each new Turnstile check signs a new one, so a reader who keeps answering stays signed in.
- **Turnstile on writes:** signing in needs a Turnstile check, and so does saving an answer once the last check is 12 hours old; the page then runs the check again in the background. Saves are limited to 40 a minute a reader, counting a save of the same item again.
- **Batches:** each item belongs to a batch in `BATCHES` in `src/content/review.ts` (R1, R2, R3, R8, R11, R12). A reader can be limited to some batches. Glyph candidates fit the same item format (an image on each side) once a batch for them is added there.
- **Admin:** import, invites and export take the bearer token `REVIEW_ADMIN_TOKEN`.

### Opening it

1. Apply the migrations: `npx wrangler d1 migrations apply openkannada-interest --remote`. The API token needs Account, D1, Edit. Without it, paste `migrations/0002_review.sql` and then `migrations/0003_review_retire.sql` into the database's console in the dashboard (Storage and databases, D1, openkannada-interest, Console), followed by this, so a later `wrangler d1 migrations apply` knows they ran:
   ```sql
   INSERT OR IGNORE INTO d1_migrations (name) VALUES ('0002_review.sql'), ('0003_review_retire.sql');
   ```
   Set the secrets only after the tables exist; until then every review request answers 502. The same goes for a later change that adds a migration: once review is open, apply it before merging, since the merge deploys a Worker that expects it.
2. Set the 2 secrets. The second is the admin token; keep it in a password manager.
   ```bash
   openssl rand -hex 32 | npx wrangler secret put REVIEW_SECRET
   openssl rand -hex 32 > review-admin.txt && npx wrangler secret put REVIEW_ADMIN_TOKEN < review-admin.txt
   ```
3. Build the items from local checkouts and load them. A rerun skips items already loaded, so it never touches answers, and lists any loaded item whose output has changed since. Add `--retire` when each file is the whole of its batches: items those batches no longer have are retired (left out of the queue, the pictures and the export, with their answers kept), and an item that comes back is restored.
   ```bash
   npm run review:build -- --root <folder with the checkouts> --nudi-html <kannada-nudi-verification.html>
   REVIEW_ADMIN_TOKEN=$(cat review-admin.txt) npm run review:load -- --url https://openkannada.org out/review/*.jsonl
   ```
4. Invite each reader and send them the link it prints: `REVIEW_ADMIN_TOKEN=$(cat review-admin.txt) npm run review:invite -- --url https://openkannada.org --label "Asha"`. Add `--batch R3 --batch R8` to limit them to some batches.

### Reading the answers

```bash
curl -H "authorization: Bearer $(cat review-admin.txt)" "https://openkannada.org/api/review/admin/export?batch=R2" > R2.tsv
curl -H "authorization: Bearer $(cat review-admin.txt)" "https://openkannada.org/api/review/admin/export?batch=R2&answers=all" > R2-answers.tsv
```

Both name readers by id. Add `&labels=1` for the names they were invited under, and `&disabled=include` to count answers from readers you have disabled, which are left out otherwise. Keep names out of anything you commit to a public repository.

The first gives 1 row per item: `key`, `batch`, `kind`, `ref` (the file and line, word or item id in its own repository), `output` (our text), `status`, `answer` (the text to keep), the counts and the readers. `status` is `accepted` when every reader who answered said Correct, `fixed` when they all gave the same fix, `conflict` when they disagree, `unsure` when all said Not sure, and `open` with no answer yet. Lines of a multi-line answer are joined with ` | `. Retired items are left out. The second gives every answer with its reader.

To stop a reader: `curl -X POST -H "authorization: Bearer ..." https://openkannada.org/api/review/admin/readers/<id>/disable`; `GET /api/review/admin/readers` lists them. To close review, delete `REVIEW_SECRET` with `npx wrangler secret delete REVIEW_SECRET`; answers stay in D1.

### Testing locally

Put Cloudflare's Turnstile test keys and 2 random secrets in `.dev.vars` (ignored by Git), apply the migrations with `npx wrangler d1 migrations apply openkannada-interest --local`, then `npm run build && npx wrangler dev`, and load and invite against `http://localhost:8787`:

```
TURNSTILE_SECRET=1x0000000000000000000000000000000AA
REVIEW_TURNSTILE_SITE_KEY=1x00000000000000000000AA
REVIEW_SECRET=<openssl rand -hex 32>
REVIEW_ADMIN_TOKEN=<openssl rand -hex 32>
```

With the test secret the Worker accepts the test widget's host, example.com; with the real secret it accepts only openkannada.org. `npm run review:ablate` removes each review rule in a scratch copy and checks that a test fails.
