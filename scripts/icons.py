#!/usr/bin/env python3
"""Draws the game's small pictures (used instead of emoji): the INHUMAN Pixel Sticker System.

  src/assets/icons/<name>.png, <name>@2x.png, <name>@3x.png     64, 128 and 192 pixels, see-through

Needs `pip install pillow numpy resvg_py`. Add a picture: add an entry to icons(), run
`python3 scripts/icons.py` (or `python3 scripts/icons.py name` for just that one), then use it as
<Ico n="name" />, or write {name} inside any game text. Never rename a key: the game, the event
texts and saved games go by it.

Everything that makes the set look like one hand drew it happens here, not in the entries:
- 64x64 canvas of 32x32 pixel blocks. Write shapes with curves; they snap to the blocks
  (details to half blocks), so every icon has the same pixel size;
- fit() scales the drawing until its body covers the same area as all the others, and centres it.
  Draw on a 64x64 sheet and don't worry about margins;
- body() is one solid part: navy outline, light from the top left, a darker band along the bottom
  for thickness, one gloss spot. All parts together get the white sticker edge and a soft shadow;
- colours only from the palette: cyan, yellow, pink, purple and green lead, the rest is for things
  that have to be that colour;
- one idea per picture. Only living things (and what the game treats as one) have a face();
- numbers are stat(): the same white sign on a coloured key, the colour says what kind
  (red attack, green healing, blue body, yellow growth, purple counters).
"""
import math
import re
import sys
from io import BytesIO
from pathlib import Path

import numpy as np
import resvg_py
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "src/assets/icons"
SIZES = {"": 64, "@2x": 128, "@3x": 192}
INK = "#14123a"  # the navy, yellow and cyan of the menu buttons
# face, darker band
YEL, ORA, RED, CYA, BLU = ("#ffd91a", "#ee970c"), ("#ffa42b", "#d9680f"), ("#ff4d62", "#c01f40"), ("#44e0fc", "#1597c4"), ("#439fff", "#1c5fd0")
PNK, PUR, GRN, WHI = ("#ff8fba", "#dc417f"), ("#ab80ff", "#6b40cf"), ("#52d140", "#1f9438"), ("#ffffff", "#c6cce6")
GRY, DRK, BRN = ("#d5dbec", "#8d97bb"), ("#7480a6", "#444e76"), ("#c98240", "#84491c")

# the canvas is 72 units wide, from -4: 32 blocks, the middle at 32
VIEW, LOW, BLOCK = 72, -4, 72 / 32
BOX, AREA = 52, 2050  # a drawing's longest side at most, and the area its body should cover
OUTLINE, EDGE = 4.1, 3.4


def f(v):
    return f"{v:.3f}".rstrip("0").rstrip(".")


def mix(a, b, t):
    """Colour a with share t of b."""
    p = [round(int(a[i:i + 2], 16) * (1 - t) + int(b[i:i + 2], 16) * t) for i in (1, 3, 5)]
    return "#" + "".join(f"{v:02x}" for v in p)


# ---------------------------------------------------------------- outlines (SVG path data)

def C(x, y, r, ry=None):
    """Ellipse."""
    ry = ry or r
    return f"M{f(x - r)} {f(y)}A{f(r)} {f(ry)} 0 0 1 {f(x + r)} {f(y)}A{f(r)} {f(ry)} 0 0 1 {f(x - r)} {f(y)}Z"


def R(x, y, w, h, r=0):
    """Rounded box."""
    a = f"a{r} {r} 0 0 1"
    return f"M{f(x + r)} {f(y)}h{f(w - 2 * r)}{a} {r} {r}v{f(h - 2 * r)}{a} {-r} {r}h{f(2 * r - w)}{a} {-r} {-r}v{f(2 * r - h)}{a} {r} {-r}Z"


def ring(x, y, points):
    """Polygon from (angle, radius) pairs; 0 degrees points up."""
    return "M" + "L".join(f"{f(x + r * math.sin(math.radians(a)))} {f(y - r * math.cos(math.radians(a)))}" for a, r in points) + "Z"


def star(x, y, r, inner, n, rot=0):
    return ring(x, y, [(rot + i * 180 / n, inner if i % 2 else r) for i in range(2 * n)])


def cog(x, y, r, inner, n):
    return ring(x, y, [(360 / n * i + a, q) for i in range(n) for a, q in ((-15, inner), (-11, r), (11, r), (15, inner))])



# ---------------------------------------------------------------- shapes to blocks

def flat(d):
    """Path data as polygons, curves cut into short straight pieces."""
    polys, pts, last = [], [], None
    x = y = 0.0
    toks = re.findall(r"[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)", d)
    i, cmd = 0, "M"
    size = {"M": 2, "L": 2, "H": 1, "V": 1, "C": 6, "Q": 4, "A": 7, "Z": 0}
    while i < len(toks):
        if toks[i].isalpha():
            cmd = toks[i]
            i += 1
        up, rel = cmd.upper(), cmd.islower()
        v = [float(t) for t in toks[i:i + size[up]]]
        i += size[up]
        ox, oy = (x, y) if rel else (0.0, 0.0)
        if up == "Z":
            polys.append(pts + pts[:1])
            x, y = pts[0]
            pts = []
            continue
        if up == "A" and not v[0]:  # a corner without rounding
            x, y = v[5] + ox, v[6] + oy
        elif up == "H":
            x = v[0] + ox
        elif up == "V":
            y = v[0] + oy
        elif up in "ML":
            if up == "M" and pts:
                polys.append(pts)
                pts = []
            x, y = v[0] + ox, v[1] + oy
            cmd = {"M": "L", "m": "l"}.get(cmd, cmd)
        elif up in "CQ":
            ctl = [(x, y)] + [(v[k] + ox, v[k + 1] + oy) for k in range(0, len(v), 2)]
            n = len(ctl) - 1
            for t in (q / 12 for q in range(1, 12)):
                w = [math.comb(n, k) * t ** k * (1 - t) ** (n - k) for k in range(n + 1)]
                pts.append((sum(a * c[0] for a, c in zip(w, ctl)), sum(a * c[1] for a, c in zip(w, ctl))))
            x, y = ctl[-1]
        else:  # arc, never rotated here
            rx, ry, large, sweep = v[0], v[1], v[3], v[4]
            ex, ey = v[5] + ox, v[6] + oy
            ux, uy, wx, wy = x / rx, y / ry, ex / rx, ey / ry  # on the unit circle
            dx, dy = wx - ux, wy - uy
            q = math.hypot(dx, dy)
            h = math.sqrt(max(0.0, 1 - q * q / 4)) * (1 if large != sweep else -1)
            cx, cy = (ux + wx) / 2 - dy / q * h, (uy + wy) / 2 + dx / q * h
            a0, a1 = math.atan2(uy - cy, ux - cx), math.atan2(wy - cy, wx - cx)
            if sweep and a1 <= a0:
                a1 += 2 * math.pi
            if not sweep and a1 >= a0:
                a1 -= 2 * math.pi
            for t in (q / 24 for q in range(1, 24)):
                g = a0 + (a1 - a0) * t
                pts.append(((cx + math.cos(g)) * rx, (cy + math.sin(g)) * ry))
            x, y = ex, ey
        pts.append((x, y))
    if pts:
        polys.append(pts)
    return polys


def inside(polys, w=0.0, sub=8):
    """Which canvas pixels (sub per block) a shape, or a line w units thick, covers."""
    n = 32 * sub
    im = Image.new("1", (n, n))
    draw, z = ImageDraw.Draw(im), n / VIEW
    for poly in polys:
        pts = [((x - LOW) * z - .5, (y - LOW) * z - .5) for x, y in poly]
        if w:
            r = w * z / 2
            draw.line(pts, fill=1, width=max(1, round(w * z)), joint="curve")
            for x, y in (pts[0], pts[-1]):
                draw.ellipse((x - r, y - r, x + r, y + r), fill=1)
        else:
            draw.polygon(pts, fill=1)
    return np.asarray(im)


def snap(polys, w=0.0, half=False):
    """The shape as a grid of full and empty blocks (or half blocks)."""
    n, k = (64, 8) if half else (32, 16)
    share = inside(polys, w, 16).reshape(n, k, n, k).mean((1, 3))
    need = next((t for t in (.48, .3, .1) if (share >= t).any()), 1)
    return share >= need


def trace(on):
    """Outline of the full blocks as path data."""
    n = len(on)
    g = VIEW / n
    p = np.pad(on, 1)
    side = {}
    for j, i in zip(*np.nonzero(on)):
        i, j = int(i), int(j)
        for a, b, full in (((i, j), (i + 1, j), p[j, i + 1]), ((i + 1, j), (i + 1, j + 1), p[j + 1, i + 2]),
                           ((i + 1, j + 1), (i, j + 1), p[j + 2, i + 1]), ((i, j + 1), (i, j), p[j + 1, i])):
            if not full:
                side.setdefault(a, []).append(b)
    out = ""
    while side:
        start = min(side)
        loop, at = [start], start
        while True:
            nxt = side[at].pop()
            if not side[at]:
                del side[at]
            if nxt == start:
                break
            loop.append(nxt)
            at = nxt
        m = len(loop)
        turns = [q for t, q in enumerate(loop) if (loop[t - 1][0] == q[0]) != (q[0] == loop[(t + 1) % m][0])]
        out += "M" + "L".join(f"{f(x * g + LOW)} {f(y * g + LOW)}" for x, y in turns) + "Z"
    return out


def gloss(on):
    """The light spot: the top left place where a small streak fits inside the part, or nothing."""
    p = np.pad(on, 2)
    room = np.ones_like(on)
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            room &= p[2 + dy:2 + dy + len(on), 2 + dx:2 + dx + len(on)]
    if on.sum() < 70 or not room.any():
        return ""
    j, i = min(zip(*np.nonzero(room)), key=lambda c: (c[0] * 1.25 + c[1], c[0]))
    x, y = (i + .5) * BLOCK + LOW, (j + .5) * BLOCK + LOW
    return f'<ellipse cx="{f(x)}" cy="{f(y)}" rx="3" ry="1.9" transform="rotate(-38 {f(x)} {f(y)})" fill="#fff" opacity=".82"/>'


# ---------------------------------------------------------------- the sticker

class Sticker:
    def __init__(self):
        self.parts = []  # (kind, polygons, colour, lip, line width, gloss)

    def body(self, d, c, lip=4.5, w=0, shine=True):
        """A solid part."""
        self.parts.append(("body", flat(d), c, lip, w, shine))
        return self

    def tube(self, d, c, w=8, lip=2.25, shine=False):
        """A solid part along a line."""
        return self.body(d, c, lip, w, shine)

    def fill(self, d, c):
        """A flat detail on top."""
        self.parts.append(("fill", flat(d), c, 0, 0, False))
        return self

    def line(self, d, c=INK, w=3.4):
        self.parts.append(("fill", flat(d), c, 0, w, False))
        return self

    def cat(self, x, y, w, h, c, lip=4.5, ear=None, pink=True, r=None):
        """A cat's head, w and h from its middle, ears included; no face yet."""
        e = ear or w * .72
        up, top, d = h * .5, y - h, R(x - w, y - h, 2 * w, 2 * h, r or min(w, h) * .4)
        inner = ""
        for k in (-1, 1):
            a = x + k * w
            d += f"M{f(a)} {f(y)}V{f(top - up + 2)}L{f(a - k * 2)} {f(top - up)}H{f(a - k * e * .42)}L{f(a - k * e)} {f(top + 1)}V{f(y)}Z"
            inner += f"M{f(a - k * e * .24)} {f(top + up * .35)}V{f(top - up * .5)}H{f(a - k * e * .42)}L{f(a - k * e * .74)} {f(top + up * .35)}Z"
        self.body(d, c, lip, shine=not pink)
        return self.fill(inner, PNK[0]) if pink else self

    def back(self, d):
        """Navy behind the parts, so that no white shows between them."""
        self.parts.append(("back", flat(d), None, 0, 0, False))
        return self

    def face(self, x, y, gap=9.0, r=5.4, mouth=True, ink=INK, white="#fff"):
        """The logo's face: heavy lids, eyes looking sideways, a small crooked mouth."""
        for k in (-1, 1):
            e = x + k * gap
            self.fill(R(e - r, y, 2 * r, r * 1.25), white)
            self.fill(R(e, y, r, r * 1.25), ink)
            self.fill(R(e - r - .6, y - 2.2, 2 * r + 1.2, 3), ink)
        if mouth:
            self.fill(R(x - 4, y + r + 5, 7, 2.3) + R(x + 2.6, y + r + 3, 2.3, 4), ink)
        return self

    def dots(self, x, y, gap=8.0, r=2.7, mouth=True):
        """The plain face of small animals: two dots, with a glint."""
        for k in (-1, 1):
            self.fill(R(x + k * gap - r, y - r, 2 * r, 2.3 * r, 1), INK)
        if mouth:
            self.fill(R(x - 2.6, y + 3.6, 5.2, 2.6, 1), PNK[1])
        return self

    def fit(self):
        """Scale and shift that give every drawing the same visual size, centred."""
        bodies = [(p, w) for kind, p, _, _, w, _ in self.parts if kind == "body"]
        on = np.any([inside(p, w) for p, w in bodies], axis=0)
        z = VIEW / len(on)
        ys, xs = np.nonzero(on)
        w, h = (np.ptp(xs) + 1) * z, (np.ptp(ys) + 1) * z
        k = min(BOX / w, BOX / h, math.sqrt(AREA / (on.sum() * z * z)))
        cx, cy = (xs.min() + xs.max() + 1) / 2 * z + LOW, (ys.min() + ys.max() + 1) / 2 * z + LOW
        return k, 32 - cx * k, 31 - cy * k

    def svg(self):
        k, dx, dy = self.fit()
        edge, ink = [], []
        for n, (kind, polys, c, lip, w, shine) in enumerate(self.parts):
            polys = [[(x * k + dx, y * k + dy) for x, y in p] for p in polys]
            on = snap(polys, w * k, half=kind == "fill")
            d = trace(on)
            if kind == "back":
                edge.append(f'<path d="{d}"/>')
                ink.append(f'<path d="{d}" fill="{INK}"/>')
                continue
            if kind == "fill":
                ink.append(f'<path d="{d}" fill="{c}"/>')
                continue
            edge.append(f'<path d="{d}"/>')
            top, low = mix(c[0], "#ffffff", .2), mix(c[0], c[1], .22)
            ys = np.nonzero(on.any(1))[0]
            y0, y1 = ys[0] * BLOCK + LOW, (ys[-1] + 1) * BLOCK + LOW
            ink.append(f'<path d="{d}" fill="{INK}" stroke="{INK}" stroke-width="{2 * OUTLINE}"/>'
                       f'<linearGradient id="g{n}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="{f(y0)}" y2="{f(y1)}"><stop stop-color="{top}"/><stop offset=".45" stop-color="{c[0]}"/><stop offset="1" stop-color="{low}"/></linearGradient>'
                       f'<clipPath id="a{n}"><path d="{d}"/></clipPath><clipPath id="b{n}"><path d="{d}" transform="translate(0 {-lip})"/></clipPath>'
                       f'<g clip-path="url(#a{n})"><path d="{d}" fill="{c[1]}"/><g clip-path="url(#b{n})"><path d="{d}" fill="{mix(c[0], "#ffffff", .62)}"/>'
                       f'<path d="{d}" fill="url(#g{n})" transform="translate(1.125 1.7)"/></g>{gloss(on) if shine else ""}</g>')
        edge = "".join(edge)
        return ('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="-4 -4 72 72" stroke-linejoin="round">'
                '<filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1"/></filter>'
                f'<g fill="{INK}" stroke="{INK}" stroke-width="{2 * (OUTLINE + EDGE)}" transform="translate(0 2.2)" opacity=".34" filter="url(#s)">{edge}</g>'
                f'<g fill="#fff" stroke="#fff" stroke-width="{2 * (OUTLINE + EDGE)}">{edge}</g>{"".join(ink)}</svg>\n')


S = Sticker


HEART = "M32 56C13 42 6 32 6 22C6 13 13 7 21 7C26 7 30 10 32 14C34 10 38 7 43 7C51 7 58 13 58 22C58 32 51 42 32 56Z"
STAR = "M32 4C34 4 35 5 36 7L42 20L56 22C59 23 60 26 58 28L48 38L50 52C50 55 48 57 45 55L32 48L19 55C16 57 14 55 14 52L16 38L6 28C4 26 5 23 8 22L22 20L28 7C29 5 30 4 32 4Z"
PAD = "M32 31C40 31 43 38 47 42C52 47 49 57 41 57C37 57 35 55 32 55C29 55 27 57 23 57C15 57 12 47 17 42C21 38 24 31 32 31Z"
TOES = [C(10, 31, 6, 8), C(23, 15, 7, 9), C(41, 15, 7, 9), C(54, 31, 6, 8)]
SPEAKER = "M6 24H17L33 10Q36 8 36 12V52Q36 56 33 54L17 40H6Q4 40 4 38V26Q4 24 6 24Z"
BOLT = "M39 4L12 35Q11 37 13 37H27L21 58Q21 61 24 59L52 27Q53 25 51 25H37L44 6Q44 2 39 4Z"
HANDLE = "M44 14Q58 14 58 24"


def paw(c, bean=None):
    s = S()
    for t in TOES:
        s.body(t, c, 3.4, shine=False)
    s.body(PAD, c)
    return s


def badge(c):
    """Rounded plate for signs."""
    return S().body(R(7, 7, 50, 50, 17), c)


def rodent(c):
    return (S().body(C(13, 17, 11), c, 2.3, shine=False).body(C(47, 17, 11), c, 2.3, shine=False).fill(C(13, 17, 5.6) + C(47, 17, 5.6), PNK[0])
            .body(R(8, 22, 44, 34, 15), c).dots(30, 37, 10, 3))


def head(s, x, y, w, h, c, gap=None, r=None):
    """A whole cat head centred on x, y."""
    return s.cat(x, y, w, h, c).face(x, y - h * .2, gap or w * .46, r or w * .25)


def stat(c, solid, holes="", lines=()):
    """A number's icon: a coloured key with a white sign on it."""
    s = S().body(R(3, 7, 58, 50, 9), c, 5)

    def small(polys, down=0.0):
        return [[((x - 32) * .6 + 32, (y - 32) * .6 + 30 + down) for x, y in p] for p in polys]
    for down, colour in ((2.6, c[1]), (0, "#ffffff")):
        for d in solid:
            s.parts.append(("fill", small(flat(d), down), colour, 0, 0, False))
        for d, w in lines:
            s.parts.append(("fill", small(flat(d), down), colour, 0, w * .6, False))
    if holes:
        s.parts.append(("fill", small(flat(holes)), c[1], 0, 0, False))
    return s


# colours of the number keys: attack, healing, body, growth, counters
ATK, HEAL, BODY, GROW, COUNT = RED, ("#45c93d", "#1b8a35"), BLU, ("#ffb01f", "#d9780c"), PUR
SKULL = "M32 6C16 6 6 16 6 29C6 37 10 42 16 45V52Q16 57 21 57H43Q48 57 48 52V45C54 42 58 37 58 29C58 16 48 6 32 6Z"
PLUS = "M24 6H40V24H58V40H40V58H24V40H6V24H24Z"


def icons():
    I = {}
    # ---- rewards and progress
    I["paw"] = paw(ORA)
    I["coin"] = (S().body(C(32, 32, 27), YEL, 5).line(C(32, 30, 20, 19), YEL[1], 2.6)
                 .fill("M20 40V20L23 18L28 23H36L41 18L44 20V40L41 43H23Z", "#c9760a").fill(R(25, 29, 4, 4) + R(35, 29, 4, 4) + R(30, 35, 4, 3), YEL[0]))
    I["gift"] = (S().body("M9 28H55V52Q55 57 50 57H14Q9 57 9 52Z", PNK, shine=False).fill(R(27, 28, 10, 25), YEL[0]).fill(R(27, 53, 10, 4), YEL[1]).body(R(5, 19, 54, 14, 3), PNK, 3).fill(R(27, 19, 10, 11), YEL[0]).fill(R(27, 30, 10, 3), YEL[1])
                 .body("M32 19C22 21 12 17 14 10C16 3 28 7 32 19C36 7 48 3 50 10C52 17 42 21 32 19Z", YEL, 3, shine=False))
    box = (("M9 28H55V52Q55 57 50 57H14Q9 57 9 52Z", R(5, 19, 54, 14, 3)), PUR)
    I["gift_purple"] = (S().body(box[0][0], box[1], shine=False).fill(R(27, 28, 10, 25), YEL[0]).fill(R(27, 53, 10, 4), YEL[1]).body(box[0][1], box[1], 3).fill(R(27, 19, 10, 11), YEL[0]).fill(R(27, 30, 10, 3), YEL[1])
                        .body("M32 19C22 21 12 17 14 10C16 3 28 7 32 19C36 7 48 3 50 10C52 17 42 21 32 19Z", YEL, 3, shine=False))
    I["sparkle"] = S().body("M32 4C35 22 42 29 60 32C42 35 35 42 32 60C29 42 22 35 4 32C22 29 29 22 32 4Z", YEL)
    I["night_cat"] = S().body("M8 8L22 17H42L56 8V44Q56 56 44 56H20Q8 56 8 44Z", ("#5a4c9e", "#372d74"), 4, shine=False).fill(C(21, 33, 5) + C(43, 33, 5) + "M27 42H37L32 48Z", ORA[0])
    I["lock"] = S().tube("M19 32V20A13 13 0 0 1 45 20V32", GRY, 8).body(R(8, 28, 48, 31, 7), YEL).fill(C(32, 39, 5) + "M29 40H35L37 51H27Z", INK)
    I["star"] = S().body(STAR, YEL)
    I["flame"] = (S().body("M34 4C36 15 54 23 54 40C54 52 44 60 32 60C20 60 10 52 10 40C10 31 15 26 18 19C21 23 23 26 26 26C29 19 28 12 34 4Z", RED)
                  .fill("M33 28C35 35 44 37 44 46C44 53 38 56 32 56C26 56 20 53 20 46C20 41 23 39 25 35C27 38 28 39 30 38C32 35 32 32 33 28Z", ORA[0]).fill("M32 41C34 45 38 46 38 50C38 54 35 56 32 56C29 56 26 54 26 50C26 46 31 45 32 41Z", YEL[0]))
    I["bulb"] = S().body("M22 44H42V54Q42 60 36 60H28Q22 60 22 54Z", GRY, 3, shine=False).body("M32 4A21 21 0 0 1 44 42Q43 44 43 48H21Q21 44 20 42A21 21 0 0 1 32 4Z", YEL).line("M26 30L29 34L32 30L35 34L38 30M29 34V44M35 34V44", YEL[1], 2.4)
    I["angry"] = S()
    for q in ("M8 25H25V8", "M39 8V25H56", "M8 39H25V56", "M39 56V39H56"):
        I["angry"].tube(q, RED, 9)
    I["right"] = badge(GRN).line("M20 33L28 41L44 23", "#fff", 7.5)
    I["wrong"] = badge(RED).line("M22 21L42 41M42 21L22 41".replace("M42", "ZM42").replace("Z", ""), "#fff", 7.5)
    I["yarn"] = (S().tube("M40 53Q54 59 60 50", PNK, 4).body(C(30, 31, 25), PNK).line("M9 24Q26 9 45 14", PNK[1], 2.8).line("M7 35Q26 20 51 23", PNK[1], 2.8).line("M14 47Q22 30 50 34", PNK[1], 2.8).line("M27 53Q31 42 48 44", PNK[1], 2.8))
    # the logo's head without its face; the level is written on it
    I["level_badge"] = S().cat(32, 36, 27, 21, ORA, 5, ear=19, r=5)
    # ---- stats and combat
    I["heart"] = S().body(HEART, RED)
    I["skull"] = (S().body(SKULL, WHI).fill(R(14, 24, 13, 13, 3) + R(37, 24, 13, 13, 3), INK).fill("M32 38L36 44H28Z", PNK[1]).line("M27 50V56", WHI[1], 3).line("M37 50V56", WHI[1], 3))
    I["sword"] = (S().tube("M17 47L8 56", BRN, 8).body("M58 5Q60 5 59 8L56 23L31 47L17 33L41 8L56 5Z", GRY, 0, shine=False).fill("M58 5Q60 5 59 8L56 23L31 47L24 40Z", GRY[1]).tube("M12 33L31 52", YEL, 8))
    I["bolt"] = S().body(BOLT, YEL)
    I["range"] = S().body(C(32, 32, 27), CYA).line(C(32, 31, 14), "#fff", 5).fill(C(32, 31, 5), INK)
    I["shoe"] = (S().body("M9 12H29Q32 12 33 16L36 24L51 30Q59 33 59 42V48H5V16Q5 12 9 12Z", BLU, 0).body(R(3, 44, 58, 13, 6), WHI, 4, shine=False)
                 .line("M31 28L38 22", "#fff", 3.6).line("M39 33L46 27", "#fff", 3.6))
    I["plus"] = S().body(PLUS, GRN)
    I["spark"] = S().body("M27 9C30 26 34 31 50 35C34 39 30 44 27 61C24 44 20 39 4 35C20 31 24 26 27 9Z", PUR, 3, shine=False).fill(C(27, 34, 4), "#e6d8ff").body("M50 3C51 11 53 13 61 15C53 17 51 19 50 27C49 19 47 17 39 15C47 13 49 11 50 3Z", YEL, 2, shine=False)
    I["shield"] = S().body("M32 4Q44 11 57 11V31C57 45 46 54 32 61C18 54 7 45 7 31V11Q20 11 32 4Z", BLU).fill("M32 11Q42 16 51 17V31C51 41 43 48 32 54Z", CYA[0])
    I["crown"] = (S().body("M6 18L20 31L32 10L44 31L58 18L54 52Q54 56 50 56H14Q10 56 10 52Z", YEL, shine=False).body(C(6, 17, 4.4), RED, 1).body(C(32, 9, 4.8), RED, 1).body(C(58, 17, 4.4), RED, 1).fill("M32 34L38 41L32 48L26 41Z", RED[0]))
    I["clock"] = (S().tube("M15 52L9 60", CYA, 6, 0).tube("M49 52L55 60", CYA, 6, 0).body(C(11, 11, 11), YEL, 3, shine=False).body(C(53, 11, 11), YEL, 3, shine=False).body(C(32, 35, 25), CYA, 4, shine=False).fill(C(32, 34, 18), "#fff").line("M32 22V35H41", INK, 4.4))
    I["warn"] = S().body("M32 5Q36 5 38 9L60 48Q63 57 54 57H10Q1 57 4 48L26 9Q28 5 32 5Z", YEL).fill("M28 20H36L34.500 38H29.500Z" + C(32, 45, 3.8), INK)
    I["excl"] = S().body("M24 4H40Q44 4 43 9L39 34Q38 38 35 38H29Q26 38 25 34L21 9Q20 4 24 4Z", RED).body(C(32, 52, 8), RED, 3, shine=False)
    I["magnet"] = S().body("M6 8H24V32A8 8 0 0 0 40 32V8H58V32A26 26 0 0 1 6 32Z", RED, shine=False).fill("M6 8H24V20H6ZM40 8H58V20H40Z", "#fff").line("M7 21H23", INK, 3).line("M41 21H57", INK, 3)
    I["reddot"] = S().body(C(32, 32, 27), RED, 5)
    I["rat"] = rodent(DRK)
    I["rat"].parts.insert(0, ("body", flat("M44 50Q64 53 62 36"), PNK, 0, 6, False))
    I["poop"] = (S().body("M33 4C42 7 43 14 40 19C49 20 51 28 48 33C58 35 61 43 58 50C56 56 51 58 46 58H18C13 58 8 56 6 50C3 43 7 35 16 33C13 27 16 20 24 19C31 17 35 12 33 4Z", BRN)
                 .line("M18 34Q32 38 46 34", BRN[1], 2.4).face(32, 41, 9, 5))
    # ---- buttons and settings
    I["play"] = S().body(R(4, 9, 56, 46, 11), YEL).fill("M25 20Q25 17 28 19L44 29Q46 31 44 33L28 43Q25 45 25 42Z", INK)
    I["gear"] = S().body(cog(32, 32, 29, 21, 8), GRY).fill(C(32, 31, 9.5), INK)
    I["restart"] = S().back(C(30, 32, 18)).tube("M50 40A20 20 0 1 1 45 18", CYA, 10, 3).body("M56 5Q58 4 58 7V26Q58 29 55 29H36Q33 29 35 27Z", CYA, 3, shine=False)
    I["home"] = S().body(R(11, 27, 42, 32, 4), WHI, shine=False).body("M29 6Q32 3 35 6L60 28Q62 33 57 33H7Q2 33 4 28Z", RED, 4).body("M25 59V47A7 7 0 0 1 39 47V59Z", BRN, 0, shine=False)
    I["target"] = S().body(C(32, 32, 27), RED).line(C(32, 31, 15), "#fff", 5.4).fill(C(32, 31, 5.4), "#fff")
    I["book"] = (S().body(R(3, 13, 58, 44, 5), PUR, 4, shine=False).body("M32 15C25 8 15 7 8 10V47C15 44 25 45 32 51C39 45 49 44 56 47V10C49 7 39 8 32 15Z", WHI, 3, shine=False)
                 .line("M32 17V47", GRY[1], 2.6).line("M14 19Q20 18 26 21", GRY[1], 3).line("M14 28Q20 27 26 30", GRY[1], 3).line("M50 19Q44 18 38 21", GRY[1], 3).line("M50 28Q44 27 38 30", GRY[1], 3))
    I["help"] = S().cat(32, 35, 27, 21, CYA, ear=16, pink=False, r=9).line("M24 29C24 20 40 20 40 29C40 35 32 34 32 41", INK, 5.8).fill(R(29, 46, 6, 6, 1), INK)
    I["sound"] = S().body(SPEAKER, YEL).tube("M44 24Q49 32 44 40", YEL, 5, 0).tube("M53 14Q65 32 53 50", YEL, 5.4, 0)
    I["mute"] = S().body(SPEAKER, GRY).tube("M46 24L60 40", RED, 7, 0).tube("M60 24L46 40", RED, 7, 0).fill("M46 20L64 40L60 44L42 24Z", RED[0])
    I["note"] = S().tube("M23 18V48", PUR, 7).tube("M53 12V42", PUR, 7).body("M19 12L57 4V18L19 26Z", PUR, 3, shine=False).body(C(16, 49, 11, 9), PUR, 3, shine=False).body(C(46, 43, 11, 9), PUR, 3, shine=False)
    I["globe"] = (S().body(C(32, 32, 27), BLU).fill("M9 20Q17 7 32 6L38 13L34 20L28 22L29 31L21 38L13 33L7 32Z", GRN[0]).fill("M41 27L57 21Q61 36 51 48L44 52L37 45L42 37Z", GRN[0]).fill("M20 47L29 45L32 55L24 55Z", GRN[0]))
    I["screen"] = S().body("M22 46H42L46 59H18Z", GRY, 3, shine=False).body(R(3, 7, 58, 42, 6), DRK, 4, shine=False).fill(R(9, 13, 46, 27, 2), CYA[0]).fill("M14 35L27 17H36L23 35Z", "#a8f0ff")
    I["expand"] = S().back(R(14, 14, 36, 36))
    for q in ("M24 9H9V24", "M40 9H55V24", "M9 40V55H24", "M55 40V55H40"):
        I["expand"].tube(q, CYA, 9)
    I["grid"] = S()
    for x, y, c in ((5, 5, PNK), (35, 5, YEL), (5, 35, CYA), (35, 35, GRN)):
        I["grid"].body(R(x, y, 24, 24, 4), c, 4, shine=False)
    I["shake"] = S().tube("M8 20L4 27L9 34L5 41", YEL, 5, 0).tube("M56 20L60 27L55 34L59 41", YEL, 5, 0).body(R(17, 3, 30, 58, 7), BLU, shine=False).fill(R(21.5, 10, 21, 37, 2), "#fff").face(32, 25, 5, 3.6, white=CYA[0])
    I["pencil"] = (S().body("M5 59L10 40L24 54Z", WHI, 0, shine=False).fill("M5 59L7.500 50L14 56.500Z", INK).body("M10 40L38 12L52 26L24 54Z", YEL, 0, shine=False).fill("M19.300 49.300L47.300 21.300L52 26L24 54Z", YEL[1]).fill("M14.700 44.700L42.700 16.700L38 12L10 40Z", "#ffe679")
                   .body("M38 12L44 6Q48 3 52 7L57 12Q61 16 58 20L52 26Z", PNK, 0))
    I["trash"] = S().tube("M23 13Q23 6 32 6Q41 6 41 13", GRY, 5, 0).body("M10 20H54L50 54Q49 59 44 59H20Q15 59 14 54Z", GRY, shine=False).line("M23 31L24.500 49", GRY[1], 4).line("M32 31V49", GRY[1], 4).line("M41 31L39.500 49", GRY[1], 4).body(R(4, 12, 56, 11, 4), GRY, 3, shine=False)
    I["dice"] = S().body(R(6, 6, 52, 52, 11), WHI, 6, shine=False).fill("".join(C(x, y, 5) for x, y in ((19, 18), (45, 18), (32, 30), (19, 42), (45, 42))), INK)
    I["list"] = S().body(R(9, 8, 46, 53, 6), BRN, shine=False).fill(R(14, 15, 36, 38, 2), "#fff").body(R(20, 3, 24, 13, 4), GRY, 3, shine=False)
    for y in (25, 34, 43):
        I["list"].fill(R(18.5, y - 2, 4.5, 4.5), DRK[1]).fill(R(26.5, y - 2, 19, 4.5), DRK[0])
    I["pin"] = S().tube("M32 42V60", GRY, 5, 0).body("M20 4H44Q48 4 48 8V12Q48 16 44 16H42V26Q52 30 52 38V41Q52 44 49 44H15Q12 44 12 41V38Q12 30 22 26V16H20Q16 16 16 12V8Q16 4 20 4Z", RED)
    # the same pin, pulled out and lying down
    I["unpin"] = S().tube("M23 41L7 57", GRY, 5, 0).body("M31 7L35 3Q38 1 41 4L60 23Q63 26 61 29L57 33Q54 35 52 33L50 32L43 39Q45 47 40 52L39 54Q37 56 35 54L10 29Q8 27 10 25L12 24Q17 19 25 21L32 14L31 12Q29 10 31 7Z", GRY)
    I["none"] = S().tube(C(32, 32, 21), GRY, 10, 3).tube("M18 18L46 46", GRY, 9, 0).fill("M15.500 20.500L20.500 15.500L48.500 43.500L43.500 48.500Z", GRY[0])
    I["coffee"] = (S().tube("M46 34Q60 32 58 43Q56 51 43 50", WHI, 6, 0).tube("M25 2Q33 7 26 12Q22 15 27 20", GRY, 4, 0).body("M4 25H49V48Q49 62 36 62H17Q4 62 4 48Z", WHI, shine=False).fill("M9 30H44V37Q36 41 27 38Q17 42 9 37Z", BRN[1]))
    # ---- small things cats shoot
    I["fish"] = (S().body("M22 18L28 8H41L42 20Z", BLU, 0, shine=False).body("M42 32L57 17Q61 15 61 20V44Q61 49 57 47Z", BLU, shine=False).body("M3 33C8 20 18 15 28 15C38 15 45 23 50 32C45 42 38 50 28 50C18 50 8 46 3 33Z", BLU).fill(R(13, 26, 6, 7, 1), INK).line("M29 24Q35 32 29 40", BLU[1], 3.2))
    I["camera"] = (S().body("M19 16L23 6H41L45 16Z", DRK, 0, shine=False).body(R(3, 13, 58, 45, 8), DRK, shine=False).fill(R(3, 22, 58, 6), PNK[0]).body(C(32, 36, 15), GRY, 3, shine=False).fill(C(32, 35, 10), INK).fill(C(32, 35, 7.6), BLU[0]).fill(R(27, 30, 5, 5, 1), "#fff").fill(R(50, 16.500, 6, 4), YEL[0]))
    I["milk"] = S().body("M17 14L13 23V54Q13 60 19 60H45Q51 60 51 54V23L47 14Z", WHI, shine=False).fill(R(13, 23, 38, 9), BLU[0]).body(R(18, 4, 28, 11, 3), BLU, 3, shine=False).face(32, 41, 8.5, 5)
    I["mouse"] = rodent(GRY)
    I["can"] = S().body("M6 19H58V46Q58 58 32 58Q6 58 6 46Z", BLU, shine=False).fill(R(6, 30, 52, 4), CYA[0]).body(C(32, 18, 26, 10), GRY, 3, shine=False).fill(C(32, 17, 18, 5), GRY[1]).fill("M22 40H27V44H37V40H42V45Q42 49 37 49H27Q22 49 22 45Z", "#fff")
    I["banana"] = (S().body("M14 6Q14 3 18 3L23 4Q26 5 25 9C25 23 36 35 55 37Q61 38 59 44C52 60 29 63 15 48C4 35 7 21 14 6Z", YEL, shine=False).fill("M14 6Q14 3 18 3L23 4Q26 5 25 11L12 11Z", BRN[1]).face(26, 36, 7.4, 4.6))
    # ---- items
    I["kibble_bowl"] = (S().body(C(15, 24, 10, 9), BRN, 3, shine=False).body(C(49, 24, 10, 9), BRN, 3, shine=False).body(C(32, 16, 12, 11), BRN, 3, shine=False).fill(C(30, 13, 3, 2.4) + C(14, 21, 2.4) + C(50, 21, 2.4), BRN[1])
                        .body("M2 29H62Q62 58 44 58H20Q2 58 2 29Z", RED).face(32, 40, 8.5, 4.8))
    leaf = "M32 34C22 28 20 14 32 3C44 14 42 28 32 34Z"
    I["catnip"] = (S().tube("M32 32V59", GRN, 6, 0).body("M29 42C18 48 5 43 2 27C16 22 28 28 29 42Z", GRN, 3, shine=False).body("M35 42C46 48 59 43 62 27C48 22 36 28 35 42Z", GRN, 3, shine=False).body(leaf, GRN)
                   .line("M32 14V31", GRN[1], 2.6).line("M11 32L23 38", GRN[1], 2.6).line("M53 32L41 38", GRN[1], 2.6))
    I["laptop"] = (S().body(R(9, 6, 46, 38, 5), DRK, 0, shine=False).fill(R(14, 11, 36, 28, 2), BLU[0]).fill("M22 33V16L25 15L29 19H35L39 15L42 16V33L40 35H24Z", "#fff").fill(R(26, 24, 3, 4) + R(35, 24, 3, 4), INK)
                   .body("M9 42H55L62 54Q63 58 58 58H6Q1 58 2 54Z", GRY, shine=False).fill(R(25, 46, 14, 4), GRY[1]))
    I["lick_treat"] = S().body("M15 14H49V55Q49 61 44 61H20Q15 61 15 55Z", PNK, shine=False).body(R(12, 3, 40, 13, 3), WHI, 3, shine=False).face(32, 27, 8.5, 5).fill("M22 52Q27 46 34 50L41 46V56L34 53Q27 57 22 52Z", "#fff")
    I["moon"] = (S().body("M36 5C26 13 24 28 33 37C40 44 49 45 57 41C53 54 42 61 30 60C15 59 4 47 4 33C4 17 18 5 36 5Z", YEL).body("M49 6C50 14 52 16 60 18C52 20 50 22 49 30C48 22 46 20 38 18C46 16 48 14 49 6Z", CYA, 0, shine=False))
    # making biscuits: two paws kneading a cushion
    I["biscuits"] = (S().body("M8 34Q32 27 56 34Q63 36 61 45Q63 55 56 58Q32 62 8 58Q1 55 3 45Q1 36 8 34Z", PUR, shine=False)
                     .body("M9 4H27V37Q27 47 18 47Q9 47 9 37Z", ORA, 4, shine=False).body("M37 4H55V32Q55 42 46 42Q37 42 37 32Z", ORA, 4, shine=False)
                     .fill("M9 31H27V37Q27 47 18 47Q9 47 9 37ZM37 26H55V32Q55 42 46 42Q37 42 37 32Z", "#fff").line("M15.500 40V46", ORA[1], 2.4).line("M21 40V46", ORA[1], 2.4).line("M43.500 35V41", ORA[1], 2.4).line("M49 35V41", ORA[1], 2.4))
    # open: one half swung out
    I["window"] = S().body(R(5, 5, 54, 48, 5), WHI, 0, shine=False).fill(R(11, 11, 42, 38), "#24407f").fill(R(11, 11, 19, 38), CYA[0]).fill("M14 26L25 12H30L14 33Z", "#c4f5ff").fill(R(30, 9, 4.5, 42), "#fff").fill(C(44, 21, 4.5), YEL[0]).body(R(2, 49, 60, 10, 3), BRN, 3, shine=False)
    I["chili"] = S().body("M25 21C36 13 53 17 53 33C53 50 32 61 7 58Q3 57 7 54C20 50 23 43 21 34C20 28 21 24 25 21Z", RED).body("M20 24C21 13 37 9 46 14C55 17 56 25 54 28C48 25 44 26 41 30C37 25 30 24 27 28C24 27 21 27 20 24Z", GRN, 0, shine=False).tube("M39 13Q39 6 46 4", GRN, 6, 0)
    I["ice"] = S().body("M8 17L32 5L56 17V46L32 59L8 46Z", CYA, 0, shine=False).fill("M8 17L32 5L56 17L32 29Z", "#e4fbff").fill("M32 29L56 17V46L32 59Z", "#28b4e0").line("M15 28V40", "#fff", 3.6)
    I["static"] = S().body(star(32, 32, 31, 21, 10), DRK, 4, shine=False).body("M38 13L20 33Q19 35 21 35H29L25 49Q25 52 28 50L45 29Q46 27 44 27H36L41 15Q41 11 38 13Z", YEL, 0, shine=False)
    # the cone of shame
    I["cone"] = head(S().body("M-2 2Q32 -6 66 2L50 54H14Z", WHI, 0, shine=False), 32, 32, 18, 14, ORA).body(R(13, 50, 38, 11, 4), RED, 3, shine=False)
    I["lucky_cat"] = (head(S().tube("M56 44V18", WHI, 13, 0).fill(R(51, 19, 10, 3), PNK[0]).body("M6 62Q2 40 28 40Q56 40 51 62Z", WHI, 4, shine=False), 27, 29, 23, 17, WHI, 10, 5.4)
                      .line("M11 47H43", RED[0], 4.4).body(C(27, 55, 8), YEL, 2, shine=False))
    I["kittens"] = head(head(S(), 47, 21, 14, 13, ORA, 6.4, 3.8), 21, 42, 18, 16, GRY, 8, 4.8)
    I["tuna"] = (S().body("M3 23H61V44Q61 58 32 58Q3 58 3 44Z", BLU, shine=False).body(C(32, 21, 29, 13), GRY, 3, shine=False).fill(C(32, 20, 22, 7.5), DRK[1]).fill(C(32, 21.500, 17, 5), "#ffb48a")
                 .fill("M18 45Q24 38 33 43L42 39V51L33 47Q24 52 18 45Z", "#fff").fill(R(22, 43, 3, 3), BLU[1]))
    I["sprout"] = S().body(R(4, 43, 56, 16, 7), BRN, shine=False).tube("M32 44V26", GRN, 6, 0).body("M31 30C16 33 5 24 4 9C20 6 31 14 31 30Z", GRN, shine=False).body("M33 27C33 12 43 4 59 6C61 21 50 31 33 27Z", GRN, shine=False)
    I["bird"] = (S().body("M50 13L66 22L50 31Z", YEL, 3, shine=False).tube("M26 50V61", ORA, 5, 0).tube("M39 50V61", ORA, 5, 0)
                 .body("M41 3C52 3 57 11 56 23C56 44 47 54 31 54C14 54 4 43 0 21Q0 17 4 19C15 26 25 26 30 14C32 7 36 3 41 3Z", BLU, shine=False)
                 .fill("M50 33C49 45 42 50 32 50C26 50 24 47 26 43C32 41 40 37 44 29Z", "#fff").line("M10 29Q20 39 31 32", BLU[1], 3.2).fill(R(42, 14, 6, 7, 1), INK))
    I["can_opener"] = S().body("M4 32H48V48Q48 60 26 60Q4 60 4 48Z", RED, shine=False).body(C(26, 31, 22, 9), GRY, 3, shine=False).tube("M22 29L50 11", WHI, 8, 0).body(C(52, 11, 8.5), YEL, 3, shine=False).fill(R(4, 42, 44, 5), "#fff")
    I["toe_beans"] = (S().body("M16 60Q9 56 9 46Q2 42 3 33Q4 25 12 24Q11 11 21 8Q28 6 32 12Q36 6 43 8Q53 11 52 24Q60 25 61 33Q62 42 55 46Q55 56 48 60Z", WHI, 4, shine=False)
                      .fill("M32 33C39 33 41 38 45 42C49 47 46 53 40 53C37 53 35 51 32 51C29 51 27 53 24 53C18 53 15 47 19 42C23 38 25 33 32 33Z" + C(13, 34, 4.4, 5.4) + C(23.5, 21, 5, 6.5) + C(40.5, 21, 5, 6.5) + C(51, 34, 4.4, 5.4), PNK[0]))
    I["trophy"] = (S().tube("M14 13H6V20Q6 28 17 28", YEL, 6, 0).tube("M50 13H58V20Q58 28 47 28", YEL, 6, 0).body(R(27, 36, 10, 14), YEL, 0, shine=False).body("M13 5H51V24Q51 41 32 41Q13 41 13 24Z", YEL).fill(ring(32, 22, [(i * 36, 4 if i % 2 else 9) for i in range(10)]), "#fff").body(R(15, 48, 34, 12, 3), PUR, 3, shine=False))
    I["bell"] = S().body(C(32, 57, 9), YEL, 2, shine=False).body(R(25, 0, 14, 14, 5), YEL, 0, shine=False).body("M32 7C46 7 51 17 51 30Q51 38 57 43Q60 50 54 51H10Q4 50 7 43Q13 38 13 30C13 17 18 7 32 7Z", YEL).line("M14 41H50", YEL[1], 3)
    I["chonk"] = head(S().body("M-1 52Q-1 34 32 34Q65 34 65 52Q65 67 54 67H10Q-1 67 -1 52Z", ORA, shine=False).fill(C(32, 60, 14, 7), "#fff"), 32, 31, 24, 17, ORA)
    I["liquid"] = S().body("M5 15V7Q6 3 10 5L17 12H29L36 5Q40 3 41 7V32Q42 37 48 37Q60 39 61 50Q62 59 54 59H9Q3 59 3 52Z", ORA).face(23, 24, 8.5, 5)
    I["spring"] = (S().tube("M16 58H48", GRY, 6, 0).tube("M17 49L47 43", GRY, 6, 0).tube("M17 39L47 33", GRY, 6, 0).body(R(8, 4, 48, 25, 11), ORA, shine=False)
                   .fill(C(32, 20, 7, 4.6) + C(17.5, 14, 3.4, 3.4) + C(27, 9.5, 3.4, 3.4) + C(37, 9.5, 3.4, 3.4) + C(46.5, 14, 3.4, 3.4), PNK[0]))
    I["cat_tree"] = (S().tube("M20 12V54", WHI, 12, 0).line("M15 27L25 25", BRN[1], 2.8).line("M15 35L25 33", BRN[1], 2.8).line("M15 43L25 41", BRN[1], 2.8).tube("M50 36V50", WHI, 9, 0)
                     .body(R(32, 25, 32, 13, 5), PUR, 4, shine=False).body(R(2, 0, 38, 14, 6), PUR, 4, shine=False).body(R(2, 51, 60, 12, 4), BRN, 3, shine=False))
    I["box_wings"] = (S().body("M20 41C6 41 0 35 1 29C-5 25 -7 15 -4 3Q-3 0 1 2C12 6 22 14 24 28Z", WHI, 3, shine=False).body("M44 41C58 41 64 35 63 29C69 25 71 15 68 3Q67 0 63 2C52 6 42 14 40 28Z", WHI, 3, shine=False)
                      .line("M0 16Q8 17 13 24", WHI[1], 3).line("M64 16Q56 17 51 24", WHI[1], 3).body(R(14, 24, 36, 36, 4), BRN, shine=False).fill(R(27, 24, 10, 13), "#ffe3b0"))
    I["mop"] = S().tube("M56 7L36 31", BRN, 8, 0).body("M22 28Q32 24 42 32Q51 40 57 55Q58 60 52 60H9Q2 60 4 53Q9 35 22 28Z", CYA).line("M23 40L18 58", CYA[1], 3).line("M32 41V58", CYA[1], 3).line("M41 43L45 58", CYA[1], 3)
    I["landing"] = paw(PUR).fill("M32 38C36 38 38 42 41 45C43 49 41 52 38 52C36 52 34 50 32 50C30 50 28 52 26 52C23 52 21 49 23 45C26 42 28 38 32 38Z" + "".join(C(x, y - 1, 3, 4) for x, y in ((10, 31), (23, 15), (41, 15), (54, 31))), "#efe4ff")
    I["sun"] = S().body(cog(32, 32, 33, 24, 8), ORA, 4, shine=False).body(C(32, 32, 17), YEL, 0).dots(32, 30, 7, 2.6, mouth=False).fill(R(27, 37, 10, 2.6) + R(25, 35, 3, 3) + R(36, 35, 3, 3), INK)
    I["tongue"] = S().cat(32, 32, 27, 19, ORA).face(32, 24, 12, 6.4, mouth=False).body("M22 40H42V53Q42 63 32 63Q22 63 22 53Z", PNK, 3, shine=False).line("M32 44V54", PNK[1], 3).fill(R(18, 36, 28, 4.5), INK)
    I["bandage"] = (S().tube("M15 49L49 15", ("#ffe9cf", "#dba878"), 21, 0).fill("M21 31L33 19L45 31L33 43Z", ORA[0]).fill("".join(R(x - 1.700, y - 1.700, 3.4, 3.4) for x, y in ((33, 25), (39, 31), (27, 31), (33, 37), (33, 31))), "#fff"))
    I["feeder"] = (S().body("M15 3H49Q52 3 51 6L48 29H16L13 6Q12 3 15 3Z", CYA, 0).fill("M15 15H49L47 27H17Z", BRN[0]).body(R(9, 26, 46, 20, 4), WHI, 0, shine=False).fill(C(32, 34, 4.4, 3.6) + C(26.5, 30.5, 1.8) + C(32, 29.6, 1.8) + C(37.5, 30.5, 1.8), GRN[1])
                   .body("M2 42H62L58 56Q57 60 52 60H12Q7 60 6 56Z", RED, shine=False))
    # ---- numbers: stat_<StatKey>, then the counters of a run
    small_heart = "M45 60C34 51 28 45 28 38C28 31 33 28 37 28C41 28 44 30 45 34C46 30 49 28 53 28C57 28 62 31 62 38C62 45 56 51 45 60Z"
    I["stat_str"] = stat(ATK, ["M60 3L57 20L32 45L19 32L44 6Z"], lines=[("M11 31L33 53", 8), ("M19 45L8 56", 9)])
    I["stat_dex"] = stat(ATK, [BOLT])
    I["stat_int"] = stat(ATK, [C(32, 32, 7)], lines=[(C(32, 32, 21), 7), ("M32 1V15", 7), ("M32 49V63", 7), ("M1 32H15", 7), ("M49 32H63", 7)])
    I["stat_luk"] = stat(ATK, [star(32, 32, 33, 14, 8)], C(32, 32, 7))
    I["stat_vit"] = stat((PNK[1], "#a52060"), [HEART])
    I["stat_def"] = stat(BODY, ["M32 2Q44 9 58 9V31C58 46 47 55 32 62C17 55 6 46 6 31V9Q20 9 32 2Z"], "M32 12Q42 17 50 17V31C50 41 43 47 32 53Z")
    I["stat_agi"] = stat(BODY, ["M8 9H30Q33 9 34 13L37 23L54 30Q62 33 62 42V44H4V13Q4 9 8 9ZM4 50H62V54Q62 58 58 58H8Q4 58 4 54Z"])
    I["stat_regen"] = stat(HEAL, [PLUS])
    I["stat_atkHeal"] = stat(HEAL, ["M46 1L44 16L23 37L12 26L33 4Z"], lines=[("M6 26L24 44", 7), ("M12 38L4 46", 7)])
    I["stat_killHeal"] = stat(HEAL, ["M27 2C12 2 3 11 3 23C3 31 7 36 13 38V44Q13 48 17 48H37Q41 48 41 44V38C47 36 51 31 51 23C51 11 42 2 27 2Z"], C(17, 23, 6, 7) + C(37, 23, 6, 7))
    for key in ("stat_atkHeal", "stat_killHeal"):  # a heart in front, with a gap around it
        extra = stat(HEAL, [small_heart]).parts[1:]
        gap = ("fill", extra[1][1], HEAL[0], 0, 5.5, False)
        I[key].parts += [gap, *extra]
    I["stat_healPlus"] = stat(HEAL, [HEART], "M28 14H36V23H45V31H36V40H28V31H19V23H28Z")
    I["stat_magnet"] = stat(GROW, ["M5 23H23V34A9 9 0 0 0 41 34V23H59V34A27 27 0 0 1 5 34ZM5 5H23V17H5ZM41 5H59V17H41Z"])
    I["stat_xpGain"] = stat(GROW, [STAR])
    I["stat_level"] = stat(GROW, ["M32 1L61 31H44V43H20V31H3ZM20 49H44V61H20Z"])
    I["stat_kills"] = stat(COUNT, [SKULL], R(14, 23, 13, 14, 3) + R(37, 23, 13, 14, 3) + "M32 37L37 45H27Z" + R(26, 50, 3.6, 8) + R(35, 50, 3.6, 8))
    I["stat_time"] = stat(COUNT, [C(32, 36, 26), R(24, 1, 16, 7, 2)], "M28 19H36V34L47 40L43 47L28 39Z")
    I["stat_style"] = stat(COUNT, ["M34 1C36 13 56 21 56 39C56 54 45 63 32 63C19 63 8 54 8 39C8 30 13 25 17 17C20 22 22 25 25 25C28 18 27 10 34 1Z"], "M33 30C35 37 43 40 43 48C43 54 38 57 32 57C26 57 21 54 21 48C21 40 31 37 33 30Z")
    return I


def god_paw():
    """The Cat God's paw, for its card and the Q button: propeller, blue arm, white paw, red beans."""
    s = S().body(R(4, 2, 24, 8, 3), RED, 0, shine=False).body(R(36, 2, 24, 8, 3), GRN, 0, shine=False).body(R(27, 1, 10, 13, 3), YEL, 0, shine=False)
    s.body(R(18, 50, 28, 11, 2), BLU, 3, shine=False)
    for x, y, rx, ry in ((9, 32, 6, 8), (22, 22, 7, 9), (42, 22, 7, 9), (55, 32, 6, 8)):
        s.body(C(x, y, rx, ry), WHI, 2.3, shine=False).fill(C(x, y - .5, rx * .5, ry * .5), RED[0])
    return s.body("M32 33C41 33 50 40 50 47Q50 55 42 55H22Q14 55 14 47C14 40 23 33 32 33Z", WHI, shine=False).fill("M32 39C36 39 40 43 40 46C40 50 36 49 32 49C28 49 24 50 24 46C24 43 28 39 32 39Z", RED[0])


def png(svg, size):
    """Rendered, with its colours reduced to a palette (about a third of the bytes)."""
    im = Image.open(BytesIO(bytes(resvg_py.svg_to_bytes(svg_string=svg, width=size, height=size)))).convert("RGBA")
    out = BytesIO()
    im.quantize(255, Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(out, "PNG", optimize=True)
    return out.getvalue()


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    drawn = icons()
    only = sys.argv[1:]
    if not only:
        (OUT.parent / "red/catgod.svg").write_text(god_paw().svg())
        for old in OUT.iterdir():
            if old.suffix != ".png" or old.stem.split("@")[0] not in drawn:
                old.unlink()
    for name in only or drawn:
        svg = drawn[name].svg()
        for tag, size in SIZES.items():
            (OUT / f"{name}{tag}.png").write_bytes(png(svg, size))
    print(len(only or drawn), "icons")


if __name__ == "__main__":
    main()
