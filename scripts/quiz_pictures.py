"""Draw pixel pictures for the quiz newspaper (own drawings instead of photos that belong to someone).

    python3 scripts/quiz_pictures.py

Writes src/assets/quiz/<id>.webp, 4 frames each.
"""
import math
from pathlib import Path

from PIL import Image

from icons import CRM, E, GRN, GRN2, GRY, GRY2, INK, L, ORA, ORA2, P, PNK, PNK2, R, RED, SIL, WHI, YEL, YEL2
from pixelart import raster

OUT = Path(__file__).resolve().parent.parent / "src" / "assets" / "quiz"
W, H, UP, FRAMES = 96, 72, 4, 4


def ginger(x, y, blink=False):
    """Front view of a sitting ginger cat, feet at (x, y)."""
    eyes = [R(x - 5, y - 16, 3, 1, INK), R(x + 2, y - 16, 3, 1, INK)] if blink else [R(x - 5, y - 18, 3, 4, INK), R(x + 2, y - 18, 3, 4, INK), R(x - 5, y - 18, 1, 1, WHI), R(x + 2, y - 18, 1, 1, WHI)]
    return [
        E(x, y - 5, 7, 6, ORA), E(x, y - 4, 3.4, 4.4, CRM), E(x - 4, y - 0.6, 2.6, 1.6, CRM), E(x + 4, y - 0.6, 2.6, 1.6, CRM),
        P(f"{x - 9},{y - 17} {x - 9},{y - 27} {x - 2},{y - 22}", ORA), P(f"{x + 9},{y - 17} {x + 9},{y - 27} {x + 2},{y - 22}", ORA),
        P(f"{x - 7.4},{y - 20} {x - 7.4},{y - 24} {x - 4},{y - 22}", PNK), P(f"{x + 7.4},{y - 20} {x + 7.4},{y - 24} {x + 4},{y - 22}", PNK),
        E(x, y - 16, 9.6, 7.6, ORA), E(x, y - 12, 4.6, 3, CRM), R(x - 1, y - 23.4, 2, 4, ORA2), R(x - 5, y - 22.6, 2, 3, ORA2), R(x + 3, y - 22.6, 2, 3, ORA2),
        *eyes, R(x - 1, y - 14, 2, 1, PNK2), L(f"{x - 2},{y - 11.6} {x},{y - 12.4} {x + 2},{y - 11.6}", INK, 0.9),
    ]


def myvi(f):
    """A cat on the roof of a moving little car. Returns (backdrop, things with an outline)."""
    s = f * 6
    back = [R(0, 0, W, H, "#9fdcff"), E(18 - f, 12, 10, 4, WHI), E(74 - f, 8, 12, 4, WHI)]
    for i in range(-1, 6):
        x = i * 24 - s
        back += [R(x + 9, 34, 3, 12, "#8a5a33"), E(x + 10.5, 28, 9, 9, GRN2), E(x + 8, 26, 5, 5, GRN)]
    back += [R(0, 44, W, 6, GRN), R(0, 50, W, 22, "#5b6170")] + [R(i * 24 - s, 63, 12, 2, YEL) for i in range(-1, 6)]
    b = f % 2
    wheel = lambda x: [E(x, 59, 6, 6, INK), E(x, 59, 3, 3, SIL), L(f"{x - 2 * math.cos(f * 0.8)},{59 - 2 * math.sin(f * 0.8)} {x + 2 * math.cos(f * 0.8)},{59 + 2 * math.sin(f * 0.8)}", GRY2, 1)]
    car = [
        P(f"22,{44 + b} 32,{31 + b} 62,{31 + b} 74,{44 + b}", YEL), R(12, 43 + b, 72, 14, YEL, 4), R(12, 51 + b, 72, 6, YEL2, 3),
        P(f"28,{43 + b} 34,{34 + b} 46,{34 + b} 46,{43 + b}", "#2b3a55"), P(f"49,{43 + b} 49,{34 + b} 60,{34 + b} 68,{43 + b}", "#2b3a55"), L(f"31,{42 + b} 36,{36 + b}", "#7fb3e6", 1.4), L(f"52,{42 + b} 57,{36 + b}", "#7fb3e6", 1.4),
        R(80, 46 + b, 4, 4, WHI), R(12, 46 + b, 3, 5, RED), R(50, 47 + b, 5, 1.4, INK), L(f"47,{44 + b} 47,{56 + b}", YEL2, 1),
        *wheel(27), *wheel(68),
        L(f"38,{29 + b} 31,{27 + b} 29,{22 + b - f % 2 * 2}", ORA2, 3), *ginger(47, 31 + b),
    ]
    return back, car


def lizard(f):
    """A big monitor lizard hanging on a house fence."""
    back = [R(0, 0, W, 46, "#ffe3b8"), R(6, 6, 24, 30, "#c98a50"), R(9, 9, 18, 27, "#a86d3a"), E(24, 23, 1.4, 1.4, YEL), R(0, 46, W, 26, GRN)]
    back += [L(f"{x},50 {x + 1},46", GRN2, 1.4) for x in range(3, W, 7)] + [R(66, 8, 22, 18, "#9fdcff"), R(76, 8, 2, 18, WHI), R(66, 16, 22, 2, WHI)]
    fence = [R(x, 18, 4, 46, SIL) for x in range(4, W, 12)] + [R(0, 24, W, 4, GRY), R(0, 54, W, 4, GRY)]
    w = math.sin(f / FRAMES * math.tau)
    sk, dk, sp = "#6f7f5a", "#4d5b3e", "#c9c98a"
    body = [
        L(f"50,50 56,58 68,{62 + w} 82,{58 + w * 2}", sk, 5), L(f"74,{60.5 + w * 1.4} 84,{57 + w * 2}", dk, 2.6),
        L("44,30 34,25 30,27", sk, 4), L("53,30 63,24 67,27", sk, 4), L("45,46 36,52 32,49", sk, 4), L("53,46 62,51 66,48", sk, 4),
        *[L(f"{x},{y} {x + d},{y + 2}", dk, 1.2) for x, y, d in ((30, 27, -3), (30, 27, 0), (67, 27, 3), (67, 27, 0), (32, 49, -3), (32, 49, 0), (66, 48, 3), (66, 48, 0))],
        E(49, 38, 7.4, 14, sk), E(49, 40, 4, 10, "#8d9c72"), *[E(x, y, 1.2, 1.2, sp) for x, y in ((45, 30), (53, 32), (44, 37), (54, 40), (45, 45), (52, 47), (49, 34), (49, 42))],
        E(49 + w, 19, 6.4, 8, sk), E(49 + w, 14, 4.6, 5, sk), E(45 + w, 17, 1.8, 2, YEL), E(53 + w, 17, 1.8, 2, YEL), R(44.6 + w, 16, 1.2, 2.4, INK), R(52.6 + w, 16, 1.2, 2.4, INK), R(47 + w, 11, 1, 1, INK), R(51 + w, 11, 1, 1, INK),
    ]
    if f in (1, 2):
        body += [L(f"{49.5 + w},9 {49.5 + w},5", PNK2, 1.4), L(f"{49.5 + w},5 {47 + w},3", PNK2, 1), L(f"{49.5 + w},5 {52 + w},3", PNK2, 1)]
    return back, fence + body


def capy(x, y, s, blink):
    """Capybara from the side with its blocky snout; s = 1 faces right."""
    c, d = "#b07a48", "#8a5a33"
    q = lambda a: x + a * s
    box = lambda a, b, w, h, col, r=0: R(q(a) if s > 0 else q(a) - w, y + b, w, h, col, r)
    return [
        box(-14, -5, 5, 6, d, 1), box(4, -5, 5, 6, d, 1), E(q(-3), y - 11, 15, 9, c), E(q(-5), y - 6, 11, 3, d),
        E(q(9), y - 23, 2, 2.4, d), box(6, -23, 17, 12, c, 4), box(17, -20, 7, 9, d, 3),
        box(13, -20, 3, 1 if blink else 3, INK), box(22, -18, 1.4, 2, INK), box(18, -13, 5, 1, INK),
    ]


def capybara(f):
    back = [R(0, 0, W, 40, "#8fcf8a"), *[E(x, y, 10, 9, GRN2) for x, y in ((6, 8), (28, 4), (52, 8), (74, 3), (92, 9))], *[E(x, y, 6, 5, GRN) for x, y in ((14, 14), (40, 12), (64, 14), (86, 16))], R(0, 34, W, 38, "#d9b98a")]
    back += [E(48, 68, 40, 8, "#7cc4e8"), E(48 + f, 67, 12, 1, WHI), E(28 - f, 70, 8, 1, WHI)]
    b = 1 if f == 2 else 0
    return back, [*capy(13, 50, 1, f == 3), *capy(85, 50, -1, f == 1), L(f"57,60 63,58 64,{51 - f % 2 * 2}", ORA2, 3), *ginger(49, 63 - b, f == 0), E(26, 24.6, 2.8, 2.6, ORA), L("26,22 27.4,20.6", GRN2, 1.2)]


def main():
    for name, draw in {"myvi": myvi, "lizard": lizard, "capybara": capybara}.items():
        frames = []
        for f in range(FRAMES):
            back, front = draw(f)
            pic = raster(back, W, H, outline=False)
            pic.alpha_composite(raster(front, W, H))
            frames.append(pic.convert("RGB").resize((W * UP, H * UP), Image.NEAREST))
        frames[0].save(OUT / f"{name}.webp", save_all=True, append_images=frames[1:], duration=180, loop=0, lossless=True)


if __name__ == "__main__":
    main()
