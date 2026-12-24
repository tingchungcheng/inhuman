"""Builds src/assets/models/cat.glb: the high-detail cat for Full 3D mode.

The body is sculpted as a signed distance field (smoothly blended ellipsoids and
capsules), turned into a mesh with marching cubes, then painted and skinned from
the same shapes. Nothing is downloaded; the model is original.

    pip install numpy scikit-image
    python3 scripts/models/build_cat.py [voxel size, default 0.012]

Space: metres, +y up, the cat faces +z, its left side is +x. Total height 1.55.
"""
import json
import struct
import sys
from pathlib import Path

import numpy as np
from skimage.measure import marching_cubes

H = float(sys.argv[1]) if len(sys.argv) > 1 else 0.012
OUT = Path(__file__).resolve().parents[2] / "src/assets/models/cat.glb"

# ---------------------------------------------------------------- skeleton
# name: (parent, joint position). Bind pose has no rotations.
BONES = {
    "root": (None, (0, 0, 0)),
    "body": ("root", (0, 0.42, 0)),
    "chest": ("body", (0, 0.62, 0)),
    "head": ("chest", (0, 0.92, 0)),
    "earL": ("head", (0.17, 1.35, 0)),
    "earR": ("head", (-0.17, 1.35, 0)),
    "eyeL": ("head", (0.12, 1.165, 0.2)),
    "eyeR": ("head", (-0.12, 1.165, 0.2)),
    "armL": ("chest", (0.165, 0.81, 0)),
    "foreL": ("armL", (0.275, 0.665, 0.01)),
    "armR": ("chest", (-0.165, 0.81, 0)),
    "foreR": ("armR", (-0.275, 0.665, 0.01)),
    "legL": ("root", (0.105, 0.42, 0)),
    "shinL": ("legL", (0.115, 0.25, 0.015)),
    "legR": ("root", (-0.105, 0.42, 0)),
    "shinR": ("legR", (-0.115, 0.25, 0.015)),
    "tail1": ("body", (0, 0.43, -0.13)),
    "tail2": ("tail1", (0, 0.42, -0.31)),
    "tail3": ("tail2", (0, 0.56, -0.44)),
    "tail4": ("tail3", (0, 0.77, -0.47)),
    "scarf": ("chest", (0.1, 0.85, 0.15)),
}
NAMES = list(BONES)
IDX = {n: i for i, n in enumerate(NAMES)}


# ---------------------------------------------------------------- shapes
def ellipsoid(p, c, r):
    q = (p - np.float32(c)) / np.float32(r)
    k0 = np.sqrt((q * q).sum(-1))
    q2 = q / np.float32(r)
    k1 = np.sqrt((q2 * q2).sum(-1)) + 1e-6
    return k0 * (k0 - 1) / k1


def capsule(p, a, b, ra, rb):
    a, b = np.float32(a), np.float32(b)
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - (a + t[..., None] * ab), axis=-1) - (ra + (rb - ra) * t)


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def smax(a, b, k):
    return -smin(-a, -b, k)


def mx(c, s):
    return (c[0] * s, c[1], c[2])


def catmull(pts, n):
    pts = np.float32(pts)
    p = np.vstack([2 * pts[0] - pts[1], pts, 2 * pts[-1] - pts[-2]])
    out = []
    for i in range(1, len(p) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(0.5 * (2 * p[i] + (p[i + 1] - p[i - 1]) * t + (2 * p[i - 1] - 5 * p[i] + 4 * p[i + 1] - p[i + 2]) * t * t
                              + (3 * p[i] - p[i - 1] - 3 * p[i + 1] + p[i + 2]) * t ** 3))
    return np.array(out + [p[-2]], np.float32)


TAIL = catmull([(0, 0.45, -0.08), (0, 0.41, -0.2), (0, 0.42, -0.31), (0, 0.56, -0.44), (0, 0.77, -0.47), (0.0, 0.95, -0.4)], 4)


def groups(p):
    """Signed distance per bone group; the union of these is the cat."""
    g = {}
    # head: wide skull, full cheeks, small muzzle
    d = ellipsoid(p, (0, 1.18, 0), (0.305, 0.25, 0.262))
    for s in (1, -1):
        d = smin(d, ellipsoid(p, (0.145 * s, 1.085, 0.075), (0.165, 0.13, 0.16)), 0.09)
    d = smin(d, ellipsoid(p, (0, 1.05, 0.17), (0.1, 0.07, 0.09)), 0.05)
    for s in (1, -1):
        # shallow eye sockets, then the two muzzle pads
        d = smax(d, -ellipsoid(p, (0.12 * s, 1.168, 0.297), (0.085, 0.095, 0.055)), 0.04)
        d = smin(d, ellipsoid(p, (0.045 * s, 1.083, 0.238), (0.058, 0.046, 0.05)), 0.025)
    g["head"] = d
    for n, s in (("earL", 1), ("earR", -1)):
        q = p.copy()
        q[..., 2] = (q[..., 2] + 0.005) * 1.75  # flatten front to back
        e = capsule(q, (0.16 * s, 1.33, 0), (0.232 * s, 1.545, -0.01), 0.108, 0.014)
        cup = capsule(q, (0.165 * s, 1.36, 0.125), (0.226 * s, 1.5, 0.05), 0.085, 0.02)
        g[n] = smax(e, -cup, 0.02) * 0.62
    # pear body
    d = ellipsoid(p, (0, 0.535, 0.005), (0.205, 0.2, 0.178))
    g["body"] = smin(d, ellipsoid(p, (0, 0.47, -0.02), (0.18, 0.12, 0.165)), 0.08)
    d = ellipsoid(p, (0, 0.76, 0), (0.165, 0.17, 0.142))
    g["chest"] = smin(d, capsule(p, (0, 0.8, 0), (0, 0.98, 0), 0.115, 0.12), 0.06)
    for s, a, f, l, k in ((1, "armL", "foreL", "legL", "shinL"), (-1, "armR", "foreR", "legR", "shinR")):
        g[a] = capsule(p, mx((0.14, 0.82, 0), s), mx((0.275, 0.665, 0.01), s), 0.075, 0.064)
        d = capsule(p, mx((0.275, 0.665, 0.01), s), mx((0.33, 0.53, 0.04), s), 0.064, 0.06)
        d = smin(d, ellipsoid(p, mx((0.342, 0.495, 0.052), s), (0.078, 0.074, 0.082)), 0.04)
        for t in (-1, 0, 1):  # toes of the front paw
            d = smin(d, ellipsoid(p, mx((0.345 + 0.036 * t, 0.452 + 0.006 * abs(t), 0.092), s), (0.026, 0.03, 0.03)), 0.012)
        g[f] = d
        g[l] = capsule(p, mx((0.098, 0.43, 0), s), mx((0.115, 0.25, 0.015), s), 0.108, 0.082)
        d = capsule(p, mx((0.115, 0.25, 0.015), s), mx((0.118, 0.1, 0.0), s), 0.082, 0.07)
        foot = ellipsoid(p, mx((0.12, 0.064, 0.045), s), (0.088, 0.068, 0.13))
        for t in (-1, 0, 1):
            foot = smin(foot, ellipsoid(p, mx((0.12 + 0.046 * t, 0.05, 0.15 - 0.012 * abs(t)), s), (0.032, 0.042, 0.042)), 0.014)
        d = smin(d, foot, 0.05)
        g[k] = smax(d, -(p[..., 1] - 0.004), 0.02)  # flat sole
    # tail: one chain split over four bones
    n = len(TAIL) - 1
    for i in range(n):
        name = f"tail{min(4, 1 + i * 4 // n)}"
        t = i / n
        r0, r1 = 0.058 - 0.006 * t, 0.058 - 0.006 * (t + 1 / n)
        c = capsule(p, TAIL[i], TAIL[i + 1], r0, r1)
        g[name] = c if name not in g else np.minimum(g[name], c)
    return g


BLEND = {"chest": 0.09, "head": 0.045, "earL": 0.035, "earR": 0.035, "tail1": 0.06}


def union(g):
    d = g["body"]
    for n in ("chest", "head", "earL", "earR", "legL", "legR", "tail1"):
        d = smin(d, g[n], BLEND.get(n, 0.055))
    limbs = [smin(g["armL"], g["foreL"], 0.03), smin(g["armR"], g["foreR"], 0.03)]
    for a in limbs:
        d = smin(d, a, 0.035)
    for k in ("shinL", "shinR"):
        d = smin(d, g[k], 0.02)
    for k in ("tail2", "tail3", "tail4"):
        d = np.minimum(d, g[k])
    return d


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def paint(v, w):
    """Masks per vertex: stripe, cream, pink, fur length."""
    x, y, z = v[:, 0], v[:, 1], v[:, 2]
    ax = np.abs(x)
    wob = 0.012 * np.sin(x * 31 + y * 17) + 0.008 * np.sin(z * 43 + y * 29)
    head = w[:, IDX["head"]] + w[:, IDX["earL"]] + w[:, IDX["earR"]] + w[:, IDX["eyeL"]] + w[:, IDX["eyeR"]]
    torso = w[:, IDX["body"]] + w[:, IDX["chest"]]
    tail = sum(w[:, IDX[f"tail{i}"]] for i in range(1, 5))
    leg = w[:, IDX["legL"]] + w[:, IDX["legR"]] + w[:, IDX["shinL"]] + w[:, IDX["shinR"]]
    arm = w[:, IDX["armL"]] + w[:, IDX["armR"]] + w[:, IDX["foreL"]] + w[:, IDX["foreR"]]
    band = lambda u, c, half: 1 - ss(half * 0.75, half * 1.2, np.abs(u - c))

    # forehead "M", crown lines, cheek stripes
    st = band(ax, 0.0, 0.016) * ss(1.255, 1.275, y)
    st = np.maximum(st, band(ax + wob * 0.5, 0.066 + (y - 1.27) * 0.18, 0.017) * ss(1.262, 1.285, y))
    st = np.maximum(st, band(ax + wob * 0.5, 0.14 + (y - 1.27) * 0.25, 0.015) * ss(1.29, 1.31, y))
    for cy in (1.06, 1.135):
        st = np.maximum(st, band(y + wob * 0.4 - (ax - 0.25) * 0.25, cy, 0.014) * ss(0.225, 0.25, ax) * ss(-0.17, -0.11, z))
    back = ss(0.02, 0.14, -z)
    for cy in (1.05, 1.13, 1.21):
        st = np.maximum(st, band(y + wob, cy, 0.018) * back * (y > 0.98))
    st *= head
    # flank stripes fade out before the belly
    side = ss(0.06, -0.03, z - 0.05)
    t = np.zeros_like(st)
    for cy in (0.42, 0.5, 0.58, 0.66, 0.74):
        t = np.maximum(t, band(y + wob - ax * 0.12, cy, 0.019))
    st = np.maximum(st, t * side * torso)
    # rings on limbs
    t = np.maximum(band(y + wob * 0.6 - ax * 0.5, 0.60, 0.015), np.maximum(band(y + wob * 0.6 - ax * 0.5, 0.535, 0.015), band(y + wob * 0.6 - ax * 0.5, 0.67, 0.015)))
    st = np.maximum(st, t * ss(0.5, 0.8, arm))
    t = np.maximum(band(y + wob * 0.6, 0.3, 0.017), band(y + wob * 0.6, 0.225, 0.016))
    st = np.maximum(st, t * ss(0.5, 0.8, leg) * ss(0.09, 0.03, z))
    # tail rings follow the curve
    d = np.linalg.norm(v[:, None] - TAIL[None], axis=-1)
    u = d.argmin(1) / (len(TAIL) - 1)
    pos = u + 0.0
    t = np.zeros_like(st)
    for c in (0.3, 0.45, 0.6, 0.75):
        t = np.maximum(t, band(pos, c, 0.045))
    tt = ss(0.5, 0.8, tail)
    st = np.maximum(st, t * tt)

    # cream: muzzle + chin, brow spots, belly, socks, tail tip
    e = lambda c, r: ellipsoid(np.stack([ax, y, z], -1).astype(np.float32), c, r) + wob * 0.5
    cr = 1 - ss(-0.008, 0.012, e((0.03, 1.06, 0.23), (0.115, 0.075, 0.13)))
    cr = np.maximum(cr, 1 - ss(-0.006, 0.01, e((0.0, 1.13, 0.25), (0.03, 0.09, 0.06))))
    cr = np.maximum(cr, 1 - ss(-0.006, 0.01, e((0.11, 1.285, 0.2), (0.028, 0.016, 0.06))))
    belly = 1 - ss(-0.01, 0.02, ellipsoid(v.astype(np.float32), (0, 0.6, 0.17), (0.135, 0.24, 0.12)) + wob)
    cr = np.maximum(cr * (head > 0.4), belly * ss(0.35, 0.65, torso))
    cr = np.maximum(cr, ss(0.128, 0.108, y + wob * 0.8) * ss(0.5, 0.8, leg))
    cr = np.maximum(cr, ss(0.512, 0.49, y + wob * 0.8 - (ax - 0.34) * 0.4) * ss(0.5, 0.8, arm))
    cr = np.maximum(cr, ss(0.86, 0.9, u) * tt)

    # inner ears
    ear = w[:, IDX["earL"]] + w[:, IDX["earR"]]
    ex = ax - (0.163 + (y - 1.33) * 0.33)
    pk = (1 - ss(0.75, 1.0, np.sqrt((ex / (0.07 - (y - 1.36) * 0.3).clip(0.012)) ** 2 + ((y - 1.41) / 0.095) ** 2))) * (z > 0.0) * ss(0.15, 0.4, ear)
    ln = np.full_like(st, 0.8)
    ln = np.where(cr > 0.5, 0.9, ln)
    ln *= 1 - 0.75 * pk
    ln *= 1 - 0.6 * (1 - ss(0.0, 0.05, e((0.045, 1.09, 0.25), (0.05, 0.04, 0.05)))) * head  # short on the muzzle
    ln *= 1 - 0.55 * ss(0.12, 0.05, y)
    # the eye sits in short fur
    ln *= 0.25 + 0.75 * ss(0.0, 0.03, e((0.12, 1.168, 0.22), (0.085, 0.097, 0.09)))
    ln = np.minimum(1.0, ln + 0.25 * ss(0.2, 0.28, ax) * head * ss(1.2, 1.1, y))  # fluffy cheeks
    cr *= 1 - pk
    st *= (1 - cr) * (1 - pk)
    return np.stack([st, cr, pk, ln], -1).clip(0, 1)


def weights(v):
    g = groups(v[:, None].astype(np.float32))
    d = np.full((len(v), len(NAMES)), 9.0, np.float32)
    for n, val in g.items():
        d[:, IDX[n]] = val[:, 0]
    d -= d.min(1, keepdims=True)
    sig = np.full(len(NAMES), 0.022, np.float32)
    w = np.exp(-d / sig)
    # a limb must never pull on the opposite limb
    for l, r in (("legL", "legR"), ("shinL", "shinR"), ("armL", "armR"), ("foreL", "foreR")):
        w[:, IDX[l]] *= v[:, 0] > -0.02
        w[:, IDX[r]] *= v[:, 0] < 0.02
    # hands resting near the hips, and the tail near the back, stay separate
    for f in ("foreL", "foreR"):
        far = np.abs(v[:, 0]) > 0.235
        w[:, IDX[f]] *= far
        w[far & (v[:, 1] < 0.72) & (v[:, 1] > 0.38), IDX["body"]] = 0
    return w / w.sum(1, keepdims=True)


# ---------------------------------------------------------------- small parts
def sphere(c, r, nu=32, nv=20, rot=0.0):
    u = np.linspace(0, 2 * np.pi, nu + 1)
    t = np.linspace(0, np.pi, nv + 1)
    U, T = np.meshgrid(u, t)
    # the pole points to +z, so rings of vertices follow the iris
    n = np.stack([np.sin(T) * np.cos(U), np.sin(T) * np.sin(U), np.cos(T)], -1).reshape(-1, 3)
    r = np.float32(r)
    v = n * r
    nn = n / r
    nn /= np.linalg.norm(nn, axis=1, keepdims=True)
    f = []
    for j in range(nv):
        for i in range(nu):
            a = j * (nu + 1) + i
            b = a + nu + 1
            f += [[a, b, a + 1], [a + 1, b, b + 1]]
    if rot:
        cs, sn = np.cos(rot), np.sin(rot)
        R = np.array([[cs, 0, sn], [0, 1, 0], [-sn, 0, cs]])
        v, nn = v @ R.T, nn @ R.T
    return v + np.float32(c), nn, np.array(f), n


def tube(pts, radii, nu=12):
    pts = np.float32(pts)
    tan = np.gradient(pts, axis=0)
    tan /= np.linalg.norm(tan, axis=1, keepdims=True)
    up = np.float32([0.123, 0.95, 0.28])
    v, nn, f = [], [], []
    for i, (p, t) in enumerate(zip(pts, tan)):
        a = np.cross(t, up); a /= np.linalg.norm(a)
        b = np.cross(t, a)
        for k in range(nu):
            an = 2 * np.pi * k / nu
            n = a * np.cos(an) + b * np.sin(an)
            nn.append(n); v.append(p + n * radii[i])
            if i:
                k2 = (k + 1) % nu
                q = (i - 1) * nu
                f += [[q + k, q + nu + k, q + k2], [q + k2, q + nu + k, q + nu + k2]]
    v, nn, f = np.array(v), np.array(nn), np.array(f)
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    if (np.cross(b - a, c - a) * nn[f[:, 0]]).sum() < 0:
        f = f[:, ::-1]
    return v, nn, f


def field_mesh(fn, lo, hi, h):
    lo, hi = np.float32(lo), np.float32(hi)
    ax = [np.arange(lo[i], hi[i] + h, h, dtype=np.float32) for i in range(3)]
    P = np.stack(np.meshgrid(*ax, indexing="ij"), -1)
    d = np.concatenate([fn(P[i:i + 8]) for i in range(0, len(P), 8)])
    v, f, _, _ = marching_cubes(d, 0, spacing=(h,) * 3)
    v = (v + lo).astype(np.float32)
    e = 0.002
    n = np.stack([fn(v[:, None] + np.float32(np.eye(3)[i] * e))[:, 0] - fn(v[:, None] - np.float32(np.eye(3)[i] * e))[:, 0] for i in range(3)], -1)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    if (np.cross(b - a, c - a) * n[f[:, 0]]).sum() < 0:
        f = f[:, ::-1]
    return v, n, f


def scarf(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    a = np.arctan2(x, z)
    r = np.sqrt((x / 1.08) ** 2 + z ** 2)
    yy = y - 0.905 + 0.028 * np.cos(a) + 0.006 * np.sin(a * 5)
    fold = 0.006 * np.sin(a * 9 + yy * 60) + 0.007 * np.cos(yy * 95 + a * 1.5)
    q = np.sqrt((np.maximum(np.abs(r - 0.158) - 0.012, 0)) ** 2 + (np.maximum(np.abs(yy) - 0.022, 0)) ** 2) - 0.03 - fold
    knot = ellipsoid(p, (0.1, 0.862, 0.165), (0.045, 0.04, 0.035))
    out = smin(q, knot, 0.02)
    for (x0, x1, y1, z1) in ((0.1, 0.15, 0.62, 0.225), (0.09, 0.075, 0.67, 0.235)):
        t = np.clip((0.86 - y) / (0.86 - y1), 0, 1)
        cx, cz = x0 + (x1 - x0) * t, 0.175 + (z1 - 0.175) * np.sin(t * 1.5)
        wd = 0.022 + 0.026 * t
        box = np.stack([np.abs(x - cx) - wd, np.abs(y - (0.86 + y1) / 2) - (0.86 - y1) / 2, np.abs(z - cz - 0.006 * np.sin((x - cx) * 130)) - 0.004], -1)
        s = np.linalg.norm(np.maximum(box, 0), axis=-1) + np.minimum(box.max(-1), 0) - 0.007
        out = smin(out, s * 0.8, 0.015)
    return out * 0.8


# ---------------------------------------------------------------- assemble
def rigid(n, bone):
    w = np.zeros((n, len(NAMES)), np.float32)
    w[:, IDX[bone]] = 1
    return w


def hexcol(h):
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


parts = {}  # material -> list of (v, n, f, colour, weights, mask)


def add(mat, v, n, f, col, w, mask=None):
    col = np.broadcast_to(np.float32(col), (len(v), 3)) if np.ndim(col) == 1 else col
    parts.setdefault(mat, []).append((np.float32(v), np.float32(n), np.array(f), np.float32(col), w, mask))


v, n, f = field_mesh(lambda p: union(groups(p)), (-0.45, -0.03, -0.56), (0.45, 1.6, 0.33), H)
w = weights(v)
m = paint(v, w)
FUR, STRIPE, CREAM, PINK = map(hexcol, ("#ff9b42", "#d9661f", "#fff3e0", "#ff9fb8"))
col = FUR + (STRIPE - FUR) * m[:, :1]
col = col + (CREAM - col) * m[:, 1:2]
col = col + (PINK - col) * m[:, 2:3]
add("fur", v, n, f, col, w, m)
print("fur:", len(v), "vertices", len(f), "triangles")

for s, b in ((1, "eyeL"), (-1, "eyeR")):
    ev, en, ef, loc = sphere((0.12 * s, 1.165, 0.212), (0.072, 0.084, 0.05), 56, 64, rot=0.36 * s)
    # paint iris and pupil on the front, looking slightly inward
    lx, ly = loc[:, 0] + 0.16 * s, loc[:, 1]
    r = np.sqrt((lx * 1.02) ** 2 + (ly * 0.98) ** 2)
    pr = np.sqrt((lx * 1.12) ** 2 + (ly * 0.98) ** 2)
    white, amber, gold, black = map(hexcol, ("#fffaf0", "#c9780c", "#ffd04a", "#0d0a0c"))
    ir = (gold + (amber - gold) * ss(-0.5, 0.75, ly)[:, None])
    c = white + (ir - white) * (1 - ss(0.86, 0.89, r))[:, None]
    c = c + (black - c) * (ss(0.79, 0.84, r) * (1 - ss(0.89, 0.93, r)))[:, None] * 0.75
    c = c + (black - c) * (1 - ss(0.61, 0.645, pr))[:, None]
    hi = np.maximum(1 - ss(0.17, 0.2, np.hypot(lx - 0.22, ly - 0.33)), 0.85 * (1 - ss(0.07, 0.1, np.hypot(lx + 0.24, ly + 0.33))))
    c = c + (hexcol("#ffffff") - c) * hi[:, None]
    # dark eyelid rim, thicker along the top
    rim = ss(0.915, 0.94, np.hypot(loc[:, 0], loc[:, 1]) + 0.06 * ss(0.1, 0.8, ly))
    c = c + (hexcol("#2a1712") - c) * rim[:, None]
    c = np.where((loc[:, 2] < 0.05)[:, None], hexcol("#2a1712"), c)
    add("eye", ev, en, ef, c, rigid(len(ev), b))


def nose(p):
    d = ellipsoid(p, (0, 1.122, 0.283), (0.03, 0.018, 0.02))
    return smin(d, ellipsoid(p, (0, 1.108, 0.284), (0.013, 0.014, 0.017)), 0.018)


nv, nn, nf = field_mesh(nose, (-0.05, 1.08, 0.24), (0.05, 1.16, 0.32), 0.0045)
add("gloss", nv, nn, nf, hexcol("#ff6f8f"), rigid(len(nv), "head"))
BODY = lambda q: union(groups(q[:, None].astype(np.float32)))[:, 0]


def onto(pts, lift):
    """Slide points along z until they sit on the surface."""
    pts = np.float32(pts).copy()
    for _ in range(40):
        pts[:, 2] -= BODY(pts) * 0.8
    pts[:, 2] += lift
    return pts


t = np.linspace(0, 1, 15)
for s in (1, -1):
    mp = np.stack([s * 0.056 * t, 1.066 - 0.018 * np.sin(np.pi * t) + 0.012 * t ** 2, np.full_like(t, 0.3)], -1)
    tv, tn, tf = tube(onto(mp, 0.006), 0.0058 * (1 - 0.45 * t), 8)
    add("gloss", tv, tn, tf, hexcol("#4a2320"), rigid(len(tv), "head"))
mp = np.stack([0 * t, 1.1 - 0.034 * t, np.full_like(t, 0.3)], -1)
tv, tn, tf = tube(onto(mp, 0.006), np.full_like(t, 0.0048), 8)
add("gloss", tv, tn, tf, hexcol("#4a2320"), rigid(len(tv), "head"))
for s in (1, -1):
    for y0, dy in ((1.098, 0.03), (1.083, 0.0), (1.068, -0.032)):
        u = np.linspace(0, 1, 14)
        wp = np.stack([s * (0.07 + 0.31 * u), y0 + dy * u * 1.2 - 0.03 * u ** 2, 0.285 + 0.03 * u - 0.1 * u ** 2], -1)
        tv, tn, tf = tube(wp, 0.0036 * (1 - u) + 0.0008, 6)
        add("gloss", tv, tn, tf, hexcol("#fffdf8"), rigid(len(tv), "head"))

sv, sn, sf = field_mesh(scarf, (-0.24, 0.58, -0.24), (0.26, 0.98, 0.28), 0.0095)
sw = rigid(len(sv), "chest")
k = ss(0.84, 0.72, sv[:, 1])
sw[:, IDX["scarf"]] = k
sw[:, IDX["chest"]] = 1 - k
sc = hexcol("#2f7de1") * (0.9 + 0.1 * np.sin(sv[:, 1] * 300))[:, None]
hem = ss(0.665, 0.655, sv[:, 1] + (sv[:, 0] < 0.112) * -0.045)
sc = sc + (hexcol("#f4f8ff") - sc) * hem[:, None]
add("cloth", sv, sn, sf, sc, sw)
bv, bn, bf, _ = sphere((0, 0.835, 0.205), (0.038, 0.038, 0.038), 28, 20)
bc = np.where((np.abs(bv[:, 1] - 0.835) < 0.004)[:, None] | (np.hypot(bv[:, 0], bv[:, 1] - 0.813) < 0.008)[:, None], hexcol("#5b3a05"), hexcol("#ffc02e"))
add("metal", bv, bn, bf, bc, rigid(len(bv), "chest"))

# ---------------------------------------------------------------- write glb
blob = bytearray()
views, accs = [], []


def acc(a, comp, kind, norm=False, target=34962, bounds=False):
    while len(blob) % 4:
        blob.append(0)
    raw = a.tobytes()
    views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(raw), **({"target": target} if target else {})})
    blob.extend(raw)
    d = {"bufferView": len(views) - 1, "componentType": comp, "count": len(a), "type": kind}
    if norm:
        d["normalized"] = True
    if bounds:
        d["min"], d["max"] = a.min(0).tolist(), a.max(0).tolist()
    accs.append(d)
    return len(accs) - 1


MATS = {
    "fur": {"metallicFactor": 0, "roughnessFactor": 0.85},
    "eye": {"metallicFactor": 0, "roughnessFactor": 0.08},
    "gloss": {"metallicFactor": 0, "roughnessFactor": 0.35},
    "cloth": {"metallicFactor": 0, "roughnessFactor": 0.9},
    "metal": {"metallicFactor": 1, "roughnessFactor": 0.22},
}
u8 = lambda a: np.round(np.clip(a, 0, 1) * 255).astype(np.uint8)
prims, total = [], 0
for mi, mat in enumerate(MATS):
    vs, ns, fs, cs, ws, ms, off = [], [], [], [], [], [], 0
    for (v, n, f, c, w, m) in parts[mat]:
        vs.append(v); ns.append(n); cs.append(c); ws.append(w); fs.append(f + off); off += len(v)
        if m is not None:
            ms.append(m)
    v, n, f, c, w = map(np.concatenate, (vs, ns, fs, cs, ws))
    total += len(f)
    top = np.argsort(-w, 1)[:, :4]
    tw = np.take_along_axis(w, top, 1)
    tw = tw / tw.sum(1, keepdims=True)
    q = np.round(tw * 255).astype(int)
    q[:, 0] += 255 - q.sum(1)
    top = np.where(q > 0, top, 0)
    n8 = np.zeros((len(v), 4), np.int8)
    n8[:, :3] = np.round(n * 127)
    c4 = np.ones((len(v), 4), np.float32); c4[:, :3] = c
    at = {
        "POSITION": acc(v.astype("<f4"), 5126, "VEC3", bounds=True),
        "NORMAL": acc((n / np.linalg.norm(n, axis=1, keepdims=True)).astype("<f4"), 5126, "VEC3"),
        "COLOR_0": acc(u8(c4), 5121, "VEC4", True),
        "JOINTS_0": acc(top.astype(np.uint8), 5121, "VEC4"),
        "WEIGHTS_0": acc(q.astype(np.uint8), 5121, "VEC4", True),
    }
    if ms:
        at["_MASK"] = acc(u8(np.concatenate(ms)), 5121, "VEC4", True)
    small = len(v) < 65535
    prims.append({"attributes": at, "indices": acc(f.reshape(-1).astype("<u2" if small else "<u4"), 5123 if small else 5125, "SCALAR", target=34963), "material": mi})

ibm = np.tile(np.eye(4, dtype="<f4"), (len(NAMES), 1, 1))
nodes = []
for i, nme in enumerate(NAMES):
    par, pos = BONES[nme]
    ibm[i, 3, :3] = -np.float32(pos)
    pp = BONES[par][1] if par else (0, 0, 0)
    nd = {"name": nme, "translation": [round(a - b, 5) for a, b in zip(pos, pp)]}
    kids = [IDX[k] for k, (q, _) in BONES.items() if q == nme]
    if kids:
        nd["children"] = kids
    nodes.append(nd)
ibm_acc = acc(ibm.reshape(-1, 16), 5126, "MAT4", target=None)
nodes.append({"name": "cat", "mesh": 0, "skin": 0})
doc = {
    "asset": {"version": "2.0", "generator": "inhuman scripts/models/build_cat.py"},
    "scene": 0,
    "scenes": [{"nodes": [0, len(nodes) - 1]}],
    "nodes": nodes,
    "meshes": [{"name": "cat", "primitives": prims}],
    "skins": [{"joints": list(range(len(NAMES))), "skeleton": 0, "inverseBindMatrices": ibm_acc}],
    "materials": [{"name": k, "pbrMetallicRoughness": p} for k, p in MATS.items()],
    "accessors": accs,
    "bufferViews": views,
    "buffers": [{"byteLength": len(blob) + (-len(blob)) % 4}],
}
js = json.dumps(doc, separators=(",", ":")).encode()
js += b" " * (-len(js) % 4)
blob.extend(b"\0" * (-len(blob) % 4))
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_bytes(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(blob), 0x004E4942) + bytes(blob))
print("total:", total, "triangles,", OUT.stat().st_size // 1024, "KB ->", OUT)
