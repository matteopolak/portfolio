# 3D models

## What it is

Every model in the game is built by Python scripts in `models/` with Blender. There are no texture files: colour and baked shadow are stored per vertex.

## How it works

1. `models/lib.py` has the modelling helpers and materials.
2. `models/projects.py` has one function per project, `models/world.py` the plane, balloons and islands, `models/prizes.py` what is left after a pop.
3. `models/build.py` builds them, bakes ambient occlusion with Cycles, writes a GLB per model to `models/raw/` (ignored by Git) and a thumbnail per project and prize to `src/game/assets/thumbs/`. It also writes `src/game/scatter.json`, the spots where plants and rocks stand.
4. `models/pack.ts` merges, quantizes and compresses the GLBs into three files in `src/game/assets/`: `world.bin` (on screen first), `extras.bin` (the models named in `late`, which arrive a moment later) and `projects.bin`. These are committed, so the site builds without Blender.

## How to change it

Blender runs as a Python module; any environment with `bpy` and `pillow` works:

```bash
python -m venv models/.venv && models/.venv/bin/pip install bpy pillow
```

```bash
models/.venv/bin/python models/build.py jai
```

```bash
node models/pack.ts
```

`build.py` takes model names, or builds everything without any. `pack.ts` needs all the raw files, so run a full build once after a fresh clone.

- A project's function is named after its slug, with `_` for `-`.
- `M(..., slot="envA")` names a material that the game recolours (`Models.create(name, { envA: '#95bf47' })`). `pack.ts` keeps material names apart for this reason.
- Materials are shared between models once packed. Clone one before changing it in the game.
- Moving parts (fins, propeller, windmill sails, the arm's bones) are separate objects in one GLB.
- `_finish` recalculates which way faces point. Open sheets, such as the islands, can come out upside down; check the sign of their normals.
- Large flat faces need `refine` (or `longest=` in `merge`), or the baked shadow smears across them.

- A model named in `FAR` (`build.py`) also gets a `<name>_far` copy with few faces, for the distance.

## Dependencies

`bpy` and `pillow` (not in `package.json`), `@gltf-transform/*` and `meshoptimizer`.
