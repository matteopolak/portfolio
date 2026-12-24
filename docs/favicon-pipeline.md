# Favicon pipeline

## What it is

The favicon pipeline turns one authored SVG into every raster fallback used by the site. Generated icons are build artifacts and are not committed.

## How it works

`src/assets/favicon.svg` is the source of truth. `scripts/generate-favicons.ts` uses Sharp to render the 32px browser icon, the 180px Apple touch icon, the 192px and 512px icons and the maskable one for `public/manifest.webmanifest` (Android and installed apps), the 1200x630 social image, the root ICO (16, 32 and 48px) and a WebP. The drawing is 16 by 16 pixels: the robot of the home page. Its background is the path with the id `tile`, which the script takes away for the icons that must fill their square (Apple, maskable, social image). It compares bytes before writing so repeated runs do not touch unchanged files.

The raster imports and SVG pass through Vite with inlining disabled. Vite emits content-hashed URLs, so changing the source also changes the URL seen by mobile icon caches. The root `/favicon.ico` remains available for clients that request it implicitly.

Both `predev` and `prebuild` invoke `pnpm generate:favicons` before Astro starts. A fresh clone therefore does not need generated assets in Git.

## How to change it

Edit `src/assets/favicon.svg`, then restart `pnpm dev` or run `pnpm generate:favicons`. Keep it on the 16 by 16 grid and keep the `tile` path. Change output sizes in `scripts/generate-favicons.ts` and matching metadata in `src/components/Head.astro` together.

Do not add generated files under `src/generated/favicons/` or the generated `public/favicon.*` fallbacks to Git. If a new generated path is introduced, add it to `.gitignore`.

## Configuration

The generator has no environment variables. Output sizes, compression, and the list of fallback formats are constants in `scripts/generate-favicons.ts`.

## Dependencies

The pipeline depends on the `sharp` development package, Astro's existing `predev` and `prebuild` lifecycle, and Vite's `?url&no-inline` asset handling.
