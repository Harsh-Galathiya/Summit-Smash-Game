"""Sculpts the Narendra Modi fighter from nothing: an original cartoon, no scans, photos or downloaded parts.

  Blender -b --factory-startup --python scripts/build-modi.py -- modi_character.blend modi_character.glb

Every body part is a solid described by a formula (a "field": negative inside, positive outside). The field is turned
into a skin of even squares, lightened to a phone-friendly number of triangles and laid back onto the exact surface,
so creases, folds and strands of hair stay smooth. Units are metres; the fighter looks toward -Y.
"""
import sys
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

blend_file, glb_file = sys.argv[sys.argv.index("--") + 1:][:2]
A = np.array
rng = np.random.default_rng(7)


def linear(c):
    c = A([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


# --- fields -----------------------------------------------------------------------------------
def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def melt(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def cut(a, b, k=0.004):
    return -melt(-a, -b, k)


def egg(p, c, r):
    q = (p - A(c)) / A(r)
    k = np.linalg.norm(q, axis=1)
    return k * (k - 1) / np.maximum(np.linalg.norm(q / A(r), axis=1), 1e-9)


def rod(p, a, b, ra, rb):
    a, b = A(a, dtype=float), A(b, dtype=float)
    t = np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * (b - a), axis=1) - lerp(ra, rb, t)


def both(p):
    """Left and right are the same shape."""
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    return q


# --- the skeleton: joints -----------------------------------------------------------------------
HIPS, SPINE, CHEST, NECK, HEAD = 0.655, 0.765, 0.915, 1.175, 1.285
SHOULDER = A([0.186, 0.0, 1.128])
HANG = 0.27
DOWN = A([np.sin(HANG), 0.0, -np.cos(HANG)])
ELBOW = SHOULDER + DOWN * 0.272
WRIST = ELBOW + DOWN * 0.243
HIP, KNEE, ANKLE = A([0.088, 0, 0.64]), A([0.094, -0.012, 0.355]), A([0.1, 0.012, 0.075])
# The palm looks at the body, the thumb points forward.
PALM = np.cross(DOWN, A([0, -1.0, 0]))
PALM = PALM * -np.sign(PALM[0])
THUMB = A([0, -1.0, 0])
FINGERS = {"index": (0.029, 0.062), "middle": (0.0095, 0.071), "ring": (-0.0105, 0.066), "pinky": (-0.030, 0.052)}
BIG = 1.16


def in_hand(d, s, n):
    return WRIST + (DOWN * d + THUMB * s + PALM * n) * BIG


def finger_line(name):
    side, length = FINGERS[name]
    base = in_hand(0.076 - abs(side) * 0.12, side, 0)
    middle = in_hand(0.076 + length * 0.5, side * 1.04, 0.002)
    return base, middle, in_hand(0.076 + length, side * 1.02, 0.010)


THUMBS = in_hand(0.022, 0.028, 0.004), in_hand(0.055, 0.054, 0.010), in_hand(0.085, 0.060, 0.014)

# --- head -----------------------------------------------------------------------------------------
EYE, EYE_R = A([0.0600, -0.100, 1.480]), A([0.0410, 0.0365, 0.0375])


def skull(p):
    q = both(p)
    d = melt(egg(p, (0, 0.018, 1.505), (0.153, 0.162, 0.163)), egg(p, (0, -0.026, 1.385), (0.126, 0.116, 0.112)), 0.06)
    d = melt(d, egg(q, (0.082, -0.090, 1.418), (0.053, 0.050, 0.047)), 0.03)
    d = melt(d, egg(q, (0.048, -0.118, 1.536), (0.062, 0.030, 0.020)), 0.035)
    d = cut(d, -egg(q, (EYE[0], -0.176, 1.480), (0.045, 0.036, 0.032)), 0.022)
    return melt(d, rod(p, (0, 0.004, 1.31), (0, 0.0, 1.10), 0.068, 0.078), 0.03)


def nose(p):
    q = both(p)
    d = melt(rod(p, (0, -0.132, 1.518), (0, -0.176, 1.446), 0.015, 0.022), egg(p, (0, -0.184, 1.434), (0.0285, 0.027, 0.0245)), 0.018)
    d = melt(d, egg(q, (0.026, -0.166, 1.428), (0.0175, 0.022, 0.0155)), 0.012)
    return d


def ear(p):
    q = both(p)
    t = 0.22
    q = np.stack([q[:, 0], q[:, 1] * np.cos(t) - (q[:, 2] - 1.45) * np.sin(t), q[:, 1] * np.sin(t) + (q[:, 2] - 1.45) * np.cos(t)], 1)
    d = melt(egg(q, (0.164, 0.012, 0.012), (0.018, 0.034, 0.041)), egg(q, (0.158, 0.004, -0.030), (0.015, 0.020, 0.023)), 0.014)
    return cut(d, -egg(q, (0.183, 0.002, 0.006), (0.016, 0.018, 0.028)), 0.008)


def skin(p):
    return melt(melt(skull(p), nose(p), 0.022), ear(p), 0.012)


def beard_mask(p):
    x = np.abs(p[:, 0])
    line = 1.392 + 0.090 * step(0.066, 0.140, x)
    m = step(line + 0.008, line - 0.022, p[:, 2]) * step(0.034, -0.012, p[:, 1] - 0.03 * step(1.36, 1.30, p[:, 2]))
    return m * step(1.232, 1.262, p[:, 2] + 0.25 * np.maximum(0, -0.03 - p[:, 1]))


def beard_strands(p):
    way = np.arctan2(p[:, 0], -(p[:, 1] - 0.03))
    return np.sin(way * 34 + 0.55 * np.sin(p[:, 2] * 60) + 6 * p[:, 2]) * 0.6 + np.sin(way * 17 - p[:, 2] * 34 + 2) * 0.4


def beard(p):
    m = beard_mask(p)
    soft = np.exp(-((p[:, 0] / 0.046) ** 2 + ((p[:, 2] - 1.358) / 0.017) ** 2))
    d = skull(p) - lerp(-0.013, 0.0125 - 0.004 * soft, m) - 0.0021 * m * beard_strands(p) * (1 - soft)
    chin = egg(p, (0, -0.100, 1.284), (0.076, 0.052, 0.036)) - 0.0021 * beard_strands(p)
    # Neatly trimmed: round from every side.
    return cut(melt(d, chin, 0.03), egg(p, (0, -0.022, 1.424), (0.152, 0.158, 0.180)) - 0.05 * step(1.325, 1.40, p[:, 2]) - 0.0021 * beard_strands(p), 0.012)


def moustache_strands(p):
    return np.sin(np.abs(p[:, 0]) * 250 + (p[:, 2] - 1.39) * 330)


def moustache(p):
    q = both(p)
    d = melt(rod(q, (0.010, -0.171, 1.399), (0.040, -0.158, 1.389), 0.0155, 0.0150), rod(q, (0.040, -0.158, 1.389), (0.076, -0.128, 1.366), 0.0150, 0.0070), 0.010)
    return cut(d, 0.0035 - np.abs(p[:, 0]), 0.006) - 0.0012 * moustache_strands(p)


def hair_way(p):
    # Straight back over the top, then down behind the head.
    low = 0.42 * step(-0.03, 0.14, p[:, 1])
    return np.arctan2(p[:, 0], p[:, 2] - 1.47 + low) * (1 + low / 0.19)


def hair_mask(p):
    line = np.interp(p[:, 2], [1.33, 1.41, 1.455, 1.485, 1.53, 1.575, 1.61, 1.64], [0.062, 0.056, 0.030, -0.046, -0.050, -0.040, -0.068, -0.098])
    line = line + 0.006 * np.sin(np.arctan2(p[:, 0], p[:, 2] - 1.47) * 9 + 1) + 0.02 * np.exp(-(((np.abs(p[:, 0]) - 0.09) / 0.03) ** 2)) * step(1.56, 1.6, p[:, 2])
    return step(-0.006, 0.020, p[:, 1] - line) * step(1.318, 1.345, p[:, 2])


def hair_strands(p):
    way = hair_way(p)
    return np.sin(way * 19 + 1.3 * np.sin(p[:, 1] * 24) + 0.6) * 0.6 + np.sin(way * 37 - 14 * p[:, 1]) * 0.4


def hair(p):
    m = hair_mask(p)
    thick = 0.017 + 0.011 * step(1.56, 1.66, p[:, 2]) + 0.012 * step(0.05, 0.16, p[:, 1])
    d = skull(p) - lerp(-0.015, thick, m) - 0.0032 * m * hair_strands(p)
    # Combed up and back from the forehead, with full ends at the neck.
    wave = egg(p, (0, -0.040, 1.655), (0.108, 0.068, 0.033)) - 0.0034 * hair_strands(p)
    ends = egg(p, (0, 0.128, 1.372), (0.112, 0.046, 0.042)) - 0.0034 * hair_strands(p)
    return melt(melt(d, wave, 0.028), ends, 0.03)


def on_face(x, z, start=-0.26):
    p = A([[x, start, z]], dtype=float)
    for _ in range(80):
        p[:, 1] += np.clip(skin(p) * 0.7, -0.003, 0.02)
    return p[0]


BROW = [on_face(x, z) for x, z in ((0.022, 1.541), (0.058, 1.557), (0.103, 1.538))]


def brow_hairs(p):
    return np.sin(np.abs(p[:, 0]) * 300 + p[:, 2] * 210)


def brow(p):
    q = both(p)
    return melt(rod(q, BROW[0], BROW[1], 0.0088, 0.0098), rod(q, BROW[1], BROW[2], 0.0098, 0.0046), 0.008) - 0.0005 * brow_hairs(p)


# --- clothes ------------------------------------------------------------------------------------------
LEVEL = [0.38, 0.50, 0.62, 0.74, 0.86, 0.97, 1.06, 1.12, 1.165, 1.20]
WIDE = [0.192, 0.180, 0.170, 0.166, 0.171, 0.178, 0.178, 0.150, 0.095, 0.078]
DEEP = [0.142, 0.134, 0.129, 0.133, 0.139, 0.134, 0.120, 0.101, 0.082, 0.074]
AHEAD = [-0.004, -0.006, -0.012, -0.021, -0.024, -0.015, -0.006, 0, 0, 0]


def torso(p):
    z = p[:, 2]
    rx, ry, cy = (np.interp(z, LEVEL, v) for v in (WIDE, DEEP, AHEAD))
    rho = (np.abs(p[:, 0] / rx) ** 2.3 + np.abs((p[:, 1] - cy) / ry) ** 2.3) ** (1 / 2.3)
    d = cut((rho - 1) * np.minimum(rx, ry), z - 1.185, 0.01)
    return melt(d, rod(both(p), (0.09, 0, 1.118), (0.176, 0, 1.112), 0.066, 0.060), 0.04)


def folds(p):
    way = np.arctan2(p[:, 0], -p[:, 1])
    low = step(0.66, 0.42, p[:, 2])
    return low * (np.sin(way * 9 + 0.7) * 0.7 + np.sin(way * 5 + 2.2) * 0.5)


def along_arm(p):
    return (both(p) - SHOULDER) @ DOWN


def sleeve(p):
    q = both(p)
    s = along_arm(p)
    d = rod(q, SHOULDER + A([-0.012, 0, -0.006]), SHOULDER + DOWN * 0.34, 0.060, 0.071)
    d = d - 0.0032 * np.sin(s * 74 + 2.4 * np.sin(np.arctan2(q[:, 1], q[:, 0] - 0.22) * 2)) * step(0.02, 0.12, s)
    return cut(d, s - 0.222, 0.008)


def kurta(p):
    d = torso(p) - 0.0085 * folds(p)
    d = cut(d, 0.398 + 0.012 * np.cos(np.arctan2(p[:, 0], -p[:, 1]) * 2) - p[:, 2], 0.008)
    # Slits at both sides.
    return cut(d, 0.006 + 0.10 * np.maximum(0, 0.53 - p[:, 2]) - np.abs(p[:, 1] + 0.004) - 10 * np.maximum(0, p[:, 2] - 0.53), 0.006)


def jacket(p):
    z, x = p[:, 2], np.abs(p[:, 0])
    d = torso(p) - 0.0165 - 0.0018 * np.sin(z * 60 + 3 * x / 0.1) * step(0.95, 0.75, z)
    d = cut(d, x - np.interp(z, [0.90, 0.965, 1.03, 1.09, 1.15], [0.30, 0.196, 0.168, 0.157, 0.149]), 0.010)
    d = cut(d, 0.648 - z - 0.012 * step(0.05, 0.15, x), 0.008)
    # The front corners are rounded and fall open below the last button.
    d = cut(d, np.where((p[:, 1] < 0) & (z < 0.725), (0.725 - z) * 0.42 - x, -1), 0.004)
    # Room for the neck.
    return cut(d, -rod(p, (0, 0.0, 1.14), (0, -0.02, 1.30), 0.080, 0.125), 0.012)


def collar(p):
    ring = np.hypot(p[:, 0] / 1.0, (p[:, 1] + 0.004) / 0.96) - 0.0885 + 0.10 * (p[:, 2] - 1.17)
    d = cut(np.abs(ring) - 0.0085, np.abs(p[:, 2] - 1.168 - 0.10 * p[:, 1]) - 0.038, 0.006)
    return cut(d, np.where(p[:, 1] < 0, 0.007 + 0.32 * np.maximum(0, p[:, 2] - 1.155) - np.abs(p[:, 0]), -1), 0.006)


def inner_collar(p):
    ring = np.hypot(p[:, 0], (p[:, 1] + 0.004) / 0.96) - 0.0775 + 0.10 * (p[:, 2] - 1.17)
    d = cut(np.abs(ring) - 0.005, np.abs(p[:, 2] - 1.182 - 0.10 * p[:, 1]) - 0.034, 0.005)
    return cut(d, np.where(p[:, 1] < 0, 0.003 + 0.20 * np.maximum(0, p[:, 2] - 1.17) - np.abs(p[:, 0]), -1), 0.005)


def trousers(p):
    q = both(p)
    wrinkle = 0.0042 * np.sin(p[:, 2] * 175 + 1.2 * np.sin(np.arctan2(q[:, 0] - 0.1, q[:, 1]) * 2)) * step(0.27, 0.15, p[:, 2])
    d = melt(rod(q, HIP, KNEE, 0.082, 0.064), rod(q, KNEE, ANKLE, 0.064, 0.047), 0.02) - wrinkle
    return cut(cut(d, 0.068 - p[:, 2], 0.006), p[:, 2] - 0.60)


def shoe(p):
    q = both(p) - A([0.103, 0, 0])
    q[:, 0] -= -0.10 * (q[:, 1] + 0.02)
    d = melt(egg(q, (0, -0.052, 0.030), (0.047, 0.104, 0.040)), egg(q, (0, 0.022, 0.040), (0.044, 0.046, 0.044)), 0.03)
    d = melt(d, rod(q, (0, -0.142, 0.030), (0, -0.166, 0.054), 0.020, 0.008), 0.02)
    d = cut(d, 0.0025 - q[:, 2], 0.004)
    # The opening for the foot.
    return cut(d, -egg(q, (0, 0.004, 0.086), (0.040, 0.054, 0.028)), 0.006)


def sole(p):
    q = both(p) - A([0.103, 0, 0])
    q[:, 0] -= -0.10 * (q[:, 1] + 0.02)
    d = melt(egg(q, (0, -0.052, 0.012), (0.051, 0.110, 0.05)), egg(q, (0, 0.022, 0.012), (0.048, 0.051, 0.05)), 0.03)
    return cut(d, np.abs(q[:, 2] - 0.007) - 0.0065, 0.004)


def forearm(p):
    q = both(p)
    return melt(rod(q, SHOULDER + DOWN * 0.18, ELBOW + DOWN * 0.03, 0.043, 0.0435), rod(q, ELBOW + DOWN * 0.03, WRIST + DOWN * 0.01, 0.0435, 0.031), 0.02)


def hand(p):
    q = both(p) - WRIST
    d, s, n = (q @ DOWN) / BIG, (q @ THUMB) / BIG, (q @ PALM) / BIG
    local = np.stack([d, s, n], 1)
    out = melt(egg(local, (0.047, 0.0, 0.0), (0.047, 0.042, 0.0195)), egg(local, (0.004, 0, 0), (0.030, 0.026, 0.024)), 0.02)
    q = both(p)
    for name in FINGERS:
        a, b, c = finger_line(name)
        r = 0.0112 if name == "pinky" else 0.0126
        f = melt(rod(q, a, b, r * BIG, r * BIG), rod(q, b, c, r * BIG, r * 0.86 * BIG), 0.004) / BIG
        out = melt(out, f, 0.0045)
    a, b, c = THUMBS
    out = melt(out, melt(rod(q, a, b, 0.0175 * BIG, 0.0150 * BIG), rod(q, b, c, 0.0150 * BIG, 0.0122 * BIG), 0.006) / BIG, 0.012)
    return out * BIG


# --- from field to mesh -----------------------------------------------------------------------------------
def slope(field, p, h=0.0009):
    g = np.stack([field(p + h * e) - field(p - h * e) for e in np.eye(3)], 1) / (2 * h)
    return g


def settle(field, p, reach, rounds=3):
    for _ in range(rounds):
        g = slope(field, p)
        move = field(p)[:, None] * g / np.maximum((g * g).sum(1), 0.05)[:, None]
        far = np.linalg.norm(move, axis=1, keepdims=True)
        p = p - move * np.minimum(1, reach / np.maximum(far, 1e-9))
    return p


def net(field, low, high, size):
    """Surface nets: one corner in every cell the surface passes through, so all faces are neat squares."""
    axes = [np.arange(a, b + size, size) for a, b in zip(low, high)]
    shape = [len(a) for a in axes]
    grid = np.stack(np.meshgrid(*axes, indexing="ij"), -1).reshape(-1, 3)
    f = np.concatenate([field(part) for part in np.array_split(grid, max(1, len(grid) // 250000))]).reshape(shape)
    cells = tuple(n - 1 for n in shape)
    total, count = np.zeros((*cells, 3)), np.zeros(cells)
    corner = lambda o: f[o[0]:o[0] + cells[0], o[1]:o[1] + cells[1], o[2]:o[2] + cells[2]]
    for axis in range(3):
        for u in (0, 1):
            for v in (0, 1):
                o = [0, 0, 0]
                o[(axis + 1) % 3], o[(axis + 2) % 3] = u, v
                e = list(o)
                e[axis] = 1
                a, b = corner(o), corner(e)
                hit = (a < 0) != (b < 0)
                t = np.where(hit, a / np.where(hit, a - b, 1), 0)
                at = np.zeros((*cells, 3))
                at[..., :] = o
                at[..., axis] = t
                total += at * hit[..., None]
                count += hit
    live = count > 0
    number = np.full(cells, -1)
    number[live] = np.arange(live.sum())
    base = np.stack(np.nonzero(live), 1)
    points = A(low) + (base + total[live] / count[live][:, None]) * size
    quads = []
    for axis in range(3):
        u, v = (axis + 1) % 3, (axis + 2) % 3
        cutter = [slice(None)] * 3
        cutter[axis] = slice(0, shape[axis] - 1)
        a = f[tuple(cutter)]
        cutter[axis] = slice(1, None)
        b = f[tuple(cutter)]
        where = np.stack(np.nonzero((a < 0) != (b < 0)), 1)
        where = where[(where[:, u] > 0) & (where[:, v] > 0) & (where[:, u] < cells[u]) & (where[:, v] < cells[v])]
        inside = a[tuple(where.T)] < 0
        ring = []
        for du, dv in ((0, 0), (1, 0), (1, 1), (0, 1)):
            c = where.copy()
            c[:, u] -= 1 - du
            c[:, v] -= 1 - dv
            ring.append(number[tuple(c.T)])
        ring = np.stack(ring, 1)
        ring[~inside] = ring[~inside][:, ::-1]
        quads.append(ring)
    return points, np.concatenate(quads)


class Piece:
    def __init__(self, co, faces, colors, normals, weights, moves=None):
        self.co, self.faces, self.colors, self.normals, self.weights = co, faces, colors, normals, weights
        self.moves = moves or {}


def solid(field, low, high, size, triangles, paint, weights, hidden=(), moves=None):
    """`hidden` are other fields; whatever lies well inside them can never be seen and is left out."""
    co, quads = net(field, low, high, size)
    co = settle(field, co, size)
    for other, depth in hidden:
        covered = other(co) < -depth
        quads = quads[~covered[quads].all(1)]
    used, quads = np.unique(quads, return_inverse=True)
    quads = quads.reshape(-1, 4)
    me = bpy.data.meshes.new("work")
    me.from_pydata(co[used].tolist(), [], quads.tolist())
    ob = bpy.data.objects.new("work", me)
    bpy.context.scene.collection.objects.link(ob)
    if triangles < len(quads) * 2:
        m = ob.modifiers.new("light", "DECIMATE")
        m.ratio, m.use_collapse_triangulate = triangles / (len(quads) * 2), True
    bpy.context.view_layer.update()
    done = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(ob)
    done.calc_loop_triangles()
    co = settle(field, A([v.co[:] for v in done.vertices]), size, 2)
    faces = [tuple(t.vertices) for t in done.loop_triangles]
    g = slope(field, co)
    normals = g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    print("SOLID", field.__name__, len(faces))
    return Piece(co, faces, paint(co), normals, weights(co), {k: move(co) for k, move in (moves or {}).items()})


# --- paint --------------------------------------------------------------------------------------------------
def plain(color):
    return lambda co: np.tile(linear(color), (len(co), 1))


def near(co, at, size):
    return np.exp(-(((np.abs(co) * [1, 0, 0] + co * [0, 1, 1]) - A(at)) ** 2).sum(1) / size ** 2)[:, None]


SKIN, BLUSH, DEEP_SKIN = linear("#d9a077"), linear("#e08a6c"), linear("#b97a52")


def skin_paint(co):
    c = np.tile(SKIN, (len(co), 1))
    c = lerp(c, BLUSH, 0.55 * near(co, (0.092, -0.125, 1.428), 0.034))
    c = lerp(c, BLUSH, 0.35 * near(co, (0, -0.205, 1.434), 0.026))
    # A little shade around the eyes gives them depth.
    c = lerp(c, DEEP_SKIN, 0.50 * near(co, (0.060, -0.132, 1.484), 0.040))
    return lerp(c, BLUSH, 0.3 * near(co, (0.185, 0.0, 1.45), 0.03))


def strand_paint(field, low, high):
    return lambda co: lerp(linear(low), linear(high), np.clip(0.62 + 0.55 * field(co), 0, 1)[:, None])


def cloth(color, shade, field):
    return lambda co: lerp(linear(shade), linear(color), np.clip(0.75 + 0.45 * field(co), 0, 1)[:, None])


# --- weights --------------------------------------------------------------------------------------------------
def follow(*pairs):
    """[(bone, share per corner)] to one dictionary per corner."""
    def spread(co):
        shares = [(b, f(co) if callable(f) else np.full(len(co), f)) for b, f in pairs]
        out = []
        for i in range(len(co)):
            w = {b: float(s[i]) for b, s in shares if s[i] > 1e-3}
            top = dict(sorted(w.items(), key=lambda kv: -kv[1])[:4])
            total = sum(top.values())
            out.append({b: x / total for b, x in top.items()})
        return out
    return spread


only = lambda bone: follow((bone, 1.0))


def sided(rule):
    """`rule(q)` gives {bone: share} for the left side; the right side is the mirror image."""
    def spread(co):
        shares = rule(both(co))
        out = []
        for i, c in enumerate(co):
            side = "L" if c[0] >= 0 else "R"
            w = {b.replace("#", side).replace("other", "R" if side == "L" else "L"): float(s[i]) for b, s in shares.items() if s[i] > 1e-3}
            top = dict(sorted(w.items(), key=lambda kv: -kv[1])[:4])
            total = sum(top.values())
            out.append({b: x / total for b, x in top.items()})
        return out
    return spread


def body_shares(q, legs=0.0):
    z = q[:, 2]
    chest, spine = step(0.86, 0.98, z), step(0.70, 0.80, z)
    out = {"chest": chest, "spine": spine * (1 - chest), "hips": (1 - spine) * (1 - chest)}
    if legs:
        share = step(0.66, 0.45, z) * legs
        out["hips"] = out["hips"] * (1 - share)
        near = step(-0.07, 0.07, q[:, 0])
        out["thigh.#"], out["thigh.other"] = share * near, share * (1 - near)
    return out


def jacket_shares(q):
    out = body_shares(q)
    pull = 0.08 * step(0.12, 0.165, q[:, 0]) * step(0.98, 1.10, q[:, 2])
    out = {b: x * (1 - pull) for b, x in out.items()}
    out["upper_arm.#"] = pull
    return out


def arm_shares(q):
    low = step(0.225, 0.315, (q - SHOULDER) @ DOWN)
    return {"upper_arm.#": 1 - low, "forearm.#": low}


def leg_shares(q):
    low, foot = step(0.41, 0.31, q[:, 2]), step(0.10, 0.07, q[:, 2])
    return {"thigh.#": 1 - low, "shin.#": low * (1 - foot * 0.5), "foot.#": low * foot * 0.5}


def hand_shares(q):
    names = [f"{f}{k}" for f in FINGERS for k in (1, 2)] + ["thumb1", "thumb2"]
    d = (q - WRIST) @ DOWN / BIG
    lines = {}
    for f in FINGERS:
        a, b, c = finger_line(f)
        lines[f] = (a, b, c)
    lines["thumb"] = THUMBS
    far = np.stack([np.minimum(rod(q, a, b, 0, 0), rod(q, b, c, 0, 0)) for a, b, c in lines.values()], 1)
    best = far.argmin(1)
    out = {f"{n}.#": np.zeros(len(q)) for n in names}
    palm = np.ones(len(q))
    for k, (name, (a, b, c)) in enumerate(lines.items()):
        mine = best == k
        way = (c - a) / np.linalg.norm(c - a)
        t = (q - a) @ way
        on = step(-0.006, 0.014, t) * mine * step(0.030, 0.020, far[:, k]) if name != "thumb" else step(0.0, 0.03, t) * mine * step(0.030, 0.019, far[:, k])
        bend = step(-0.009, 0.009, (q - b) @ way)
        out[f"{name}1.#"], out[f"{name}2.#"] = on * (1 - bend), on * bend
        palm = palm - on
    wrist = step(-0.02, 0.012, d)
    out["hand.#"], out["forearm.#"] = palm * wrist, palm * (1 - wrist)
    return out


def head_weights(co):
    up = lambda c: step(1.245, 1.315, c[:, 2])
    neck = lambda c: step(1.13, 1.20, c[:, 2]) * (1 - up(c))
    return follow(("head", up), ("neck", neck), ("chest", lambda c: 1 - up(c) - neck(c)))(co)


# --- the moving face ----------------------------------------------------------------------------------------------
def smile_move(co):
    q, m = both(co), np.zeros_like(co)
    side = np.sign(co[:, 0])
    cheek = np.exp(-(((q - A([0.088, -0.115, 1.415])) / A([0.04, 0.06, 0.036])) ** 2).sum(1))
    corner = np.exp(-(((q - A([0.066, -0.13, 1.370])) / A([0.026, 0.05, 0.026])) ** 2).sum(1))
    m[:, 0] = side * (0.005 * cheek + 0.007 * corner)
    m[:, 1] = -0.006 * cheek
    m[:, 2] = 0.010 * cheek + 0.010 * corner
    return m


def open_move(co):
    m = np.zeros_like(co)
    jaw = step(1.366, 1.325, co[:, 2]) * step(0.02, -0.07, co[:, 1]) * step(1.19, 1.25, co[:, 2] + 0.0)
    m[:, 2] = -0.030 * jaw
    m[:, 1] = 0.004 * jaw
    return m


def brow_move(co):
    m = np.zeros_like(co)
    lift = np.exp(-(((both(co) - A([0.06, -0.14, 1.540])) / A([0.07, 0.05, 0.026])) ** 2).sum(1))
    m[:, 2] = 0.006 * lift
    return m


def brow_lift(co):
    m = np.zeros_like(co)
    m[:, 2] = 0.019 - 0.05 * np.maximum(0, np.abs(co[:, 0]) - 0.04)
    m[:, 1] = 0.002
    return m


FACE = {"Smile": smile_move, "MouthOpen": open_move, "BrowRaise": brow_move}


def depth(x, z):
    """How far forward the face (skin or beard) is here."""
    p = np.stack([x, np.full_like(x, -0.26), z], 1)
    both_fields = lambda q: np.minimum(skin(q), beard(q))
    for _ in range(60):
        p[:, 1] += np.clip(both_fields(p) * 0.7, -0.004, 0.02)
    return p[:, 1]


def grin(width, top, rise, drop, lift, color, across=18, down=4):
    def lay(width, top, rise, drop, lift):
        u = np.linspace(-1, 1, across + 1)[:, None] * np.ones((1, down + 1))
        v = np.ones((across + 1, 1)) * np.linspace(0, 1, down + 1)[None]
        high = top + rise * u ** 2
        z = high - drop * (1 - u ** 2) ** 0.6 * v
        x = u * width
        y = depth(x.ravel(), z.ravel()) - lift
        return np.stack([x.ravel(), y, z.ravel()], 1)
    co = lay(width, top, rise, drop, lift)
    faces = []
    for i in range(across):
        for j in range(down):
            a, b = i * (down + 1) + j, (i + 1) * (down + 1) + j
            faces += [(a, a + 1, b), (b, a + 1, b + 1)]
    normals = np.tile(A([0, -0.97, 0.24]), (len(co), 1))
    normals[:, 0] = co[:, 0] * 6
    normals /= np.linalg.norm(normals, axis=1, keepdims=True)
    return co, faces, normals, lay


def mouth_part(color, wider=0.0, higher=0.0, deeper=0.0, lift=0.0, only_top=None):
    base = (0.045, 1.3725, 0.007, 0.013)
    smile, wide = (0.056, 1.3715, 0.020, 0.024), (0.043, 1.3725, 0.004, 0.056)

    def values(s, extra):
        w, t, r, d = s
        return w + wider, t + higher, r, (d + deeper if only_top is None else min(d, only_top)), lift + extra
    co, faces, normals, lay = grin(*values(base, 0), color)
    return Piece(co, faces, plain(color)(co), normals, only("head")(co),
                 {"Smile": lay(*values(smile, 0.001)) - co, "MouthOpen": lay(*values(wide, 0.007)) - co, "BrowRaise": np.zeros_like(co)})


def ball(at, r, paint, bone, rings=9, around=14, back=1.0):
    co, faces = [], []
    for j in range(rings + 1):
        t = np.pi * back * j / rings
        for i in range(around):
            a = 2 * np.pi * i / around
            co.append((np.sin(t) * np.cos(a), -np.cos(t), np.sin(t) * np.sin(a)))
            if j < rings:
                p, q = j * around + i, j * around + (i + 1) % around
                if j:
                    faces.append((p, q, p + around))
                if j < rings - 1 or back < 1:
                    faces.append((q, q + around, p + around))
    n = A(co)
    n[:, 1] = -np.cos(np.pi * back * np.repeat(np.arange(rings + 1), around) / rings)
    co = A(at) + n * A(r)
    normals = n / A(r)
    return Piece(co, faces, plain(paint)(co), normals / np.linalg.norm(normals, axis=1, keepdims=True), only(bone)(co))


def eyelids(side):
    """A still lid frames the eye; a second one is closed by the "lids" bone, as fighter-face.ts expects."""
    middle, r = EYE * A([side, 1, 1]), EYE_R * 1.07
    across, down = 11, 5
    lid, lash = linear("#c48a62"), linear("#4a332a")

    def shell(top, edge, size, bone):
        co, normals, faces, colors = [], [], [], []
        for j in range(down + 1):
            for i in range(across + 1):
                a = np.radians(-90 + 180 * i / across)
                t = top + (edge(np.sin(a), np.sin(a) ** 2) - top) * (j / down)
                n = A([np.sin(a) * np.cos(t), -np.cos(a) * np.cos(t), np.sin(t)])
                co.append(middle + n * r * size)
                normals.append(n)
                colors.append(lash if j == down else lid)
                if i < across and j < down:
                    p, q = j * (across + 1) + i, (j + 1) * (across + 1) + i
                    faces += [(p, q, p + 1), (p + 1, q, q + 1)]
        co = A(co)
        return Piece(co, faces, A(colors), A(normals), only(bone)(co))

    # Slightly lower at the outer corner: calm, kind eyes.
    still = shell(np.radians(89), lambda s, e: np.radians(33) - 0.22 * e - 0.12 * s * side, 1.0, "head")
    under = shell(np.radians(-89), lambda s, e: np.radians(-46) + 0.20 * e, 0.985, "head")
    under.faces = [(a, c, b) for a, b, c in under.faces]
    under.colors[:] = lid
    moving = shell(np.radians(89), lambda s, e: np.radians(-50) * (1 - 0.3 * e), A([1.03, 1.17, 1.025]), "lids")
    return [still, under, moving]


LIDS_AT = EYE[2] + EYE_R[2] * 1.07 * 1.025


def tube(points, radius, color, bone, sides=6, closed=False):
    """A round wire along a line of points."""
    points = A(points, dtype=float)
    n = len(points)
    co, normals, faces = [], [], []
    for i, p in enumerate(points):
        way = points[(i + 1) % n if closed else min(i + 1, n - 1)] - points[i - 1 if closed or i else 0]
        way /= np.linalg.norm(way)
        a = np.cross(way, [0, 0.99, 0.13])
        a /= max(1e-9, np.linalg.norm(a))
        b = np.cross(way, a)
        for k in range(sides):
            t = 2 * np.pi * k / sides
            d = a * np.cos(t) + b * np.sin(t)
            co.append(p + d * radius)
            normals.append(d)
            if i < n - 1 or closed:
                u, v, w = i * sides + k, i * sides + (k + 1) % sides, ((i + 1) % n) * sides
                faces += [(u, w + k, v), (v, w + k, w + (k + 1) % sides)]
    co = A(co)
    return Piece(co, faces, plain(color)(co), A(normals), only(bone)(co) if isinstance(bone, str) else bone(co))


def glasses():
    parts = []
    metal = "#8d8a86"
    for side in (1, -1):
        rim = []
        for k in range(18):
            t = 2 * np.pi * k / 18
            c, s = np.cos(t), np.sin(t)
            x = 0.0625 + 0.0445 * np.sign(c) * abs(c) ** 0.8
            z = 1.480 + 0.0335 * np.sign(s) * abs(s) ** 0.8
            rim.append((side * x, -0.158 + 0.9 * max(0, x - 0.045) ** 1.6 + 0.02 * (z - 1.48), z))
        parts.append(tube(rim, 0.0021, metal, "head", 4, True))
        parts.append(tube([(side * 0.107, -0.146, 1.492), (side * 0.140, -0.118, 1.492), (side * 0.160, -0.05, 1.488), (side * 0.170, 0.0, 1.482)], 0.0023, metal, "head", 5))
    parts.append(tube([(-0.0185, -0.160, 1.488), (-0.009, -0.169, 1.494), (0.009, -0.169, 1.494), (0.0185, -0.160, 1.488)], 0.0022, metal, "head", 5))
    return parts


def on_cloth(field, x, z, start=-0.24):
    p = np.stack([np.asarray(x, float), np.full(len(x), start), np.asarray(z, float)], 1)
    for _ in range(80):
        p[:, 1] += np.clip(field(p) * 0.6, -0.003, 0.02)
    return p


def patch(field, corners, lift, color, across=2, down=10):
    """A strip of cloth that lies on a field; `corners` is (x left, x right) for every height."""
    zs = np.linspace(corners[0][0], corners[-1][0], down + 1)
    left = np.interp(-zs, [-c[0] for c in corners], [c[1] for c in corners])
    right = np.interp(-zs, [-c[0] for c in corners], [c[2] for c in corners])
    u = np.linspace(0, 1, across + 1)
    x = (left[:, None] * (1 - u) + right[:, None] * u).ravel()
    p = on_cloth(field, x, np.repeat(zs, across + 1))
    g = slope(field, p, 0.004)
    n = g / np.linalg.norm(g, axis=1, keepdims=True)
    faces = []
    for j in range(down):
        for i in range(across):
            a, b = j * (across + 1) + i, (j + 1) * (across + 1) + i
            faces += [(a, b, a + 1), (a + 1, b, b + 1)]
    co = p + n * lift
    return Piece(co, faces, plain(color)(co), n, sided(jacket_shares)(co))


# --- put him together ------------------------------------------------------------------------------------------------
HEAD_BOX = ((-0.20, -0.235, 1.225), (0.20, 0.205, 1.70))
face_parts, body_parts = {}, {}
face_parts["Skin"] = [solid(skin, (-0.20, -0.235, 1.10), HEAD_BOX[1], 0.0042, 3700, skin_paint, head_weights, [(hair, 0.006), (beard, 0.007)], FACE)]
face_parts["Beard"] = [solid(beard, (-0.19, -0.20, 1.215), (0.19, 0.08, 1.50), 0.0036, 2700, strand_paint(beard_strands, "#c3bdb6", "#fbf9f5"), only("head"), [(skin, 0.004)], FACE)]
face_parts["Moustache"] = [solid(moustache, (-0.09, -0.20, 1.345), (0.09, -0.10, 1.425), 0.0022, 640, strand_paint(moustache_strands, "#cfc9c2", "#ffffff"), only("head"), [(skin, 0.003)], FACE)]
face_parts["Eyebrows"] = [solid(brow, (-0.125, -0.19, 1.515), (0.125, -0.07, 1.585), 0.0024, 380, strand_paint(brow_hairs, "#a9a29b", "#e9e5df"), only("head"), [(skin, 0.003)], {"Smile": lambda co: 0 * co, "MouthOpen": lambda co: 0 * co, "BrowRaise": brow_lift})]
face_parts["Mouth"] = [mouth_part("#b56a5a", 0.006, 0.003, 0.008, 0.002), mouth_part("#5a1f1d", 0, 0, 0, 0.0045), mouth_part("#fffaf2", -0.006, -0.0004, 0, 0.0068, 0.0085)]
face_parts["Eyelids"] = [*eyelids(1), *eyelids(-1)]

body_parts["Hair"] = [solid(hair, (-0.21, -0.14, 1.30), (0.21, 0.22, 1.72), 0.0042, 3400, strand_paint(hair_strands, "#bdb8b3", "#faf9f6"), only("head"), [(skin, 0.005)])]
eyes = []
for side in (1, -1):
    front = EYE * A([side, 1, 1]) + A([-0.004 * side, -EYE_R[1], -0.001])
    eyes += [ball(EYE * A([side, 1, 1]), EYE_R, "#fffdf8", "head", 6, 16, 0.55), ball(front + A([0, 0.0050, 0]), (0.0195, 0.0058, 0.0200), "#5b331b", "head", 3, 16, 0.5),
             ball(front + A([0, 0.0044, 0]), (0.0112, 0.0062, 0.0116), "#170d0a", "head", 3, 12, 0.5), ball(front + A([0.0065, -0.0008, 0.0078]), (0.0042, 0.0022, 0.0044), "#ffffff", "head", 3, 8, 0.5)]
body_parts["Eyes"] = eyes
body_parts["Glasses"] = glasses()

in_jacket = [(jacket, 0.010)]
body_parts["Kurta"] = [solid(kurta, (-0.36, -0.20, 0.39), (0.36, 0.18, 1.20), 0.0065, 1150, cloth("#fbf4e4", "#d9cdb8", folds), sided(lambda q: body_shares(q, 0.72)), in_jacket),
                       solid(sleeve, (-0.40, -0.09, 0.84), (0.40, 0.09, 1.21), 0.0055, 1300, plain("#fbf4e4"), sided(arm_shares), [(jacket, 0.030)]),
                       solid(inner_collar, (-0.11, -0.12, 1.13), (0.11, 0.11, 1.23), 0.004, 280, plain("#fbf4e4"), only("chest"), [(skin, 0.004)])]
jacket_paint = lambda co: lerp(linear("#f28a1e"), linear("#d96c10"), (step(0.70, 0.652, co[:, 2]) * 0.8 + 0.35 * step(0.13, 0.17, np.abs(co[:, 0])))[:, None])
body_parts["Jacket"] = [solid(jacket, (-0.23, -0.20, 0.62), (0.23, 0.18, 1.21), 0.0048, 2650, jacket_paint, sided(jacket_shares), [(kurta, 0.004)]),
                        solid(collar, (-0.12, -0.13, 1.12), (0.12, 0.12, 1.23), 0.004, 420, plain("#d96c10"), only("chest")),
                        patch(jacket, [(1.150, -0.012, 0.015), (0.728, -0.012, 0.015)], 0.0050, "#dd7212")]
for z in (1.115, 1.030, 0.945, 0.860, 0.775):
    at = on_cloth(jacket, [0.001], [z])[0]
    b = ball(at + A([0, -0.0065, 0]), (0.0095, 0.0052, 0.0095), "#8a3f0c", "chest", 3, 10, 0.55)
    b.weights = [sided(jacket_shares)(at[None])[0] for _ in b.co]
    body_parts["Jacket"].append(b)
body_parts["Jacket"].append(patch(jacket, [(1.022, 0.058, 0.112), (1.006, 0.058, 0.112)], 0.0035, "#c95f0c", 3, 2))


def kerchief(p):
    top = on_cloth(jacket, [0.085], [1.03])[0]
    return melt(egg(p, top + A([-0.010, -0.003, 0.004]), (0.013, 0.007, 0.019)), egg(p, top + A([0.009, -0.002, 0.001]), (0.013, 0.007, 0.015)), 0.004)


body_parts["Jacket"].append(solid(kerchief, (0.05, -0.19, 1.0), (0.12, -0.11, 1.065), 0.003, 160, plain("#ffffff"), sided(jacket_shares), [(jacket, 0.002)]))
body_parts["Trousers"] = [solid(trousers, (-0.20, -0.10, 0.05), (0.20, 0.11, 0.62), 0.006, 1100, lambda co: lerp(linear("#d8d2c6"), linear("#fbf8f1"), np.clip(0.78 + 0.3 * np.sin(co[:, 2] * 175) * step(0.27, 0.15, co[:, 2]), 0, 1)[:, None]), sided(leg_shares), [(shoe, 0.004)])]
shoe_paint = lambda co: lerp(linear("#8a4b22"), linear("#e2b04a"), (step(-0.118, -0.128, co[:, 1]) * 0.9)[:, None])
body_parts["Footwear"] = [solid(shoe, (-0.19, -0.20, -0.005), (0.19, 0.09, 0.10), 0.005, 760, shoe_paint, only("foot.L")), solid(sole, (-0.19, -0.20, -0.005), (0.19, 0.09, 0.03), 0.005, 240, plain("#4a2712"), only("foot.L"))]
for piece in body_parts["Footwear"]:
    piece.weights = [{"foot.L" if c[0] > 0 else "foot.R": 1.0} for c in piece.co]
body_parts["Arms"] = [solid(forearm, (-0.42, -0.07, 0.60), (0.42, 0.07, 1.0), 0.0055, 440, plain("#d9a077"), sided(arm_shares), [(sleeve, 0.007), (hand, 0.004)]),
                      solid(hand, (-0.47, -0.11, 0.42), (0.47, 0.07, 0.68), 0.0036, 1900, lambda co: lerp(SKIN, linear("#c98a63"), np.clip(-60 * (hand(co + 0.004 * slope(hand, co)) - 0.004), 0, 0.6)[:, None]), sided(hand_shares))]


def around_arm(at, r, squash=1.0):
    a = A([0, 1.0, 0])
    b = np.cross(DOWN, a)
    return [at + (a * np.cos(t) * squash + b * np.sin(t)) * r for t in np.linspace(0, 2 * np.pi, 14, endpoint=False)]


watch = WRIST - DOWN * 0.020
strap = tube(around_arm(watch, 0.0335), 0.0062, "#2d2320", "forearm.L", 6, True)
face_at = watch - PALM * 0.036
dial = ball((0, 0, 0), (1, 1, 1), "#fff8e6", "forearm.L", 3, 12, 0.55)
turn = np.stack([THUMB, PALM, DOWN], 1)
dial.co = face_at + (dial.co * A([0.017, 0.0065, 0.017])) @ turn.T
dial.normals = dial.normals @ turn.T
body_parts["Watch"] = [strap, dial]

# A bigger head is easier to read on a phone, and it sits lower on the collar.
HEAD_SIZE, HEAD_DROP = 1.09, 0.030


def place_head(co, soft=False):
    share = step(1.12, 1.24, co[:, 2])[:, None] if soft else 1
    return co * (1 - share) + (A([0, 0.0, HEAD]) + (co - A([0, 0.0, HEAD])) * HEAD_SIZE - A([0, 0.004, HEAD_DROP])) * share


for name, pieces in [*face_parts.items(), *((n, body_parts[n]) for n in ("Hair", "Eyes", "Glasses"))]:
    for piece in pieces:
        piece.co = place_head(piece.co, name == "Skin")
        piece.moves = {k: m * HEAD_SIZE for k, m in piece.moves.items()}
LID_BONE = place_head(A([[0, EYE[1], LIDS_AT]]))[0]
HEAD -= HEAD_DROP

# --- the armature --------------------------------------------------------------------------------------------------------
for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob)
arm_data = bpy.data.armatures.new("Modi_Rig")
rig = bpy.data.objects.new("Modi_Rig", arm_data)
bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")


def bone(name, head, tail, parent=None, z=None):
    b = arm_data.edit_bones.new(name)
    b.head, b.tail = Vector(head), Vector(tail)
    if z is not None:
        b.align_roll(Vector(z))
    if parent:
        b.parent = arm_data.edit_bones[parent]


bone("hips", (0, 0, HIPS), (0, 0, SPINE))
bone("spine", (0, 0, SPINE), (0, 0, CHEST), "hips")
bone("chest", (0, 0, CHEST), (0, 0, NECK), "spine")
bone("neck", (0, 0, NECK), (0, 0, HEAD), "chest")
bone("head", (0, 0, HEAD), (0, 0, 1.68), "neck")
bone("lids", LID_BONE, LID_BONE + A([0, 0, 0.03]), "head")
for side, sign in (("L", 1), ("R", -1)):
    flip = A([sign, 1, 1])
    palm = PALM * flip

    def line(name, a, b, parent):
        """The knuckle axis of all supplied hands, which fighter-rig-3d.ts bends the fingers about."""
        way = (b - a) * flip
        way = way / np.linalg.norm(way)
        inward = palm - way * (palm @ way)
        inward /= np.linalg.norm(inward)
        knuckle = np.cross(way, inward) * (1 if side == "R" else -1)
        bone(f"{name}.{side}", a * flip, b * flip, parent, 0.5 * inward + 0.866 * knuckle)

    bone(f"shoulder.{side}", A([0.045, 0, 1.128]) * flip, SHOULDER * flip, "chest")
    line("upper_arm", SHOULDER, ELBOW, f"shoulder.{side}")
    line("forearm", ELBOW, WRIST, f"upper_arm.{side}")
    line("hand", WRIST, in_hand(0.076, 0, 0), f"forearm.{side}")
    for f in FINGERS:
        a, b, c = finger_line(f)
        line(f"{f}1", a, b, f"hand.{side}")
        line(f"{f}2", b, c, f"{f}1.{side}")
    line("thumb1", THUMBS[0], THUMBS[1], f"hand.{side}")
    line("thumb2", THUMBS[1], THUMBS[2], f"thumb1.{side}")
    bone(f"thigh.{side}", HIP * flip, KNEE * flip, "hips")
    bone(f"shin.{side}", KNEE * flip, ANKLE * flip, f"thigh.{side}")
    bone(f"foot.{side}", ANKLE * flip, A([0.104, -0.13, 0.03]) * flip, f"shin.{side}")
bpy.ops.object.mode_set(mode="OBJECT")


# --- objects ------------------------------------------------------------------------------------------------------------------
def material(name, rough):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    if not any(n.type == "VERTEX_COLOR" for n in nodes):
        node = nodes.new("ShaderNodeVertexColor")
        node.layer_name = "Color"
        mat.node_tree.links.new(node.outputs["Color"], nodes["Principled BSDF"].inputs["Base Color"])
        nodes["Principled BSDF"].inputs["Roughness"].default_value = rough
    return mat


def build(name, pieces, moving, mat, where):
    co = np.concatenate([p.co for p in pieces])
    faces, n = [], 0
    for p in pieces:
        faces += [tuple(int(i) + n for i in f) for f in p.faces]
        n += len(p.co)
    me = bpy.data.meshes.new(name)
    me.from_pydata(co.tolist(), [], faces)
    rgba = np.ones((n, 4), dtype=np.float32)
    rgba[:, :3] = np.clip(np.concatenate([p.colors for p in pieces]), 0, 1)
    me.color_attributes.new("Color", "FLOAT_COLOR", "POINT").data.foreach_set("color", rgba.ravel())
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.normals_split_custom_set_from_vertices(np.concatenate([p.normals for p in pieces]).tolist())
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    where.objects.link(ob)
    for b in arm_data.bones:
        ob.vertex_groups.new(name=b.name)
    for i, w in enumerate(w for p in pieces for w in p.weights):
        for g, x in w.items():
            ob.vertex_groups[g].add([i], x, "REPLACE")
    if moving:
        ob.shape_key_add(name="Basis")
        for s in FACE:
            key = ob.shape_key_add(name=s)
            key.data.foreach_set("co", (co + np.concatenate([p.moves.get(s, np.zeros_like(p.co)) for p in pieces])).ravel())
            key.value = 0
    ob.parent = rig
    ob.modifiers.new("Armature", "ARMATURE").object = rig
    return ob


looks = {"Skin": 0.6, "Beard": 0.9, "Moustache": 0.9, "Eyebrows": 0.9, "Mouth": 0.5, "Eyelids": 0.6, "Hair": 0.9, "Eyes": 0.2, "Glasses": 0.3, "Kurta": 0.9, "Jacket": 0.85, "Trousers": 0.9, "Footwear": 0.5, "Arms": 0.6, "Watch": 0.4}
parts = bpy.data.collections.new("Editable parts")
game = bpy.data.collections.new("Game model")
for c in (parts, game):
    bpy.context.scene.collection.children.link(c)
for group, moving in ((face_parts, True), (body_parts, False)):
    for name, pieces in group.items():
        ob = build(name, pieces, moving, material(name, looks[name]), parts)
        print("PART", name, len(ob.data.polygons), "triangles")
face = build("Face", [p for v in face_parts.values() for p in v], True, material("Game_Paint", 0.8), game)
body = build("Body", [p for v in body_parts.values() for p in v], False, material("Game_Paint", 0.8), game)
print("TOTAL", len(face.data.polygons) + len(body.data.polygons), "triangles")

# --- clips ------------------------------------------------------------------------------------------------------------------------
FPS = 30
bpy.context.scene.render.fps = FPS
order = [b.name for b in arm_data.bones]
REST = {b.name: b.matrix_local.to_quaternion() for b in arm_data.bones}
AT = {b.name: b.head_local.copy() for b in arm_data.bones}
UP = {b.name: b.parent.name if b.parent else None for b in arm_data.bones}
X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
spin = lambda axis, degrees: Quaternion(axis, np.radians(degrees))


def solve(turns, hips=(0, 0, 0), reach=None):
    """`turns` rotates bones about world axes; `reach` puts wrists on points. Gives the pose of every bone."""
    q, p, basis = {}, {}, {}
    for name in order:
        up = UP[name]
        if up is None:
            q0, p[name] = REST[name], AT[name] + Vector(hips)
        else:
            q0 = q[up] @ REST[up].inverted() @ REST[name]
            p[name] = p[up] + q[up] @ (REST[up].inverted() @ (AT[name] - AT[up]))
        want = q0
        side = name[-1]
        if reach and reach.get(side) and name[:-2] in ("upper_arm", "forearm", "hand"):
            share, wrist, fingers, palm = reach[side]
            if name.startswith("upper_arm"):
                a = (AT[f"forearm.{side}"] - AT[name]).length
                b = (AT[f"hand.{side}"] - AT[f"forearm.{side}"]).length
                way = wrist - p[name]
                d = min(way.length, (a + b) * 0.998)
                way.normalize()
                sign = 1 if side == "L" else -1
                bend = Vector((sign, 0.15, -0.75))
                bend = (bend - way * bend.dot(way)).normalized()
                k = (a * a - b * b + d * d) / (2 * d)
                elbow = p[name] + way * k + bend * np.sqrt(max(0, a * a - k * k))
                reach[side + "e"] = elbow
                goal = (elbow - p[name]).normalized()
                want = (q0 @ Vector((0, 1, 0))).rotation_difference(goal) @ q0
            elif name.startswith("forearm"):
                want = (q0 @ Vector((0, 1, 0))).rotation_difference((wrist - reach[side + "e"]).normalized()) @ q0
            else:
                first = (q0 @ Vector((0, 1, 0))).rotation_difference(fingers.normalized()) @ q0
                mirror = 1 if side == "R" else -1
                now = first @ Vector((-0.86 * mirror, 0, 0.5))
                f = fingers.normalized()
                target = (palm - f * palm.dot(f)).normalized()
                angle = np.arctan2(now.cross(target).dot(f), now.dot(target))
                want = Quaternion(f, angle) @ first
            want = q0.slerp(want, share)
        if name in turns:
            want = turns[name] @ want
        q[name] = want
        basis[name] = q0.inverted() @ want
    return basis


def clip(name, seconds, pose):
    action = bpy.data.actions.new(name)
    action.use_fake_user = True
    rig.animation_data_create().action = action
    last = {}
    for frame in range(0, round(seconds * FPS) + 1, 2):
        turns, hips, reach = pose(frame / FPS / seconds)
        for b, basis in solve(turns, hips, reach).items():
            pb = rig.pose.bones[b]
            pb.rotation_mode = "QUATERNION"
            if b in last and basis.dot(last[b]) < 0:
                basis = -basis
            last[b] = basis
            pb.rotation_quaternion = basis
            pb.keyframe_insert("rotation_quaternion", frame=frame, group=b)
        pb = rig.pose.bones["hips"]
        pb.location = REST["hips"].inverted() @ Vector(hips)
        pb.keyframe_insert("location", frame=frame, group="hips")
    rig.animation_data.action = None


sin = lambda t, n=1, shift=0.0: float(np.sin(2 * np.pi * (t * n + shift)))
bump = lambda t, a, b: float(np.sin(np.pi * np.clip((t - a) / (b - a), 0, 1)))


def fingers(side, amount):
    sign = 1 if side == "L" else -1
    return {f"{f}{k}.{side}": spin(Y, sign * amount * (0.7 + 0.15 * i)) for i, f in enumerate(FINGERS) for k in (1, 2)}


def idle(t):
    """Calm, upright breathing, a slow look around, and restless fingers."""
    breath, look = sin(t, 2), sin(t, 1)
    return {"hips": spin(Y, 0.8 * look), "spine": spin(X, 0.8 * breath), "chest": spin(X, -1.6 * breath) @ spin(Y, -0.8 * look),
            "head": spin(Z, 5.5 * sin(t, 1, 0.1)) @ spin(X, 1.6 * sin(t, 2, 0.2)) @ spin(Y, 1.6 * sin(t, 1, 0.35)),
            "shoulder.L": spin(Y, -1.4 * breath), "shoulder.R": spin(Y, 1.4 * breath),
            "upper_arm.L": spin(X, 3 + 1.8 * look), "upper_arm.R": spin(X, 3 - 1.8 * look),
            "forearm.L": spin(X, -16 + 2.4 * sin(t, 2, 0.15)), "forearm.R": spin(X, -16 + 2.4 * sin(t, 2, 0.4)),
            "hand.L": spin(X, -3 + 4 * sin(t, 1, 0.3)), "hand.R": spin(X, -3 + 4 * sin(t, 1, 0.6)),
            **fingers("L", 13 + 5 * sin(t, 3)), **fingers("R", 13 + 5 * sin(t, 3, 0.4))}, (0.004 * look, 0, 0.0015 * breath), None


def walk(t):
    """A steady, confident stride with a proud chest."""
    out = {"spine": spin(X, 2), "chest": spin(X, -4) @ spin(Z, 7 * sin(t)), "hips": spin(Z, -6 * sin(t)) @ spin(Y, 2 * sin(t, 1, 0.25)), "head": spin(Z, -3 * sin(t))}
    for side, shift in (("L", 0.0), ("R", 0.5)):
        swing = sin(t, 1, shift)
        lift = max(0.0, sin(t, 1, shift + 0.25))
        out[f"thigh.{side}"] = spin(X, -24 * swing - 8 * lift)
        out[f"shin.{side}"] = spin(X, 34 * lift + 4)
        out[f"foot.{side}"] = spin(X, -8 * swing)
        out[f"upper_arm.{side}"] = spin(X, 26 * swing)
        out[f"forearm.{side}"] = spin(X, -28 + 9 * swing)
        out.update(fingers(side, 26))
    return out, (0, 0, -0.008 + 0.010 * abs(sin(t))), None


def talk(t):
    """Speaks with an open hand that draws the size of the story, then a raised finger."""
    big, point = bump(t, 0.02, 0.55), bump(t, 0.5, 0.98)
    turns = {"spine": spin(X, 2 * big), "chest": spin(Z, 6 * sin(t)), "head": spin(X, 4 * sin(t, 4)) @ spin(Z, 6 * sin(t, 1, 0.1)) @ spin(Y, 3 * sin(t, 2)),
             "upper_arm.L": spin(X, -28 * big - 34 * point) @ spin(Y, -14 * big), "forearm.L": spin(X, -46 * big - 62 * point - 14) @ spin(Z, 16 * big * sin(t, 3)),
             "hand.L": spin(X, 10 * sin(t, 4) * max(big, point)), "upper_arm.R": spin(X, -10 * big), "forearm.R": spin(X, -24 - 18 * big),
             **fingers("L", 10 + 38 * point), **fingers("R", 16)}
    turns["index1.L"] = turns["index2.L"] = spin(Y, 4)
    return turns, (0.003 * sin(t), 0, 0), None


def namaste(t):
    """Both palms meet at the heart and the head bows."""
    share = float(step(0.02, 0.24, t) * (1 - step(0.80, 0.99, t)))
    bow = float(step(0.26, 0.42, t) * (1 - step(0.58, 0.74, t)))
    reach = {side: (share, Vector((sign * 0.024, -0.225 - 0.035 * bow, 0.985 - 0.02 * bow)), Vector((-sign * 0.10, -0.16, 1)), Vector((-sign, 0, 0))) for side, sign in (("L", 1), ("R", -1))}
    turns = {"spine": spin(X, 5 * bow), "chest": spin(X, 8 * bow), "neck": spin(X, 8 * bow), "head": spin(X, 13 * bow + 2 * sin(t, 2) * share),
             **{f"{f}2.{s}": spin(Y, 0) for f in FINGERS for s in "LR"}}
    return turns, (0, 0.012 * bow, 0), reach


clip("Idle", 5, idle)
clip("Walk", 1, walk)
clip("Talk", 3, talk)
clip("Gesture_Wave", 2.6, namaste)
for pb in rig.pose.bones:
    pb.matrix_basis.identity()

# --- files --------------------------------------------------------------------------------------------------------------------------
for ob in bpy.data.objects:
    ob.select_set(ob in (rig, face, body))
bpy.ops.export_scene.gltf(filepath=glb_file, export_format="GLB", use_selection=True, export_texcoords=False, export_materials="EXPORT",
                          export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_morph=True, export_morph_normal=False, export_animations=True,
                          export_animation_mode="ACTIONS", export_force_sampling=True, export_frame_step=3, export_skins=True, export_yup=True)
# The joined game copy stays in the file, hidden, next to the parts it was made from.
game.hide_render = True
bpy.context.view_layer.layer_collection.children["Game model"].hide_viewport = True
rig.animation_data.action = bpy.data.actions["Idle"]
bpy.context.scene.frame_end = 5 * FPS
# The closing lids are folded away until he blinks, just as the game does it.
rig.pose.bones["lids"].scale = (0.0001,) * 3
# The colours are painted on the corners, so the normal solid view has to show them.
for screen in bpy.data.screens:
    for area in screen.areas:
        for space in area.spaces:
            if space.type == "VIEW_3D": space.shading.color_type = "VERTEX"
bpy.ops.wm.save_as_mainfile(filepath=blend_file, compress=True)
print("DONE")
