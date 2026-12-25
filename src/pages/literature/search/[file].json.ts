// The library's search index, 1 small file per key prefix: see src/literature/search-index.ts.
// Each name starts with the index version, which the hub page names.
import type { APIRoute, GetStaticPaths } from "astro";

import { searchIndex } from "../../../literature/library-index.ts";

export const getStaticPaths = (() => {
  const { version, files } = searchIndex();
  return [...files.keys()].map((name) => ({ params: { file: `${version}-${name}` }, props: { name } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) => new Response(JSON.stringify(searchIndex().files.get(props.name as string)), { headers: { "content-type": "application/json" } });
