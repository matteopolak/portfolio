# Logo assets

## What it is

Company, social, and country marks as vendored SVG files under `public/logos/`. No page shows them at the moment: the old home page did, and the game that replaced it does not.

## How it works

The Canada flag and Microsoft symbol were sourced from Wikimedia Commons. `microsoft-ai.svg` is the supplied official Microsoft AI “MAI” SVG. It has a transparent background. Shopify and Solace came from their companies' published brand/favicon assets. GitHub and LinkedIn use their standard vector marks. Ciena does not publish a separate symbol in the sources reviewed, so `ciena.svg` isolates the genuine initial `c` glyph from the red vector wordmark instead of repeating the complete company name beside the text label.

## How to change it

- Replace a file in `public/logos/` without changing its path when updating artwork in place.
- Keep files as real vector SVGs without embedded raster images, scripts, external stylesheets, or remote references.
- Prefer a standalone symbol rather than a lockup containing the company name, because the plain-text name is rendered beside it.
- Preserve official colors and proportions; control displayed dimensions in the page rather than rewriting source geometry.

## Configuration

None.

## Dependencies

The SVGs are served directly by Astro's `public/` asset handling. Corporate names and marks remain trademarks of their respective owners.
