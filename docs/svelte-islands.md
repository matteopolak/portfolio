# Svelte islands

## What it is

Stateful UI is written as Svelte 5 (runes) components mounted as Astro islands through `@astrojs/svelte`. Static content stays in `.astro`. The site is still a static Astro build (not SvelteKit): it relies on content collections, build-time Shiki, `build.format: 'file'`, `trailingSlash: 'never'` and `ClientRouter`.

## How it works

Components live in `src/components/svelte/`; `svelte.config.js` uses `vitePreprocess`. Everything is server-rendered into the static HTML (no `client:only` for content), then hydrated:

| Component                                         | Directive                                             | Why                                                                                                                                      |
| ------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `DigGame` with `LogBook` (home page)              | `client:load`                                         | The page is the game; the log book's text is SSR'd (see [game.md](./game.md)). On other pages `src/game/anywhere.ts` mounts it on demand |
| `CaveStrip` (top of every page but the home page) | `client:idle`                                         | Decorative canvas; its code loads on idle, and the space is reserved                                                                     |
| `PetWalk`, `Camp`, `RoomWindow`, `Lettering`      | `client:visible`                                      | Decorative canvases (see [site-design.md](./site-design.md)); names stay in the HTML as text                                             |
| `BlogToc`                                         | `client:idle`                                         | List is SSR'd; only scroll tracking needs JS                                                                                             |
| `ProjectDemoLoading`                              | `client:visible`, `client:load` on the Lodestone page | The drill; the text beside it is SSR'd                                                                                                   |
| `CodeWorkspace` on `/playground/<id>`             | `client:load`                                         | The page is the editor                                                                                                                   |
| `CodeWorkspace` in `CodeDemoModal`                | `client:idle`                                         | Hydrated before the dialog opens (`client:visible` never fires for a closed dialog)                                                      |

Islands remount on `ClientRouter` navigations, so converted code does not use `astro:page-load`.

## How to change it

- **Workers stay in TS.** `new Worker(new URL('./worker.ts', import.meta.url))` and `?worker` imports live in `.ts` files (`jai/workspace-ui.ts`, `quasi-playground.ts`, `baerscript-playground.ts`), never in `.svelte`.
- **Logic covered by `node --test` stays `.ts`** (tests cannot import `.svelte` or `.svelte.ts`). That is why `workspace-chrome.ts` is a plain interface + registry.
- **Do not move server-rendered nodes before hydration.** The dock layout (`code-workspace-layout.ts`) re-parents nodes of `CodeWorkspace.svelte`; runtimes therefore call `whenWorkspaceMounted(panel)` before `initializeWorkspaceLayout`.
- `.svelte` files are checked by `svelte-check` (part of `pnpm check`) and `oxlint` (rune globals in `oxlint.config.ts`); `oxfmt` formats them (`svelte: true` in `oxfmt.config.ts`).
- Svelte prunes selectors that match no element in the template, so attributes set only by imperative code (`[aria-pressed]`, `[data-state]`) are wrapped in `:global(...)` in `CodeWorkspace.svelte`.
- Not converted: the Jai workspace UI (`jai/workspace-ui.ts`, file tree, tabs, render pane) and demo modals (`project-actions.ts`) remain imperative; their DOM is moved around by the layout engine, which does not mix with Svelte-managed nodes.

## Configuration

- `COOP: same-origin` and `COEP: require-corp` in `astro.config.ts` (dev and preview) and `public/_headers` must stay: Lodestone and Jai need `crossOriginIsolated`. Do not add cross-origin assets.
- Runtime asset paths stay root-absolute (`/jai/<sha>/...`, `/quasi/...`, `/baerscript/...`, `/lodestone/...`).
- Package versions are pinned and must be at least 14 days old; `minimumReleaseAge: 20160` in `pnpm-workspace.yaml` enforces it for transitive dependencies (pnpm >= 10.16).

## Dependencies

`svelte`, `@astrojs/svelte`, `svelte-check` (dev).

## Dev server: pre-bundled dependencies

`astro.config.ts` lists every browser-side npm dependency in `vite.optimizeDeps.include`, including ones only reached through dynamic imports (the playground embed, Markdown preview, Vim mode, xterm, the chart `d3-*` modules). If Vite discovers one mid-session it re-optimizes and answers modules already loaded with `504 Outdated Optimize Dep`: islands stop hydrating (charts lose hover) and embeds fail to start until a hard reload. When you add a client-side dependency, add it to that list. Dev only; production builds are unaffected.

## Client CSS is injected in production builds

`svelte.config.js` compiles client-side Svelte components with `css: 'injected'` for `astro build` (dev keeps external CSS for HMR). Pages still link each island's CSS from Astro's server build, so the first paint is styled; the client copy is injected on hydration and is identical.

Why: Astro deletes client-build CSS files that its server build already covers, but a lazily imported island (the blog Playground embed, `lib/playground-embed.ts`) still preloaded those client CSS names. They 404'd, Vite's preload rejected, and the embed showed "Couldn't start". With injected CSS the client build emits no CSS files, so nothing can go missing. If you revert this, check that no `dist/_astro/*.js` references a `.css` file that isn't in `dist/_astro`.

The client copy is not processed any further, so a relative `url(...)` in a component's `<style>` works in development and is broken in a build. Import the picture with `?url` and hand it over as a custom property (`--pic-book` in `LogBook.svelte`). `pnpm check:seo` looks for this.
