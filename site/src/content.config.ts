import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// The kit's documentation/*.md files (one level above site/) are the single
// source of truth for the documentation pages. IDs are the lower-cased file
// name without extension, e.g. "data_card"; "readme" is the index.
const docs = defineCollection({
  loader: glob({
    pattern: '*.md',
    base: '../documentation',
    generateId: ({ entry }) => entry.replace(/\.md$/i, '').toLowerCase(),
  }),
  schema: z.object({}).passthrough(),
});

export const collections = { docs };
