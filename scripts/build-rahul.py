"""Makes the light game version of the supplied Rahul Gandhi model, with both outfits in one file.

  Blender -b --factory-startup --disable-autoexec RahulGandhi_cartoon.blend --python scripts/build-rahul.py -- out.glb

The source file is only read. Every new shape takes its colours, bone weights, normals and face
shapes from the nearest point of the detailed original, so the likeness and the rig are kept.
"""
import json, struct, sys
import bpy, bmesh
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

out = sys.argv[sys.argv.index("--") + 1]
rig = bpy.data.objects["RG_Rig"]
rig.data.pose_position = "REST"
SHAPES = ["Smile", "JawOpen", "BrowRaise"]
CALM = {"Smile": 0.5, "JawOpen": 0.6}
HEAD = 1.33
images = {}


def linear(c):
    if isinstance(c, str):
        c = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    c = np.asarray(c, dtype=float)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def pixels(image):
    if image.name not in images:
        w, h = image.size
        images[image.name] = linear(np.array(image.pixels[:], dtype=np.float32).reshape(h, w, 4)[:, :, :3])
    return images[image.name]


def paint_of(me):
    """One linear colour per vertex, from the texture or the plain material."""
    colors = np.ones((len(me.vertices), 3)) * 0.8
    mat = me.materials[0]
    shader = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    texture = next((n.image for n in mat.node_tree.nodes if n.type == "TEX_IMAGE" and n.image), None)
    if texture and me.uv_layers:
        px = pixels(texture)
        h, w = px.shape[:2]
        uv = np.zeros(len(me.loops) * 2)
        me.uv_layers.active.data.foreach_get("uv", uv)
        uv = uv.reshape(-1, 2)
        at = np.zeros(len(me.loops), dtype=int)
        me.loops.foreach_get("vertex_index", at)
        x = np.clip((uv[:, 0] % 1) * w, 0, w - 1).astype(int)
        y = np.clip((uv[:, 1] % 1) * h, 0, h - 1).astype(int)
        total, count = np.zeros((len(me.vertices), 3)), np.zeros(len(me.vertices))
        np.add.at(total, at, px[y, x])
        np.add.at(count, at, 1)
        colors = total / np.maximum(count, 1)[:, None]
    elif shader:
        colors[:] = np.array(shader.inputs["Base Color"].default_value[:3])
    return colors


class Detail:
    """Everything the light shapes need to know about one or more original pieces."""

    def __init__(self, *names):
        self.co, self.tris, self.colors, self.normals, self.weights = [], [], [], [], []
        self.moves = {s: [] for s in SHAPES}
        n = 0
        for name in names:
            ob = bpy.data.objects[name]
            me = ob.data
            me.calc_loop_triangles()
            co = np.array([v.co[:] for v in me.vertices])
            self.co.append(co)
            self.tris += [tuple(i + n for i in t.vertices) for t in me.loop_triangles]
            self.colors.append(paint_of(me))
            self.normals.append(np.array([v.normal[:] for v in me.vertices]))
            groups = [g.name for g in ob.vertex_groups]
            self.weights += [{groups[g.group]: g.weight for g in v.groups if g.weight > 1e-4} for v in me.vertices]
            for s in SHAPES:
                key = me.shape_keys and me.shape_keys.key_blocks.get(s)
                self.moves[s].append(np.array([p.co[:] for p in key.data]) - co if key else np.zeros_like(co))
            n += len(co)
        self.co, self.colors, self.normals = map(np.concatenate, (self.co, self.colors, self.normals))
        self.moves = {s: np.concatenate(m) for s, m in self.moves.items()}
        self.tree = BVHTree.FromPolygons([tuple(c) for c in self.co], self.tris)

    def keep(self, test):
        """Only the triangles whose three corners pass."""
        ok = np.array([test(c, w) for c, w in zip(self.co, self.weights)])
        self.tris = [t for t in self.tris if ok[t[0]] and ok[t[1]] and ok[t[2]]]
        self.tree = BVHTree.FromPolygons([tuple(c) for c in self.co], self.tris)
        return self


class Shape:
    def __init__(self, co, faces, colors, normals, weights, moves):
        self.co, self.faces, self.colors, self.normals, self.weights, self.moves = co, faces, colors, normals, weights, moves


def light(source, triangles, voxel=0, smooth=0, own_normals=False, edges=0, grow=0, weld=True, cuts=()):
    """A lighter copy. `voxel` first melts loose pieces into one skin; `edges` smooths ragged openings."""
    me = bpy.data.meshes.new("work")
    used = sorted({i for t in source.tris for i in t})
    new = {i: k for k, i in enumerate(used)}
    me.from_pydata([tuple(source.co[i]) for i in used], [], [tuple(new[i] for i in t) for t in source.tris])
    ob = bpy.data.objects.new("work", me)
    bpy.context.scene.collection.objects.link(ob)
    bm = bmesh.new()
    bm.from_mesh(me)
    if weld:
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    for _ in range(edges):
        rim = [v for v in bm.verts if v.is_boundary]
        moved = {v: sum((e.other_vert(v).co for e in v.link_edges if e.is_boundary), Vector()) / max(1, sum(e.is_boundary for e in v.link_edges)) for v in rim}
        for v, c in moved.items():
            v.co = v.co.lerp(c, 0.6)
    bm.to_mesh(me)
    bm.free()
    if voxel:
        m = ob.modifiers.new("melt", "REMESH")
        m.mode, m.voxel_size = "VOXEL", voxel
    if smooth:
        m = ob.modifiers.new("soft", "SMOOTH")
        m.factor, m.iterations = 0.5, smooth
    bpy.context.view_layer.update()
    ob2 = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    now = ob2.to_mesh()
    now.calc_loop_triangles()
    count = len(now.loop_triangles)
    ob2.to_mesh_clear()
    if count > triangles:
        m = ob.modifiers.new("light", "DECIMATE")
        m.ratio, m.use_collapse_triangulate = triangles / count, True
    bpy.context.view_layer.update()
    done = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    if cuts:
        bm = bmesh.new()
        bm.from_mesh(done)
        for at, away in cuts:
            bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=at, plane_no=away, clear_outer=True)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        bm.to_mesh(done)
        bm.free()
    done.calc_loop_triangles()
    co = np.array([v.co[:] for v in done.vertices])
    faces = [tuple(t.vertices) for t in done.loop_triangles]
    flat = np.array([v.normal[:] for v in done.vertices])
    colors, normals, weights, moves = [], [], [], {s: [] for s in SHAPES}
    for i, c in enumerate(co):
        hit, _, tri, _ = source.tree.find_nearest(Vector(c))
        a, b, d = (source.co[k] for k in source.tris[tri])
        p = np.array(hit)
        u, v, w = b - a, d - a, p - a
        uu, uv, vv, wu, wv = u @ u, u @ v, v @ v, w @ u, w @ v
        det = uu * vv - uv * uv
        s, t = ((vv * wu - uv * wv) / det, (uu * wv - uv * wu) / det) if abs(det) > 1e-18 else (0, 0)
        share = np.clip(np.array([1 - s - t, s, t], dtype=float), 0, 1)
        share /= share.sum()
        ids = source.tris[tri]
        colors.append(sum(source.colors[k] * f for k, f in zip(ids, share)))
        n = sum(source.normals[k] * f for k, f in zip(ids, share))
        n = n / max(1e-6, np.linalg.norm(n))
        # A wrong side of a thin cloth would turn the light around.
        normals.append(flat[i] if own_normals or n @ flat[i] < 0.3 else n)
        mix = {}
        for k, f in zip(ids, share):
            for g, x in source.weights[k].items():
                mix[g] = mix.get(g, 0) + x * f
        best = sorted(mix.items(), key=lambda x: -x[1])[:4]
        total = sum(x for _, x in best)
        weights.append({g: x / total for g, x in best})
        for name in SHAPES:
            moves[name].append(sum(source.moves[name][k] * f for k, f in zip(ids, share)))
    normals = np.array(normals)
    bpy.data.objects.remove(ob)
    return Shape(co + normals * grow, faces, np.array(colors), normals, weights, {s: np.array(m) for s, m in moves.items()})


def place(shape, center, size, shift=(0, 0, 0)):
    center = np.array(center)
    shape.co = center + (shape.co - center) * size + np.array(shift)
    for s in SHAPES:
        shape.moves[s] = shape.moves[s] * size
    return shape


def tint(shape, color, share=1.0):
    shape.colors = shape.colors * (1 - share) + linear(color) * share
    return shape


def neighbours(shape):
    near = [set() for _ in shape.co]
    for a, b, c in shape.faces:
        near[a] |= {b, c}; near[b] |= {a, c}; near[c] |= {a, b}
    return [sorted(n) or [i] for i, n in enumerate(near)]


def sculpt(shape, dark, bright, grain=0.25, rounds=3, depth=0.0022):
    """Hair as one carved shape: valleys dark, ridges bright, with a little of the original strand colours."""
    near = neighbours(shape)
    paint = shape.colors.copy()
    for _ in range(rounds):
        paint = np.array([paint[i] * 0.4 + paint[n].mean(0) * 0.6 for i, n in enumerate(near)])
    grey = paint.mean(1)
    grey = np.clip((grey - grey.mean()) / (2.2 * grey.std() + 1e-9), -1, 1)
    height = np.array([(shape.co[i] - shape.co[n].mean(0)) @ shape.normals[i] for i, n in enumerate(near)])
    height = np.array([height[i] * 0.5 + height[n].mean() * 0.5 for i, n in enumerate(near)])
    t = np.clip(0.42 + 0.42 * np.clip(height / depth, -1, 1) + grain * grey, 0, 1)[:, None]
    dark, bright = (c(shape) if callable(c) else linear(c) for c in (dark, bright))
    shape.colors = dark * (1 - t) + bright * t
    return shape


# The waistcoat is cut out of the smooth body of the kurta: straight armholes, a level hem, and it bends exactly
# like the cloth below it. The supplied one is frayed at both arms.
def armholes(widen):
    return [((side * (0.178 + widen), 0, 1.2), (side, 0, 0.16)) for side in (1, -1)]


def under_waistcoat(c, w):
    return 0.66 < c[2] < 1.15 and abs(c[0]) + 0.16 * (c[2] - 1.2) < 0.162


def off_the_arm(cloth, only=lambda c: 1):
    """A waistcoat stays on the chest when an arm goes up; only the sleeve follows the arm."""
    for c, w in zip(cloth.co, cloth.weights):
        amount = only(c)
        for side in "LR":
            for bone, share in ((f"UpperArm.{side}", 0.85), (f"Shoulder.{side}", 0.35)):
                if bone in w:
                    w["Chest"] = w.get("Chest", 0) + w[bone] * share * amount
                    w[bone] *= 1 - share * amount
        for extra in sorted(w, key=w.get)[:-4]:
            del w[extra]
        total = sum(w.values())
        for bone in w:
            w[bone] /= total
    return cloth


def slimmer(shape, amount, where):
    """Pulls cloth toward the middle of the body. Clothes have two layers, so their normals cannot be used."""
    pull = amount * where(shape.co)
    middle = np.array([0, -0.01])
    out = shape.co[:, :2] - middle
    shape.co[:, :2] -= out / np.maximum(np.linalg.norm(out, axis=1), 0.05)[:, None] * pull[:, None]
    shape.co[:, 2] -= pull * (shape.co[:, 2] > 1.12)
    return shape


def front_of(waistcoat, z):
    front = waistcoat.co[(np.abs(waistcoat.co[:, 0]) < 0.07) & (waistcoat.co[:, 1] < 0)]
    return front[np.argsort(np.abs(front[:, 2] - z))[:5]][:, 1].min() - 0.0015


def sewn_on(button, waistcoat):
    """Moves a button back onto the cloth."""
    button.co[:, 1] += front_of(waistcoat, button.co[:, 2].mean()) - button.co[:, 1].max() + 0.004
    return button


def button_strip(waistcoat):
    """A band under the buttons closes the front."""
    rows = 11
    co, faces, weights = [], [], []
    for i, z in enumerate(np.linspace(0.632, 1.165, rows)):
        y = front_of(waistcoat, z)
        near = waistcoat.weights[np.argmin(np.linalg.norm(waistcoat.co - np.array([0.01, y, z]), axis=1))]
        for x in (-0.008, 0.029):
            co.append((x, y, z))
            weights.append(near)
        if i:
            a = i * 2 - 2
            faces += [(a, a + 1, a + 2), (a + 1, a + 3, a + 2)]
    co = np.array(co)
    return Shape(co, faces, np.tile(linear("#2a2b36"), (len(co), 1)), np.tile([0, -1.0, 0.1], (len(co), 1)) / np.linalg.norm([1, 0.1]), weights, {s: np.zeros_like(co) for s in SHAPES})


def warm(shape, amount=1.27):
    """The game's light is cooler and darker than the studio light the skin was painted for."""
    grey = shape.colors.mean(1, keepdims=True)
    shape.colors = np.clip((grey + (shape.colors - grey) * 1.1) * np.array([amount, amount * 0.99, amount * 0.97]), 0, 1)
    return shape


def join(name, shapes, faces_move):
    if faces_move:
        for s in shapes:
            # The original always grins. Here the grin and the open mouth are added to a calm face.
            s.co = s.co - CALM["Smile"] * s.moves["Smile"] - CALM["JawOpen"] * s.moves["JawOpen"]
            for k, x in CALM.items():
                s.moves[k] = s.moves[k] * (1 + x)
    co = np.concatenate([s.co for s in shapes])
    faces, n = [], 0
    for s in shapes:
        faces += [tuple(i + n for i in f) for f in s.faces]
        n += len(s.co)
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(c) for c in co], [], faces)
    colors = me.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    rgba = np.ones((n, 4), dtype=np.float32)
    rgba[:, :3] = np.clip(np.concatenate([s.colors for s in shapes]), 0, 1)
    colors.data.foreach_set("color", rgba.ravel())
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.normals_split_custom_set_from_vertices([tuple(v) for v in np.concatenate([s.normals for s in shapes])])
    mat = bpy.data.materials.new(name + "_paint")
    mat.use_nodes = True
    node = mat.node_tree.nodes.new("ShaderNodeVertexColor")
    node.layer_name = "Color"
    mat.node_tree.links.new(node.outputs["Color"], mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    for bone in rig.data.bones:
        ob.vertex_groups.new(name=bone.name)
    for i, w in enumerate(x for s in shapes for x in s.weights):
        for g, x in w.items():
            ob.vertex_groups[g].add([i], x, "REPLACE")
    if faces_move:
        ob.shape_key_add(name="Basis")
        for s in SHAPES:
            key = ob.shape_key_add(name=s)
            key.data.foreach_set("co", (co + np.concatenate([x.moves[s] for x in shapes])).ravel())
            key.value = 0
    ob.parent = rig
    ob.modifiers.new("Armature", "ARMATURE").object = rig
    print("PIECE", name, len(faces), "triangles", n, "vertices")
    return ob


of_head = lambda c, w: c[2] > 1.15 and (w.get("Head", 0) + w.get("Neck", 0) > 0.35 or abs(c[0]) < 0.075) and (c[2] > 1.31 or abs(c[0]) < 0.088)
arm = lambda c, w, start: abs(c[0]) > start and c[2] < 1.3

def eyelids(white, front):
    """The original lid slides down and leaves the top of the eye open. Here a still lid frames the eye, and a
    second one is closed by the "lids" bone, which fighter-face.ts already moves for the other fighters."""
    low, high = white.co.min(0), white.co.max(0)
    middle, r = (low + high) / 2, (high - low) / 2 * 1.05
    r[1] = middle[1] - front + 0.002
    across, down = 14, 7
    skin, lash = linear("#b6764f"), linear("#2a1a15")

    def shell(top, edge, size, bone):
        co, normals, faces, colors = [], [], [], []
        for j in range(down + 1):
            for i in range(across + 1):
                a = np.radians(-88 + 176 * i / across)
                t = top + (edge(np.sin(a) ** 2) - top) * (j / down)
                n = np.array([np.sin(a) * np.cos(t), -np.cos(a) * np.cos(t), np.sin(t)])
                co.append(middle + n * r * size)
                normals.append(n)
                colors.append(lash if j == down else skin)
                if i < across and j < down:
                    p, q = j * (across + 1) + i, (j + 1) * (across + 1) + i
                    faces += [(p, q, p + 1), (p + 1, q, q + 1)]
        return Shape(np.array(co), faces, np.array(colors), np.array(normals), [{bone: 1.0}] * len(co), {s: np.zeros((len(co), 3)) for s in SHAPES})

    still = shell(np.radians(89), lambda side: np.radians(34) - 0.25 * side, 1.0, "Head")
    moving = shell(np.radians(89), lambda side: np.radians(-52) * (1 - 0.35 * side), 1.02, "Lids")
    return [still, moving]


bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
bone = rig.data.edit_bones.new("Lids")
eye = bpy.data.objects["Eye_L"].data
eye_z = [v.co[2] for v in eye.vertices]
LID_TOP = (min(eye_z) + max(eye_z)) / 2 + (max(eye_z) - min(eye_z)) / 2 * 1.2 * 1.07
bone.head, bone.tail = (0, -0.13, LID_TOP), (0, -0.13, LID_TOP + 0.03)
bone.parent = rig.data.edit_bones["Head"]
bpy.ops.object.mode_set(mode="OBJECT")

# --- the face -------------------------------------------------------------------------------
eye_parts = {}
for side, sign in (("L", 1), ("R", -1)):
    eye_co = Detail(f"Eye_{side}").co
    middle = (eye_co.min(0) + eye_co.max(0)) / 2
    big = lambda s: place(s, middle, 1.2)
    white, iris, pupil = (big(light(Detail(f"{part}_{side}"), n)) for part, n in (("Eye", 260), ("Iris", 110), ("Pupil", 80)))
    tint(white, "#fffdf8")
    tint(iris, "#6b3a1c", 0.6)
    # The sparkle sits on the pupil instead of floating in front of it.
    glint = big(light(Detail(f"Glint_{side}"), 60))
    glint.co[:, 1] = pupil.co[:, 1].min() + (glint.co[:, 1] - glint.co[:, 1].min()) * 0.3 - 0.0012
    eye_parts[side] = {"still": [white, iris, pupil, glint], "lids": eyelids(white, min(x.co[:, 1].min() for x in (iris, pupil, glint)))}

brows = []
for side, sign in (("L", 1), ("R", -1)):
    brow = light(Detail(f"Brow_{side}"), 200)
    # Friendly brows: the inner ends go up, the outer ends relax.
    along = np.clip((np.abs(brow.co[:, 0]) - 0.01) / 0.08, 0, 1)
    brow.co[:, 2] += 0.013 - 0.012 * along
    brow.moves["BrowRaise"][:, 2] = 0.017 - 0.004 * along
    brow.moves["BrowRaise"][:, 1] = 0.002
    brows.append(brow)

def beard_grey(low, high):
    """Dark at the ears, salt and pepper around the chin."""
    def paint(shape):
        chin = np.clip((1.45 - shape.co[:, 2]) / 0.13, 0, 1)[:, None] ** 1.2
        return linear(low) * (1 - chin) + linear(high) * chin
    return paint


beard = sculpt(light(Detail("Beard_Base", "Beard_Tufts"), 3000, voxel=0.0032, own_normals=True), beard_grey("#1f1a18", "#38322f"), beard_grey("#4f4540", "#b3aba4"), grain=0.35, depth=0.0014)
moustache = light(Detail("Moustache_L", "Moustache_R", "Moustache_Strand1_L", "Moustache_Strand1_R"), 560, voxel=0.0026, smooth=2, own_normals=True)
moustache = sculpt(moustache, "#4a423d", "#8d847d", grain=0.15)
# Lies on the lip instead of standing out like the peak of a cap.
moustache.co[:, 1] = np.maximum(moustache.co[:, 1], -0.172 + 0.9 * np.abs(moustache.co[:, 0]) ** 1.5)
moustache.co[:, 2] -= 0.004 * np.clip(np.abs(moustache.co[:, 0]) / 0.05, 0, 1)

skin = warm(light(Detail("Body").keep(of_head), 3700))
for i, c in enumerate(skin.co):
    # The neck keeps its own size below the larger head.
    if c[2] < 1.31 and abs(c[0]) < 0.095:
        w = skin.weights[i]
        w["Neck"] = w.get("Neck", 0) + w.pop("Head", 0)

face = join("Face", [
    skin, beard, moustache, *brows,
    light(Detail("Lower_Lip"), 220), light(Detail("Mouth_Cavity"), 260), light(Detail("Tongue"), 160),
    *eye_parts["L"]["lids"], *eye_parts["R"]["lids"],
], True)

hair = sculpt(light(Detail("Hair_Base", "Hair_Locks"), 4000, voxel=0.003, own_normals=True), "#0d0908", "#4a342b", grain=0.12, depth=0.0013)
details = join("Details", [
    hair, *eye_parts["L"]["still"], *eye_parts["R"]["still"], tint(light(Detail("Teeth"), 200), "#fffaf0", 0.8), light(Detail("Shoes"), 1500),
], False)

# --- the outfits ----------------------------------------------------------------------------
polo = join("Outfit_Polo", [
    slimmer(tint(light(Detail("Polo_Shirt"), 2600), "#eeeae2", 0.45), -0.008, lambda co: np.clip((0.82 - co[:, 2]) / 0.06, 0, 1) * (np.abs(co[:, 0]) < 0.26)), tint(light(Detail("Polo_Collar"), 480), "#ffffff", 0.7), light(Detail("Placket_Polo"), 120),
    *[tint(light(Detail(f"Polo_Button_{i}"), 60), "#8f8a80") for i in range(3)],
    slimmer(tint(light(Detail("Trousers"), 1600), "#2f3d63", 0.6), 0.008, lambda co: np.clip((co[:, 2] - 0.69) / 0.03, 0, 1)),
    warm(light(Detail("Body").keep(lambda c, w: arm(c, w, 0.27)), 2500)),
], False)
waistcoat = off_the_arm(tint(light(Detail("Alt_Kurta"), 3600, smooth=2, grow=0.013, cuts=[*armholes(0), ((0, 0, 0.615), (0, 0, -1))]), "#292a36"))
kurta = join("Outfit_Kurta", [
    slimmer(off_the_arm(tint(light(Detail("Alt_Kurta").keep(lambda c, w: not under_waistcoat(c, w)), 2000, edges=14), "#f1ede4", 0.45), lambda c: np.clip((0.215 - abs(c[0]) - 0.16 * (c[2] - 1.2)) / 0.03, 0, 1)), 0.01,
            lambda co: (co[:, 2] > 0.63) * np.clip((0.21 - np.abs(co[:, 0]) - 0.16 * (co[:, 2] - 1.2)) / 0.02, 0, 1)),
    waistcoat, button_strip(waistcoat), tint(light(Detail("Alt_Stand_Collar"), 300, grow=0.004), "#24252f"),
    *[sewn_on(tint(light(Detail(f"Alt_Button_{i}"), 60), "#777a88"), waistcoat) for i in range(6)],
    light(Detail("Alt_Trousers").keep(lambda c, w: c[2] < 0.6), 1200),
    warm(light(Detail("Body").keep(lambda c, w: arm(c, w, 0.52)), 1700)),
], False)

# --- export ---------------------------------------------------------------------------------
clips = {"idle": "Idle", "walk": "Walk", "talking": "Talk", "greeting": "Gesture_Wave"}
for action in list(bpy.data.actions):
    if action.name not in clips:
        bpy.data.actions.remove(action)
rig.data.pose_position = "POSE"
if rig.animation_data:
    rig.animation_data.action = None
    for track in list(rig.animation_data.nla_tracks):
        rig.animation_data.nla_tracks.remove(track)
for bone in rig.pose.bones:
    bone.matrix_basis.identity()
bpy.context.view_layer.update()
for ob in bpy.data.objects:
    ob.select_set(ob in (rig, face, details, polo, kurta))
for ob in (rig, face, details, polo, kurta):
    ob.hide_set(False)
    ob.hide_render = False
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_texcoords=False, export_materials="EXPORT",
                          export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_morph=True, export_morph_normal=False, export_animations=True, export_animation_mode="ACTIONS",
                          export_force_sampling=True, export_frame_step=2, export_skins=True, export_yup=True)

# --- names the game knows, and only the animation data that moves something ---------------------
data = open(out, "rb").read()
size = struct.unpack("<I", data[12:16])[0]
gltf, blob = json.loads(data[20:20 + size]), data[28 + size:]
bones = {"Hips": "hips", "Spine": "spine", "Chest": "chest", "Neck": "neck", "Head": "head", "Shoulder": "shoulder", "UpperArm": "upper_arm", "LowerArm": "forearm",
         "Hand": "hand", "UpperLeg": "thigh", "LowerLeg": "shin", "Foot": "foot", "Toe": "toe", "Lids": "lids"}
for node in gltf["nodes"]:
    stem, _, side = node["name"].partition(".")
    node["name"] = bones.get(stem, stem.lower() if side else stem) + (f".{side}" if side else "")
for mesh in gltf["meshes"]:
    names = mesh.get("extras", {}).get("targetNames")
    if names:
        mesh["extras"]["targetNames"] = ["MouthOpen" if n == "JawOpen" else n for n in names]


def values(i):
    a = gltf["accessors"][i]
    v = gltf["bufferViews"][a["bufferView"]]
    k = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}[a["type"]]
    start = v.get("byteOffset", 0) + a.get("byteOffset", 0)
    return np.frombuffer(blob, dtype=np.float32, count=a["count"] * k, offset=start).reshape(-1, k)


rest = {"translation": [0, 0, 0], "rotation": [0, 0, 0, 1], "scale": [1, 1, 1]}


def moves(clip, channel):
    node, way = gltf["nodes"][channel["target"]["node"]], channel["target"]["path"]
    track = values(clip["samplers"][channel["sampler"]]["output"])
    return way != "scale" and np.abs(track - np.array(node.get(way, rest[way]))).max() >= 1e-3


# A bone that moves in one clip is kept in all of them, also where it stands still. Otherwise the legs would
# stay wherever the stumbling walk left them.
busy = {(c["target"]["node"], c["target"]["path"]) for clip in gltf["animations"] for c in clip["channels"] if moves(clip, c)}
for clip in gltf["animations"]:
    clip["name"] = clips[clip["name"]]
    channels, samplers = [], []
    for channel in clip["channels"]:
        if (channel["target"]["node"], channel["target"]["path"]) not in busy:
            continue
        samplers.append(clip["samplers"][channel["sampler"]])
        channels.append({**channel, "sampler": len(samplers) - 1})
    clip["channels"], clip["samplers"] = channels, samplers

# --- the way the game holds arms, hands and head ------------------------------------------------
def times(a, b):
    ax, ay, az, aw = np.moveaxis(np.asarray(a, dtype=float), -1, 0)
    bx, by, bz, bw = np.moveaxis(np.asarray(b, dtype=float), -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)


def turn(axis, angle):
    axis = np.array(axis, dtype=float) / np.linalg.norm(axis)
    return np.array([*(axis * np.sin(angle / 2)), np.cos(angle / 2)])


back = lambda q: np.asarray(q) * np.array([-1, -1, -1, 1])
spin = lambda q, v: times(times(q, [*v, 0]), back(q))[:3]
index = {n["name"]: i for i, n in enumerate(gltf["nodes"])}
above = {c: i for i, n in enumerate(gltf["nodes"]) for c in n.get("children", [])}
local = lambda i: np.array(gltf["nodes"][i].get("rotation", rest["rotation"]), dtype=float)


def chain(name):
    i, path = index[name], []
    while i is not None:
        path.insert(0, i)
        i = above.get(i)
    return path


def at_rest(name):
    q, p = np.array([0, 0, 0, 1.0]), np.zeros(3)
    for i in chain(name):
        p = p + spin(q, gltf["nodes"][i].get("translation", rest["translation"]))
        q = times(q, local(i))
    return p


# fighter-rig-3d.ts lowers the arms of every model by the same rule. These clips already lower them,
# so that part is taken out beforehand and the arms end up exactly where the animator put them.
new_tracks = {}
for clip in gltf["animations"]:
    tracks = {gltf["nodes"][c["target"]["node"]]["name"]: c["sampler"] for c in clip["channels"] if c["target"]["path"] == "rotation"}
    if clip["name"] == "Walk":
        continue
    clock = max((values(clip["samplers"][s]["input"])[:, 0] for s in tracks.values()), key=len)
    length = len(clock)

    def track(i):
        """The turns of one bone at every moment of the clip; bones that hold still have only two keys."""
        name = gltf["nodes"][i]["name"]
        if name not in tracks:
            return np.repeat(local(i)[None], length, 0)
        sampler = clip["samplers"][tracks[name]]
        turns = values(sampler["output"]).astype(float)
        moments = values(sampler["input"])[:, 0]
        q = np.stack([np.interp(clock, moments, turns[:, k]) for k in range(4)], 1)
        return q / np.linalg.norm(q, axis=1, keepdims=True)

    for side, sign in (("L", 1), ("R", -1)):
        d = at_rest(f"hand.{side}") - at_rest(f"upper_arm.{side}")
        spread = max(0, np.arctan2(np.hypot(d[0], d[2]), -d[1]) - 0.3)
        for name, undo in ((f"upper_arm.{side}", turn([0, 0, 1], sign * spread)), (f"forearm.{side}", turn([1, 0, 0], 0.38))):
            parent = np.repeat([[0, 0, 0, 1.0]], length, 0)
            for i in chain(name)[:-1]:
                parent = times(parent, track(i))
            fixed = times(times(times(back(parent), undo), parent), track(index[name]))
            new_tracks[clip["name"], name] = fixed.astype(np.float32)
for clip in gltf["animations"]:
    for name in (f"{b}.{s}" for b in ("upper_arm", "forearm") for s in "LR"):
        fixed = new_tracks.get((clip["name"], name))
        if fixed is None:
            continue
        channel = next((c for c in clip["channels"] if c["target"] == {"node": index[name], "path": "rotation"}), None)
        full = max(clip["samplers"], key=lambda s: len(values(s["input"])))
        i = len(gltf["accessors"])
        gltf["accessors"].append({"bufferView": len(gltf["bufferViews"]), "componentType": 5126, "count": len(fixed), "type": "VEC4"})
        blob += b"\0" * (-len(blob) % 4)
        gltf["bufferViews"].append({"buffer": 0, "byteOffset": len(blob), "byteLength": fixed.nbytes})
        blob += fixed.tobytes()
        clip["samplers"].append({"input": full["input"], "output": i, "interpolation": "LINEAR"})
        if channel:
            channel["sampler"] = len(clip["samplers"]) - 1
        else:
            clip["channels"].append({"target": {"node": index[name], "path": "rotation"}, "sampler": len(clip["samplers"]) - 1})
    # Samplers that were replaced are dropped.
    live = sorted({c["sampler"] for c in clip["channels"]})
    clip["samplers"] = [clip["samplers"][i] for i in live]
    for c in clip["channels"]:
        c["sampler"] = live.index(c["sampler"])

# Relaxed fingers, and a head that can be read on a phone, like the other fighters.
for side, sign in (("L", -1), ("R", 1)):
    for finger, bend in (("index", 12), ("middle", 16), ("ring", 19), ("pinky", 22), ("thumb", 8)):
        for joint in (1, 2, 3):
            node = gltf["nodes"][index[f"{finger}{joint}.{side}"]]
            node["rotation"] = [float(x) for x in times(local(index[f"{finger}{joint}.{side}"]), turn([0.5 * sign, 0, 0.86], sign * np.radians(bend)))]
gltf["nodes"][index["head"]]["scale"] = [HEAD] * 3

used = set()
for mesh in gltf["meshes"]:
    for p in mesh["primitives"]:
        used |= {p["indices"], *p["attributes"].values(), *(i for t in p.get("targets", []) for i in t.values())}
used |= {s["inverseBindMatrices"] for s in gltf["skins"]} | {i for a in gltf["animations"] for s in a["samplers"] for i in (s["input"], s["output"])}
packed, views, accessors, new = bytearray(), [], [], {}
for i in sorted(used):
    a = dict(gltf["accessors"][i])
    if "bufferView" in a:
        v = dict(gltf["bufferViews"][a["bufferView"]])
        start = v.get("byteOffset", 0)
        packed += b"\0" * (-len(packed) % 4)
        part = blob[start:start + v["byteLength"]]
        v["byteOffset"] = len(packed)
        packed += part
        a["bufferView"] = len(views)
        views.append(v)
    if "sparse" in a:
        a["sparse"] = json.loads(json.dumps(a["sparse"]))
        for part in ("indices", "values"):
            v = dict(gltf["bufferViews"][a["sparse"][part]["bufferView"]])
            start = v.get("byteOffset", 0)
            packed += b"\0" * (-len(packed) % 4)
            chunk = blob[start:start + v["byteLength"]]
            v["byteOffset"] = len(packed)
            packed += chunk
            a["sparse"][part]["bufferView"] = len(views)
            views.append(v)
    new[i] = len(accessors)
    accessors.append(a)
for mesh in gltf["meshes"]:
    for p in mesh["primitives"]:
        p["indices"] = new[p["indices"]]
        p["attributes"] = {k: new[i] for k, i in p["attributes"].items()}
        if "targets" in p:
            p["targets"] = [{k: new[i] for k, i in t.items()} for t in p["targets"]]
for s in gltf["skins"]:
    s["inverseBindMatrices"] = new[s["inverseBindMatrices"]]
for a in gltf["animations"]:
    for s in a["samplers"]:
        s["input"], s["output"] = new[s["input"]], new[s["output"]]
packed += b"\0" * (-len(packed) % 4)
gltf["accessors"], gltf["bufferViews"], gltf["buffers"] = accessors, views, [{"byteLength": len(packed)}]
text = json.dumps(gltf, separators=(",", ":")).encode()
text += b" " * (-len(text) % 4)
with open(out, "wb") as f:
    f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(packed)) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(packed), b"BIN\0") + packed)
print("DONE", len(packed) + len(text) + 28, "bytes")
