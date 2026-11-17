"""Подготовка дракона из Tripo AI для сайта: масштаб, имена костей, точка пасти, текстуры 2K, анимации.

Модель сгенерирована в Tripo (сетка, текстуры 8K и автоматический риг без анимаций). Пайплайн:
  node blender/meshopt.mjs decode <tripo.glb> blender/.cache/tripo_decoded.glb
  blender --background --factory-startup --python blender/prepare_tripo.py -- blender/.cache/tripo_decoded.glb blender/.cache/dragon_raw.glb
  node blender/meshopt.mjs encode blender/.cache/dragon_raw.glb public/models/dragon.glb
"""

import heapq
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
# Хелперы анимации общие с процедурным драконом: поворот вокруг мировых осей, зеркало .L → .R, ключи.
from build_dragon import activate, make_action, render_preview, reset_pose  # noqa: E402

SRC, OUT = sys.argv[sys.argv.index("--") + 1 :][:2]
TARGET_HEIGHT = 3.0  # как у прежней модели — раскладка в Dragon.tsx не меняется
TEXTURE_SIZE = 2048  # 8K → 2K: в 16 раз меньше пикселей и видеопамяти

# Tripo называет кости шаблонно (часть — просто bone_NN). Даём им смысловые имена по положению в скелете.
# .L — сторона +X (дракон смотрит в −Y, его левая сторона — +X).
RENAME = {
    "tripo::Root": "Root",
    "tripo::Spine_0": "Hips",
    "tripo::Spine_1": "Spine",
    "tripo::Spine_2": "Chest",
    "tripo::Head_0": "Neck1",
    "tripo::Head_1": "Neck2",
    "tripo::Head_2": "Head",
    "tripo::Head_3": "Snout",
    "tripo::Spine_3": "UpperArm.L",
    "tripo::Spine_4": "Forearm.L",
    "bone_10": "Hand.L",
    "bone_20": "UpperArm.R",
    "bone_21": "Forearm.R",
    "tripo::Tail_0": "Hand.R",  # несмотря на имя, это кисть передней лапы
    "bone_43": "WingShoulder.L",
    "bone_44": "WingArm.L",
    "bone_45": "WingFore.L",
    "bone_46": "Finger1.L",
    "bone_49": "Finger2.L",
    "bone_32": "WingShoulder.R",
    "bone_33": "WingArm.R",
    "bone_34": "WingFore.R",
    "bone_35": "Finger1.R",
    "bone_38": "Finger2.R",
    "bone_52": "Thigh.L",
    "bone_53": "Shin.L",
    "bone_54": "Foot.L",
}


def import_model():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24
    bpy.ops.import_scene.gltf(filepath=SRC)
    arm = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
    mesh = next(o for o in arm.children if o.type == "MESH")
    return arm, mesh


def normalize_scale(arm, mesh):
    """Масштабируем и «запекаем» трансформ: кости и вершины в новых единицах, scale = 1."""
    factor = TARGET_HEIGHT / mesh.dimensions.z
    arm.scale = (factor, factor, factor)
    activate(arm, mesh)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    print("SCALE", round(factor, 3), "dims", tuple(round(d, 2) for d in mesh.dimensions))


def rename_bones(arm):
    # Переименование кости через RNA переименовывает и группы вершин у привязанного меша.
    for old, new in RENAME.items():
        arm.data.bones[old].name = new
    for pb in arm.pose.bones:
        pb.rotation_mode = "QUATERNION"


TAIL_BONES = 6


def add_tail(arm, mesh):
    """У рига Tripo хвост целиком висит на кости Root. Строим цепочку Tail1…Tail6 по самому мешу:
    1) хвост — вершины, привязанные в основном к Root, позади таза (y > 0.1);
    2) от кончика (самая дальняя назад вершина) считаем геодезическое расстояние по рёбрам (Дейкстра) —
       оно идёт вдоль хвоста даже там, где он закручивается; левая задняя лапа тоже висит на Root,
       но по поверхности она дальше основания хвоста и отсекается;
    3) центры «сечений» на равных расстояниях — суставы; веса раздаём по той же координате."""
    me = mesh.data
    root_group = mesh.vertex_groups["Root"].index
    root_weight = {v.index: next((g.weight for g in v.groups if g.group == root_group), 0.0) for v in me.vertices}
    candidates = {v.index for v in me.vertices if root_weight[v.index] >= 0.5 and v.co.y > 0.1}

    # glTF дублирует вершины на швах UV (меш распадается на тысячи кусков), поэтому граф строим
    # не по индексам, а по позициям: совпадающие точки — один узел. Сам меш не меняем.
    def key(i):
        return tuple(round(c, 5) for c in me.vertices[i].co)

    node_of = {i: key(i) for i in candidates}
    neighbours = {k: [] for k in node_of.values()}
    for e in me.edges:
        a, b = e.vertices
        if a in candidates and b in candidates and node_of[a] != node_of[b]:
            length = (me.vertices[a].co - me.vertices[b].co).length
            neighbours[node_of[a]].append((node_of[b], length))
            neighbours[node_of[b]].append((node_of[a], length))

    def geodesic(start):
        """Дейкстра: кратчайшие расстояния по поверхности меша от точки start."""
        dist = {start: 0.0}
        queue = [(0.0, start)]
        while queue:
            d, i = heapq.heappop(queue)
            if d > dist[i]:
                continue
            for j, step in neighbours[i]:
                if d + step < dist.get(j, math.inf):
                    dist[j] = d + step
                    heapq.heappush(queue, (d + step, j))
        return dist

    # Основание хвоста — точка, ближайшая к кости Root (туловищу).
    root_bone = arm.data.bones["Root"]
    a, b = root_bone.head_local, root_bone.tail_local

    def to_root(node):
        p = Vector(node)
        t = max(0.0, min(1.0, (p - a).dot(b - a) / (b - a).length_squared))
        return (a + (b - a) * t - p).length

    base = min(neighbours, key=to_root)
    # Кончик — самая далёкая от основания точка ПО ПОВЕРХНОСТИ (а не по оси Y: хвост закручен,
    # и «самая задняя» точка — середина дуги). Второй проход — расстояния уже от кончика.
    from_base = geodesic(base)
    tip = max(from_base, key=from_base.get)
    dist = geodesic(tip)
    length = dist[base]
    # Обратно к вершинам: у каждой копии вершины на шве UV то же расстояние, что у её узла.
    tail = {i: dist[n] for i, n in node_of.items() if n in dist and dist[n] <= length}

    # Суставы: центр вершин в узком «кольце» на заданном расстоянии от кончика. u = 0 у основания, N у кончика.
    def ring_center(target):
        band = length / TAIL_BONES * 0.25
        ring = [me.vertices[i].co for i, d in tail.items() if abs(d - target) < band]
        return sum(ring, Vector()) / len(ring)

    joints = [ring_center(length * (1 - k / TAIL_BONES)) for k in range(TAIL_BONES)] + [Vector(tip)]

    activate(arm)
    bpy.ops.object.mode_set(mode="EDIT")
    parent = arm.data.edit_bones["Hips"]
    for k in range(TAIL_BONES):
        bone = arm.data.edit_bones.new(f"Tail{k + 1}")
        bone.head, bone.tail = joints[k], joints[k + 1]
        bone.parent = parent
        parent = bone
    bpy.ops.object.mode_set(mode="OBJECT")
    for k in range(TAIL_BONES):
        arm.pose.bones[f"Tail{k + 1}"].rotation_mode = "QUATERNION"

    # Веса: «треугольные» функции вдоль хвоста — каждая кость сильнее всего в своей середине,
    # соседние плавно перетекают; у самого основания часть веса остаётся на Root (стык с телом).
    groups = [mesh.vertex_groups.new(name=f"Tail{k + 1}") for k in range(TAIL_BONES)]
    for i, d in tail.items():
        u = (1 - d / length) * TAIL_BONES
        weights = {k: max(0.0, 1 - abs(u - (k + 0.5))) for k in range(TAIL_BONES)}
        root_share = max(0.0, 0.5 - u) * 2 * 0.6
        total = sum(weights.values()) + root_share
        mesh.vertex_groups["Root"].add([i], root_share / total, "REPLACE")
        for k, w in weights.items():
            if w > 0:
                groups[k].add([i], w / total, "REPLACE")
        # Остальные кости (Root уже пересчитан) с вершин хвоста снимаем; список — заранее, не во время обхода.
        others = [mesh.vertex_groups[g.group] for g in me.vertices[i].groups]
        for group in others:
            if group.name != "Root" and not group.name.startswith("Tail"):
                group.remove([i])
    print("TAIL", len(tail), "verts, length", round(length, 2), "joints", [tuple(round(c, 2) for c in j) for j in joints])


def add_mouth(arm):
    """Пустышка чуть впереди кончика морды. Мировой поворот — единичный, поэтому после экспорта
    её +Z (getWorldDirection в three.js) смотрит вперёд, а вместе с костью Snout — туда, куда голова."""
    tip = arm.matrix_world @ arm.data.bones["Snout"].tail_local
    mouth = bpy.data.objects.new("Mouth", None)
    bpy.context.scene.collection.objects.link(mouth)
    mouth.parent = arm
    mouth.parent_type = "BONE"
    mouth.parent_bone = "Snout"
    bpy.context.view_layer.update()
    mouth.matrix_world = Matrix.Translation(tip + Vector((0, -0.08, -0.06)))
    return mouth


def shrink_textures(mesh):
    mesh.data.materials[0].name = "DragonSkin"
    for img in bpy.data.images:
        if img.size[0] > TEXTURE_SIZE:
            img.scale(TEXTURE_SIZE, TEXTURE_SIZE)
        print("IMAGE", img.name, tuple(img.size))


def build_animations(arm):
    """Дракон в позе полёта: Idle — парит, Flap — мощные взмахи, Breath — замах шеей и выпад,
    Defeated — падает. Хвост — на добавленных костях Tail1…6; челюсти у рига Tripo нет."""
    arm.animation_data_create()
    tau = math.tau

    def tail_wave(p, amplitude, axis="Z"):
        """Волна по хвосту: каждый следующий сегмент качается сильнее и с запаздыванием по фазе."""
        return {f"Tail{k + 1}": [(axis, amplitude * (0.5 + 0.25 * k) * math.sin(p - 0.6 * k))] for k in range(TAIL_BONES)}

    def idle(f):
        p = tau * f / 48
        return {
            **tail_wave(p, 6),
            "WingArm.L": [("Y", -10 * math.cos(p))],
            "WingFore.L": [("Y", -6 * math.cos(p - 0.6))],
            "Finger1.L": [("Y", -5 * math.cos(p - 1.0))],
            "Finger2.L": [("Y", -5 * math.cos(p - 1.0))],
            "Chest": [("X", 1.5 * math.sin(p))],
            "Neck1": [("X", -2 * math.sin(p)), ("Z", 2 * math.cos(p))],
            "Head": [("X", 2 * math.sin(p)), ("Z", -3 * math.cos(p))],
            "lift": 0.04 * math.sin(p),
        }

    def flap(f):
        p = tau * f / 24
        return {
            "WingShoulder.L": [("Y", -8 * math.cos(p + 0.2))],
            "WingArm.L": [("Y", -30 * math.cos(p))],
            "WingFore.L": [("Y", -20 * math.cos(p - 0.7))],
            "Finger1.L": [("Y", -14 * math.cos(p - 1.2))],
            "Finger2.L": [("Y", -14 * math.cos(p - 1.2))],
            "Neck1": [("X", 3 * math.sin(p))],
            "lift": 0.1 * math.sin(p),
            # Хвост «рулит» вверх-вниз в такт взмахам.
            **tail_wave(p, 5, "X"),
        }

    breath_keys = {
        0: {},
        8: {"Chest": -6, "Neck1": -12, "Neck2": -10, "Head": -12, "WingArm.L": -10},
        14: {"Chest": 4, "Neck1": 10, "Neck2": 8, "Head": 6, "WingArm.L": -12},
        30: {"Chest": 4, "Neck1": 11, "Neck2": 8, "Head": 8, "WingArm.L": -12},
        40: {},
    }

    # Хвост хлещет в сторону на замахе и обратно на выпаде.
    breath_tail = {0: 0, 8: -10, 14: 14, 30: 5, 40: 0}

    def breath(f):
        keys = breath_keys[f]
        pose = {b: [("Y" if b.startswith("Wing") else "X", keys.get(b, 0))] for b in breath_keys[14]}
        pose.update({f"Tail{k + 1}": [("Z", breath_tail[f] * (0.5 + 0.25 * k))] for k in range(TAIL_BONES)})
        return pose

    defeated_keys = {
        0: {},
        10: {"Chest": 6, "Neck1": 14, "Neck2": 12, "Head": 10, "WingArm.L": 20, "WingFore.L": 15, "Finger1.L": 8, "lift": -0.1},
        24: {"Chest": 12, "Spine": 6, "Neck1": 30, "Neck2": 25, "Head": 20, "WingArm.L": 45, "WingFore.L": 35, "Finger1.L": 20, "lift": -0.35},
        32: {"Chest": 12, "Spine": 6, "Neck1": 30, "Neck2": 25, "Head": 20, "WingArm.L": 45, "WingFore.L": 35, "Finger1.L": 20, "lift": -0.35},
    }

    def defeated(f):
        keys = defeated_keys[f]
        pose = {b: [("Y" if b.startswith(("Wing", "Finger")) else "X", keys.get(b, 0))] for b in defeated_keys[24] if b != "lift"}
        pose["lift"] = keys.get("lift", 0.0)
        # Хвост безвольно обвисает: −X опускает направленный назад сегмент.
        droop = {0: 0, 10: -3, 24: -7, 32: -7}[f]
        pose.update({f"Tail{k + 1}": [("X", droop)] for k in range(TAIL_BONES)})
        return pose

    make_action(arm, "Idle", list(range(0, 49, 4)), idle)
    make_action(arm, "Flap", list(range(0, 25, 2)), flap)
    make_action(arm, "Breath", list(breath_keys), breath)
    make_action(arm, "Defeated", list(defeated_keys), defeated)
    arm.animation_data.action = None


def preview(arm):
    def pose(action, frame, name, **kwargs):
        arm.animation_data.action = bpy.data.actions[action]
        bpy.context.scene.frame_set(frame)
        render_preview(name, "TEXTURE", hide=("Icosphere",), **kwargs)
        arm.animation_data.action = None
        reset_pose(arm)

    target = (0.0, 0.0, 1.6)
    render_preview("tripo_rest.png", "TEXTURE", location=(0, -9.5, 2.6), target=target, hide=("Icosphere",))
    pose("Flap", 0, "tripo_flap_up.png", target=target)
    pose("Flap", 12, "tripo_flap_down.png", target=target)
    pose("Breath", 20, "tripo_breath.png", location=(6.5, -6.5, 2.4), target=target)
    pose("Defeated", 30, "tripo_defeated.png", target=target)
    side = dict(location=(9.0, 0.5, 1.8), target=(0.0, 0.5, 1.5))
    pose("Idle", 0, "tail_idle_0.png", **side)
    pose("Idle", 12, "tail_idle_12.png", location=(0.5, 9.0, 3.5), target=(0.0, 0.5, 1.3))
    pose("Idle", 36, "tail_idle_36.png", location=(0.5, 9.0, 3.5), target=(0.0, 0.5, 1.3))


def export(arm, mesh, mouth):
    reset_pose(arm)
    activate(arm, mesh, mouth)
    os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT,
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
        export_image_quality=82,
    )
    print("EXPORTED", OUT, os.path.getsize(OUT) // 1024, "KB")


def main():
    arm, mesh = import_model()
    normalize_scale(arm, mesh)
    rename_bones(arm)
    add_tail(arm, mesh)
    mouth = add_mouth(arm)
    shrink_textures(mesh)
    build_animations(arm)
    preview(arm)
    export(arm, mesh, mouth)


main()
