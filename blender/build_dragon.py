"""Дракон Игнис: high-poly → low-poly → запекание → скелет → анимации → GLB.

Всё процедурно, без внешних ассетов. Запуск из корня проекта:
  blender --background --factory-startup --python blender/build_dragon.py -- --stage model
  blender --background --factory-startup --python blender/build_dragon.py -- --stage full

stage model — только геометрия и превью (быстро), full — плюс запекание, риг, анимации, экспорт.
Оси Blender: X вправо, Y назад, Z вверх; дракон смотрит в −Y (после экспорта в glTF это +Z, к камере three.js).
"""

import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# На сайте сейчас дракон из Tripo (prepare_tripo.py); процедурный экспортируется рядом со своим .blend.
OUT_GLB = os.path.join(ROOT, "blender", "dragon_procedural.glb")
OUT_BLEND = os.path.join(ROOT, "blender", "dragon.blend")
TEX_DIR = os.path.join(ROOT, "blender", "textures")
PREVIEW_DIR = os.environ.get("DRAGON_PREVIEW_DIR", os.path.join(ROOT, "blender", "preview"))
TEX_SIZE = 2048

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
STAGE = argv[argv.index("--stage") + 1] if "--stage" in argv else "full"

# ---------------------------------------------------------------------------
# Скелетный граф тела: точка → (позиция, радиус). ".L" автоматически зеркалится в ".R".
# Skin-модификатор «обтягивает» рёбра графа объёмом, Subdivision сглаживает.
# ---------------------------------------------------------------------------
POINTS = {
    "nose": ((0, -1.58, 2.42), 0.09),
    "snout": ((0, -1.35, 2.48), 0.14),
    "brow": ((0, -1.06, 2.58), 0.21),
    "skull": ((0, -0.80, 2.56), 0.22),
    "neck3": ((0, -0.72, 2.32), 0.17),
    "neck2": ((0, -0.70, 2.02), 0.21),
    "neck1": ((0, -0.62, 1.68), 0.28),
    "chest": ((0, -0.45, 1.30), 0.44),
    "belly": ((0, -0.05, 1.05), 0.50),
    "hips": ((0, 0.40, 0.85), 0.45),
    "tail1": ((0, 0.85, 0.58), 0.32),
    "tail2": ((0, 1.30, 0.34), 0.22),
    "tail3": ((0.10, 1.85, 0.20), 0.14),
    "tail4": ((0.50, 2.40, 0.14), 0.08),
    "tail5": ((0.95, 2.80, 0.10), 0.035),
    # Передние лапы
    "fshoulder.L": ((0.30, -0.45, 1.05), 0.17),
    "felbow.L": ((0.42, -0.55, 0.64), 0.12),
    "fwrist.L": ((0.42, -0.74, 0.20), 0.09),
    "fpaw.L": ((0.42, -0.92, 0.08), 0.08),
    # Задние лапы (дракон сидит)
    "hhip.L": ((0.38, 0.35, 0.75), 0.26),
    "hknee.L": ((0.56, -0.05, 0.45), 0.18),
    "hankle.L": ((0.56, 0.35, 0.16), 0.10),
    "hpaw.L": ((0.56, 0.10, 0.07), 0.09),
    # Крыло: «рука» и пальцы, между которыми натянута перепонка
    "wroot.L": ((0.25, -0.25, 1.52), 0.10),
    "welbow.L": ((1.00, 0.00, 2.20), 0.07),
    "wwrist.L": ((1.90, -0.15, 2.80), 0.05),
    "finger1.L": ((3.10, 0.20, 3.00), 0.018),
    "finger2.L": ((3.00, 0.80, 2.10), 0.018),
    "finger3.L": ((2.30, 1.20, 1.30), 0.018),
    "thumb.L": ((2.05, -0.35, 2.95), 0.02),
}

EDGES = [
    ("nose", "snout"), ("snout", "brow"), ("brow", "skull"), ("skull", "neck3"),
    ("neck3", "neck2"), ("neck2", "neck1"), ("neck1", "chest"), ("chest", "belly"),
    ("belly", "hips"), ("hips", "tail1"), ("tail1", "tail2"), ("tail2", "tail3"),
    ("tail3", "tail4"), ("tail4", "tail5"),
    ("chest", "fshoulder.L"), ("fshoulder.L", "felbow.L"), ("felbow.L", "fwrist.L"), ("fwrist.L", "fpaw.L"),
    ("hips", "hhip.L"), ("hhip.L", "hknee.L"), ("hknee.L", "hankle.L"), ("hankle.L", "hpaw.L"),
    ("chest", "wroot.L"), ("wroot.L", "welbow.L"), ("welbow.L", "wwrist.L"),
    ("wwrist.L", "finger1.L"), ("wwrist.L", "finger2.L"), ("wwrist.L", "finger3.L"), ("wwrist.L", "thumb.L"),
]

# Нижняя челюсть — отдельный кусок, чтобы при открытии пасти появлялся настоящий зазор.
JAW_POINTS = {"jawbase": ((0, -0.86, 2.40), 0.13), "jawmid": ((0, -1.18, 2.30), 0.10), "jawtip": ((0, -1.50, 2.28), 0.065)}
JAW_EDGES = [("jawbase", "jawmid"), ("jawmid", "jawtip")]

HORN_POINTS = {
    "hbase.L": ((0.10, -0.80, 2.60), 0.07),
    "hmid.L": ((0.21, -0.52, 2.92), 0.036),
    "htip.L": ((0.26, -0.24, 3.06), 0.006),
}
HORN_EDGES = [("hbase.L", "hmid.L"), ("hmid.L", "htip.L")]

# Перепонка: веер треугольников от запястья — пальцы становятся рёбрами перепонки.
# s1..s3 — «фестоны» задней кромки, втянутые к запястью; flank — где перепонка крепится к боку.
MEMBRANE_EXTRA = {"s1.L": (2.55, 0.70, 2.45), "s2.L": (2.25, 1.10, 1.70), "s3.L": (1.45, 1.00, 1.15), "flank.L": (0.35, 0.55, 1.10)}
MEMBRANE_FAN = [
    ("finger1.L", "s1.L"), ("s1.L", "finger2.L"), ("finger2.L", "s2.L"), ("s2.L", "finger3.L"),
    ("finger3.L", "s3.L"), ("s3.L", "flank.L"), ("flank.L", "wroot.L"), ("wroot.L", "welbow.L"),
]

# Кости: имя → (голова, хвост, родитель). Точки берутся из графа.
BONES = [
    ("Root", (0, 0.40, 0.0), (0, 0.90, 0.0), None),
    ("Hips", "hips", "belly", "Root"),
    ("Spine", "belly", "chest", "Hips"),
    ("Chest", "chest", "neck1", "Spine"),
    ("Neck1", "neck1", "neck2", "Chest"),
    ("Neck2", "neck2", "neck3", "Neck1"),
    ("Neck3", "neck3", "skull", "Neck2"),
    ("Head", "skull", "nose", "Neck3"),
    ("Jaw", "jawbase", "jawtip", "Head"),
    ("Tail1", "hips", "tail1", "Hips"),
    ("Tail2", "tail1", "tail2", "Tail1"),
    ("Tail3", "tail2", "tail3", "Tail2"),
    ("Tail4", "tail3", "tail4", "Tail3"),
    ("Tail5", "tail4", "tail5", "Tail4"),
    ("UpperArm.L", "fshoulder.L", "felbow.L", "Chest"),
    ("Forearm.L", "felbow.L", "fwrist.L", "UpperArm.L"),
    ("Hand.L", "fwrist.L", "fpaw.L", "Forearm.L"),
    ("Thigh.L", "hhip.L", "hknee.L", "Hips"),
    ("Shin.L", "hknee.L", "hankle.L", "Thigh.L"),
    ("Foot.L", "hankle.L", "hpaw.L", "Shin.L"),
    ("WingArm.L", "wroot.L", "welbow.L", "Chest"),
    ("WingFore.L", "welbow.L", "wwrist.L", "WingArm.L"),
    ("Finger1.L", "wwrist.L", "finger1.L", "WingFore.L"),
    ("Finger2.L", "wwrist.L", "finger2.L", "WingFore.L"),
    ("Finger3.L", "wwrist.L", "finger3.L", "WingFore.L"),
]

# Цвета (линейные значения задаются через hex → sRGB в материалах).
COLORS = {
    "back": "#5a0e09",
    "scale": "#8e1d14",
    "belly": "#c8913a",
    "bone": "#e8dcc0",
    "bone_dark": "#6f5d45",
    "membrane": "#4a0c0a",
    "membrane_vein": "#82221a",
    "eye": "#ffb000",
}


# ---------------------------------------------------------------------------
# Утилиты
# ---------------------------------------------------------------------------
def mirror_name(name):
    return name[:-2] + ".R" if name.endswith(".L") else name


def mirrored(points):
    """Добавляет к словарю точек зеркальные копии ".L" → ".R" (x → −x)."""
    out = dict(points)
    for name, value in points.items():
        if name.endswith(".L"):
            if isinstance(value[0], tuple):
                (x, y, z), r = value
                out[mirror_name(name)] = ((-x, y, z), r)
            else:
                x, y, z = value
                out[mirror_name(name)] = (-x, y, z)
    return out


def mirrored_edges(edges):
    out = list(edges)
    for a, b in edges:
        if a.endswith(".L") or b.endswith(".L"):
            out.append((mirror_name(a), mirror_name(b)))
    return out


def hex_rgba(h):
    h = h.lstrip("#")
    srgb = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]
    return (*lin, 1.0)


def link(obj, collection=None):
    (collection or bpy.context.scene.collection).objects.link(obj)
    return obj


def activate(obj, *others):
    bpy.ops.object.select_all(action="DESELECT")
    for o in (obj, *others):
        o.select_set(True)
    bpy.context.view_layer.objects.active = obj


def apply_all_modifiers(obj):
    activate(obj)
    bpy.ops.object.convert(target="MESH")


def get_collection(name):
    col = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    if col.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(col)
    return col


# ---------------------------------------------------------------------------
# Геометрия
# ---------------------------------------------------------------------------
def skin_object(name, points, edges, subdiv, collection, radius_scale=1.0):
    names = list(points)
    me = bpy.data.meshes.new(name)
    me.from_pydata([points[n][0] for n in names], [(names.index(a), names.index(b)) for a, b in edges], [])
    obj = link(bpy.data.objects.new(name, me), collection)
    activate(obj)
    bpy.ops.object.modifier_add(type="SKIN")
    skin = obj.modifiers[-1]
    skin.use_smooth_shade = True
    skin.use_x_symmetry = True
    skin.branch_smoothing = 0.6
    # У каждого связного «острова» графа должна быть своя корневая вершина, иначе Skin его пропустит.
    island = list(range(len(names)))

    def find(i):
        while island[i] != i:
            i = island[i]
        return i

    for a, b in edges:
        island[find(names.index(a))] = find(names.index(b))
    roots = {}
    for i in range(len(names)):
        roots.setdefault(find(i), i)
    for i, n in enumerate(names):
        v = me.skin_vertices[0].data[i]
        r = points[n][1] * radius_scale
        v.radius = (r, r)
        v.use_root = i in roots.values()
    if subdiv:
        sub = obj.modifiers.new("Subdivision", "SUBSURF")
        sub.levels = subdiv
        sub.render_levels = subdiv
    return obj


def cones_object(name, specs, segments, collection):
    """specs: [(основание, направление, длина, радиус)] — шипы, когти, зубы."""
    bm = bmesh.new()
    z = Vector((0, 0, 1))
    for base, direction, length, radius in specs:
        d = Vector(direction).normalized()
        rot = z.rotation_difference(d).to_matrix().to_4x4()
        m = Matrix.Translation(Vector(base) + d * (length / 2)) @ rot
        bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=radius, radius2=0.0, depth=length, matrix=m)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = segments > 8
    return link(bpy.data.objects.new(name, me), collection)


def chain_dorsal_specs():
    """Шипы вдоль хребта: от затылка к хвосту, перпендикулярно цепочке, на спинной стороне."""
    chain = ["skull", "neck3", "neck2", "neck1", "chest", "belly", "hips", "tail1", "tail2", "tail3", "tail4"]
    specs = []
    for a, b in zip(chain, chain[1:]):
        (pa, ra), (pb, rb) = POINTS[a], POINTS[b]
        pa, pb = Vector(pa), Vector(pb)
        t = (pb - pa).normalized()
        d = Vector((1, 0, 0)).cross(t).normalized()
        if d.dot(Vector((0, 1, 1))) < 0:
            d = -d
        for k in (0.25, 0.75):
            p = pa.lerp(pb, k)
            r = ra + (rb - ra) * k
            size = 0.08 + r * 0.45
            # Шип наклонён назад, к хвосту — так он выглядит естественнее.
            direction = (d + t * 0.6).normalized()
            specs.append((p + d * r * 0.85, direction, size, size * 0.32))
    return specs


def claw_specs():
    """Три когтя на каждой лапе: основание внутри кончика лапы, остриё вперёд-вниз."""
    specs = []
    pts = mirrored(POINTS)
    for paw in ("fpaw.L", "hpaw.L", "fpaw.R", "hpaw.R"):
        (x, y, z), r = pts[paw]
        for dx in (-0.05, 0.0, 0.05):
            specs.append(((x + dx, y - r * 0.3, z + 0.02), (dx * 3, -1, -0.45), 0.16, 0.03))
    return specs


def eye_positions():
    """Глаза на поверхности надбровья: от центра «brow» наружу, вверх и вперёд."""
    (cx, cy, cz), r = POINTS["brow"]
    out = []
    for side in (1, -1):
        d = Vector((0.62 * side, -0.45, 0.55)).normalized()
        out.append(Vector((cx, cy, cz)) + d * r * 0.72)
    return out


def teeth_specs():
    specs = []
    for k in np.linspace(0.15, 0.85, 5):
        for side in (1, -1):
            # Верхние — вдоль нижнего края морды, смотрят вниз.
            y = -0.95 - k * 0.55
            specs.append(((0.07 * side * (1 - k * 0.4), y, 2.36 - k * 0.04), (0, -0.2, -1), 0.07, 0.014))
    return specs


def lower_teeth_specs():
    specs = []
    for k in np.linspace(0.2, 0.85, 4):
        for side in (1, -1):
            y = -1.0 - k * 0.45
            specs.append(((0.055 * side * (1 - k * 0.4), y, 2.33 - k * 0.03), (0, -0.2, 1), 0.06, 0.012))
    return specs


def membrane_object(name, side, cuts, thickness, collection):
    pts = mirrored({**{k: v[0] for k, v in POINTS.items()}, **MEMBRANE_EXTRA})
    sfx = (lambda n: n) if side > 0 else mirror_name
    bm = bmesh.new()
    cache = {}

    def vert(n):
        n = sfx(n)
        if n not in cache:
            cache[n] = bm.verts.new(pts[n])
        return cache[n]

    wrist = vert("wwrist.L")
    for a, b in MEMBRANE_FAN:
        bm.faces.new((wrist, vert(a), vert(b)))
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    obj = link(bpy.data.objects.new(name, me), collection)
    sol = obj.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = thickness
    sol.offset = 0
    return obj


def eyes_object(collection):
    bm = bmesh.new()
    for p in eye_positions():
        bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=0.045, matrix=Matrix.Translation(p))
    me = bpy.data.meshes.new("Eyes")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    return link(bpy.data.objects.new("Eyes", me), collection)


# ---------------------------------------------------------------------------
# Материалы high-poly (из них запекается цвет)
# ---------------------------------------------------------------------------
def principled_material(name, viewport_hex):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.diffuse_color = hex_rgba(viewport_hex)
    return mat, mat.node_tree.nodes, mat.node_tree.links, mat.node_tree.nodes["Principled BSDF"]


def body_material():
    mat, n, l, bsdf = principled_material("HP_Body", COLORS["scale"])
    geo = n.new("ShaderNodeNewGeometry")
    # Брюхо: нормаль смотрит вперёд-вниз и точка близко к центральной линии.
    dot = n.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    dot.inputs[1].default_value = Vector((0, -0.8, -0.6)).normalized()
    l.new(geo.outputs["Normal"], dot.inputs[0])
    front = n.new("ShaderNodeMapRange")
    front.inputs["From Min"].default_value = 0.15
    front.inputs["From Max"].default_value = 0.55
    l.new(dot.outputs["Value"], front.inputs["Value"])
    sep = n.new("ShaderNodeSeparateXYZ")
    l.new(geo.outputs["Position"], sep.inputs[0])
    absx = n.new("ShaderNodeMath")
    absx.operation = "ABSOLUTE"
    l.new(sep.outputs["X"], absx.inputs[0])
    center = n.new("ShaderNodeMapRange")
    center.inputs["From Min"].default_value = 0.14
    center.inputs["From Max"].default_value = 0.30
    center.inputs["To Min"].default_value = 1.0
    center.inputs["To Max"].default_value = 0.0
    l.new(absx.outputs[0], center.inputs["Value"])
    # Выше горла брюха нет — иначе кончик носа тоже становится золотым.
    below_head = n.new("ShaderNodeMapRange")
    below_head.inputs["From Min"].default_value = 2.25
    below_head.inputs["From Max"].default_value = 2.38
    below_head.inputs["To Min"].default_value = 1.0
    below_head.inputs["To Max"].default_value = 0.0
    l.new(sep.outputs["Z"], below_head.inputs["Value"])
    torso = n.new("ShaderNodeMath")
    torso.operation = "MULTIPLY"
    l.new(front.outputs["Result"], torso.inputs[0])
    l.new(center.outputs["Result"], torso.inputs[1])
    belly = n.new("ShaderNodeMath")
    belly.operation = "MULTIPLY"
    l.new(torso.outputs[0], belly.inputs[0])
    l.new(below_head.outputs["Result"], belly.inputs[1])
    # Чешуя: ячейки Voronoi, края темнее.
    coords = n.new("ShaderNodeTexCoord")
    vor = n.new("ShaderNodeTexVoronoi")
    vor.feature = "DISTANCE_TO_EDGE"
    vor.inputs["Scale"].default_value = 22.0
    l.new(coords.outputs["Object"], vor.inputs["Vector"])
    edge = n.new("ShaderNodeMapRange")
    edge.inputs["From Min"].default_value = 0.0
    edge.inputs["From Max"].default_value = 0.12
    l.new(vor.outputs["Distance"], edge.inputs["Value"])
    scales = n.new("ShaderNodeMix")
    scales.data_type = "RGBA"
    scales.inputs["A"].default_value = hex_rgba(COLORS["back"])
    scales.inputs["B"].default_value = hex_rgba(COLORS["scale"])
    l.new(edge.outputs["Result"], scales.inputs["Factor"])
    final = n.new("ShaderNodeMix")
    final.data_type = "RGBA"
    final.inputs["B"].default_value = hex_rgba(COLORS["belly"])
    l.new(scales.outputs["Result"], final.inputs["A"])
    l.new(belly.outputs[0], final.inputs["Factor"])
    l.new(final.outputs["Result"], bsdf.inputs["Base Color"])
    return mat


def bone_material():
    mat, n, l, bsdf = principled_material("HP_Bone", COLORS["bone"])
    coords = n.new("ShaderNodeTexCoord")
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 12.0
    l.new(coords.outputs["Object"], noise.inputs["Vector"])
    mix = n.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs["A"].default_value = hex_rgba(COLORS["bone_dark"])
    mix.inputs["B"].default_value = hex_rgba(COLORS["bone"])
    l.new(noise.outputs["Fac"], mix.inputs["Factor"])
    l.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    return mat


def membrane_material():
    mat, n, l, bsdf = principled_material("HP_Membrane", COLORS["membrane"])
    coords = n.new("ShaderNodeTexCoord")
    # Прожилки: «ребристый» шум — модуль от (шум − 0.5) даёт тонкие светлые линии.
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 3.5
    noise.inputs["Detail"].default_value = 4.0
    l.new(coords.outputs["Object"], noise.inputs["Vector"])
    sub = n.new("ShaderNodeMath")
    sub.operation = "SUBTRACT"
    sub.inputs[1].default_value = 0.5
    l.new(noise.outputs["Fac"], sub.inputs[0])
    ab = n.new("ShaderNodeMath")
    ab.operation = "ABSOLUTE"
    l.new(sub.outputs[0], ab.inputs[0])
    veins = n.new("ShaderNodeMapRange")
    veins.inputs["From Min"].default_value = 0.0
    veins.inputs["From Max"].default_value = 0.04
    veins.inputs["To Min"].default_value = 1.0
    veins.inputs["To Max"].default_value = 0.0
    l.new(ab.outputs[0], veins.inputs["Value"])
    mix = n.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs["A"].default_value = hex_rgba(COLORS["membrane"])
    mix.inputs["B"].default_value = hex_rgba(COLORS["membrane_vein"])
    l.new(veins.outputs["Result"], mix.inputs["Factor"])
    l.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    return mat


def scale_displace(obj, strength, size):
    tex = bpy.data.textures.get("Scales") or bpy.data.textures.new("Scales", "VORONOI")
    tex.noise_scale = size
    disp = obj.modifiers.new("Scales", "DISPLACE")
    disp.texture = tex
    disp.texture_coords = "OBJECT"
    disp.strength = strength
    disp.mid_level = 0.5


# ---------------------------------------------------------------------------
# Сборка моделей
# ---------------------------------------------------------------------------
def build_high_poly():
    col = get_collection("HighPoly")
    pts, edges = mirrored(POINTS), mirrored_edges(EDGES)
    body = skin_object("HP_Body", pts, edges, 4, col)
    scale_displace(body, -0.012, 0.045)
    jaw = skin_object("HP_Jaw", JAW_POINTS, JAW_EDGES, 3, col)
    horns = skin_object("HP_Horns", mirrored(HORN_POINTS), mirrored_edges(HORN_EDGES), 3, col)
    spikes = cones_object("HP_Spikes", chain_dorsal_specs(), 24, col)
    claws = cones_object("HP_Claws", claw_specs() + teeth_specs() + lower_teeth_specs(), 16, col)
    wings = [membrane_object(f"HP_Wing{'L' if s > 0 else 'R'}", s, 24, 0.025, col) for s in (1, -1)]
    for w in wings:
        sub = w.modifiers.new("Subdivision", "SUBSURF")
        sub.levels = sub.render_levels = 1
    mats = {"body": body_material(), "bone": bone_material(), "membrane": membrane_material()}
    for obj, key in [(body, "body"), (jaw, "body"), (horns, "bone"), (spikes, "bone"), (claws, "bone")] + [(w, "membrane") for w in wings]:
        obj.data.materials.append(mats[key])
    return [body, jaw, horns, spikes, claws, *wings]


def build_low_poly():
    col = get_collection("LowPoly")
    pts, edges = mirrored(POINTS), mirrored_edges(EDGES)
    parts = {
        "body": skin_object("LP_Body", pts, edges, 1, col),
        "jaw": skin_object("LP_Jaw", JAW_POINTS, JAW_EDGES, 1, col),
        "horns": skin_object("LP_Horns", mirrored(HORN_POINTS), mirrored_edges(HORN_EDGES), 1, col),
        "spikes": cones_object("LP_Spikes", chain_dorsal_specs(), 6, col),
        "claws": cones_object("LP_Claws", claw_specs(), 5, col),
        "upper_teeth": cones_object("LP_UpperTeeth", teeth_specs(), 4, col),
        "lower_teeth": cones_object("LP_LowerTeeth", lower_teeth_specs(), 4, col),
        "wingL": membrane_object("LP_WingL", 1, 4, 0.025, col),
        "wingR": membrane_object("LP_WingR", -1, 4, 0.025, col),
    }
    for obj in parts.values():
        apply_all_modifiers(obj)
        # Нормали наружу: от них зависят AO-запекание и освещение в three.js.
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bm.to_mesh(obj.data)
        bm.free()
    eyes = eyes_object(col)
    return parts, eyes


# ---------------------------------------------------------------------------
# Превью-рендер (Workbench — быстро и без GPU-шейдеров Cycles)
# ---------------------------------------------------------------------------
def setup_camera():
    cam_data = bpy.data.cameras.get("PreviewCam") or bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 45
    cam = bpy.data.objects.get("PreviewCam") or link(bpy.data.objects.new("PreviewCam", cam_data))
    bpy.context.scene.camera = cam
    return cam


def render_preview(filename, color_type, location=(0.0, -9.5, 2.6), target=(0.0, 0.3, 1.55), hide=()):
    scene = bpy.context.scene
    cam = setup_camera()
    cam.location = location
    direction = Vector(target) - Vector(location)
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = color_type
    scene.display.shading.show_cavity = True
    scene.render.resolution_x = 960
    scene.render.resolution_y = 640
    scene.render.film_transparent = False
    hidden = []
    for obj in scene.objects:
        if any(obj.name.startswith(h) for h in hide) and not obj.hide_render:
            obj.hide_render = True
            hidden.append(obj)
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    scene.render.filepath = os.path.join(PREVIEW_DIR, filename)
    bpy.ops.render.render(write_still=True)
    for obj in hidden:
        obj.hide_render = False
    print("PREVIEW", scene.render.filepath)


def stats(objs):
    deps = bpy.context.evaluated_depsgraph_get()
    total = 0
    for o in objs:
        m = o.evaluated_get(deps).to_mesh()
        tris = sum(len(p.vertices) - 2 for p in m.polygons)
        o.evaluated_get(deps).to_mesh_clear()
        total += tris
        print(f"  {o.name}: {tris} tris")
    print(f"  TOTAL {total} tris")


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24


# ---------------------------------------------------------------------------
# Материал low-poly и запекание
# ---------------------------------------------------------------------------
def new_image(name, non_color):
    img = bpy.data.images.new(name, TEX_SIZE, TEX_SIZE, alpha=False)
    if non_color:
        img.colorspace_settings.name = "Non-Color"
    return img


def low_poly_material(color_img, normal_img):
    """Итоговый материал для three.js: базовый цвет + карта нормалей (glTF понимает оба)."""
    mat = bpy.data.materials.new("DragonSkin")
    mat.use_nodes = True
    n, l = mat.node_tree.nodes, mat.node_tree.links
    bsdf = n["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.55
    tex_color = n.new("ShaderNodeTexImage")
    tex_color.image = color_img
    l.new(tex_color.outputs["Color"], bsdf.inputs["Base Color"])
    tex_normal = n.new("ShaderNodeTexImage")
    tex_normal.image = normal_img
    normal_map = n.new("ShaderNodeNormalMap")
    l.new(tex_normal.outputs["Color"], normal_map.inputs["Color"])
    l.new(normal_map.outputs["Normal"], bsdf.inputs["Normal"])
    return mat, tex_color, tex_normal


def eyes_material():
    mat = bpy.data.materials.new("Eyes")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = hex_rgba(COLORS["eye"])
    bsdf.inputs["Emission Color"].default_value = hex_rgba(COLORS["eye"])
    bsdf.inputs["Emission Strength"].default_value = 2.0
    mat.diffuse_color = hex_rgba(COLORS["eye"])
    return mat


def unwrap(obj):
    activate(obj)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004)
    bpy.ops.object.mode_set(mode="OBJECT")


def bake(dragon, high_poly):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    bake_settings = scene.render.bake
    bake_settings.margin = 8

    color_img = new_image("Dragon_BaseColor", non_color=False)
    normal_img = new_image("Dragon_Normal", non_color=True)
    ao_img = new_image("Dragon_AO", non_color=True)
    mat, tex_color, tex_normal = low_poly_material(color_img, normal_img)
    dragon.data.materials.clear()
    dragon.data.materials.append(mat)
    nodes = mat.node_tree.nodes
    tex_ao = nodes.new("ShaderNodeTexImage")
    tex_ao.image = ao_img

    # 1. Нормали и цвет: лучи из low-poly (с отступом cage) ищут поверхность high-poly.
    bake_settings.use_selected_to_active = True
    bake_settings.cage_extrusion = 0.06
    bake_settings.max_ray_distance = 0.3
    activate(dragon, *high_poly)
    scene.cycles.samples = 1
    nodes.active = tex_normal
    bpy.ops.object.bake(type="NORMAL", normal_space="TANGENT")
    scene.cycles.samples = 4
    nodes.active = tex_color
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"COLOR"})

    # 2. Ambient occlusion самой low-poly: тени в складках и под крыльями.
    # Дальность AO берётся из World — в пустой сцене его нет, поэтому создаём явно.
    world = bpy.data.worlds.new("BakeWorld")
    world.light_settings.distance = 0.6
    scene.world = world
    # High-poly прячем: low-poly лежит почти внутри него, и лучи AO сразу упирались бы в его поверхность.
    bake_settings.use_selected_to_active = False
    for obj in high_poly:
        obj.hide_render = True
    activate(dragon)
    scene.cycles.samples = 48
    nodes.active = tex_ao
    bpy.ops.object.bake(type="AO")
    for obj in high_poly:
        obj.hide_render = False

    # 3. AO домножаем на цвет — в three.js не нужна отдельная карта и второй UV-канал.
    size = TEX_SIZE * TEX_SIZE * 4
    color = np.empty(size, np.float32)
    ao = np.empty(size, np.float32)
    color_img.pixels.foreach_get(color)
    ao_img.pixels.foreach_get(ao)
    print("AO mean", round(float(ao[0::4].mean()), 3))
    shade = 0.35 + 0.65 * ao[0::4]
    for c in range(3):
        color[c::4] *= shade
    color_img.pixels.foreach_set(color)
    nodes.remove(tex_ao)
    nodes.active = tex_color  # Workbench-превью показывает активную текстуру

    os.makedirs(TEX_DIR, exist_ok=True)
    for img in (color_img, normal_img, ao_img):
        img.filepath_raw = os.path.join(TEX_DIR, f"{img.name}.png")
        img.file_format = "PNG"
        img.save()
    print("BAKED", TEX_DIR)


# ---------------------------------------------------------------------------
# Скелет и веса
# ---------------------------------------------------------------------------
def all_bones():
    """Кости с зеркальными ".R" и координатами вместо имён точек."""
    pts = {k: v[0] for k, v in {**mirrored(POINTS), **JAW_POINTS}.items()}
    out = []
    for name, head, tail, parent in BONES:
        variants = [(name, head, tail, parent)]
        if name.endswith(".L"):
            variants.append((mirror_name(name), mirror_name(head), mirror_name(tail), mirror_name(parent) if parent else None))
        for n, h, t, p in variants:
            h = Vector(pts[h] if isinstance(h, str) else h)
            t = Vector(pts[t] if isinstance(t, str) else t)
            out.append((n, h, t, p))
    return out


def build_armature():
    data = bpy.data.armatures.new("DragonRig")
    arm = link(bpy.data.objects.new("DragonRig", data))
    activate(arm)
    bpy.ops.object.mode_set(mode="EDIT")
    for name, head, tail, parent in all_bones():
        eb = data.edit_bones.new(name)
        eb.head, eb.tail = head, tail
        eb.roll = 0
        if parent:
            eb.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in arm.pose.bones:
        pb.rotation_mode = "QUATERNION"
    return arm


SEGMENTS = {}


def segment_distance(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (a + ab * t - p).length


def nearest_bone(p, candidates):
    return min(candidates, key=lambda n: segment_distance(p, *SEGMENTS[n]))


def weights_by_distance(obj, candidates, power=4, top=3):
    """Вес кости ~ 1 / расстояние^power до её отрезка; оставляем 3 ближайшие и нормируем.
    Предсказуемее, чем автоматические «тепловые» веса, и не ломается на разрозненных кусках."""
    groups = {n: obj.vertex_groups.get(n) or obj.vertex_groups.new(name=n) for n in candidates}
    for v in obj.data.vertices:
        p = obj.matrix_world @ v.co
        ranked = sorted(((1.0 / (segment_distance(p, *SEGMENTS[n]) + 0.03) ** power, n) for n in candidates), reverse=True)[:top]
        total = sum(w for w, _ in ranked)
        for w, n in ranked:
            groups[n].add([v.index], w / total, "REPLACE")


def weights_rigid(obj, bone):
    group = obj.vertex_groups.new(name=bone)
    group.add([v.index for v in obj.data.vertices], 1.0, "REPLACE")


def mesh_islands(me):
    parent = list(range(len(me.vertices)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for e in me.edges:
        a, b = find(e.vertices[0]), find(e.vertices[1])
        parent[a] = b
    islands = {}
    for i in range(len(me.vertices)):
        islands.setdefault(find(i), []).append(i)
    return list(islands.values())


def weights_rigid_per_island(obj, candidates):
    """Шип или коготь целиком следует за ближайшей костью — иначе он бы «растягивался»."""
    for island in mesh_islands(obj.data):
        center = sum((obj.data.vertices[i].co for i in island), Vector()) / len(island)
        bone = nearest_bone(obj.matrix_world @ center, candidates)
        group = obj.vertex_groups.get(bone) or obj.vertex_groups.new(name=bone)
        group.add(island, 1.0, "REPLACE")


def skin_parts(parts, eyes):
    for name, head, tail, _ in all_bones():
        SEGMENTS[name] = (head, tail)
    body_bones = [n for n in SEGMENTS if n not in ("Root", "Jaw")]
    spine_bones = ["Head", "Neck1", "Neck2", "Neck3", "Chest", "Spine", "Hips", "Tail1", "Tail2", "Tail3", "Tail4", "Tail5"]
    paw_bones = [n for n in SEGMENTS if n.startswith(("Hand", "Foot"))]
    weights_by_distance(parts["body"], body_bones)
    weights_rigid(parts["jaw"], "Jaw")
    weights_rigid(parts["lower_teeth"], "Jaw")
    weights_rigid(parts["upper_teeth"], "Head")
    weights_rigid(parts["horns"], "Head")
    weights_rigid(eyes, "Head")
    weights_rigid_per_island(parts["spikes"], spine_bones)
    weights_rigid_per_island(parts["claws"], paw_bones)
    for side, key in ((".L", "wingL"), (".R", "wingR")):
        wing = [f"WingArm{side}", f"WingFore{side}", f"Finger1{side}", f"Finger2{side}", f"Finger3{side}", "Chest", "Spine", "Hips"]
        weights_by_distance(parts[key], wing, power=3)


def attach_to_rig(arm, *objs):
    for obj in objs:
        obj.parent = arm
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm


def add_mouth(arm):
    """Точка пасти: в three.js отсюда вылетает огонь. Её локальная ось совпадает с мировой, поэтому
    после экспорта +Z пустышки (getWorldDirection в three.js) смотрит вперёд, из пасти."""
    mouth = link(bpy.data.objects.new("Mouth", None))
    mouth.empty_display_size = 0.1
    mouth.parent = arm
    mouth.parent_type = "BONE"
    mouth.parent_bone = "Head"
    bpy.context.view_layer.update()
    mouth.matrix_world = Matrix.Translation((0, -1.62, 2.36))
    return mouth


# ---------------------------------------------------------------------------
# Анимации
# ---------------------------------------------------------------------------
AXES = {"X": Vector((1, 0, 0)), "Y": Vector((0, 1, 0)), "Z": Vector((0, 0, 1))}


def world_rotation(pb, rotations):
    """Поворот кости вокруг МИРОВЫХ осей, пересчитанный в её локальное пространство: q_local = R⁻¹·q·R.
    Так анимацию удобно описывать: X+ — наклон вперёд/вниз, Z — поворот влево-вправо, Y — взмах крылом."""
    q = Quaternion()
    for axis, deg in rotations:
        q = Quaternion(AXES[axis], math.radians(deg)) @ q
    rest = pb.bone.matrix_local.to_quaternion()
    return rest.inverted() @ q @ rest


def with_mirror(pose):
    """Позу описываем для левой стороны; правая — зеркально (повороты вокруг Y и Z меняют знак)."""
    out = dict(pose)
    for bone, rots in pose.items():
        if bone.endswith(".L"):
            out[mirror_name(bone)] = [(ax, -d if ax in "YZ" else d) for ax, d in rots]
    return out


def reset_pose(arm):
    for pb in arm.pose.bones:
        pb.rotation_quaternion = Quaternion()
        pb.location = Vector()


def make_action(arm, name, frames, sampler):
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    arm.animation_data.action = act
    poses = {f: with_mirror(sampler(f)) for f in frames}
    used = sorted({b for p in poses.values() for b in p if b != "lift"})
    root = arm.pose.bones["Root"]
    for f, pose in poses.items():
        reset_pose(arm)
        for bone in used:
            pb = arm.pose.bones[bone]
            pb.rotation_quaternion = world_rotation(pb, pose.get(bone, []))
            pb.keyframe_insert("rotation_quaternion", frame=f)
        if any("lift" in p for p in poses.values()):
            rest = root.bone.matrix_local.to_quaternion()
            root.location = rest.inverted() @ Vector((0, 0, pose.get("lift", 0.0)))
            root.keyframe_insert("location", frame=f)
    reset_pose(arm)
    print("ACTION", name, f"{frames[0]}..{frames[-1]}", len(used), "bones")
    return act


def build_animations(arm):
    arm.animation_data_create()
    tau = math.tau

    def idle(f):
        s, c = math.sin(tau * f / 48), math.cos(tau * f / 48)
        pose = {
            "Chest": [("X", 1.5 * s)],
            "Neck1": [("X", -1.5 * s), ("Z", 2 * c)],
            "Neck2": [("Z", 2 * c)],
            "Head": [("X", 2 * s), ("Z", -3 * c)],
            "WingArm.L": [("Y", 3 * s)],
            "WingFore.L": [("Y", 2 * math.sin(tau * f / 48 - 0.5))],
        }
        for i in range(1, 6):
            pose[f"Tail{i}"] = [("Z", (2 + i * 1.6) * math.sin(tau * f / 48 - i * 0.7))]
        return pose

    def flap(f):
        p = tau * f / 24
        return {
            "WingArm.L": [("Y", -32 * math.cos(p))],
            "WingFore.L": [("Y", -18 * math.cos(p - 0.7))],
            "Finger1.L": [("Y", -12 * math.cos(p - 1.2))],
            "Finger2.L": [("Y", -12 * math.cos(p - 1.2))],
            "Finger3.L": [("Y", -12 * math.cos(p - 1.2))],
            "Neck1": [("X", 2.5 * math.sin(p))],
            "lift": 0.06 * math.sin(p),
        }

    breath_keys = {
        0: {},
        8: {"Chest": -6, "Neck1": -10, "Neck2": -10, "Neck3": -6, "Head": -12, "Jaw": 0, "WingArm.L": -8},
        14: {"Chest": 4, "Neck1": 8, "Neck2": 8, "Neck3": 6, "Head": 8, "Jaw": 32, "WingArm.L": -10},
        30: {"Chest": 4, "Neck1": 9, "Neck2": 8, "Neck3": 6, "Head": 10, "Jaw": 34, "WingArm.L": -10},
        40: {},
    }

    def breath(f):
        keys = breath_keys[f]
        return {b: [("Y" if b.startswith("Wing") else "X", keys.get(b, 0))] for b in breath_keys[14]}

    defeated_keys = {
        0: {},
        10: {"Chest": 5, "Neck1": 15, "Neck2": 15, "Neck3": 8, "Head": 10, "WingArm.L": 25, "WingFore.L": 15, "Jaw": 4, "lift": -0.08},
        24: {"Chest": 10, "Spine": 5, "Neck1": 32, "Neck2": 28, "Neck3": 20, "Head": 25, "WingArm.L": 50, "WingFore.L": 40, "Jaw": 8, "lift": -0.25},
        32: {"Chest": 10, "Spine": 5, "Neck1": 32, "Neck2": 28, "Neck3": 20, "Head": 25, "WingArm.L": 50, "WingFore.L": 40, "Jaw": 8, "lift": -0.25},
    }

    def defeated(f):
        keys = defeated_keys[f]
        pose = {b: [("Y" if b.startswith("Wing") else "X", keys.get(b, 0))] for b in defeated_keys[24] if b != "lift"}
        pose["lift"] = keys.get("lift", 0.0)
        return pose

    make_action(arm, "Idle", list(range(0, 49, 4)), idle)
    make_action(arm, "Flap", list(range(0, 25, 2)), flap)
    make_action(arm, "Breath", list(breath_keys), breath)
    make_action(arm, "Defeated", list(defeated_keys), defeated)
    arm.animation_data.action = None


def preview_pose(arm, action, frame, filename, **kwargs):
    arm.animation_data.action = bpy.data.actions[action]
    bpy.context.scene.frame_set(frame)
    render_preview(filename, "TEXTURE", hide=("HP_",), **kwargs)
    arm.animation_data.action = None
    reset_pose(arm)
    bpy.context.scene.frame_set(0)


def export_glb(arm, dragon, eyes, mouth):
    reset_pose(arm)
    activate(arm, dragon, eyes, mouth)
    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_skins=True,
        export_def_bones=False,
        export_leaf_bone=False,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_reset_pose_bones=True,
        export_optimize_animation_size=True,
        export_morph=False,
        export_tangents=False,
        export_image_format="WEBP",
        export_image_quality=85,
    )
    print("EXPORTED", OUT_GLB, os.path.getsize(OUT_GLB) // 1024, "KB")


def main():
    reset_scene()
    hp = build_high_poly()
    print("HIGH POLY")
    stats(hp)
    lp_parts, eyes = build_low_poly()
    print("LOW POLY")
    stats([*lp_parts.values(), eyes])
    if STAGE == "model":
        render_preview("model_hp.png", "MATERIAL", hide=("LP_", "Eyes"))
        render_preview("model_lp.png", "MATERIAL", hide=("HP_",))
        render_preview("model_hp_side.png", "MATERIAL", location=(9.0, -3.0, 2.4), hide=("LP_", "Eyes"))
        render_preview("model_head.png", "MATERIAL", location=(1.8, -3.4, 3.0), target=(0, -1.1, 2.5), hide=("HP_",))
        return

    # Веса назначаем по частям до объединения: так понятно, какой кусок к каким костям привязан.
    arm = build_armature()
    skin_parts(lp_parts, eyes)
    activate(lp_parts["body"], *[p for k, p in lp_parts.items() if k != "body"])
    bpy.ops.object.join()
    dragon = lp_parts["body"]
    dragon.name = dragon.data.name = "Dragon"
    eyes.data.materials.append(eyes_material())

    unwrap(dragon)
    bake(dragon, hp)
    attach_to_rig(arm, dragon, eyes)
    mouth = add_mouth(arm)
    build_animations(arm)

    bpy.context.view_layer.update()
    render_preview("final_front.png", "TEXTURE", hide=("HP_",))
    render_preview("final_side.png", "TEXTURE", location=(9.0, -3.0, 2.4), hide=("HP_",))
    preview_pose(arm, "Breath", 20, "pose_breath.png", location=(6.0, -6.5, 2.8))
    preview_pose(arm, "Defeated", 30, "pose_defeated.png")
    preview_pose(arm, "Flap", 0, "pose_flap_up.png")
    preview_pose(arm, "Flap", 12, "pose_flap_down.png")

    export_glb(arm, dragon, eyes, mouth)
    os.makedirs(os.path.dirname(OUT_BLEND), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND, compress=True)
    print("SAVED", OUT_BLEND)


if __name__ == "__main__":
    main()
