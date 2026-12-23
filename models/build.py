"""Builds the game's models. See docs/3d-models.md.

    python models/build.py                 # everything
    python models/build.py owl jai plane   # just these
"""

import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent
RAW = ROOT / "raw"
THUMBS = ROOT.parent / "src" / "game" / "assets" / "thumbs"


# Share of faces kept in the copy drawn from far away, and the size in metres
# below which loose parts are left out of it.
FAR = {
    "trees": (0.16, 0),
    "houses": (0.12, 0.5),
    "windmill": (0.12, 0.6),
    "campus": (0.12, 0.7),
    "lighthouse": (0.12, 0.6),
    "airfield": (0.1, 0.6),
    "pier": (0.1, 0.6),
}


def build_one(slug):
    sys.path.insert(0, str(ROOT))
    import lib
    import projects

    name = slug.replace("-", "_")
    recipe = getattr(projects, name, None)
    lib.reset()
    if recipe in projects.ALL:
        recipe()
        obj = lib.merge(slug)
        print(f"BUILT {slug}: {len(obj.data.vertices)} verts, {len(obj.data.materials)} materials")
        lib.export([obj], RAW / "projects" / f"{slug}.glb")
        lib.render_thumbnail(obj, THUMBS / f"{slug}.webp")
        return
    import prizes
    import world

    objs = (getattr(prizes, name, None) or getattr(world, name))()
    if slug in FAR:
        keep, smallest = FAR[slug]
        objs = [*objs, *(lib.far(obj, keep, smallest) for obj in objs)]
    for obj in objs:
        print(f"BUILT {slug}/{obj.name}: {len(obj.data.vertices)} verts, {len(obj.data.materials)} materials")
    lib.export(objs, RAW / "world" / f"{slug}.glb")
    # Prizes stand in the list as pictures; anything else only on request.
    preview = os.environ.get("PREVIEW") or (hasattr(prizes, name) and THUMBS)
    if preview:
        from mathutils import Matrix, Vector

        for obj in objs:
            for other in objs:
                other.hide_render = other is not obj
            co = [v.co.copy() for v in obj.data.vertices]
            lo, hi = (Vector([f(c[i] for c in co) for i in range(3)]) for f in (min, max))
            obj.data.transform(Matrix.Scale(2 / (hi - lo).length, 4) @ Matrix.Translation(-(lo + hi) / 2))
            lib.render_thumbnail(obj, f"{preview}/{obj.name}.webp", samples=16)


def main(wanted):
    sys.path.insert(0, str(ROOT))
    if len(wanted) == 1 and wanted[0].startswith("--one="):
        build_one(wanted[0][6:])
        return
    import prizes
    import projects
    import world

    everything = [f.__name__.replace("_", "-") for f in projects.ALL + prizes.ALL + world.ALL]
    (RAW / "projects").mkdir(parents=True, exist_ok=True)
    (RAW / "world").mkdir(parents=True, exist_ok=True)
    THUMBS.mkdir(parents=True, exist_ok=True)

    def run(slug):
        # One Blender per model: a crash or leak stays contained.
        result = subprocess.run([sys.executable, __file__, f"--one={slug}"], capture_output=True, text=True)
        lines = [line for line in result.stdout.splitlines() if line.startswith("BUILT")]
        print("\n".join(lines) or f"FAILED {slug}\n{result.stderr[-1800:]}", flush=True)
        return bool(lines) and result.returncode == 0

    with ThreadPoolExecutor(4) as pool:
        ok = list(pool.map(run, wanted or everything))
    sys.exit(0 if all(ok) else 1)


if __name__ == "__main__":
    main(sys.argv[1:])
