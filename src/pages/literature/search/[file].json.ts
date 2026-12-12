// The library's search index, 1 small file per key prefix: see src/literature/search-index.ts.
import type { APIRoute, GetStaticPaths } from "astro";

import { indexFiles } from "../../../literature/library-index.ts";

let files: Map<string, unknown> | undefined;
const all = () => (files ??= indexFiles());

export const getStaticPaths = (() => [...all().keys()].map((file) => ({ params: { file } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) => new Response(JSON.stringify(all().get(params.file!)), { headers: { "content-type": "application/json" } });
