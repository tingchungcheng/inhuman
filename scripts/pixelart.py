"""Turns the simple shapes of icons.py (E, P, R, L) into pixel art of any size with a dark outline."""
from collections import Counter

from PIL import Image, ImageDraw

from icons import INK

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
