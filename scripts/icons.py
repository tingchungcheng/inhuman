#!/usr/bin/env python3
"""Draws the game's small pictures (used instead of emoji), in two looks from one drawing:

  src/assets/icons/hd/<name>.svg      smooth, for Full 3D
  src/assets/icons/pixel/<name>.png   20x20 pixel art, for Pixel 2.5D

Add a picture: add an entry to ICONS and run `python3 scripts/icons.py` (needs Pillow).
Use it as <Ico n="name" />, or write {name} inside any game text.
Canvas is 20x20; keep shapes between 1 and 19, because the dark outline is added
around them automatically. Whole numbers give the cleanest pixels.
"""
import math
from collections import Counter
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "src/assets/icons"
N, K = 20, 12  # grid, supersampling per cell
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


def paw(c, bean):
    return [E(10, 13.5, 5.5, 4.5, c), E(4, 8.5, 2, 2.5, c), E(8, 5, 2, 2.6, c), E(12.5, 5, 2, 2.6, c), E(16.3, 8.5, 2, 2.5, c), E(10, 13.8, 3, 2.2, bean)]


def heart(c, d):
    return [E(6.5, 7.5, 4.5, 4.5, c), E(13.5, 7.5, 4.5, 4.5, c), P("2.6,10 17.4,10 10,18", c), P("12,17 17.6,9.5 16,8 10,15", d), E(6, 6.5, 1.5, 1.5, WHI)]


def fish(c, d, belly):
    return [P("14,10 19,5 19,15", d), E(8.5, 10, 7.5, 5, c), E(8.5, 12, 6, 2.6, belly), P("7,5 12,5 10,8", d), R(4, 8, 2, 2, INK), L("9,8 9,12", d, 1)]


def cat(fur, dark, eyes=INK):
    return [P("2,9 2,2 8,6", fur), P("18,9 18,2 12,6", fur), E(10, 11.5, 8, 6.5, fur), P("4,6 4,4 6,6", PNK), P("16,6 16,4 14,6", PNK),
            R(6, 9, 2, 3, eyes), R(12, 9, 2, 3, eyes), R(9, 12, 2, 1, PNK2), E(10, 15, 3, 1.6, CRM), R(9, 5, 2, 2, dark), R(6, 5, 1.5, 1.5, dark), R(12.5, 5, 1.5, 1.5, dark)]


ICONS = {
    # ---- rewards and progress
    "paw": paw(ORA, CRM),
    # the game icon's block cat on a sticker button: yellow face, darker lip at the bottom
    "coin": [E(10, 10.6, 8.4, 8.4, YEL2), E(10, 9.4, 8.4, 8.2, YEL), arc(10, 9.4, 6.9, 185, 265, CRM, 1.2), P("5,5 8,5 8,7 12,7 12,5 15,5 15,14 5,14", ORA2), R(5, 12, 10, 2, "#b8501a"), R(6, 8, 3, 3, WHI), R(11, 8, 3, 3, WHI), R(7.5, 8, 1.5, 3, INK), R(12.5, 8, 1.5, 3, INK), R(9, 12, 2, 1, CRM)],
    "gift": [R(3, 9, 14, 9, PNK2), R(2, 6, 16, 4, PNK), R(8.5, 6, 3, 12, YEL), E(7, 4, 2.6, 2, YEL), E(13, 4, 2.6, 2, YEL), R(9, 3, 2, 3, YEL2)],
    "lock": [arc(10, 8, 4, 180, 360, SIL, 2.4), L("6,8 6,11", SIL, 2.4), L("14,8 14,11", SIL, 2.4), R(3, 9, 14, 9, YEL, 1.5), R(3, 15, 14, 3, YEL2, 1), R(9, 11, 2, 4, INK)],
    "star": [star(10, 10.5, 9, 4.2, 5, YEL), P("10,10.5 15.3,17.8 10,14.8", YEL2), P("10,4 11,8 9,8", CRM)],
    "flame": [P("10,1 14,6 17,11 15,17 10,19 5,17 3,12 5,7 7,9", RED), P("10,7 13,11 14,15 10,18.5 6,15 7,12", ORA), P("10,12 12,15 10,18 8,15", YEL)],
    "bulb": [E(10, 8, 6.5, 6.5, YEL), R(7, 13, 6, 3, YEL2), R(7, 15, 6, 3, GRY), R(8, 17, 4, 1.8, GRY2), E(7.5, 6, 1.7, 2, WHI)],
    "angry": [L("3,8 8,8 8,3", RED, 2.6), L("12,3 12,8 17,8", RED, 2.6), L("3,12 8,12 8,17", RED, 2.6), L("12,17 12,12 17,12", RED, 2.6)],
    "right": [E(10, 10, 8.5, 8.5, GRN), L("5.5,10.5 9,14 14.5,6.5", WHI, 2.8)],
    "wrong": [E(10, 10, 8.5, 8.5, RED), L("6.5,6.5 13.5,13.5", WHI, 2.8), L("13.5,6.5 6.5,13.5", WHI, 2.8)],
    "yarn": [E(10, 10, 8, 8, PNK), arc(6, 14, 9, -80, 10, PNK2, 1.2), arc(6, 14, 6, -80, 10, PNK2, 1.2), arc(16, 4, 7, 100, 190, PNK2, 1.2), L("14,16 18,18", PNK2, 1.6)],
    # ---- stats and combat
    "heart": heart(RED, RED2),
    "skull": [E(10, 8.5, 8, 7, WHI), R(6, 13, 8, 5, WHI, 1), E(6.6, 9, 2, 2.3, INK), E(13.4, 9, 2, 2.3, INK), P("10,11 11.3,13.5 8.7,13.5", INK), R(8, 16, 1, 2, INK), R(11, 16, 1, 2, INK)],
    "sword": [P("18,2 18,5 9,14 6,11 15,2", SIL), P("18,2 18,5 9,14 7.5,12.5", GRY), L("4,10 10,16", YEL, 2.4), L("6.5,13.5 3,17", BRN, 2.6)],
    "bolt": [P("11,1 4,11 9,11 7,19 16,8 11,8 14,1", YEL), P("9,11 7,19 16,8 13,8", YEL2)],
    "range": [E(10, 10, 9, 9, CYA), E(10, 10, 6.5, 6.5, WHI), E(10, 10, 4, 4, CYA), E(10, 10, 1.8, 1.8, BLU2)],
    "shoe": [P("3,4 9,4 10,8 16,10 18,12 18,15 3,15", BLU), R(2, 14, 16.5, 3, WHI, 1), L("9,8 11,6.5", WHI, 1.2), L("11.5,9.3 13.3,7.8", WHI, 1.2), R(3, 4, 6, 2, BLU2)],
    "plus": [R(7, 2, 6, 16, GRN, 1), R(2, 7, 16, 6, GRN, 1), R(8, 3, 2, 5, "#b6f2b8"), R(3, 8, 5, 2, "#b6f2b8")],
    "spark": [star(9, 11, 8, 2.6, 4, PUR), star(9, 11, 4, 1.6, 4, WHI), star(16, 4, 3.2, 1.1, 4, YEL)],
    "shield": [P("10,1 18,4 17,12 10,19 3,12 2,4", BLU), P("10,1 18,4 17,12 10,19", BLU2), R(9, 5, 2, 9, WHI), R(6, 7.5, 8, 2, WHI)],
    "crown": [P("2,5 6,9.5 10,2.5 14,9.5 18,5 16.5,16 3.5,16", YEL), P("10,2.5 14,9.5 18,5 16.5,16 10,16", YEL2), R(3.5, 14, 13, 3.5, ORA), E(10, 12, 1.7, 1.7, RED), E(6, 12.4, 1.2, 1.2, CYA), E(14, 12.4, 1.2, 1.2, CYA)],
    "clock": [R(8, 1, 4, 3, GRY), E(10, 11, 8, 8, SIL), E(10, 11, 6, 6, WHI), L("10,7 10,11 13,13", RED, 1.6)],
    "warn": [P("10,1.5 19,18 1,18", YEL), R(9, 7, 2, 6, INK), R(9, 14.5, 2, 2, INK)],
    "excl": [P("7,1 13,1 12,12 8,12", RED), E(10, 16.5, 2.4, 2.4, RED), P("7.6,2 9,2 9.2,10 8.4,10", PNK)],
    "magnet": [arc(10, 11, 6, 0, 180, RED, 4.2), R(2, 6, 4, 6, RED), R(14, 6, 4, 6, RED), R(2, 3, 4, 4, SIL), R(14, 3, 4, 4, SIL)],
    "reddot": [E(10, 10, 6, 6, RED), E(8, 8, 2, 2, PNK)],
    "rat": [E(11, 12, 7, 5, GRY), E(6, 7, 2.8, 2.8, PNK), E(12, 6.5, 2.4, 2.4, PNK), P("1,13 8,8 9,16", GRY), R(5, 11, 1.6, 1.6, INK), R(1, 12.2, 1.6, 1.6, PNK2), L("17,14 19,17", PNK2, 1.4)],
    "poop": [E(10, 15.5, 8, 3, BRN), E(10, 11.5, 6, 3, BRN), E(10, 7.5, 4, 2.8, BRN), P("8,6 13,1.5 12,7", BRN), R(6.5, 10, 2, 3, WHI), R(11.5, 10, 2, 3, WHI), R(7.3, 11, 1.2, 2, INK), R(11.5, 11, 1.2, 2, INK), R(4, 16, 12, 1.3, BRN2)],
    # ---- buttons and settings
    "play": [P("5,2 18,10 5,18", WHI), P("5,18 18,10 5,12", SIL)],
    "gear": [star(10, 10, 9, 6.6, 8, SIL), E(10, 10, 6.8, 6.8, SIL), E(10, 10, 4.6, 4.6, GRY), E(10, 10, 2.6, 2.6, INK)],
    "restart": [arc(10, 10.5, 6.5, -20, 250, CYA, 3), P("11,1 11,9 17.5,5", CYA)],
    "home": [P("10,1.5 19,10 1,10", RED), R(3, 9, 14, 9, CRM), R(8, 12, 4, 6, BRN), R(13, 2, 3, 4, RED2)],
    "target": [E(9, 11, 8, 8, RED), E(9, 11, 5.6, 5.6, WHI), E(9, 11, 3.2, 3.2, RED), L("9,11 15,5", BRN, 1.6), P("14,6 14,3 17,1 17,3 19,3 17,6", CYA)],
    "book": [P("1,4 10,6 10,18 1,16", WHI), P("19,4 10,6 10,18 19,16", SIL), P("1,3 3,3 3,15 1,16", RED), P("19,3 17,3 17,15 19,16", RED), L("5,8 8,8.6", GRY, 1), L("5,11 8,11.6", GRY, 1), L("12,8.6 15,8", GRY2, 1), L("12,11.6 15,11", GRY2, 1)],
    "help": [E(10, 10, 9, 9, BLU), arc(10, 7.5, 3, 180, 400, WHI, 2.2), L("11.8,9.8 10,11.5 10,12.5", WHI, 2.2), R(9, 14.4, 2.2, 2.2, WHI)],
    "sound": [P("2,7 6,7 11,3 11,17 6,13 2,13", YEL), arc(10.5, 10, 4, -50, 50, WHI, 1.8), arc(10.5, 10, 7.4, -50, 50, WHI, 1.8)],
    "mute": [P("2,7 6,7 11,3 11,17 6,13 2,13", GRY), L("13.5,7 18,13", RED, 2.2), L("18,7 13.5,13", RED, 2.2)],
    "note": [P("7,3 17,1 17,5 7,7", PUR), R(6.5, 4, 2, 11, PUR), R(15, 2, 2, 11, PUR), E(5.2, 15.5, 3.2, 2.6, PUR2), E(13.8, 13.5, 3.2, 2.6, PUR2)],
    "globe": [E(10, 10, 8.5, 8.5, BLU), P("4,5 9,3 11,6 8,10 5,9", GRN), P("12,9 17,8 17,13 13,16 11,12", GRN), P("6,13 9,14 8,17 6,16", GRN)],
    "screen": [R(1, 3, 18, 12, GRY2, 1), R(3, 5, 14, 8, CYA), P("3,13 8,8 11,11 13,9 17,13", GRN2), R(8, 15, 4, 2, GRY), R(5, 16.5, 10, 2, SIL)],
    "expand": [L("7,3 3,3 3,7", CYA, 2.6), L("13,3 17,3 17,7", CYA, 2.6), L("3,13 3,17 7,17", CYA, 2.6), L("17,13 17,17 13,17", CYA, 2.6)],
    "grid": [R(2, 2, 7, 7, PNK), R(11, 2, 7, 7, YEL), R(2, 11, 7, 7, CYA), R(11, 11, 7, 7, GRN)],
    "shake": [R(6, 2, 8, 16, BLU, 1), R(7.5, 4, 5, 10, WHI), R(9, 15, 2, 1.6, WHI), L("3,6 2,8.5 3.5,11 2,14", YEL, 1.6), L("17,6 18,8.5 16.5,11 18,14", YEL, 1.6)],
    "pencil": [P("14,2 18,6 7,17 3,13", YEL), P("3,13 7,17 1.5,18.5", CRM), P("14,2 16,1 19,4 18,6", PNK2), P("2,17 3.4,18 1.5,18.5", INK)],
    "trash": [R(4, 6, 12, 12.5, GRY, 1), R(2, 3.5, 16, 3, SIL, 1), R(8, 1.5, 4, 2, SIL), R(6.5, 8.5, 1.5, 7, GRY2), R(9.3, 8.5, 1.5, 7, GRY2), R(12, 8.5, 1.5, 7, GRY2)],
    "dice": [R(2, 2, 16, 16, WHI, 2.5), R(4, 15, 13, 3, SIL, 1), E(6, 6, 1.5, 1.5, RED), E(14, 6, 1.5, 1.5, INK), E(10, 10, 1.5, 1.5, INK), E(6, 13.6, 1.5, 1.5, INK), E(14, 13.6, 1.5, 1.5, INK)],
    "list": [R(3, 3, 14, 16, BRN, 1), R(5, 5, 10, 12, CRM), R(7, 1.5, 6, 4, GRY, 1), R(6.5, 8, 7, 1.4, GRY2), R(6.5, 11, 7, 1.4, GRY2), R(6.5, 14, 4, 1.4, GRY2)],
    "pin": [L("7,13 2,18", SIL, 1.6), P("11,2 18,9 15,10 12,16 4,8 10,5", RED), P("11,2 18,9 16.5,9.5 10.5,3.5", RED2)],
    "unpin": [L("10,12 10,18.5", SIL, 1.6), E(10, 7, 5.5, 5.5, GRY), E(8, 5, 1.6, 1.6, WHI)],
    "none": [arc(10, 10, 7, 0, 360, GRY, 2.6, 28), L("5,5 15,15", GRY, 2.6)],
    "coffee": [R(3, 8, 11, 9, WHI, 1.5), arc(14, 12, 3, -90, 90, WHI, 1.8), R(4, 8, 9, 2.4, BRN2), L("6,2 7,4 6,6", SIL, 1.4), L("10,2 11,4 10,6", SIL, 1.4), R(2, 17, 14, 1.6, SIL)],
    # ---- small things cats shoot
    "fish": fish(BLU, BLU2, "#bfe2ff"),
    "camera": [R(1.5, 5, 17, 12, GRY2, 1.5), R(6, 2.5, 8, 3, GRY2), R(1.5, 7, 17, 2, PNK2), E(10, 11.5, 4.5, 4.5, SIL), E(10, 11.5, 2.8, 2.8, BLU2), R(8.6, 9.8, 1.6, 1.6, WHI), R(15, 5.4, 2, 1.6, YEL)],
    "milk": [P("5,2 15,2 14,18 6,18", SIL), P("5.4,6 14.6,6 14,18 6,18", WHI), R(6.6, 7, 1.6, 8, SIL)],
    "mouse": [E(11, 12, 7, 5, SIL), E(7, 7, 3.2, 3.2, SIL), E(7, 7, 1.7, 1.7, PNK), P("1.5,13 8,8 9,16", SIL), R(5.5, 11, 1.6, 1.6, INK), R(1.4, 12.2, 1.6, 1.6, PNK2), L("17,13 19,9", PNK2, 1.4)],
    "can": [R(2, 6, 16, 11, BLU), E(10, 17, 8, 1.8, BLU2), E(10, 6, 8, 2.8, SIL), E(10, 6, 5.5, 1.5, GRY), E(9, 12, 4, 2.2, ORA), P("12,12 15,9.8 15,14.2", ORA), R(6.6, 11, 1.2, 1.2, INK)],
    "banana": [P("4,3 7,2 8,8 12,12 18,13 18,16 12,18 6,15 3,9", YEL), P("3,9 6,15 12,18 18,16 12,16 7,13", YEL2), R(4, 1.4, 3, 2.4, BRN2), R(16.6, 13, 2, 2.6, BRN2)],
    # ---- items
    "kibble_bowl": [E(10, 8, 7.5, 3.6, BRN), E(7, 6, 1.8, 1.6, ORA2), E(11, 5.2, 1.8, 1.6, BRN2), E(13.6, 7, 1.6, 1.4, ORA2), P("1.5,9 18.5,9 16,18 4,18", RED), R(1.5, 8.6, 17, 2.2, RED2), E(10, 14, 2.2, 1.6, CRM)],
    "catnip": [L("10,19 10,8", GRN2, 1.8), P("10,1 13,6 10,10 7,6", GRN), P("10,12 3,12 1.5,6 7,7", GRN), P("10,12 17,12 18.5,6 13,7", GRN), P("10,17 5,17.5 4,13.5", GRN2), P("10,17 15,17.5 16,13.5", GRN2)],
    "laptop": [R(3, 3, 14, 10, GRY2, 1), R(4.6, 4.6, 10.8, 7, CYA), P("8,10.6 8,6.6 9.4,8 11,8 12.4,6.6 12.4,10.6", ORA), P("3,13 17,13 19,17 1,17", SIL), R(6, 14.2, 8, 1.2, GRY)],
    "lick_treat": [P("6,3 14,3 15,18 5,18", PNK2), R(5.6, 1.5, 9, 2.6, WHI), E(10, 11.5, 3.2, 2.2, WHI), P("12.4,11.5 15,9.4 14.8,13.6", WHI), R(5.4, 15.6, 9.2, 1.4, YEL)],
    "moon": [P("11,1.4 5.6,3 2,7 1.6,11 3.6,15.6 8,18.4 13,18.2 17,15.6 18.4,12.6 14,13.4 10,11.4 8.4,7.6 9,4", YEL), P("3.6,15.6 8,18.4 13,18.2 17,15.6 18.4,12.6 14,15.4 8,15.6", YEL2), star(14.5, 6.5, 4, 1.4, 4, PUR)],
    "biscuits": [R(1.5, 11, 17, 7.5, PUR, 2), R(1.5, 15.6, 17, 2.4, PUR2, 1), E(6, 9, 3.6, 5.6, ORA), E(14, 7, 3.6, 5.6, ORA), E(6, 12.4, 1.8, 1.4, PNK), E(14, 10.4, 1.8, 1.4, PNK)],
    "window": [R(2, 2, 16, 15, WHI), R(3.6, 3.6, 5.6, 5.4, CYA), R(10.8, 3.6, 5.6, 5.4, CYA), R(3.6, 10.4, 5.6, 5.2, CYA), P("10.8,10.4 16.4,10.4 16.4,15.6 10.8,15.6", "#24407a"), R(1.2, 16.6, 17.6, 2, BRN)],
    "chili": [P("5,5 12,4 15,8 14,13 9,17 3,18.5 8,14 7,9", RED), P("14,13 9,17 3,18.5 9,15 12,10", RED2), P("5,5 12,4 11,7 7,7.4", GRN), L("8.5,4 10,1.6", GRN2, 1.8)],
    "ice": [P("4,5 13,2 18,6 17,16 8,18.5 2,14", CYA), P("4,5 13,2 18,6 9,9", WHI), P("9,9 18,6 17,16 8,18.5", "#8ec8ff"), L("4.6,9 5,12", WHI, 1.4)],
    "static": [P("5,6 3,2 8,4 10,1 12,4 17,2 15,6 19,9 16,11 18,16 13,15 10,19 7,15 2,16 4,11 1,9", GRY2), P("11.5,4 6.5,11 9.5,11 8,16 13.8,9 10.6,9", YEL)],
    "cone": [P("1.5,3 18.5,3 14,16 6,16", SIL), P("1.5,3 18.5,3 17.5,6 2.5,6", WHI), E(10, 9, 4.6, 4.2, ORA), P("6,8 6,3.8 9,6", ORA), P("14,8 14,3.8 11,6", ORA), R(7.6, 8.4, 1.4, 1.8, INK), R(11, 8.4, 1.4, 1.8, INK), R(6, 15.4, 8, 3, RED)],
    "lucky_cat": [P("3,9 3,3 8,6", WHI), P("14,8 14,3 9.4,6", WHI), E(8.6, 9, 5.8, 4.6, WHI), E(8.6, 15.5, 6, 3.4, WHI), L("16,14 16.4,5", WHI, 3), R(6, 8, 1.4, 2, INK), R(10, 8, 1.4, 2, INK), R(4, 12.4, 9, 1.6, RED), E(8.6, 16, 2.6, 2.2, YEL)],
    "kittens": [P("1.5,10 1.5,4.5 5.4,7", GRY), P("9.5,10 9.5,4.5 6,7", GRY), E(5.5, 10.6, 4.2, 3.8, GRY), P("10.5,10 10.5,4.5 14,7", ORA), P("18.6,10 18.6,4.5 15,7", ORA), E(14.5, 10.6, 4.2, 3.8, ORA), R(3.4, 9.6, 1.3, 1.8, INK), R(6.4, 9.6, 1.3, 1.8, INK), R(12.4, 9.6, 1.3, 1.8, INK), R(15.4, 9.6, 1.3, 1.8, INK), R(1.6, 14, 17, 4.4, BRN, 1), R(1.6, 14, 17, 1.4, BRN2)],
    "tuna": fish(SIL, GRY, WHI),
    "sprout": [R(2, 13, 16, 5.4, BRN, 1), L("10,14 10,8", GRN2, 1.8), P("10,9 3,8 2,3 8,4", GRN), P("10,8 17,7 18,2 12,3", GRN), P("3,14 5,10 6.4,14", GRN2), P("14,14 16,10 17,14", GRN2)],
    "bird": [E(9, 11, 7, 5.6, BLU), E(13, 6.5, 4.2, 4, BLU), P("16.4,5.6 19,7.2 16.4,8.4", YEL), P("4,10 1,5 9,8", BLU2), E(10, 13.4, 4, 2.8, WHI), R(13.4, 5.4, 1.7, 1.7, INK), L("8,16 8,18.6", ORA2, 1.3), L("11,16 11,18.6", ORA2, 1.3)],
    "can_opener": [R(2, 9, 13, 9, SIL), E(8.5, 9, 6.5, 2.2, GRY), R(2, 12, 13, 3.6, RED), P("5,8 12,2 14,4 8,9", CRM), arc(15.5, 5, 2.6, -60, 60, YEL, 1.4), arc(15.5, 11, 2, -60, 60, YEL, 1.4)],
    "toe_beans": [star(10, 10, 9, 6, 9, ORA), E(10, 12.6, 3.6, 2.8, PNK2), E(6, 9.4, 1.4, 1.7, PNK2), E(8.8, 7.2, 1.4, 1.7, PNK2), E(12, 7.2, 1.4, 1.7, PNK2), E(14.4, 9.6, 1.4, 1.7, PNK2)],
    "bell": [arc(10, 5, 8, 20, 160, RED, 2.4), E(10, 12, 6, 6, YEL), R(4, 11.4, 12, 1.6, YEL2), E(10, 15, 1.5, 1.5, INK), E(8, 9, 1.3, 1.3, WHI)],
    "chonk": cat(ORA, ORA2),
    "liquid": [P("3,4 5.4,6 8.4,6 11,4 11.6,9 13,13 18.6,15.4 18.6,18.4 1.4,18.4 2,15 3.4,12 2.6,8", ORA), P("1.4,18.4 2,15.6 8,16.4 18.6,15.6 18.6,18.4", ORA2), R(4.4, 8, 1.6, 2.2, INK), R(8.2, 8, 1.6, 2.2, INK), R(6.2, 10.4, 1.6, 1, PNK2), E(16.4, 11, 1.4, 1.7, CYA), E(14.4, 6.4, 1, 1.3, CYA)],
    "spring": [L("5,18 15,16 5,13.4 15,11", GRY, 1.8), E(10, 7, 5, 3.6, ORA), E(5.4, 4.4, 1.6, 1.8, ORA), E(8.6, 2.9, 1.5, 1.8, ORA), E(11.8, 2.9, 1.5, 1.8, ORA), E(14.8, 4.4, 1.6, 1.8, ORA), E(10, 7.4, 2.4, 1.6, PNK)],
    "cat_tree": [R(2, 16, 16, 2.6, BRN), R(8.6, 4, 3, 13, CRM), L("8.6,8 11.6,7", BRN2, 1), L("8.6,11 11.6,10", BRN2, 1), L("8.6,14 11.6,13", BRN2, 1), R(4, 2.4, 12, 2.6, PUR), R(10, 9, 8, 2.4, PUR), E(15.4, 13.4, 1.4, 1.4, RED), L("15.4,11 15.4,13", GRY, 0.8)],
    "box_wings": [P("6,8 1,3 1.4,10 6,13", WHI), P("14,8 19,3 18.6,10 14,13", WHI), R(5, 7, 10, 10, BRN), R(5, 7, 10, 3, "#d79a58"), R(9, 7, 2, 10, CRM)],
    "mop": [L("15,1.6 9,11", BRN, 2), P("5,10 13,12 14,18.6 1.4,17", CYA), L("5,12 4,17", WHI, 1), L("8.4,13 8,17.8", WHI, 1), L("11,13.6 11.4,18", WHI, 1)],
    "landing": paw(PUR, CRM)[0:5] + [E(10, 13.8, 3, 2.2, CRM), L("1.4,18.2 5,18.2", CYA, 1.4), L("15,18.2 18.6,18.2", CYA, 1.4)],
    "sun": [star(10, 10, 9, 6.2, 8, ORA), E(10, 10, 5.4, 5.4, YEL), L("7,9.6 8.6,9.6", INK, 1), L("11.4,9.6 13,9.6", INK, 1), R(9, 11.6, 2, 1.2, PNK2)],
    "tongue": [E(10, 7, 8, 5, ORA), E(10, 8.6, 5, 2.8, INK), P("7,9 13,9 13,15 10,18.6 7,15", PNK2), E(10, 15.6, 3, 3, PNK2), L("10,10 10,15", RED2, 1), R(8.8, 4, 2.4, 1.6, PNK)],
    "bandage": [L("5,15 15,5", CRM, 6), L("8.6,11.4 11.4,8.6", "#f0c090", 6), E(9, 10, 0.8, 0.8, BRN), E(11, 10, 0.8, 0.8, BRN), E(10, 9, 0.8, 0.8, BRN), E(10, 11, 0.8, 0.8, BRN)],
    "feeder": [P("5,1.6 15,1.6 14,9 6,9", CYA), P("5.4,5 14.6,5 14,9 6,9", BRN), R(4, 9, 12, 5, WHI), R(1.6, 14, 16.8, 4.4, RED, 1), E(10, 14.4, 6, 1.5, BRN2), R(9, 10.6, 2, 1.6, GRN)],
}


def svg_shape(s):
    kind, v, c = s
    n = lambda x: f"{x:.2f}".rstrip("0").rstrip(".")
    if kind == "rect":
        x, y, w, h, r = v
        return f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="{n(h)}" rx="{n(r or 0.5)}"', c, None
    if kind == "ell":
        return f'<ellipse cx="{n(v[0])}" cy="{n(v[1])}" rx="{n(v[2])}" ry="{n(v[3])}"', c, None
    pts, w = (v, None) if kind == "poly" else v
    d = " ".join(f"{n(x)},{n(y)}" for x, y in pts)
    return f'<poly{"gon" if kind == "poly" else "line"} points="{d}"', c, w


def svg(shapes):
    under, over = [], []
    for s in shapes:
        el, c, w = svg_shape(s)
        if w is None:
            under.append(f"{el}/>")
            over.append(f'{el} fill="{c}"' + (f' stroke="{c}" stroke-width=".4"' if s[0] == "poly" else "") + "/>")
        else:
            under.append(f'{el} fill="none" stroke-width="{w + 2:g}"/>')
            over.append(f'{el} fill="none" stroke="{c}" stroke-width="{w:g}"/>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 {N} {N}" stroke-linejoin="round" stroke-linecap="round">'
            f'<g fill="{INK}" stroke="{INK}" stroke-width="2">{"".join(under)}</g>{"".join(over)}</svg>\n')


def pixel(shapes):
    big = Image.new("RGBA", (N * K, N * K))
    d = ImageDraw.Draw(big)
    for kind, v, c in shapes:
        if kind == "rect":
            x, y, w, h, r = v
            d.rounded_rectangle((x * K, y * K, (x + w) * K - 1, (y + h) * K - 1), r * K, fill=c)
        elif kind == "ell":
            d.ellipse(((v[0] - v[2]) * K, (v[1] - v[3]) * K, (v[0] + v[2]) * K - 1, (v[1] + v[3]) * K - 1), fill=c)
        elif kind == "poly":
            d.polygon([(x * K, y * K) for x, y in v], fill=c)
        else:
            pts, w = v
            d.line([(x * K, y * K) for x, y in pts], fill=c, width=round(w * K), joint="curve")
            for x, y in (pts[0], pts[-1]):
                d.ellipse(((x - w / 2) * K, (y - w / 2) * K, (x + w / 2) * K, (y + w / 2) * K), fill=c)
    out = Image.new("RGBA", (N, N))
    for y in range(1, N - 1):
        for x in range(1, N - 1):
            cell = Counter(big.crop((x * K, y * K, (x + 1) * K, (y + 1) * K)).getdata())
            solid = [(n, c) for c, n in cell.items() if c[3]]
            if sum(n for n, _ in solid) * 2 >= K * K:
                out.putpixel((x, y), max(solid)[1])
    ink = tuple(int(INK[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
    src = out.copy()
    for y in range(N):
        for x in range(N):
            if src.getpixel((x, y))[3]:
                continue
            if any(0 <= x + a < N and 0 <= y + b < N and src.getpixel((x + a, y + b))[3] for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                out.putpixel((x, y), ink)
    return out


def main():
    for sub in ("hd", "pixel"):
        (OUT / sub).mkdir(parents=True, exist_ok=True)
    for name, shapes in ICONS.items():
        (OUT / "hd" / f"{name}.svg").write_text(svg(shapes))
        pixel(shapes).save(OUT / "pixel" / f"{name}.png", optimize=True)
    print(len(ICONS), "icons")


if __name__ == "__main__":
    main()
