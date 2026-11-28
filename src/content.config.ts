import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const experience = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/experience' }),
  schema: ({ image }) => z.object({
    order: z.number(),
    company: z.string(),
    url: z.string().url().optional(),
    location: z.string().optional(),
    period: z.string(),
    title: z.string(),
    earlier: z.string().optional(),
    colour: z.string().optional(),
    logo: image().optional(),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/projects' }),
  // cover: card image (a screenshot of the live product), optimised by astro:assets
  schema: ({ image }) => z.object({
    order: z.number(),
    title: z.string(),
    status: z.string(),
    summary: z.string(),
    url: z.string().url().optional(),
    stack: z.array(z.string()),
    colour: z.string().optional(),
    cover: image().optional(),
    logo: image().optional(),
    logoTile: z.enum(['light', 'dark']).optional(),
  }),
});

const publications = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/publications' }),
  schema: z.object({
    order: z.number(),
    status: z.enum(['preprint', 'in-preparation']),
    title: z.string(),
    authors: z.string(),
    venue: z.string().optional(),
    year: z.number().optional(),
    doi: z.string().optional(),
    code: z.string().url().optional(),
    note: z.string().optional(),
    role: z.string().optional(),
    program: z.string().optional(),
    summary: z.string(),
    bibtex: z
      .object({ key: z.string(), authors: z.string(), journal: z.string() })
      .optional(),
  }),
});

const mscProjects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/msc-projects' }),
  schema: z.object({
    order: z.number(),
    title: z.string(),
    summary: z.string(),
    tools: z.array(z.string()).optional(),
  }),
});

export const collections = { experience, projects, publications, 'msc-projects': mscProjects };
