"""Turns simple shapes (E, P, R, L) into pixel art of any size with a dark outline, for things in the world of Pixel 2.5D."""
import math
from collections import Counter

from PIL import Image, ImageDraw

INK = "#1d1530"
RED, RED2, YEL, YEL2, ORA, ORA2 = "#ff4d5e", "#c92a45", "#ffd23f", "#e09a1a", "#ff9b42", "#d9661f"
GRN, GRN2, BLU, BLU2, CYA = "#5ccf6a", "#2f9a4a", "#4aa8ff", "#2b6fd6", "#62e2f5"
WHI, SIL, GRY, GRY2, CRM = "#ffffff", "#d9dce6", "#9aa3ad", "#5b6170", "#fff3dc"
BRN, BRN2, PNK, PNK2, PUR, PUR2 = "#b8763a", "#7a4a22", "#ff9db5", "#e8608a", "#b388ff", "#7a55d6"


def R(x, y, w, h, c, r=0):
    return ("rect", (x, y, w, h, r), c)


def E(cx, cy, rx, ry, c):
    return ("ell", (cx, cy, rx, ry), c)


def P(pts, c):
    return ("poly", [tuple(map(float, p.split(","))) for p in pts.split()], c)


def L(pts, c, w=2):
    return ("line", ([tuple(map(float, p.split(","))) for p in pts.split()], w), c)


def arc(cx, cy, r, a0, a1, c, w=2, n=14):
    pts = [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
    return ("line", (pts, w), c)


def star(cx, cy, r, inner, n, c, rot=-90):
    pts = []
    for i in range(n * 2):
        a, q = math.radians(rot + i * 180 / n), r if i % 2 == 0 else inner
        pts.append((cx + q * math.cos(a), cy + q * math.sin(a)))
    return ("poly", pts, c)

K = 8  # drawn this much bigger, then reduced by majority vote


def moved(shapes, dx, dy):
    out = []
    for kind, v, c in shapes:
        if kind == "line":
            v = ([(x + dx, y + dy) for x, y in v[0]], v[1])
        elif kind == "poly":
            v = [(x + dx, y + dy) for x, y in v]
        else:
            v = (v[0] + dx, v[1] + dy, *v[2:])
        out.append((kind, v, c))
    return out


def raster(shapes, w, h, outline=True):
    big = Image.new("RGBA", (w * K, h * K))
    d = ImageDraw.Draw(big)
    for kind, v, c in shapes:
        if kind == "rect":
            x, y, a, b, r = v
            d.rounded_rectangle((x * K, y * K, (x + a) * K - 1, (y + b) * K - 1), r * K, fill=c)
        elif kind == "ell":
            d.ellipse(((v[0] - v[2]) * K, (v[1] - v[3]) * K, (v[0] + v[2]) * K - 1, (v[1] + v[3]) * K - 1), fill=c)
        elif kind == "poly":
            d.polygon([(x * K, y * K) for x, y in v], fill=c)
        else:
            pts, a = v
            d.line([(x * K, y * K) for x, y in pts], fill=c, width=round(a * K), joint="curve")
            for x, y in (pts[0], pts[-1]):
                d.ellipse(((x - a / 2) * K, (y - a / 2) * K, (x + a / 2) * K, (y + a / 2) * K), fill=c)
    out = Image.new("RGBA", (w, h))
    for y in range(h):
        for x in range(w):
            cell = Counter(big.crop((x * K, y * K, (x + 1) * K, (y + 1) * K)).getdata())
            solid = {c: n for c, n in cell.items() if c[3]}
            if sum(solid.values()) * 2 >= K * K:
                out.putpixel((x, y), max(solid, key=solid.get))
    if not outline:
        return out
    ink = tuple(int(INK[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
    src = out.copy()
    for y in range(h):
        for x in range(w):
            near = ((x + a, y + b) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            if not src.getpixel((x, y))[3] and any(0 <= p < w and 0 <= q < h and src.getpixel((p, q))[3] for p, q in near):
                out.putpixel((x, y), ink)
    return out
