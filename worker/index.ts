// The Worker in front of the site's static files on Cloudflare; the rules are in src/lib/edge.ts, the
// interest form's endpoint in src/lib/interest.ts, and reader review in src/lib/review/.
import { INTEREST } from "../src/content/interest.ts";
import { LIVE } from "../src/content/site.ts";
import { type Assets, handle } from "../src/lib/edge.ts";
import { INTEREST_PATH, type InterestEnv, handleInterest } from "../src/lib/interest.ts";
import { REVIEW_API, type ReviewEnv, handleReview, reviewPage } from "../src/lib/review/handler.ts";

type Env = { ASSETS: Assets; PREVIEW?: string } & InterestEnv & ReviewEnv;

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === INTEREST_PATH) return handleInterest(request, env, INTEREST.open, { host: LIVE.host });
    if (pathname.startsWith(REVIEW_API)) return handleReview(request, env, { host: LIVE.host, siteKey: INTEREST.turnstileSiteKey });
    const edge = (r: Request) => handle(r, env.ASSETS, { host: LIVE.host, launched: LIVE.launched, preview: env.PREVIEW === "1" });
    return reviewPage(request, env, edge, { host: LIVE.host, preview: env.PREVIEW === "1" });
  },
};
