# portfolio

My website, [matteopolak.com](https://matteopolak.com). The home page is a small pixel art platformer: you dig through a cave, and every job and project I have worked on is a room in it, with a machine to start and a game to play. There are also normal pages for [projects](https://matteopolak.com/projects), the [blog](https://matteopolak.com/blog) and [playgrounds](https://matteopolak.com/playground) for the languages I have built.

It is a static [Astro](https://astro.build) site with some Svelte. The game is plain TypeScript on a canvas, without an engine or image files; its art is drawn in code.

## Running it

You need Node 22.18 or newer and pnpm.

```sh
pnpm install
pnpm dev      # http://localhost:4321
pnpm build    # writes the site to dist/
```

Before a commit:

```sh
pnpm format   # oxfmt
pnpm lint     # oxlint
pnpm check    # types
pnpm test
```

## Where things are

- `portfolio.toml`: jobs, projects, education and skills. The site and my résumé are both made from it.
- `src/game/`: the game. [docs/game.md](docs/game.md) explains how it works and how to add a room.
- `src/content/`: blog posts and project pages.
- `resume/`: the résumé, in [Typst](https://typst.app). `pnpm resume` compiles it.
- `docs/`: notes on everything else.

## License

[MIT](LICENSE). Company names and logos belong to their owners.
