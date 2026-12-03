import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { docsLoader } from "@astrojs/starlight/loaders";
import { docsSchema } from "@astrojs/starlight/schema";

export const collections = {
  docs: defineCollection({
    loader: docsLoader(),
    // fixtures: files that scripts/docs-samples.ts copies next to the page's samples before running them.
    schema: docsSchema({ extend: z.object({ fixtures: z.array(z.string()).optional() }) }),
  }),
};
