import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

// Blog posts and customer cases: one Markdown file each. `title` and `description` are the page's <title> and meta description
// (the gates want 50 to 60 and 140 to 160 characters), `heading` is the visible h1.
const entry = z.object({
  title: z.string(),
  description: z.string(),
  heading: z.string(),
  date: z.coerce.date(),
});

export const collections = {
  blog: defineCollection({ loader: glob({ base: "./src/content/blog", pattern: "**/*.md" }), schema: entry }),
  cases: defineCollection({ loader: glob({ base: "./src/content/cases", pattern: "**/*.md" }), schema: entry }),
};
