/*
 * The site's two colour themes, day and night (see docs/site-design.md). Each
 * has paper and ink, a muted grey, and three accents: a fill, the text colour
 * to use on that fill (`on`) and the colour for accent-coloured text on paper
 * (`text`). Every pair is checked for WCAG AAA by tests/palette-contrast.test.ts.
 *
 * The first theme is the default: it is what the server renders, and what
 * crawlers and visitors without JavaScript see.
 */

export interface ThemeAccent {
  fill: string;
  /** Text and icons on `fill`. */
  on: string;
  /** Accent-coloured text, glyphs and focus rings on paper. */
  text: string;
  /** The accent as editor syntax colour: readable on the dark editor surfaces. */
  light: string;
}

export interface Theme {
  id: string;
  name: string;
  dark: boolean;
  paper: string;
  paperBright: string;
  ink: string;
  muted: string;
  accents: [ThemeAccent, ThemeAccent, ThemeAccent];
}

export const THEME_STORAGE_KEY = 'site-theme';

export const themes: readonly Theme[] = [
  {
    id: 'day',
    name: 'Day',
    dark: false,
    paper: '#eceff1',
    paperBright: '#ffffff',
    ink: '#15171a',
    muted: '#43484e',
    accents: [
      { fill: '#ffc20e', on: '#15171a', text: '#614700', light: '#ffc20e' },
      { fill: '#0f4c81', on: '#ffffff', text: '#0f4c81', light: '#a9c6e0' },
      { fill: '#93200f', on: '#ffffff', text: '#93200f', light: '#e8b4ad' },
    ],
  },
  {
    id: 'night',
    name: 'Night',
    dark: true,
    paper: '#15171a',
    paperBright: '#1f2226',
    ink: '#f4f4f0',
    muted: '#b9bdc3',
    accents: [
      { fill: '#ffc20e', on: '#15171a', text: '#ffc20e', light: '#ffc20e' },
      { fill: '#8ec5f4', on: '#15171a', text: '#8ec5f4', light: '#8ec5f4' },
      { fill: '#ff9b8a', on: '#15171a', text: '#ff9b8a', light: '#ff9b8a' },
    ],
  },
];

export const defaultTheme = themes[0];

export const themeById = (id: string | null | undefined) =>
  themes.find((theme) => theme.id === id);

/** The theme after `id` in the cycle (wraps; an unknown id gives the default). */
export function nextTheme(id: string | null | undefined) {
  const index = themes.findIndex((theme) => theme.id === id);
  return themes[(index + 1) % themes.length];
}

/** CSS custom properties for a theme, as [name, value] pairs. */
export function themeProperties(theme: Theme): [string, string][] {
  const properties: [string, string][] = [
    ['--paper', theme.paper],
    ['--paper-bright', theme.paperBright],
    ['--ink', theme.ink],
    ['--muted', theme.muted],
    // Black brand marks (GitHub, MAI) are inverted on dark themes.
    ['--mono-logo-filter', theme.dark ? 'invert(1)' : 'none'],
  ];
  theme.accents.forEach((accent, index) => {
    const n = index + 1;
    properties.push(
      [`--accent-${n}`, accent.fill],
      [`--accent-${n}-on`, accent.on],
      [`--accent-${n}-text`, accent.text],
      [`--accent-${n}-light`, accent.light]
    );
  });
  return properties;
}

/**
 * The stylesheet that defines every theme: `@property` registrations (so
 * switching transitions smoothly), the default theme on `:root` and the others
 * under `:root[data-site-theme='<id>']`.
 */
export function themeCss(): string {
  const registrations = themeProperties(defaultTheme)
    .filter(([name]) => name !== '--mono-logo-filter')
    .map(
      ([name, value]) =>
        `@property ${name}{syntax:'<color>';inherits:true;initial-value:${value}}`
    )
    .join('');
  const block = (selector: string, theme: Theme) =>
    `${selector}{${themeProperties(theme)
      .map(([name, value]) => `${name}:${value}`)
      .join(';')};color-scheme:${theme.dark ? 'dark' : 'light'}}`;
  const transition = themeProperties(defaultTheme)
    .filter(([name]) => name !== '--mono-logo-filter')
    .map(([name]) => `${name} 500ms ease`)
    .join(',');
  return (
    registrations +
    block(':root', defaultTheme) +
    themes
      .slice(1)
      .map((theme) => block(`:root[data-site-theme='${theme.id}']`, theme))
      .join('') +
    // Code blocks carry both Shiki palettes as variables; dark themes use the dark one.
    themes
      .filter((theme) => theme.dark)
      .map(
        (theme) =>
          `:root[data-site-theme='${theme.id}'] .astro-code,:root[data-site-theme='${theme.id}'] .astro-code span{color:var(--shiki-dark);font-style:var(--shiki-dark-font-style);font-weight:var(--shiki-dark-font-weight)}`
      )
      .join('') +
    `:root{transition:${transition}}` +
    '@media (prefers-reduced-motion:reduce){:root{transition:none}}'
  );
}
