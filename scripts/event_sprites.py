"""Draw the living things of map events as flat pixel pictures for Pixel 2.5D (own drawings).

    python3 scripts/event_sprites.py

Writes src/assets/events/<name>.png: a strip of 8 square cells, feet at the bottom centre.
Used by a prop node with `flat: { id: "<name>", size }` (render/flatArt.ts); 25 art pixels = 1 unit.
"""
import math
from pathlib import Path

from PIL import Image

from pixelart import CRM, E, GRN, GRN2, GRY, INK, L, ORA, ORA2, P, PNK, PNK2, R, SIL, WHI
from pixelart import raster

OUT = Path(__file__).resolve().parent.parent / "src" / "assets" / "events"
FRAMES = 8


def wave(f, k=1, shift=0.0):
    return math.sin((f / FRAMES + shift) * math.tau * k)


def box_cat(f):
    x = 20 + round(wave(f) * 1)
    look = round(wave(f) * 1.2)
    ear = 1.5 if f == 3 else 0
    eyes = [L(f"{x - 9},21 {x - 4},21", INK, 1.2), L(f"{x + 4},21 {x + 9},21", INK, 1.2)] if f == 6 else [
        E(x - 6, 20, 3.4, 3.8, "#c9f25c"), E(x + 6, 20, 3.4, 3.8, "#c9f25c"), R(x - 7 + look, 17, 2, 6, INK), R(x + 5 + look, 17, 2, 6, INK), R(x - 7 + look, 17, 1, 1, WHI), R(x + 5 + look, 17, 1, 1, WHI)]
    return [
        E(20, 37, 10, 9, ORA), E(20, 38, 5, 7, CRM),
        P(f"{x - 14},17 {x - 13},{3 + ear} {x - 3},11", ORA), P(f"{x + 14},17 {x + 13},3 {x + 3},11", ORA),
        P(f"{x - 11.5},13 {x - 11},{7 + ear} {x - 6},11", PNK), P(f"{x + 11.5},13 {x + 11},7 {x + 6},11", PNK),
        E(x, 20, 15, 11, ORA), E(x - 4, 26, 5, 4, CRM), E(x + 4, 26, 5, 4, CRM),
        *[R(x + d, 9.5 + abs(d + 1) * 0.4, 2, 4, ORA2) for d in (-5, -1, 3)], R(x - 15, 21, 4, 1.4, ORA2), R(x + 11, 21, 4, 1.4, ORA2),
        *eyes, P(f"{x - 2},23 {x + 2},23 {x},25.4", PNK2), R(x - 3, 27, 3, 1, INK), R(x + 1, 27, 3, 1, INK), R(x, 26, 1, 1, INK),
    ]


def loaf_cat(f):
    b = wave(f) * 0.9
    out = [
        L("5,36 17,38 24,37", ORA2, 4), E(17, 31.5 - b / 2, 15, 7.5 + b / 2, ORA), E(18, 36.5, 11, 2.4, CRM),
        *[R(x, 24.6 - b, 2.4, 6, ORA2, 1) for x in (8, 13, 18)],
        P("22,24 22,14 28,19", ORA), P("38,24 38,14 32,19", ORA), P("23.6,20 23.6,17 26,19", PNK), P("36.4,20 36.4,17 34,19", PNK),
        E(30, 26, 9, 7.6, ORA), E(27.6, 30, 3.4, 2.8, CRM), E(32.4, 30, 3.4, 2.8, CRM), R(29, 19, 2, 3, ORA2),
        L("23.5,25 25,26.2 26.5,25", INK, 1.2), L("33.5,25 35,26.2 36.5,25", INK, 1.2), R(29, 28, 2, 1, PNK2),
    ]
    u = f / FRAMES
    zx, zy = 33 + u * 3, 11 - u * 7
    return out + [L(f"{zx},{zy} {zx + 4},{zy} {zx},{zy + 4} {zx + 4},{zy + 4}", WHI, 1.3)]


def spa_cat(f):
    a, b = wave(f) * 2.4, -wave(f) * 2.4
    fur, dark = "#cfd6de", "#98a3b3"
    paw = lambda x, d: [L(f"{x},{9 + d} {x},{17 + d}", ORA, 5), R(x - 2.5, 12 + d, 5, 1.6, ORA2), E(x, 19.5 + d, 3.8, 3, CRM)]
    return [
        L("33,34 38,32 38,27", dark, 3), E(23, 32, 14, 6, fur), E(17, 37, 4, 2, WHI), E(32, 37, 4, 2, WHI),
        R(17, 25.5, 15, 10, WHI, 2), R(17, 32, 15, 2, PNK),
        P("2,25 2,16 8,20", dark), P("17,25 17,16 11,20", dark), E(9.5, 28, 9, 7.6, fur), E(9.5, 32.4, 4.6, 2.6, WHI),
        *[s for x in (5.6, 13.4) for s in (E(x, 27, 3, 3, GRN2), E(x, 27, 2, 2, "#c9f7b0"), R(x - 0.5, 26.5, 1, 1, GRN))],
        R(8.5, 30, 2, 1, PNK2), L("7,32.4 9.5,33.6 12,32.4", INK, 1), *paw(21, a), *paw(29, b),
    ]


def butterfly(f):
    w = [1, 0.8, 0.45, 0.2, 0.2, 0.45, 0.8, 1][f]
    out = []
    for s in (-1, 1):
        out += [E(10 + s * (1.4 + 3.6 * w), 7, 3.6 * w + 0.4, 4.4, "#6fb6ff"), E(10 + s * (1.4 + 2.8 * w), 14, 2.8 * w + 0.4, 3, "#3f86e0"), E(10 + s * (1.4 + 4 * w), 6.4, 1.4 * w, 1.6, WHI)]
    return out + [R(9.4, 5, 1.4, 11, INK)]


def orangutan(f):
    f0, dark, skin, face = "#d9672b", "#b04d1c", "#6b4632", "#8a5a42"
    t, up = round(wave(f)), max(0, wave(f, 2)) * 2
    eyes = [R(19 + t, 17, 3, 1, INK), R(26 + t, 17, 3, 1, INK)] if f == 5 else [R(19 + t, 15, 3, 4, INK), R(26 + t, 15, 3, 4, INK), R(20 + t, 15, 1, 1, WHI), R(27 + t, 15, 1, 1, WHI)]
    return [
        E(24, 35, 14, 11.6, f0), L("13,28 7,36 9,43", f0, 7), E(9, 44, 4, 3, skin),
        E(24, 37, 8, 8, "#c98a50"), E(16, 45, 5, 2.6, skin), E(32, 45, 5, 2.6, skin),
        # the trading hand reaches out
        L(f"35,28 41,{35 - up} 40,{39 - up}", f0, 7), E(40, 41 - up, 4.4, 3, skin),
        *[L(f"{x},30 {x - 1},34", dark, 1.4) for x in (13, 35)],
        P(f"{19 + t},7 {22 + t},1 {24 + t},4 {27 + t},1 {30 + t},7", f0), E(24.5 + t, 15, 11, 11, f0),
        E(24.5 + t, 17.5, 12.4, 7.4, face), E(24.5 + t, 13, 6.5, 4.6, face), E(24.5 + t, 22, 6.6, 4.6, "#b98463"),
        *eyes, R(23 + t, 19.4, 1, 1, INK), R(26 + t, 19.4, 1, 1, INK), L(f"{20.5 + t},23 {24.5 + t},24.4 {28.5 + t},23", INK, 1.1),
    ]


def boat_fish(f):
    hop, tail = max(0, wave(f)) * 4, wave(f, 2) * 2.4
    y = 17 - hop
    return [P(f"8,{y} 1,{y - 5 + tail} 3,{y + tail * 0.4} 1,{y + 5 + tail}", "#4f9ac4"), P(f"10,{y - 4} 15,{y - 8} 17,{y - 4}", "#4f9ac4"), E(14, y, 8, 5, "#7cc4e8"), E(14, y + 2.4, 5.6, 2.4, WHI), R(17, y - 2, 2, 2, INK), P(f"11,{y} 14,{y + 2} 11,{y + 3}", "#4f9ac4")]


SPRITES = {"box_cat": (40, box_cat), "loaf_cat": (40, loaf_cat), "spa_cat": (40, spa_cat), "butterfly": (20, butterfly), "orangutan": (48, orangutan), "boat_fish": (24, boat_fish)}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (cell, draw) in SPRITES.items():
        strip = Image.new("RGBA", (cell * FRAMES, cell))
        for f in range(FRAMES):
            strip.paste(raster(draw(f), cell, cell), (f * cell, 0))
        strip.save(OUT / f"{name}.png", optimize=True)


if __name__ == "__main__":
    main()
