# Site design

## What it is

The home page is a small 3D flying game with a strip of icons beside it (see [game.md](./game.md)). The other pages borrow the look of airport signs: black bars, signal yellow, white cards on a pale grey, and one typeface, B612, which was drawn for aircraft cockpit displays.

## How it works

- `src/styles/home.css` lays out the home page. Without JavaScript it is an ordinary document: the list, then every card. `html.js` turns it into a strip of icons with the game beside it. Below 60rem the strip lies along the bottom and the list slides up.
- `src/styles/global.css` holds the shared tokens, B612 font faces, page headings, list rows and article typography (`.prose`).
- `src/layouts/Layout.astro` is the shell of every page except home: the black bar (`Nav.astro`) above a centred column.
- `src/lib/themes.ts` defines two themes, `day` and `night`. The home page follows the visitor's time of day until they choose one with the button in the strip, which sets both the page colours and the hour in the game. Every colour pair is checked for WCAG AAA by `tests/palette-contrast.test.ts`.
- The strip, the list and the nav keep their colours in both themes, so they use literal hex values: `#15171a`, `#ffc20e`, `#f4f4f0`.

Internal links use Astro's client router with `data-astro-history="push"`. Links to and from the home page use `data-astro-reload`: the game is started and thrown away with its document.

## How to change it

- Colours: `src/lib/themes.ts`. Text on an accent fill uses that accent's `-on` colour; coloured text on paper uses `-text`.
- Article typography belongs in the global `.prose` rules; page-specific structure in `src/pages/blog/[slug].astro`.
- Yellow means "where you are" or "the main thing to press". Do not use it as decoration.
- Corners use the tokens `--radius-xs`, `--radius-sm`, `--radius`, `--radius-lg` and `--radius-pill` in `global.css`. DaisyUI and the CodeMirror themes map onto them. A rounded container with flush children needs `overflow: hidden` or an inner radius. Anything that fills the viewport has none.
- Tables cannot round with `border-collapse: collapse`; `.prose table` draws separate borders.

## Configuration

None at runtime. Theme variables are emitted into the page by `Head.astro`.

## Dependencies

`@fontsource/b612`, Tailwind CSS v4 and DaisyUI v5.
