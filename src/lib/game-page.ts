import { getCollection } from 'astro:content';
import { hackathonWins } from '../data/hackathon-wins';
import { strata } from '../game/world/generate';
import config from './config';
import { getProfile, getProjects } from './content';
import { buildLogBook } from './log-book';

/** What the game needs to know about the portfolio, on whatever page it is. */
export async function gameProps() {
  const rendered = new Map(
    (await getCollection('projects')).map((entry) => [
      entry.id,
      entry.rendered?.html ?? '',
    ])
  );
  return {
    name: config.name,
    regions: strata.flat().length,
    links: [
      {
        icon: 'github' as const,
        label: 'GitHub',
        href: `https://github.com/${config.github}`,
      },
      {
        icon: 'linkedin' as const,
        label: 'LinkedIn',
        href: `https://www.linkedin.com/in/${config.linkedin}`,
      },
      {
        icon: 'email' as const,
        label: 'Email',
        href: `mailto:${config.email}`,
      },
    ],
    sections: buildLogBook({
      profile: getProfile(),
      projects: (await getProjects()).map((project) => ({
        project,
        html: (rendered.get(project.slug) ?? '')
          .replaceAll(/<\/?p>/g, '')
          .trim(),
      })),
      wins: hackathonWins,
      regions: new Set(strata.flat()),
    }),
  };
}
