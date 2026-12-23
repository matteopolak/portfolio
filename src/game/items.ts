/*
 * Build-time list of everything on the departures board, in board order. The
 * home page renders a row and a card for each entry and passes the `GameItem`
 * part to the browser. All content comes from portfolio.toml, the content
 * collections and src/data; only colours and gate letters are decided here.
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
/** The Blender render of a project's model. */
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

const skillColors: [string, string][] = [
  ['#e5484d', '#f2b21b'],
  ['#3d8bd9', '#8fd0f5'],
  ['#8a5bd0', '#e88ac0'],
  ['#2fa36b', '#c5dd4c'],
];

export interface BoardEntry extends GameItem {
  /** Second line of the row. */
  detail: string;
  /** Short date shown on the row. */
  when?: string;
  thumb?: ImageMetadata;
}

export interface BoardSection {
  letter: string;
  heading: string;
  entries: BoardEntry[];
}

export async function getBoard() {
  const profile = getProfile();
  const projects = await getProjects();
  const posts = await getPosts();
  const gate = (letter: string, index: number) => `${letter}${index + 1}`;

  const jobs = profile.experience.map((job, index) => ({
    job,
    entry: {
      id: job.id,
      kind: 'job' as const,
      gate: gate('A', index),
      label: job.company,
      detail: job.title,
      when: job.startLabel,
      ...(liveries[job.company] ?? defaultLivery),
    },
  }));

  const projectEntries = projects.map((project, index) => ({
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
      gate: gate('B', index),
      label: project.title,
      detail: project.tags.slice(0, 3).join(', '),
      when: formatDate(new Date(project.date)),
      colors: ['#bfe6ff', '#ffffff'] as [string, string],
      thumb: thumbFor(project.slug),
    },
  }));

  const wins = hackathonWins.map((win, index) => ({
    win,
    entry: {
      id: win.id,
      kind: 'win' as const,
      gate: gate('C', index),
      label: win.project,
      detail: win.hackathon,
      when: formatDate(new Date(win.date)),
      colors: ['#f2b52b', '#fff0c2'] as [string, string],
    },
  }));

  const contributions = profile.achievements.flatMap((group) =>
    group.kind === 'links' && group.prefix.startsWith('Open Source')
      ? group.items
      : []
  );

  const education = {
    id: 'education',
    kind: 'education' as const,
    gate: 'D1',
    label: profile.education.school,
    detail: 'Computer Science',
    when: profile.education.endLabel,
    colors: ['#25262e', '#efb52e'] as [string, string],
  };
  const skills = profile.skills.map((group, index) => ({
    group,
    entry: {
      id: `skills-${index + 1}`,
      kind: 'skills' as const,
      gate: gate('D', index + 1),
      label: group.label,
      detail: group.items.slice(0, 3).join(', '),
      colors: skillColors[index % skillColors.length],
      words: group.items,
    },
  }));
  const next = skills.length + 1;
  const openSource = {
    id: 'open-source',
    kind: 'opensource' as const,
    gate: gate('D', next),
    label: 'Open source',
    detail: contributions
      .slice(0, 3)
      .map(({ name }) => name)
      .join(', '),
    colors: ['#e23d5a', '#ff9db0'] as [string, string],
  };
  const blog = {
    id: 'blog',
    kind: 'blog' as const,
    gate: gate('D', next + 1),
    label: 'Blog',
    detail: 'Stuff I wrote',
    colors: ['#eef0f1', '#f7b718'] as [string, string],
  };
  const contact = {
    id: 'contact',
    kind: 'contact' as const,
    gate: gate('D', next + 2),
    label: 'Contact',
    detail: profile.email,
    colors: ['#eef2f6', '#d8372c'] as [string, string],
  };

  const sections: BoardSection[] = [
    {
      letter: 'A',
      heading: sectionHeadings.experience,
      entries: jobs.map(({ entry }) => entry),
    },
    {
      letter: 'B',
      heading: 'Projects',
      entries: projectEntries.map(({ entry }) => entry),
    },
    {
      letter: 'C',
      heading: 'Hackathon wins',
      entries: wins.map(({ entry }) => entry),
    },
    {
      letter: 'D',
      heading: 'Everything else',
      entries: [
        education,
        ...skills.map(({ entry }) => entry),
        openSource,
        blog,
        contact,
      ],
    },
  ];

  const gameItems: GameItem[] = sections.flatMap(({ entries }) =>
    entries.map(({ id, kind, gate, label, colors, ...rest }) => ({
      id,
      kind,
      gate,
      label,
      colors,
      ...('logo' in rest && rest.logo ? { logo: rest.logo } : {}),
      ...('words' in rest && rest.words ? { words: rest.words } : {}),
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
