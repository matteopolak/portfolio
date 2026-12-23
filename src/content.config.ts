import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    date: z.date(),
    description: z.string().optional(),
    tags: z.array(z.string()).optional(),
    published: z.boolean().optional(),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    date: z.date(),
    tags: z.array(z.string()),
    repository: z.string(),
    website: z.string().optional(),
    component: z.string().optional(),
    /** What the rings of its trail say on the home page. */
    trail: z.array(z.string()).optional(),
    aiFeature: z.boolean().optional(),
    ai: z
      .object({
        usage: z.enum(['paired', 'agent-orchestrated']),
        summary: z.string(),
        models: z.array(z.string()),
        approximateTokens: z.number().int().positive().optional(),
      })
      .optional(),
  }),
});

export const collections = { blog, projects };
