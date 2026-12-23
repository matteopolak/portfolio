"""Small modelling toolkit on top of Blender's Python module (`pip install bpy`).

Conventions: Blender is Z-up and models face -Y, which glTF turns into Y-up
facing +Z. Every part gets a flat colour plus a roughness/metalness class; at
export the parts are joined, Cycles bakes ambient occlusion into vertex colours
and parts sharing a class become a single draw call. There are no textures.
"""

import math
import random

import bpy  # must come first: it provides bmesh and mathutils
import bmesh
from mathutils import Euler, Matrix, Vector, noise

TAU = math.tau
parts = []


# --- materials ---------------------------------------------------------------


def srgb(hex_color):
    h = hex_color.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i : i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return out


class M:
    """A surface: colour, roughness, metalness; `slot` names a recolourable material."""

    def __init__(self, color, rough=0.6, metal=0.0, emit=0.0, glass=0.0, slot=None):
        self.color = srgb(color)
        self.hex = color
        self.rough, self.metal = rough, metal
        self.emit, self.glass, self.slot = emit, glass, slot

    @property
    def key(self):
        if self.slot:
            return self.slot
        if self.glass:
            return f"glass_{self.hex.lstrip('#')}_{self.glass}"
        if self.emit:
            return f"emit_{self.hex.lstrip('#')}_{self.emit}"
        # Quantized so near-identical surfaces share a draw call.
        rough = 0.3 if self.rough < 0.42 else 0.55 if self.rough < 0.7 else 0.85
        if self.metal:
            rough = 0.22 if self.rough < 0.3 else 0.4
        return f"pbr_{rough}_{1 if self.metal else 0}"

    def material(self):
        mat = bpy.data.materials.get(self.key)
        if mat:
            return mat
        mat = bpy.data.materials.new(self.key)
        mat.use_nodes = True
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        bsdf = nodes["Principled BSDF"]
        if self.key.startswith("pbr_"):
            _, rough, metal = self.key.split("_")
            bsdf.inputs["Roughness"].default_value = float(rough)
            bsdf.inputs["Metallic"].default_value = float(metal)
        else:
            bsdf.inputs["Roughness"].default_value = self.rough
            bsdf.inputs["Metallic"].default_value = self.metal
        if self.emit:
            bsdf.inputs["Base Color"].default_value = (*self.color, 1)
            bsdf.inputs["Emission Color"].default_value = (*self.color, 1)
            bsdf.inputs["Emission Strength"].default_value = self.emit * 0.5
        elif self.glass:
            bsdf.inputs["Base Color"].default_value = (*self.color, 1)
            bsdf.inputs["Alpha"].default_value = self.glass
            mat.surface_render_method = "BLENDED"
        else:
            attribute = nodes.new("ShaderNodeVertexColor")
            attribute.layer_name = "Col"
            links.new(attribute.outputs["Color"], bsdf.inputs["Base Color"])
        return mat


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    parts.clear()
    random.seed(7)


# --- objects -----------------------------------------------------------------


def _finish(bm, mat, at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=38, jitter=0.0):
    if isinstance(scale, (int, float)):
        scale = (scale,) * 3
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("part")
    bm.to_mesh(mesh)
    bm.free()
    if smooth:
        mesh.shade_smooth()
        mesh.set_sharp_from_angle(angle=math.radians(smooth))
    obj = bpy.data.objects.new("part", mesh)
    bpy.context.scene.collection.objects.link(obj)
    euler = Euler([math.radians(a) for a in rot])
    obj.data.transform(Matrix.LocRotScale(Vector(at), euler, Vector(scale)))
    mesh.materials.append(mat.material())
    obj["color"] = mat.color
    obj["jitter"] = jitter
    parts.append(obj)
    return obj


def move(objs, at=(0, 0, 0), rot=(0, 0, 0), scale=1.0, pivot=(0, 0, 0)):
    """Transforms finished parts as a group."""
    if isinstance(scale, (int, float)):
        scale = (scale,) * 3
    euler = Euler([math.radians(a) for a in rot])
    m = (
        Matrix.Translation(Vector(at) + Vector(pivot))
        @ Matrix.LocRotScale(Vector(), euler, Vector(scale))
        @ Matrix.Translation(-Vector(pivot))
    )
    for obj in objs if isinstance(objs, list) else [objs]:
        obj.data.transform(m)
    return objs


class group:
    """`with group() as g:` collects the parts made inside, for `move(g.parts, ...)`."""

    def __enter__(self):
        self.start = len(parts)
        self.parts = []
        return self

    def __exit__(self, *_):
        self.parts = parts[self.start :]


def modify(obj, kind, **settings):
    """Applies a modifier to a finished part."""
    mod = obj.modifiers.new(kind, kind)
    for key, value in settings.items():
        setattr(mod, key, value)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj


def roughen(obj, amount, scale=3.0, stretch=(1, 1, 1), seed=0.0):
    """Pushes vertices along their normals with smooth noise (cloth, fur, clay)."""
    for v in obj.data.vertices:
        p = Vector((v.co.x * stretch[0], v.co.y * stretch[1], v.co.z * stretch[2]))
        v.co += v.normal * noise.noise(p * scale + Vector((seed, seed, seed))) * amount
    return obj


# --- primitives --------------------------------------------------------------


def box(size, mat, at=(0, 0, 0), rot=(0, 0, 0), r=0.0, seg=2, **kw):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if r:
        bmesh.ops.bevel(
            bm, geom=bm.edges[:], offset=min(r, min(size) * 0.49), segments=seg,
            profile=0.5, affect="EDGES", clamp_overlap=True,
        )
    return _finish(bm, mat, at, rot, **kw)


def lathe(profile, mat, seg=32, at=(0, 0, 0), rot=(0, 0, 0), arc=360, **kw):
    """Revolves [(radius, z), ...] around Z."""
    bm = bmesh.new()
    full = arc >= 360
    count = seg if full else seg + 1
    rings = []
    for radius, z in profile:
        if radius < 1e-5:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([
                bm.verts.new((
                    radius * math.cos(math.radians(arc) * i / seg),
                    radius * math.sin(math.radians(arc) * i / seg), z,
                ))
                for i in range(count)
            ])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % count
            quad = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            unique = list(dict.fromkeys(quad))
            if len(unique) >= 3:
                try:
                    bm.faces.new(unique)
                except ValueError:
                    pass
    return _finish(bm, mat, at, rot, **kw)


def cyl(r, h, mat, at=(0, 0, 0), rot=(0, 0, 0), r2=None, bev=0.0, seg=28, bseg=2, **kw):
    """A cylinder or cone centred on `at`, with rounded rims."""
    r2 = r if r2 is None else r2
    b = min(bev, h * 0.49, max(r, r2) * 0.9)
    profile = [(0, -h / 2)]
    if b:
        for i in range(bseg + 1):
            a = math.pi / 2 * i / bseg
            profile.append((r - b + b * math.sin(a), -h / 2 + b - b * math.cos(a)))
        for i in range(bseg + 1):
            a = math.pi / 2 * i / bseg
            profile.append((max(r2 - b + b * math.cos(a), 0), h / 2 - b + b * math.sin(a)))
    else:
        profile += [(r, -h / 2), (r2, h / 2)]
    profile.append((0, h / 2))
    return lathe(profile, mat, seg, at, rot, **kw)


def ball(r, mat, at=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), seg=20, rings=None, **kw):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings or max(seg // 2, 4), radius=r)
    return _finish(bm, mat, at, rot, scale, smooth=180, **kw)


def torus(R, r, mat, at=(0, 0, 0), rot=(0, 0, 0), seg=32, rseg=8, arc=360, **kw):
    points = [
        (R * math.cos(math.radians(arc) * i / seg), R * math.sin(math.radians(arc) * i / seg), 0)
        for i in range(seg if arc >= 360 else seg + 1)
    ]
    return tube(points, r, mat, at=at, rot=rot, seg=rseg, cyclic=arc >= 360, res=0, **kw)


def catmull(points, res, cyclic=False):
    pts = [Vector(p) for p in points]
    if res <= 1:
        return pts
    out, n = [], len(pts)
    for i in range(n if cyclic else n - 1):
        def at(k):
            return pts[k % n] if cyclic else pts[min(max(k, 0), n - 1)]
        p0, p1, p2, p3 = at(i - 1), at(i), at(i + 1), at(i + 2)
        for s in range(res):
            t = s / res
            out.append(0.5 * (
                2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3
            ))
    if not cyclic:
        out.append(pts[-1])
    return out


def tube(points, r, mat, seg=8, cyclic=False, res=4, flat=1.0, at=(0, 0, 0), rot=(0, 0, 0), **kw):
    """Sweeps a circle along a smoothed path. `r` may be a number or f(t)."""
    path = catmull(points, res, cyclic)
    n = len(path)
    bm = bmesh.new()
    rings = []
    normal = None
    for i, p in enumerate(path):
        ahead = path[(i + 1) % n] if cyclic or i < n - 1 else p
        behind = path[i - 1] if cyclic or i > 0 else p
        tangent = (ahead - behind).normalized()
        if normal is None:
            helper = Vector((0, 0, 1)) if abs(tangent.z) < 0.9 else Vector((1, 0, 0))
            normal = tangent.cross(helper).normalized()
        normal = (normal - tangent * normal.dot(tangent)).normalized()
        binormal = tangent.cross(normal)
        radius = r(i / max(n - 1, 1)) if callable(r) else r
        rings.append([
            bm.verts.new(
                p + normal * math.cos(TAU * k / seg) * radius
                + binormal * math.sin(TAU * k / seg) * radius * flat
            )
            for k in range(seg)
        ])
    pairs = list(zip(rings, rings[1:]))
    if cyclic:
        pairs.append((rings[-1], rings[0]))
    for a, b in pairs:
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    if not cyclic:
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
    kw.setdefault("smooth", 60)
    return _finish(bm, mat, at, rot, **kw)


def loft(rings, mat, cap=True, **kw):
    """Skins a list of same-length vertex loops."""
    bm = bmesh.new()
    loops = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(loops[0])
    for a, b in zip(loops, loops[1:]):
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    if cap:
        bm.faces.new(loops[0][::-1])
        bm.faces.new(loops[-1])
    kw.setdefault("smooth", 50)
    return _finish(bm, mat, **kw)


def ellipse(rx, ry, z, seg=24, power=2.0, cx=0.0, cy=0.0):
    """A (super)ellipse loop for `loft`; higher `power` is boxier."""
    out = []
    for i in range(seg):
        c, s = math.cos(TAU * i / seg), math.sin(TAU * i / seg)
        e = 2 / power
        out.append((
            cx + rx * math.copysign(abs(c) ** e, c), cy + ry * math.copysign(abs(s) ** e, s), z,
        ))
    return out


def slab(outline, depth, mat, bev=0.0, seg=2, **kw):
    """Extrudes a 2D outline (in XY) by `depth` along Z, centred, with rounded rims."""
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x, y, -depth / 2)) for x, y in outline])
    top = bmesh.ops.extrude_face_region(bm, geom=[face])
    verts = [v for v in top["geom"] if isinstance(v, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0, 0, depth), verts=verts)
    if bev:
        rims = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6]
        bmesh.ops.bevel(bm, geom=rims, offset=bev, segments=seg, profile=0.5, affect="EDGES")
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    return _finish(bm, mat, **kw)


def round_rect(w, h, r, seg=4):
    out = []
    for cx, cy, start in (
        (w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90),
        (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270),
    ):
        for i in range(seg + 1):
            a = math.radians(start + 90 * i / seg)
            out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return out


def text(string, size, depth, mat, at=(0, 0, 0), rot=(90, 0, 0), bev=0.0, res=3, **kw):
    curve = bpy.data.curves.new("text", "FONT")
    curve.body = string
    curve.size = size
    curve.extrude = depth / 2
    curve.bevel_depth = bev
    curve.resolution_u = res
    curve.align_x, curve.align_y = "CENTER", "CENTER"
    holder = bpy.data.objects.new("text", curve)
    bpy.context.scene.collection.objects.link(holder)
    bpy.context.view_layer.update()
    mesh = bpy.data.meshes.new_from_object(holder.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bpy.data.objects.remove(holder)
    return _finish(bm, mat, at, rot, **kw)


def blend(blobs, mat, voxel=0.05, faces=3000, smooth_steps=6, **kw):
    """Fuses overlapping parts into one organic skin (voxel remesh, relax, decimate)."""
    bpy.ops.object.select_all(action="DESELECT")
    for blob in blobs:
        parts.remove(blob)
        blob.select_set(True)
    bpy.context.view_layer.objects.active = blobs[0]
    if len(blobs) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    modify(obj, "REMESH", mode="VOXEL", voxel_size=voxel)
    modify(obj, "SMOOTH", iterations=smooth_steps, factor=0.6)
    count = len(obj.data.polygons) * 2
    if count > faces:
        modify(obj, "DECIMATE", ratio=faces / count)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bpy.data.objects.remove(obj)
    kw.setdefault("smooth", 180)
    return _finish(bm, mat, **kw)


# --- export ------------------------------------------------------------------


def _paint(obj, ao_strength):
    """Multiplies the baked occlusion with each part's colour into `Col`."""
    mesh = obj.data
    ao = mesh.color_attributes["AO"].data
    base = mesh.color_attributes["Base"].data
    col = mesh.color_attributes.new("Col", "FLOAT_COLOR", "POINT").data
    raw = [min(d.color[0], 1.0) for d in ao]
    # Average with neighbours, then round: sampling noise is invisible on screen
    # but would make up most of the file.
    total, count = raw[:], [1] * len(raw)
    for edge in mesh.edges:
        a, b = edge.vertices
        total[a] += raw[b]
        total[b] += raw[a]
        count[a] += 1
        count[b] += 1
    for i in range(len(mesh.vertices)):
        level = round((raw[i] + total[i] / count[i]) / 2 * 14) / 14
        k = 1 - ao_strength * (1 - level)
        c = base[i].color
        # Occluded areas keep some saturation instead of going grey.
        col[i].color = (c[0] * k, c[1] * k ** 1.12, c[2] * k ** 1.18, 1)
    mesh.color_attributes.remove(mesh.color_attributes["AO"])
    mesh.color_attributes.remove(mesh.color_attributes["Base"])
    mesh.color_attributes.active_color = mesh.color_attributes["Col"]


def refine(obj, longest):
    """Splits edges longer than `longest`, so vertex colours can vary across big faces."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for _ in range(6):
        edges = [e for e in bm.edges if e.calc_length() > longest]
        if not edges:
            break
        bmesh.ops.subdivide_edges(bm, edges=edges, cuts=1, use_grid_fill=True)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def keep_largest(obj):
    """Drops loose specks left over from a remesh."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    seen, best = set(), []
    for start in bm.verts:
        if start in seen:
            continue
        stack, island = [start], []
        seen.add(start)
        while stack:
            v = stack.pop()
            island.append(v)
            for e in v.link_edges:
                o = e.other_vert(v)
                if o not in seen:
                    seen.add(o)
                    stack.append(o)
        if len(island) > len(best):
            best = island
    keep = set(best)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in keep], context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def merge(name, fit=1.0, ao=0.85, ground=False, samples=24, distance=None, longest=None):
    """Joins all parts into one object, centred and scaled to radius `fit`."""
    if longest:
        for obj in parts:
            refine(obj, longest)
    rng = random.Random(3)
    for obj in parts:
        mesh = obj.data
        attribute = mesh.color_attributes.new("Base", "FLOAT_COLOR", "POINT")
        k = 1 + (rng.random() - 0.5) * obj["jitter"]
        c = [x * k for x in obj["color"]]
        given = mesh.color_attributes.get("Paint")
        for i, d in enumerate(attribute.data):
            d.color = given.data[i].color if given else (*c, 1)
        if given:
            mesh.color_attributes.remove(mesh.color_attributes["Paint"])
    bpy.ops.object.select_all(action="DESELECT")
    for obj in parts:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = obj.data.name = name
    parts.clear()

    if fit:
        co = [v.co for v in obj.data.vertices]
        lo = Vector([min(c[i] for c in co) for i in range(3)])
        hi = Vector([max(c[i] for c in co) for i in range(3)])
        centre = (lo + hi) / 2
        radius = max((c - centre).length for c in co)
        if ground:
            centre.z = lo.z
        obj.data.transform(Matrix.Scale(fit / radius, 4) @ Matrix.Translation(-centre))

    if ao:
        scene = bpy.context.scene
        scene.render.engine = "CYCLES"
        scene.cycles.samples = samples
        if not scene.world:
            scene.world = bpy.data.worlds.new("world")
        scene.world.light_settings.distance = distance or (fit or 1) * 0.7
        attribute = obj.data.color_attributes.new("AO", "FLOAT_COLOR", "POINT")
        obj.data.color_attributes.active_color = attribute
        scene.render.bake.target = "VERTEX_COLORS"
        # Models of one file are built on the same spot: only this one casts shade.
        others = [other for other in scene.objects if other is not obj and not other.hide_render]
        for other in others:
            other.hide_render = True
        bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
        for other in others:
            other.hide_render = False
        _paint(obj, ao)
    else:
        attribute = obj.data.color_attributes.new("AO", "FLOAT_COLOR", "POINT")
        for d in attribute.data:
            d.color = (1, 1, 1, 1)
        _paint(obj, 0)
    return obj


def far(obj, keep, smallest=0.0):
    """A light copy named `<name>_far` for the distance: `keep` of the faces,
    without loose parts shorter than `smallest`."""
    copy = obj.copy()
    copy.data = obj.data.copy()
    bpy.context.scene.collection.objects.link(copy)
    copy.name = copy.data.name = f"{obj.name}_far"
    if smallest:
        bm = bmesh.new()
        bm.from_mesh(copy.data)
        seen, doomed = set(), []
        for start in bm.verts:
            if start in seen:
                continue
            stack, island = [start], []
            seen.add(start)
            while stack:
                v = stack.pop()
                island.append(v)
                for e in v.link_edges:
                    o = e.other_vert(v)
                    if o not in seen:
                        seen.add(o)
                        stack.append(o)
            spans = [max(v.co[i] for v in island) - min(v.co[i] for v in island) for i in range(3)]
            if max(spans) < smallest:
                doomed += island
        bmesh.ops.delete(bm, geom=doomed, context="VERTS")
        bm.to_mesh(copy.data)
        bm.free()
    modifier = copy.modifiers.new("far", "DECIMATE")
    modifier.ratio = keep
    bpy.ops.object.select_all(action="DESELECT")
    copy.select_set(True)
    bpy.context.view_layer.objects.active = copy
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    return copy


def export(objs, path):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format="GLB", use_selection=True, export_yup=True,
        export_texcoords=False, export_animations=False, export_skins=False,
        export_morph=False, export_vertex_color="NAME",
        export_vertex_color_name="Col", export_all_vertex_colors=False,
    )


def render_thumbnail(obj, path, size=320, samples=40):
    """A studio shot with a transparent background."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = 0.35
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.quality = 82
    scene.world.use_nodes = True
    background = scene.world.node_tree.nodes.get("Background") or scene.world.node_tree.nodes.new("ShaderNodeBackground")
    background.inputs[0].default_value = (0.62, 0.78, 1.0, 1)
    background.inputs[1].default_value = 0.75

    def light(at, energy, area, color):
        data = bpy.data.lights.new("light", "AREA")
        data.energy, data.size, data.color = energy, area, color
        holder = bpy.data.objects.new("light", data)
        holder.location = at
        holder.rotation_euler = (-Vector(at)).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(holder)

    light((3.2, -3.4, 4.2), 420, 1.6, (1, 0.93, 0.82))
    light((-4, -2.2, 1.6), 110, 3, (0.75, 0.87, 1))
    light((-1.5, 4, 3), 240, 1.5, (1, 0.96, 0.9))
    data = bpy.data.cameras.new("camera")
    data.lens = 80
    camera = bpy.data.objects.new("camera", data)
    camera.location = Vector((1.35, -4.6, 1.55))
    camera.rotation_euler = (-camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(camera)
    scene.camera = camera
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
