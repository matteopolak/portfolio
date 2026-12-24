# Site Design

## What it is

The website uses a light editorial Bauhaus design system shared by the portfolio, project index, blog index, and blog articles. It combines a warm paper background, geometric primary-color accents, strong typographic hierarchy, and asymmetric but readable grids.

The home page does not use this design: it is a game with its own look (see [game.md](./game.md)). Notes on homepage and résumé-section styling below describe the layout it replaced.

## How it works

`src/styles/global.css` owns the shared color tokens, locally hosted Open Sans font faces, page introductions, résumé section grid, editorial list rows, and Markdown article typography. `src/layouts/Layout.astro` provides the common page width and navigation shell.

The strip across the top of every page is `CaveStrip.svelte`: a walk through the cave of the home page, drawn by `src/game/strip.ts` (see [game.md](./game.md)). It loads when the page is idle, stops while it is out of view, and stands still for reduced motion. `transition:persist` keeps it going from page to page.

`BauhausPattern.svelte` and `src/lib/bauhaus.ts` are left for the loading screen of project demos.

The document uses its native browser scrollbar with `scrollbar-gutter: stable`, preventing layout shifts between short and long routes on platforms with classic scrollbars. Firefox and WebKit/Blink receive lightweight native scrollbar colors and sizing; mobile browsers remain free to use their normal overlay or hidden scrollbar behavior. There is no JavaScript scrollbar layer.

Internal links use Astro's client router and explicitly request `push` history entries, so browser Back and Forward navigation retain each visited page even when the router's automatic history heuristic differs between production browsers.

Astro is configured with `output: 'static'` and file-format builds, so every route is emitted as a complete HTML document and can be served without an application server. The client router progressively enhances those same links by fetching and swapping the destination document during in-site navigation; direct entry, refresh, and no-JavaScript access continue to use the prerendered page.

The oversized homepage name is optically aligned to the content edge with a `-0.09em` CSS translation derived from the stable left side-bearing of Open Sans. Because the correction scales with the responsive font size and is present in the initial stylesheet, the heading does not visibly shift after paint. The site self-hosts the Latin Open Sans variable WOFF2 from `@fontsource-variable/open-sans`; Vite emits it as a same-origin hashed asset, and `Head.astro` preloads that exact built URL. The local TTF files under `resume/fonts/` remain isolated to Typst. Do not replace the CSS correction with post-paint canvas measurement or an external font service.

`src/assets/favicon.svg` is the only authored favicon source and contains the current solid-ink M. `pnpm generate:favicons` uses Sharp to derive the PNG, ICO, Apple touch, and WebP files; `predev` and `prebuild` run it automatically before the site consumes them. Generated variants are ignored by Git and are written only when their bytes change. The SVG and generated raster imports pass through Vite, which content-hashes their deployed URLs automatically so mobile icon caches cannot retain an older design. To change the mark, edit the SVG and restart the development server or run the generator directly—there are no variant filenames or manifests to update by hand.

The article table of contents uses both ink color and bold weight for sections currently visible in the viewport. Every link keeps the same explicit line height in both states, so the stronger active treatment does not move labels vertically as the reader scrolls.

The navigation M uses a heavy clip-path silhouette containing nested, offset paper and accent fields. The clip path avoids the transient disappearance that can occur when inherited OKLCH colors animate inside an SVG luminance mask. Nesting keeps every visible junction between exactly two colors. Its paper field uses an explicit SVG fill rather than relying on the component stylesheet, preventing a transient browser style replacement from falling back to SVG's default black. It sits in an ink tile; the favicon reuses the same geometry over a rounded cream background but substitutes ink for the mark's paper field so the silhouette remains legible. Adjacent navigation links use small palette-colored selection dots and gray hover states, while the résumé download is an accent-3 action tile.

Résumé section labels align toward a continuous vertical spine in the gutter immediately to their right. Each label has a colored node on the spine; when the rail moves to the screen's right edge on phones, the node is vertically centered from the label's actual line box rather than a fixed font offset. The phone layout removes the desktop sticky offset and uses a `1.75rem` row gap, keeping the label clearly separated from its content. List markers are always filled shapes, with one consistent shape and palette color per entry.

The homepage, Blog, and Projects use a shared thick horizontal bar above the page title instead of numeric index tiles. The bar matches each route's navigation dot—red, blue, and yellow respectively—and uses the shared responsive `--page-title-gap` token. The non-home introductions use a deeper responsive top margin so their title groups share the homepage hero's lower visual starting position. Blog rows retain the shared editorial-list treatment: each entry is its own card, separated by a `0.75rem` gap (also used by the playground index). Blog entries, project cards and chart tooltips share one card treatment: opaque `--paper-bright`, a 1px `--card-border` and `--card-shadow`, with `--card-hover-*` tokens for hover (all defined on `:root` in `global.css`; SVG tooltips approximate the shadow with a `drop-shadow` filter). Projects remain full-width centered cards in a newest-first journey and lift on hover with the shared `--card-hover-*` tokens (a faint tint and deeper shadow). Compact date-and-title milestones alternate around a straight light-gray rail that touches the neighboring project cards and exists only when events separate them. Small category-colored dots carry the only category styling. Résumé section titles on the homepage mark the section rule with a solid accent bar (`.section-title::before`); avoid ring-outlined circles for markers. At the mobile breakpoint event text moves to one side of a short rail while project cards retain the full content width. Project cards put their textual AI tier and meter at the upper-right of the title row, ensuring the meaning does not depend on color. The title link stretches across the card; the footer passes pointer input through to it everywhere except the independent Website and GitHub action chips. See [project-journey.md](./project-journey.md) for the data and rendering flow. Article Markdown is styled through the global `.prose` class, while the table of contents updates its active entry and reading-progress bar with a small page script.

## How to change it

- Change colours in `src/lib/themes.ts` (see [theme-switching.md](./theme-switching.md)). Keep foreground/background pairings high contrast.
- Change shared spacing and widths in `.site-shell`, `.resume-section`, `.editorial-item`, and `.article-layout`.
- Keep `data-astro-history="push"` on links between site pages. Without it, Astro falls back to its automatic history heuristic, which may decline to add an entry when a route cannot be transitioned.
- Change the strip in `src/game/strip.ts`; its height is `STRIP` there and in the styles of `CaveStrip.svelte`.
- Article typography belongs in the global `.prose` rules; page-specific article structure belongs in `src/pages/blog/[slug].astro`. Code blocks use translucent warm paper plus restrained backdrop blur, allowing faint ambient art to remain visible without competing with syntax highlighting.

Keep interface copy in natural case. Reserve geometric color blocks for hierarchy instead of adding repeated divider rules.

### Corner radii

Every boxed UI element is rounded with the radius tokens on `:root` in `src/styles/global.css`; nothing interactive or boxed should be square. Pick by size:

| Token           | Value | Use                                                                                 |
| --------------- | ----- | ----------------------------------------------------------------------------------- |
| `--radius-xs`   | 4px   | inline code, kbd, tree rows, small icon buttons, timeline square/diamond markers    |
| `--radius-sm`   | 6px   | buttons, inputs, chips, nav links, file tabs (top corners only)                     |
| `--radius`      | 10px  | cards in lists, code blocks, tables, callouts, blockquotes, menus, editor tooltips  |
| `--radius-lg`   | 14px  | project cards, dialogs, demo panels, the code workspace frame, the playground embed |
| `--radius-pill` | 999px | badges, progress bars, scrollbar thumbs                                             |

`--radius-box`, `--radius-field` and `--radius-selector` map DaisyUI onto the same scale. CodeMirror themes (`code-editor.ts`, `editor-find-panel.ts`) use the same `var(--radius…)` strings.

Gotchas:

- A rounded container with flush children needs `overflow: hidden` or children with `border-radius: inherit` / an inner radius (`calc(var(--radius-lg) - 1px)` inside a 1px border), or square corners show through. See `.project-demo-modal__game`, `.playground-embed__stage` and `.project-demo-loading`.
- Tables can't round with `border-collapse: collapse`. `.prose table` and the Markdown preview's `.md-table` use separate borders: the frame draws the outer border and radius, cells draw only right/bottom rules.
- No thick one-sided accent borders (a 3px top rule on a dialog, a fat left bar on a callout). Callouts and blockquotes use a 1px border in their accent at 60% with an 8% tint of it behind, and a plain semibold label. Active markers on rounded elements (the open file tab, the current tree row, pressed group buttons) are straight `::before`/`::after` bars inset by the element's radius: an inset `box-shadow` follows the corner and tapers at the ends.
- Things that fill the viewport drop the radius: `:fullscreen`, the full-page playground (`.ide--page`) and the phone sheet (`max-width: 42rem`).
- Deliberately square: the Bauhaus art (`BauhausPattern`, `BauhausField`, `bauhaus.ts`), the nav M mark, page-intro/article/TOC/eyebrow colour bars, and the Lodestone game's own UI.

## Configuration

The design has no environment variables or runtime flags. Colours are theme tokens, defined per theme in `src/lib/themes.ts` and emitted into the page by `Head.astro` (see [theme-switching.md](./theme-switching.md)). `src/styles/global.css` only holds theme-independent tokens:

```css
--bauhaus-cell: 30px;
--rule: var(--ink);
--soft-rule: color-mix(in oklch, var(--ink) 22%, transparent);
```

The default theme (Ember) is a brick red, ochre and deep teal on warm paper, with the same tokens in every theme: `--paper`, `--paper-bright`, `--ink`, `--muted`, and `--accent-1..3` with `-on`, `-text` and `-light` variants. Rule: text on an accent fill uses that accent's `-on` colour; coloured text, glyphs and focus rings on paper use `-text`. The target is WCAG AAA (7:1 text, 4.5:1 large text) with AA as a hard floor; `tests/palette-contrast.test.ts` (`pnpm test:palette`) checks every pair for every theme, including the editor theme. The favicon and the generated OG image do not change with the theme. The main portfolio interface uses OKLCH consistently; standalone SVG assets and the isolated Lodestone embed shell retain their existing color values.

`prefers-reduced-motion: reduce` disables the occasional rotation of complete four-dot groups.

A generated pattern is configured directly in Astro:

```astro
<BauhausPattern columns={10} rows={8} seed="portfolio-bauhaus-v1-hero" density={0.58} />
```

Changing the seed produces another deterministic composition. Changing `density` adjusts the probability of occupied modules while retaining the deliberately sparse outer module rings.

## Dependencies

- Astro provides the static layouts, pages, and component scripts.
- The pattern generator and SVG renderer are internal modules and add no browser runtime dependency.
- Tailwind CSS and DaisyUI remain available for utility generation and baseline controls, although the visual system is primarily custom CSS.
- `@fontsource-variable/open-sans` supplies the self-hosted website WOFF2; the Open Sans files under `resume/fonts/` are used only by the PDF résumé.
- Shiki uses its `github-light` theme for blog code blocks.
- Employer, social, and country marks are local SVG assets under `public/logos/`.

## Blog headings

Markdown `h2`–`h4` have no decorative shape. Each gets a GitHub-style `#` section link appended by `src/lib/heading-anchor-plugin.ts` (a Sätteri hast plugin registered in `astro.config.ts`). It runs before Astro's own heading-id plugin, so it assigns the id itself (github-slugger rules) and Astro keeps it for the TOC. The link has no text; the `#` is CSS `content` on `.heading-anchor` in `global.css`, so TOC labels stay clean. It shows on heading hover or focus (always faintly on touch screens).
