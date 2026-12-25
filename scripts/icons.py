#!/usr/bin/env python3
"""Draws the game's small pictures (used instead of emoji) as cat stickers:

  src/assets/icons/<name>.svg     one set, for Pixel 2.5D and Full 3D alike

Add a picture: add an entry to icons() and run `python3 scripts/icons.py`.
Use it as <Ico n="name" />, or write {name} inside any game text.

They speak the language of the game's logo (docs/icon.svg), so keep to it:
- everything is built from square blocks: write shapes with curves if that is easier, body(),
  tube(), fill() and line() snap them to the block grid (4 units for shapes, 2 for details);
- 64x64 canvas, the drawing between 5 and 59, upright, symmetric around 32;
- body() gives every part the same ink outline, a darker band along the bottom and the white
  sticker edge around the whole; flat colours from the palette below, no gloss;
- numbers get stat() instead: the same white sign on a coloured key, the colour says what kind
  (red attack, green healing, blue body, yellow growth, purple counters);
- things with room for it get the logo's face() (heavy lids, square eyes looking sideways) or
  its ears(); plain signs (plus, right, wrong, warn ...) stay plain so they read at 20 pixels.
"""
import math
import re
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "src/assets/icons"
INK = "#1d1530"
# light face, darker lip
YEL, ORA, RED, CYA, BLU = ("#ffd23f", "#e79f12"), ("#ffa53a", "#e0761a"), ("#ff5a63", "#c62c42"), ("#62e2f5", "#1fa9c2"), ("#58adff", "#2b6fd6")
PNK, PUR, GRN, WHI = ("#ff9db5", "#e4608a"), ("#b18cff", "#7a55d6"), ("#6fd66f", "#349a4c"), ("#fffdf6", "#dccdb0")
GRY, DRK, BRN = ("#c9cfdd", "#8d94a8"), ("#77809a", "#4c5470"), ("#c98544", "#8a5426")


def f(v):
    return f"{v:.1f}".removesuffix(".0")


# ---------------------------------------------------------------- outlines (SVG path data)

def C(x, y, r, ry=None):
    """What a circle is in this language: a box with its corners cut."""
    ry = ry or r
    a, b = r * .62, ry * .62
    return "M" + "L".join(f"{f(x + i)} {f(y + j)}" for i, j in ((-a, -ry), (a, -ry), (r, -b), (r, b), (a, ry), (-a, ry), (-r, b), (-r, -b))) + "Z"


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
    return ring(x, y, [(360 / n * i + a, q) for i in range(n) for a, q in ((-15, inner), (-10, r), (10, r), (15, inner))])


HEART = "M32 54C14 41 8 32 8 23C8 14 15 9 21 9C26 9 30 12 32 16C34 12 38 9 43 9C49 9 56 14 56 23C56 32 50 41 32 54Z"
STAR = "M32 5L40 21L58 24L45 37L48 55L32 47L16 55L19 37L6 24L24 21Z"
PAD, TOES = C(32, 46, 16, 14), [R(4, 24, 10, 14), R(17, 5, 12, 16), R(35, 5, 12, 16), R(50, 24, 10, 14)]
LEAF = "M32 56C30 48 31 44 32 40C24 48 12 46 7 35C16 30 24 31 29 36C20 28 21 15 32 7C43 15 44 28 35 36C40 31 48 30 57 35C52 46 40 48 32 40C33 44 34 48 32 56Z"
BOWL = "M7 32H57L51 51Q50 55 46 55H18Q14 55 13 51Z"
SPEAKER = "M8 25H18L34 12V54L18 41H8Q6 41 6 39V27Q6 25 8 25Z"
BOLT = "M37 6L13 36H28L23 58L51 26H36L42 6Z"


# ---------------------------------------------------------------- blocks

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


def blocks(d, g=4, w=0):
    """The shape (or the line, w thick) made of g-unit blocks, as path data."""
    q, n, off = 24 // g, 96 // g, 48 - 32  # 96 units around the middle, so nothing is cut off
    k = q  # samples per block
    im = Image.new("L", (n * k, n * k))
    draw, z = ImageDraw.Draw(im), k / g
    for poly in flat(d):
        pts = [((x + off) * z - .5, (y + off) * z - .5) for x, y in poly]
        if w:
            draw.line(pts, fill=1, width=max(1, round(w * z)), joint="curve")
        else:
            one = Image.new("L", im.size)
            ImageDraw.Draw(one).polygon(pts, fill=1)
            im.paste(1, (0, 0), one.point(lambda v: v * 255))
    px = im.load()
    share = {(i, j): sum(px[i * k + a, j * k + b] for a in range(k) for b in range(k)) / k / k for i in range(n) for j in range(n)}
    need = next((t for t in (.46, .3, .12) if any(v >= t for v in share.values())), 1)
    on = {c for c, v in share.items() if v >= need}
    # walk around the blocks: every side between a full and an empty block, the full one on the right
    side = {}
    for i, j in on:
        for a, b, other in (((i, j), (i + 1, j), (i, j - 1)), ((i + 1, j), (i + 1, j + 1), (i + 1, j)),
                            ((i + 1, j + 1), (i, j + 1), (i, j + 1)), ((i, j + 1), (i, j), (i - 1, j))):
            if other not in on:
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
        turns = [p for t, p in enumerate(loop) if (loop[t - 1][0] == p[0]) != (p[0] == loop[(t + 1) % m][0])]
        out += "M" + "L".join(f"{x * g - off} {y * g - off}" for x, y in turns) + "Z"
    return out


class Sticker:
    def __init__(self):
        self.edge, self.ink_, self.n = [], [], 0

    def body(self, d, c, lip=4, g=4, w=0):
        self.n += 1
        d = blocks(d, g, w)
        self.edge.append(f'<path d="{d}"/>')
        self.ink_.append(f'<path d="{d}" fill="{INK}" stroke="{INK}" stroke-width="7"/><path d="{d}" fill="{c[1]}"/>'
                         f'<clipPath id="c{self.n}"><path d="{d}"/></clipPath><g clip-path="url(#c{self.n})"><path d="{d}" fill="{c[0]}" transform="translate(0 {-lip})"/></g>')
        return self

    def tube(self, d, c, w=7):
        return self.body(d, c, 2, 2 if w < 7 else 4, w)

    def fill(self, d, c, g=2):
        self.ink_.append(f'<path d="{blocks(d, g)}" fill="{c}"/>')
        return self

    def line(self, d, c=INK, w=3):
        self.ink_.append(f'<path d="{blocks(d, 2, w)}" fill="{c}"/>')
        return self

    def ears(self, x, y, w, c, h=10, s=12):
        """The logo's two square ears, their outer sides w from x, standing on y. Draw them before the body."""
        for k in (-1, 1):
            left = x - w if k < 0 else x + w - s
            self.body(R(left, y - h, s, h + 4), c, 0).fill(R(left + 4, y - h + 4, s - 8, h - 4), PNK[0])
        return self

    def rect(self, x, y, w, h, c):
        self.ink_.append(f'<path d="{R(x, y, w, h)}" fill="{c}"/>')

    def face(self, x, y, gap=9, r=6.0, mouth=True):
        """The logo's face: heavy lids, square eyes looking sideways, a crooked mouth."""
        h = round(r * 1.2)
        for k in (-1, 1):
            e = x + k * gap
            self.rect(e - r, y, 2 * r, h, "#fff")
            self.rect(e, y, r, h, INK)
            self.rect(e - r - 1, y - 2, 2 * r + 2, 3, INK)
        if mouth:
            self.rect(x - 5, y + h + 4, 9, 2.4, INK)
            self.rect(x + 3, y + h + 2, 2.4, 4.4, INK)
        return self

    def svg(self):
        return ('<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="-3 -3 70 70" stroke-linejoin="round">'
                f'<g fill="#fff" stroke="#fff" stroke-width="14">{"".join(self.edge)}</g>{"".join(self.ink_)}</svg>\n')


S = Sticker


def paw(c, bean):
    s = S()
    for t in TOES:
        s.body(t, c, 3)
    s.body(PAD, c).fill(R(24, 42, 16, 8) + R(28, 38, 8, 4), bean)
    return s.fill(R(7, 28, 4, 6) + R(21, 9, 4, 6) + R(39, 9, 4, 6) + R(53, 28, 4, 6), bean)


def disc(c):
    """Round badge with cat ears."""
    return S().ears(32, 14, 24, c).body(C(32, 36, 28, 22), c)


def fish(c):
    return (S().body("M22 20L28 10H40V22Z", c, 0).body("M40 32L56 16H60V48H56Z", c).body("M4 28L14 18H32L46 28V36L32 48H14L4 38Z", c)
            .line("M37 26V40", c[1], 3).face(18, 28, 7, 5))


def rodent(c):
    return (S().tube("M50 44Q60 44 57 32", PNK, 2.5).body(C(14, 16, 10), c, 2).body(C(46, 16, 10), c, 2).fill(C(14, 16, 5) + C(46, 16, 5), PNK[0])
            .body(C(30, 40, 20, 16), c).face(30, 34, 8, 5.4, mouth=False).fill(R(26, 43, 8, 4), PNK[1]))


def head(s, x, y, w, h, c, gap=7.0, r=5.0):
    """A whole cat head centred on x, y."""
    return s.ears(x, y - h + 4, w, c, 10, max(10, round(w * .5))).body(C(x, y, w, h), c).face(x, y - 3, gap, r)


def stat(c, solid, holes="", lines=()):
    """A number's icon: a coloured key, pressed out like the buttons, with a white sign on it."""
    key = R(5, 5, 54, 54, 6)
    marks = "".join(f'<path d="{blocks(d, 3)}"/>' for d in solid) + "".join(f'<path d="{blocks(d, 3, w)}"/>' for d, w in lines)
    s = S().body(key, c, 6)
    s.ink_.append(f'<g transform="translate(32 29) scale(.68) translate(-32 -32)"><g fill="{c[1]}" transform="translate(0 5)">{marks}</g><g fill="#fff">{marks}</g>'
                  + (f'<path d="{blocks(holes, 3)}" fill="{c[1]}"/>' if holes else "") + "</g>")
    return s


# colours of the number keys: attack, healing, body, growth, counters
ATK, HEAL, BODY, GROW, COUNT = RED, ("#4fc163", "#2c8a42"), BLU, ("#ffb52e", "#d98212"), PUR
SKULL = "M32 8C17 8 8 17 8 29C8 37 12 41 17 44V52Q17 55 20 55H44Q47 55 47 52V44C52 41 56 37 56 29C56 17 47 8 32 8Z"
PLUS = "M25 7H39V25H57V39H39V57H25V39H7V25H25Z"


def logo(d):
    """Path of the logo (512 box) at the size of an icon."""
    k = .15
    return re.sub(r"([HV])(\d+)|([ML])(\d+) (\d+)", lambda m: (m[1] + f((int(m[2]) - (256 if m[1] == "H" else 237)) * k + 32)) if m[1]
                  else f"{m[3]}{f((int(m[4]) - 256) * k + 32)} {f((int(m[5]) - 237) * k + 32)}", d)


def icons():
    I = {}
    # ---- rewards and progress
    I["paw"] = paw(ORA, PNK[0])
    I["coin"] = (S().body(C(32, 32, 26), YEL, 6).line(C(32, 30, 19.5, 18.5), YEL[1], 2.6).fill("M20 26V17L27 22H37L44 17V26Z", ORA[0])
                 .fill(C(32, 31, 13, 11), ORA[0]).face(32, 28.5, 6.4, 5))
    I["gift"] = (S().body("M10 28H54V52Q54 56 50 56H14Q10 56 10 52Z", PNK).body(R(6, 19, 52, 13, 3), PNK, 3).fill("M28 19H36V29H28Z", YEL[0])
                 .body("M32 19C22 21 14 17 16 11C18 6 28 9 32 19C36 9 46 6 48 11C50 17 42 21 32 19Z", YEL, 2).face(32, 39, 10))
    I["lock"] = S().tube("M20 30V20A12 12 0 0 1 44 20V30", GRY, 6).body(R(9, 27, 46, 30, 7), YEL).face(32, 37, 10)
    I["star"] = S().body(STAR, YEL).face(32, 29, 8, 5.6)
    I["flame"] = (S().body("M32 5C36 14 52 22 52 39C52 51 43 58 32 58C21 58 12 51 12 39C12 31 16 26 19 21C21 25 23 27 25 27C27 20 26 12 32 5Z", RED)
                  .fill("M32 26C35 32 43 35 43 43C43 50 38 53 32 53C26 53 21 50 21 43C21 35 29 32 32 26Z", ORA[0]).face(32, 39, 7, 5))
    I["bulb"] = S().body("M23 44H41V53Q41 58 36 58H28Q23 58 23 53Z", GRY, 4).body("M32 6A20 20 0 0 1 43 43V46H21V43A20 20 0 0 1 32 6Z", YEL).face(32, 25, 8)
    I["angry"] = S()
    for q in ("M8 25H25V8", "M39 8V25H56", "M8 39H25V56", "M39 56V39H56"):
        I["angry"].tube(q, RED, 6)
    I["right"] = S().body(C(32, 32, 26), GRN).line("M19 32L28 41L45 22", "#fff", 7.5)
    I["wrong"] = S().body(C(32, 32, 26), RED).line("M22 21L42 41M42 21L22 41", "#fff", 7.5)
    I["yarn"] = (S().tube("M44 52Q54 58 58 51", PNK, 3).body(C(31, 31, 24), PNK).line("M12 22Q28 10 46 15M9 34Q14 47 27 51M50 25Q53 35 47 44", PNK[1], 3).face(31, 28, 8.5))
    # the head of the game's logo (src/ui/iconArt.ts) without its face; the level is written on it
    I["level_badge"] = (S().body(logo("M92 74H188V126H324V74H420V182H436V400H76V182H92Z"), ("#ffb52e", "#e8871a"), 7)
                        .fill(logo("M102 84H178V132H102ZM334 84H410V132H334Z"), YEL[0]).fill(logo("M120 104H164V160H120ZM348 104H392V160H348Z"), PNK[0]))
    # ---- stats and combat
    I["heart"] = S().body(HEART, RED).face(32, 26)
    I["skull"] = (S().ears(32, 12, 22, WHI, 8).body(SKULL, WHI)
                  .fill(C(22, 30, 6.5, 7) + C(42, 30, 6.5, 7), INK).fill("M32 37l3 5h-6Z", PNK[1]).line("M27 47V52M32 47V52M37 47V52", INK, 2.4))
    I["sword"] = S().tube("M16 48L9 55", BRN, 6).body("M56 8L54 22L29 45L19 35L42 10Z", GRY, 4).tube("M13 34L30 51", YEL, 6)
    I["bolt"] = S().body(BOLT, YEL)
    I["range"] = S().body(C(32, 32, 26), CYA).fill(C(32, 30, 18, 16.5), "#fff").fill(C(32, 30, 11, 10), CYA[0]).fill(C(32, 30, 4.4), INK)
    I["shoe"] = (S().body("M10 14H29Q31 14 32 17L35 24L50 30Q57 33 57 42V46H7V17Q7 14 10 14Z", BLU).body(R(5, 43, 54, 11, 5), WHI, 4)
                 .line("M31 28L37 23M38 32L44 27", "#fff", 3.4).line("M9 21H28", BLU[1], 3))
    I["plus"] = S().body("M24 7H40V24H57V40H40V57H24V40H7V24H24Z", GRN)
    I["spark"] = S().body(star(28, 35, 25, 9, 4), PUR, 4).body(star(50, 14, 11, 4.5, 4), YEL, 2).face(28, 32, 5.5, 4, mouth=False)
    I["shield"] = S().body("M32 6L55 13V31C55 44 45 53 32 59C19 53 9 44 9 31V13Z", BLU).fill("M32 12V53C22 48 14 41 14 31V17Z", CYA[0]).face(32, 28, 9.5)
    I["crown"] = (S().body("M6 17L19 28L32 9L45 28L58 17L53 54H11Z", YEL).body(C(6, 16, 3.5) + C(32, 9, 3.5) + C(58, 16, 3.5), RED, 1).face(32, 37, 9))
    I["clock"] = disc(CYA).fill(C(32, 34, 20, 14), "#fff").line("M32 24V35H40", INK, 4).fill(R(30, 33, 4, 4), RED[0])
    I["warn"] = S().body("M32 7Q35 7 37 10L58 48Q60 55 53 55H11Q4 55 6 48L27 10Q29 7 32 7Z", YEL).line("M32 22V36", INK, 6.5).fill(C(32, 45, 3.6), INK)
    I["excl"] = S().body("M23 6H41L38 38H26Z", RED, 4).body(C(32, 51, 7), RED, 3)
    I["magnet"] = S().body("M8 10H23V32A9 9 0 0 0 41 32V10H56V32A24 24 0 0 1 8 32Z", RED).fill("M8 10H23V20H8ZM41 10H56V20H41Z", WHI[0]).line("M8 21.500H23M41 21.500H56", INK, 3)
    I["reddot"] = S().body(C(32, 32, 17), RED, 4)
    I["rat"] = rodent(DRK)
    I["poop"] = (S().body("M31 6C41 9 43 16 40 21C48 22 50 29 47 34C56 36 59 43 57 49C56 54 51 56 46 56H18C13 56 8 54 7 49C5 43 8 36 17 34C14 28 17 22 24 21C30 19 33 14 31 6Z", BRN).face(32, 36))
    # ---- buttons and settings
    I["play"] = disc(YEL).fill("M26 25Q26 22 29 24L43 33Q45 35 43 37L29 46Q26 48 26 45Z", INK)
    I["gear"] = S().body(R(12, 12, 40, 40) + R(24, 4, 16, 56) + R(4, 24, 56, 16) + R(8, 8, 12, 12) + R(44, 8, 12, 12) + R(8, 44, 12, 12) + R(44, 44, 12, 12), GRY).fill(C(32, 32, 16, 14), WHI[0]).face(32, 27, 7, 5)
    I["restart"] = S().tube("M49 41A20 20 0 1 1 46 19", CYA, 8).body("M52 7V28H31Z", CYA, 3)
    I["home"] = S().body(R(12, 27, 40, 30, 4), WHI).ears(32, 20, 21, RED, 9).body("M29 9Q32 6 35 9L58 28Q59 32 55 32H9Q5 32 6 28Z", RED, 4).body("M26 57V46A6 6 0 0 1 38 46V57Z", BRN, 0)
    I["target"] = disc(RED).fill(C(32, 33, 16, 14.5), WHI[0]).fill(C(32, 33, 9.5, 8.5), RED[0]).fill(C(32, 33, 3.6), WHI[0])
    I["book"] = (S().ears(32, 16, 21, PUR, 9).body("M32 18C24 12 14 12 6 15V50C14 47 24 47 32 53C40 47 50 47 58 50V15C50 12 40 12 32 18Z", PUR)
                 .fill("M32 21C25 16 17 16 11 17.5V42C18 41 26 42 32 46C38 42 46 41 53 42V17.5C47 16 39 16 32 21Z", WHI[0]).line("M32 21V46", INK, 2.4).face(32, 27, 11, 5.4, mouth=False))
    I["help"] = disc(CYA).line("M25 28C25 20 39 20 39 28C39 33 32 33 32 39", INK, 5.4).fill(C(32, 46, 3.4), INK)
    I["sound"] = S().body(SPEAKER, YEL).tube("M43 25Q48 33 43 41", YEL, 3).tube("M52 17Q62 33 52 49", YEL, 3)
    I["mute"] = S().body(SPEAKER, GRY).tube("M43 25L57 39M57 25L43 39", RED, 6)
    I["note"] = S().body("M20 14L54 7V20L20 27Z", PUR, 3).tube("M23 20V46M51 14V40", PUR, 4).body(C(16, 47, 10, 8), PUR, 3).body(C(44, 41, 10, 8), PUR, 3)
    I["globe"] = (S().body(C(32, 32, 26), BLU).fill("M12 20Q20 9 31 9L36 17L28 23L27 31L17 33L9 30Z", GRN[0]).fill("M41 28L54 24Q57 34 50 45L43 48L38 38Z", GRN[0]).face(31, 33, 8.5))
    I["screen"] = S().body("M24 44H40L43 56H21Z", GRY, 3).body(R(6, 9, 52, 38, 6), DRK).fill(R(12, 14, 40, 25, 2), CYA[0]).face(32, 23, 9)
    I["expand"] = S()
    for q in ("M23 9H9V23", "M41 9H55V23", "M9 41V55H23", "M55 41V55H41"):
        I["expand"].tube(q, CYA, 6)
    I["grid"] = S().body(R(8, 8, 21, 21, 5), PNK, 4).body(R(36, 8, 21, 21, 5), YEL, 4).body(R(8, 36, 21, 21, 5), CYA, 4).body(R(36, 36, 21, 21, 5), GRN, 4)
    I["shake"] = S().tube("M9 20L6 28L10 35L7 43M55 20L58 28L54 35L57 43", YEL, 3).body(R(18, 6, 28, 52, 7), BLU).fill(R(22, 13, 20, 32, 2), WHI[0]).face(32, 25, 5.6, 4.2)
    I["pencil"] = (S().body("M7 57L11 41L23 53Z", WHI, 0).fill("M7 57L8.500 50L14 55.500Z", INK).body("M11 41L38 14L50 26L23 53Z", YEL, 4).line("M17 47L44 20", YEL[1], 2.6)
                   .body("M38 14L43 9Q46 6 49 9L55 15Q58 18 55 21L50 26Z", PNK, 2))
    I["trash"] = S().body("M12 22H52L48 53Q47 57 43 57H21Q17 57 16 53Z", GRY).tube("M25 12Q25 7 32 7Q39 7 39 12", GRY, 3).body(R(7, 12, 50, 10, 4), GRY, 3).face(32, 34, 9)
    I["dice"] = S().body(R(8, 8, 48, 48, 10), WHI, 6).fill(C(20, 19, 4.4) + C(44, 19, 4.4) + C(20, 41, 4.4) + C(44, 41, 4.4), INK).fill("M26 34V24L30 27H34L38 24V34Q38 38 32 38Q26 38 26 34Z", ORA[1])
    I["list"] = S().body(R(11, 9, 42, 49, 6), BRN).fill(R(16, 15, 32, 36, 2), WHI[0]).body(R(22, 5, 20, 11, 4), GRY, 3).line("M22 26H42M22 34H42M22 42H33", DRK[0], 3.4)
    I["pin"] = S().tube("M32 42V58", GRY, 2.5).body("M20 7H44V15L40 18V27L49 36V42H15V36L24 27V18L20 15Z", RED, 4)
    I["unpin"] = S().tube("M32 36V57", GRY, 2.5).body(C(32, 22, 16), GRY)
    I["none"] = S().tube(C(32, 32, 21), GRY, 7).tube("M18 18L46 46", GRY, 6)
    I["coffee"] = (S().tube("M46 31Q57 30 55 39Q53 46 44 45", WHI, 4).body("M9 25H48V46Q48 56 38 56H19Q9 56 9 46Z", WHI).body(C(28.5, 25, 19.5, 5), BRN, 1)
                   .tube("M22 7Q18 11 22 15M35 7Q31 11 35 15", GRY, 2).face(28, 37, 8.5))
    # ---- small things cats shoot
    I["fish"] = fish(BLU)
    I["camera"] = (S().body("M21 14L25 7H39L43 14Z", DRK, 2).body(R(5, 14, 54, 41, 8), DRK).fill("M5 22H59V28H5Z", PNK[0]).body(C(32, 35, 15), GRY, 3).fill(C(32, 33.5, 10), BLU[1])
                   .fill(C(28, 30, 3.4), "#fff").fill(C(51, 20.500, 2.600), YEL[0]))
    I["milk"] = S().body("M18 21L25 8H39L46 21V53Q46 57 42 57H22Q18 57 18 53Z", WHI).fill("M18 21H46V26H18Z", BLU[0]).line("M18 20.500H46", INK, 2.6).face(32, 36, 7, 5)
    I["mouse"] = rodent(GRY)
    I["can"] = S().body("M7 21H57V46Q57 56 32 56Q7 56 7 46Z", BLU).body(C(32, 20, 25, 8), GRY, 3).line("M24 18.500H40", DRK[0], 3).face(32, 36, 10)
    I["banana"] = S().body("M15 7L24 6C22 22 34 38 55 40Q59 41 57 46C49 58 28 60 16 46C7 35 10 18 15 7Z", YEL).fill("M15 7L24 6L23.500 12L13.500 13Z", BRN[1]).face(24, 35, 6.6, 4.8)
    # ---- items
    I["kibble_bowl"] = (S().body(C(20, 27, 8, 7) + C(33, 22, 9, 8) + C(45, 27, 8, 7), BRN, 3).fill(C(20, 25, 2) + C(36, 20, 2.2) + C(46, 26, 2), BRN[1]).body(BOWL, RED).face(32, 38))
    I["catnip"] = (S().body(R(30, 28, 4, 32), GRN, 0).body("M4 33L12 25H25L30 34L23 43H11Z", GRN).body("M60 33L52 25H39L34 34L41 43H53Z", GRN).body("M32 4L43 14V26L32 38L21 26V14Z", GRN)
                   .line("M32 14V32M14 34H24M40 34H50", GRN[1], 2.6))
    I["laptop"] = S().body(R(11, 9, 42, 33, 5), DRK, 3).fill(R(16, 14, 32, 22, 2), CYA[0]).face(32, 22, 7.5, 5.4).body("M11 42H53L60 52Q61 55 57 55H7Q3 55 4 52Z", GRY, 3)
    I["lick_treat"] = S().body(R(16, 5, 32, 10, 3), GRY, 3).body("M18 15H46L49 53Q49 58 45 58H19Q15 58 15 53Z", PNK).face(32, 29, 7.5, 5.4).fill("M23 49Q28 44 34 48L40 44V52L34 49Q28 53 23 49Z", "#fff")
    I["moon"] = (S().body("M28 5H40V9H32V21H28V33H36V41H44V45H58V49H54V53H46V57H22V53H14V49H10V41H6V21H10V13H18V9H28Z", YEL)
                 .body(R(46, 8, 4, 20) + R(38, 16, 20, 4), PUR, 0).face(20, 30, 6, 4.4))
    I["biscuits"] = S().body(R(5, 34, 54, 23, 8), PUR).body("M12 45V21A9 9 0 0 1 30 21V45Z", ORA, 0).body("M35 41V15A9 9 0 0 1 53 15V41Z", ORA, 0).fill(C(21, 38, 5, 4) + C(44, 34, 5, 4), PNK[0]).line("M18 18V24M24 18V24M41 12V18M47 12V18", ORA[1], 2.6)
    I["window"] = S().body(R(9, 7, 46, 46, 4), WHI, 0).fill("M14 12H29.500V28H14ZM34.500 12H50V28H34.500ZM14 33H29.500V48H14Z", CYA[0]).fill("M34.500 33H50V48H34.500Z", "#24407a").line("M18 22L24 16", "#fff", 3).body(R(5, 50, 54, 8, 3), BRN, 3)
    I["chili"] = S().body("M20 19C34 13 50 19 50 35C50 49 32 59 10 57C22 51 25 44 19 34C16 28 16 23 20 19Z", RED).body("M17 21C21 12 38 10 45 21C37 19 30 27 17 21Z", GRN, 2).tube("M30 13Q31 7 37 6", GRN, 3).face(36, 32, 6.6, 4.8)
    I["ice"] = S().body("M10 18Q10 14 14 13L45 6Q49 5 51 9L57 22V47Q57 51 53 52L24 58Q20 59 18 55L8 41Z", CYA).fill("M12 18L46 10L52 21L22 28Z", "#e6fbff").line("M22 29L22 54", "#e6fbff", 2.6).face(38, 34, 7.5, 5.4)
    I["static"] = S().body(star(32, 32, 28, 19, 11), DRK, 4).body("M35 14L20 34H30L27 50L45 28H35L38 14Z", YEL, 3)
    I["cone"] = head(S().body("M4 11H60L46 51H18Z", WHI), 32, 30, 16, 14, ORA, 7.5, 5).body(R(18, 48, 28, 9), RED, 3)
    I["lucky_cat"] = head(S().tube("M50 42V17", WHI, 8).body("M12 56Q8 36 27 36Q46 36 43 56Z", WHI, 3), 27, 25, 19, 15, WHI, 8, 5.2).line("M16 40H38", RED[0], 4.4).body(C(27, 47, 7.5), YEL, 2)
    I["kittens"] = head(head(S(), 46, 25, 13, 12, ORA, 5.4, 4), 20, 38, 16, 15, GRY, 7, 5)
    I["tuna"] = fish(GRY)
    I["sprout"] = S().body(R(6, 41, 52, 16, 6), BRN).tube("M32 40V27", GRN, 4).body("M31 28C16 30 7 22 7 9C22 7 31 15 31 28Z", GRN, 3).body("M33 26C33 13 42 6 56 7C57 20 48 28 33 26Z", GRN, 3)
    I["bird"] = S().tube("M26 52V58M36 52V58", ORA, 2).body("M53 19L62 25L52 29Z", YEL, 0).body("M4 26L20 33L12 43Z", BLU, 0).body("M43 7C53 7 57 15 55 25C55 43 46 52 30 52C16 52 9 43 9 33C20 36 29 30 32 18C34 11 37 7 43 7Z", BLU).fill(C(33, 42, 11, 7), WHI[0]).face(44, 20, 5.4, 4, mouth=False)
    I["can_opener"] = S().body("M8 32H48V50Q48 57 28 57Q8 57 8 50Z", RED).body(C(28, 31, 20, 7), GRY, 3).tube("M22 28L50 10", WHI, 6).body(C(51, 11, 7), YEL, 2).face(28, 42, 8, 5.4)
    I["toe_beans"] = S().body(star(32, 32, 30, 21, 8), ORA).fill(R(24, 34, 16, 10) + R(16, 24, 6, 8) + R(25, 18, 5, 8) + R(34, 18, 5, 8) + R(42, 24, 6, 8), PNK[1])
    I["trophy"] = (S().tube("M14 14H6V26H16M50 14H58V26H48", YEL, 4).body(R(28, 36, 8, 14), YEL, 0).body("M14 6H50V28L42 40H22L14 28Z", YEL)
                   .face(32, 18, 8, 5.4).body(R(16, 48, 32, 10), PUR, 3))
    I["bell"] = S().body(R(6, 8, 52, 8), RED, 2).body(C(32, 38, 20), YEL).face(32, 31, 9, 6, mouth=False).line("M13 44H51", YEL[1], 3).fill(R(29, 47, 6, 6), INK)
    I["chonk"] = head(S().body("M8 57Q3 34 32 33Q61 34 56 57Z", ORA), 32, 27, 21, 16, ORA, 9, 6).fill(C(32, 50, 11, 5.500), WHI[0])
    I["liquid"] = S().body("M10 24V9Q10 6 13 8L20 14H30L37 8Q40 6 40 9V24C40 38 58 38 60 50Q61 57 54 57H10Q3 57 4 50C5 42 10 34 10 24Z", ORA).face(25, 24, 7, 5)
    I["spring"] = S().tube("M14 56H49L17 47L47 40L20 34", GRY, 3).body(C(32, 22, 21, 13), ORA).fill(C(32, 24, 8, 5), PNK[0]).fill(C(18, 19, 3, 3.6) + C(27, 14, 3, 3.6) + C(37, 14, 3, 3.6) + C(46, 19, 3, 3.6), PNK[0])
    I["cat_tree"] = S().tube("M30 14V52", WHI, 8).line("M27 22L33 20M27 30L33 28M27 38L33 36", BRN[1], 2.4).body(R(8, 50, 46, 8, 4), BRN, 3).body(R(8, 8, 40, 11, 5), PUR, 4).body(R(32, 29, 27, 9, 4), PUR, 3).tube("M50 40V45", GRY, 1.5).body(C(50, 47, 4), RED, 1)
    I["box_wings"] = S().body("M18 34C12 34 4 28 4 14C12 14 20 18 22 28Z", WHI, 3).body("M46 34C52 34 60 28 60 14C52 14 44 18 42 28Z", WHI, 3).body(R(14, 23, 36, 34, 4), BRN).fill(R(28, 23, 8, 9), WHI[0]).face(32, 39, 8.5)
    I["mop"] = S().tube("M53 8L33 34", BRN, 5).body("M20 30L42 38L46 53Q46 58 41 57L10 54Q5 53 7 49Z", CYA).line("M21 38L15 50M29 41L26 52M37 43L37 53", "#fff", 3)
    I["landing"] = paw(PUR, WHI[0]).line("M8 57H16M48 57H56", INK, 3.6)
    I["sun"] = S().body(R(12, 12, 40, 40) + R(26, 4, 12, 56) + R(4, 26, 56, 12) + R(8, 8, 8, 8) + R(48, 8, 8, 8) + R(8, 48, 8, 8) + R(48, 48, 8, 8), ORA).fill(C(32, 32, 16), YEL[0]).face(32, 27, 7.5, 5)
    I["tongue"] = head(S(), 32, 30, 24, 18, ORA, 9, 6).fill(R(22, 38, 20, 4), INK).body("M24 40H40V56H36V60H28V56H24Z", PNK, 3).line("M32 41V52", PNK[1], 2.6)
    I["bandage"] = S().body("M8 44L44 8H52L56 12V20L20 56H12L8 52Z", WHI).fill("M22 32L32 22L42 32L32 42Z", ORA[0]).fill(R(30, 26, 4, 4) + R(30, 34, 4, 4) + R(25, 30, 4, 4) + R(35, 30, 4, 4), BRN[1])
    I["feeder"] = S().body("M14 6H50L46 28H18Z", CYA, 3).fill("M17 15H47L45 26H19Z", BRN[0]).body(R(12, 26, 40, 17, 4), WHI, 0).fill(C(32, 34.500, 3.600), GRN[1]).body("M5 43H59L55 54Q54 58 50 58H14Q10 58 9 54Z", RED, 4)
    # ---- numbers: stat_<StatKey>, then the counters of a run
    small_heart = "M44 58C34 50 29 45 29 39C29 33 33 30 37 30C40 30 43 32 44 35C45 32 48 30 51 30C55 30 59 33 59 39C59 45 54 50 44 58Z"
    I["stat_str"] = stat(ATK, ["M57 6L55 21L32 43L21 32L43 9Z"], lines=[("M14 32L32 50", 7), ("M20 44L9 55", 8)])
    I["stat_dex"] = stat(ATK, [BOLT])
    I["stat_int"] = stat(ATK, [C(32, 32, 7)], lines=[(C(32, 32, 24), 6), ("M32 3V15M32 49V61M3 32H15M49 32H61", 6)])
    I["stat_luk"] = stat(ATK, [star(32, 32, 30, 13, 8)], C(32, 32, 7))
    I["stat_vit"] = stat((PNK[1], "#a93360"), [HEART])
    I["stat_def"] = stat(BODY, ["M32 5L56 13V31C56 45 45 54 32 60C19 54 8 45 8 31V13Z"], "M32 14V51C41 46 48 40 48 31V19Z")
    I["stat_agi"] = stat(BODY, ["M10 12H29Q31 12 32 15L35 24L52 31Q59 34 59 42V44H7V15Q7 12 10 12ZM7 48H59V53Q59 55 56 55H10Q7 55 7 53Z"])
    I["stat_regen"] = stat(HEAL, [PLUS])
    I["stat_atkHeal"] = stat(HEAL, ["M48 4L46 17L26 36L17 27L37 7Z", small_heart], lines=[("M11 27L26 42", 6), ("M16 38L8 46", 6)])
    I["stat_killHeal"] = stat(HEAL, ["M27 5C14 5 6 13 6 24C6 31 10 35 14 37V44Q14 47 17 47H25C24 43 24 40 25 36C27 29 33 25 38 25C42 25 45 27 47 28L48 24C48 13 40 5 27 5Z", small_heart], C(18, 24, 5, 6) + C(34, 20, 4, 5))
    I["stat_healPlus"] = stat(HEAL, [HEART], "M28 17H36V25H44V33H36V41H28V33H20V25H28Z")
    I["stat_magnet"] = stat(GROW, ["M8 22H23V34A9 9 0 0 0 41 34V22H56V34A24 24 0 0 1 8 34ZM8 7H23V17H8ZM41 7H56V17H41Z"])
    I["stat_xpGain"] = stat(GROW, [STAR])
    I["stat_level"] = stat(GROW, ["M32 5L57 30H43V41H21V30H7ZM21 46H43V57H21Z"])
    I["stat_kills"] = stat(COUNT, [SKULL], C(22, 30, 6.5, 7.5) + C(42, 30, 6.5, 7.5) + "M32 37l4 6h-8Z" + R(26, 47, 3, 8) + R(35, 47, 3, 8))
    I["stat_time"] = stat(COUNT, [C(32, 35, 24), R(25, 3, 14, 6, 2)], "M28.500 19H35.500V33L44 39.500L40 45L28.500 37Z")
    I["stat_style"] = stat(COUNT, ["M32 4C36 14 53 22 53 39C53 52 43 60 32 60C21 60 11 52 11 39C11 31 15 26 19 20C21 25 23 27 25 27C27 20 26 12 32 4Z"], "M32 32C34 37 41 40 41 47C41 52 37 55 32 55C27 55 23 52 23 47C23 40 30 37 32 32Z")
    return {k: v.svg() for k, v in I.items()}


def god_paw():
    """The Cat God's paw, for its card and the Q button: propeller, blue arm, white paw, red beans."""
    s = S().body(R(6, 4, 22, 6), RED, 2, 2).body(R(36, 4, 22, 6), GRN, 2, 2).body(R(28, 2, 8, 10), YEL, 2, 2)
    s.body(R(20, 48, 24, 12), BLU)
    for x, y, w, h in ((4, 24, 8, 16), (16, 16, 12, 16), (36, 16, 12, 16), (52, 24, 8, 16)):
        s.body(R(x, y, w, h), WHI).fill(R(x + w / 2 - 2, y + 4, 4, 6), RED[0])
    return s.fill(R(16, 34, 32, 6), INK).body(R(20, 36, 24, 16) + R(16, 40, 32, 12), WHI).fill(R(24, 45, 16, 6) + R(28, 41, 8, 4), RED[0]).svg()


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT.parent / "red/catgod.svg").write_text(god_paw())
    drawn = icons()
    for old in OUT.glob("*.svg"):
        if old.stem not in drawn:
            old.unlink()
    for name, svg in drawn.items():
        (OUT / f"{name}.svg").write_text(svg)
    print(len(drawn), "icons")


if __name__ == "__main__":
    main()
