/*
 * Build-time list of everything on the page, in list order. The
 * home page renders a row and a card for each entry and passes the `GameItem`
 * part to the browser. All content comes from portfolio.toml, the content
 * collections and src/data; only colours, and what is worth a place in the sky, are
 * decided here.
 */
import { getPosts, getProfile, getProjects } from '../lib/content';
import { sectionHeadings } from '../data/pages';
import { hackathonWins } from '../data/hackathon-wins';
import { playgroundPages } from '../data/code-demos';
import { formatDate } from '../lib/content/format';
import type { ImageMetadata } from 'astro';
import type { ProfileJob } from '../lib/content/profile';
import type { Project } from '../lib/content/projects';
import type { GameItem } from './types';

const thumbs = import.meta.glob<{ default: ImageMetadata }>(
  './assets/thumbs/*.webp',
  { eager: true }
);
/** The Blender render of a model. */
export const thumbFor = (slug: string) =>
  thumbs[`./assets/thumbs/${slug}.webp`]?.default;

/** Balloon colours and logo per company; an unlisted company gets the default. */
const liveries: Record<string, { colors: [string, string]; logo?: string }> = {
  'Microsoft AI': {
    colors: ['#f2e3cf', '#dd9d72'],
    logo: '/logos/microsoft-ai.svg',
  },
  Shopify: { colors: ['#95bf47', '#5e8e3e'], logo: '/logos/shopify.svg' },
  Solace: { colors: ['#3dba91', '#1f7f66'], logo: '/logos/solace.svg' },
  Ciena: { colors: ['#dc1414', '#8f0f14'], logo: '/logos/ciena.svg' },
};
const defaultLivery = { colors: ['#3d7fd0', '#234f91'] as [string, string] };

/**
 * The projects and wins that float in the sky. Everything else is in the list,
 * and gets its model when it is picked there.
 */
const inTheSky = new Set([
  'minecraft',
  'jai',
  'uoplan',
  'owl',
  'quasi',
  'splat',
  'statpixel',
  'baerscript',
  'bitcoin-miner',
  'basket',
  'moonqwake-space-apps',
  'localeyes-maphacks-2',
  'datadefender-all-in',
  'guard-uottahack-8',
]);
const listed = (id: string) => (inTheSky.has(id) ? {} : { unlisted: true });

const contactName = (links: { label: string; url: string }[], label: string) =>
  links
    .find((link) => link.label === label)
    ?.url.split('/')
    .at(-1);

export interface BoardEntry extends GameItem {
  /** Second line of the row. */
  detail: string;
  /** Short date shown on the row. */
  when?: string;
  thumb?: ImageMetadata;
}

export interface BoardSection {
  id: string;
  heading: string;
  entries: BoardEntry[];
}

export async function getBoard() {
  const profile = getProfile();
  const projects = await getProjects();
  const posts = await getPosts();

  const jobs = profile.experience.map((job) => ({
    job,
    entry: {
      id: job.id,
      kind: 'job' as const,
      label: job.company,
      detail: job.title,
      when: job.startLabel,
      subtitle: `${job.title}, ${job.start.slice(0, 4)}`,
      lines: job.trail,
      ...(liveries[job.company] ?? defaultLivery),
    },
  }));

  const projectEntries = projects.map((project) => ({
    project,
    // portfolio.toml's bullets for the projects that are also on the resume.
    bullets:
      profile.projects.find(
        (item) =>
          item.repository.toLowerCase() === project.repository.toLowerCase()
      )?.bullets ?? [],
    playground: playgroundPages.find(({ slug }) => slug === project.slug)?.path,
    entry: {
      id: project.slug,
      kind: 'project' as const,
      label: project.title,
      detail: project.tags.slice(0, 3).join(', '),
      when: formatDate(new Date(project.date)),
      colors: ['#bfe6ff', '#ffffff'] as [string, string],
      thumb: thumbFor(project.slug),
      subtitle: project.tags.slice(0, 3).join(', '),
      lines: project.trail,
      ...listed(project.slug),
    },
  }));

  const wins = hackathonWins.map((win) => ({
    win,
    entry: {
      id: win.id,
      kind: 'win' as const,
      label: win.project,
      detail: win.hackathon,
      when: formatDate(new Date(win.date)),
      colors: ['#f2b52b', '#fff0c2'] as [string, string],
      thumb: thumbFor('trophy'),
      subtitle: win.hackathon,
      lines: win.trail ?? [win.description, ...win.awards],
      ...listed(win.id),
    },
  }));

  const contributions = profile.achievements.flatMap((group) =>
    group.kind === 'links' && group.prefix.startsWith('Open Source')
      ? group.items
      : []
  );

  const education = {
    id: 'education',
    thumb: thumbFor('diploma'),
    kind: 'education' as const,
    label: profile.education.school,
    detail: 'Computer Science',
    when: profile.education.endLabel,
    subtitle: 'Computer Science',
    lines: [
      profile.education.degree,
      `GPA: *${profile.education.gpa}*`,
      profile.education.period,
    ],
    colors: ['#25262e', '#efb52e'] as [string, string],
  };
  const skills = {
    id: 'skills',
    thumb: thumbFor('toolbox'),
    kind: 'skills' as const,
    label: 'Skills',
    detail: profile.skills.map(({ label }) => label).join(', '),
    subtitle: 'What I work with',
    lines: profile.skills.map(({ items }) => items.slice(0, 5).join(', ')),
    colors: ['#e5484d', '#f2b21b'] as [string, string],
    unlisted: true,
  };
  const openSource = {
    id: 'open-source',
    thumb: thumbFor('branches'),
    kind: 'opensource' as const,
    label: 'Open source',
    detail: contributions
      .slice(0, 3)
      .map(({ name }) => name)
      .join(', '),
    subtitle: 'Projects I’ve contributed to',
    lines: contributions.map(({ name }) => `*${name}*`),
    colors: ['#e23d5a', '#ff9db0'] as [string, string],
  };
  const blog = {
    id: 'blog',
    thumb: thumbFor('typewriter'),
    kind: 'blog' as const,
    label: 'Blog',
    detail: 'Stuff I wrote',
    subtitle: 'Stuff I wrote',
    lines: posts.slice(0, 4).map(({ title }) => title),
    colors: ['#eef0f1', '#f7b718'] as [string, string],
  };
  const contact = {
    id: 'contact',
    thumb: thumbFor('mailbox'),
    kind: 'contact' as const,
    label: 'Contact',
    detail: profile.email,
    subtitle: 'Say hello',
    lines: [
      profile.email,
      `github.com/*${contactName(profile.links, 'GitHub')}*`,
      `Find me in *${profile.location}*`,
    ],
    colors: ['#eef2f6', '#d8372c'] as [string, string],
  };

  const sections: BoardSection[] = [
    {
      id: 'jobs',
      heading: sectionHeadings.experience,
      entries: jobs.map(({ entry }) => entry),
    },
    {
      id: 'projects',
      heading: 'Projects',
      entries: projectEntries.map(({ entry }) => entry),
    },
    {
      id: 'wins',
      heading: 'Hackathon wins',
      entries: wins.map(({ entry }) => entry),
    },
    {
      id: 'about',
      heading: 'About me',
      entries: [education, skills, openSource, blog, contact],
    },
  ];

  const gameItems: GameItem[] = sections.flatMap(({ entries }) =>
    entries.map((entry: BoardEntry) => ({
      id: entry.id,
      kind: entry.kind,
      label: entry.label,
      colors: entry.colors,
      subtitle: entry.subtitle,
      lines: entry.lines,
      ...(entry.logo ? { logo: entry.logo } : {}),
      ...(entry.unlisted ? { unlisted: true } : {}),
    }))
  );

  return {
    profile,
    posts,
    contributions,
    sections,
    gameItems,
    jobs,
    projects: projectEntries,
    wins,
    education,
    skills,
    openSource,
    blog,
    contact,
  };
}

export type JobCard = { job: ProfileJob; entry: BoardEntry };
export type ProjectCard = {
  project: Project;
  bullets: string[];
  playground?: string;
  entry: BoardEntry;
};
