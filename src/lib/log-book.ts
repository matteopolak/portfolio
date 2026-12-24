import type { LogEntry, LogSection } from '../components/svelte/LogBook.svelte';
import type { HackathonWin } from '../data/hackathon-wins.ts';
import type { Project } from './content/projects.ts';
import type { Profile } from './content/profile.ts';
import { boldHtml } from './bold.ts';

/** Projects whose file is called something else than their region. */
const regionIds: Record<string, string> = {
  'bitcoin-miner': 'miner',
  'jukebox-music-client': 'jukebox',
  'minecraft-name-index': 'name-index',
};
export const regionIdOf = (slug: string) => regionIds[slug] ?? slug;

const link = (url: string, text: string) =>
  `<a href="${url}">${boldHtml(text)}</a>`;
const day = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-CA', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

/** The log book's pages, from the same data as every other format. */
export function buildLogBook({
  profile,
  projects,
  wins,
  regions,
}: {
  profile: Profile;
  projects: { project: Project; html: string }[];
  wins: readonly HackathonWin[];
  /** Region ids of the game. */
  regions: ReadonlySet<string>;
}): LogSection[] {
  const repositories = new Map(
    profile.projects.map((p) => [p.repository.toLowerCase(), p])
  );
  return [
    {
      id: 'jobs',
      label: 'Jobs',
      entries: profile.experience.map((job) => ({
        id: job.id,
        title: job.company,
        notes: [job.title, `${job.period}, ${job.location}`],
        text: job.bullets.map(boldHtml),
        links: [],
        region: regions.has(job.id),
      })),
    },
    {
      id: 'projects',
      label: 'Projects',
      entries: projects.map(({ project, html }): LogEntry => {
        const id = regionIdOf(project.slug);
        const more = repositories.get(project.repository.toLowerCase());
        return {
          id,
          // All names in the game are lowercase, but for companies.
          title: project.title.toLowerCase(),
          notes: [`${day(project.date)}: ${project.tags.join(', ')}`],
          text: [html, ...(more?.bullets.map(boldHtml) ?? [])],
          links: [
            ...(project.website
              ? [{ label: 'Website', url: project.website }]
              : []),
            { label: 'Code', url: project.repository },
            { label: 'Project page', url: project.path },
          ],
          region: regions.has(id),
        };
      }),
    },
    {
      id: 'wins',
      label: 'Wins',
      entries: wins.map((win) => ({
        id: win.id,
        title: win.project.toLowerCase(),
        notes: [win.hackathon, `${day(win.date)}: ${win.awards.join(', ')}`],
        text: [boldHtml(win.description)],
        links: [
          { label: 'Submission', url: win.submissionUrl },
          { label: 'Code', url: win.repositoryUrl },
        ],
        region: false,
      })),
    },
    {
      id: 'about',
      label: 'About',
      entries: [
        {
          id: 'me',
          title: profile.name,
          notes: [profile.location],
          text: [
            boldHtml(profile.summary),
            `${boldHtml(profile.education.degree)}, ${boldHtml(profile.education.school)}, ${profile.education.period}, GPA ${profile.education.gpa}`,
            ...profile.skills.map(
              ({ label, items }) =>
                `<strong>${boldHtml(label)}</strong>: ${boldHtml(items.join(', '))}`
            ),
            ...profile.achievements.map((a) =>
              a.kind === 'text'
                ? boldHtml(a.text)
                : `${boldHtml(a.prefix)}${a.items.map((item) => link(item.url, item.name)).join(', ')}`
            ),
          ],
          links: [{ label: 'Résumé', url: '/resume.pdf' }],
          region: false,
        },
      ],
    },
    {
      id: 'contact',
      label: 'Contact',
      entries: [
        {
          id: 'hi',
          title: 'Say hi',
          notes: [],
          text: [
            `Email: ${link(`mailto:${profile.email}`, profile.email)}`,
            ...profile.links
              .filter(({ label }) => label === 'GitHub' || label === 'LinkedIn')
              .map(
                ({ label, url }) =>
                  `${label}: ${link(url, url.replace(/^https:\/\/(www\.)?/, ''))}`
              ),
            `Résumé: ${link('/resume.pdf', 'resume.pdf')}`,
          ],
          links: [],
          region: false,
        },
      ],
    },
  ];
}
