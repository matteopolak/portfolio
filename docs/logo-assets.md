# Logo assets

## What it is

All company, social, and country marks shown beside portfolio text are vendored SVG files under `public/logos/`. The site does not make third-party image requests when rendering these marks.

## How it works

`liveries` in `src/game/items.ts` maps company names to `/logos/microsoft-ai.svg`, `/logos/shopify.svg`, `/logos/solace.svg` and `/logos/ciena.svg`, together with the balloon colours. The list, the cards and the balloons all read it. Images are decorative because the company name is beside them. The other marks in the folder (Microsoft, GitHub, LinkedIn, Canada) are not used at the moment.

The Canada flag and Microsoft symbol were sourced from Wikimedia Commons. `microsoft-ai.svg` is the supplied official Microsoft AI “MAI” SVG. It has a transparent background, and logos were drawn for light surfaces, so the site puts each on an off-white disc or chip. Shopify and Solace came from their companies' published brand/favicon assets. GitHub and LinkedIn use their standard vector marks. Ciena does not publish a separate symbol in the sources reviewed, so `ciena.svg` isolates the genuine initial `c` glyph from the red vector wordmark instead of repeating the complete company name beside the text label.

## How to change it

- Replace a file in `public/logos/` without changing its path when updating artwork in place.
- Add or rename company mappings in `src/game/items.ts` when `portfolio.toml` company labels change.
- Keep files as real vector SVGs without embedded raster images, scripts, external stylesheets, or remote references.
- Prefer a standalone symbol rather than a lockup containing the company name, because the plain-text name is rendered beside it.
- Preserve official colors and proportions; control displayed dimensions in the component rather than rewriting source geometry.

## Configuration

There are no environment variables. Asset paths are static mappings in `src/game/items.ts`.

## Dependencies

The SVGs are served directly by Astro's `public/` asset handling. Corporate names and marks remain trademarks of their respective owners.
