"""Draw the rocket Shiba of the red power "shiba" (our own pixel art, no outside picture).

    python3 scripts/shiba_sprites.py

Writes src/assets/red/shiba.webp (cards and buttons: the dog with its rainbow) and
src/assets/red/sprites/shiba.png (the 3D view: 12 square cells, dog only, facing right).
Kept simple on purpose: few big pixels, flat colours, a little rocket as the body.
"""
import math
from pathlib import Path

from PIL import Image

from pixelart import CRM, CYA, INK, PNK, R, RED, WHI
from pixelart import moved, raster

RED_DIR = Path(__file__).resolve().parent.parent / "src" / "assets" / "red"
FRAMES = 12
CELL = 32  # art pixels per cell
UP = 6  # screen pixels per art pixel
TRAIL = 20  # art pixels of rainbow left of the dog on the cards
HEIGHT = 26  # art pixels of a card
FUR = "#f0963c"
RAINBOW = ["#ff4d5e", "#ff9b42", "#ffd23f", "#5ccf6a", "#4aa8ff", "#b388ff"]  # as in GameRenderer.ts


def dog(f):
    step = [0, 1, 1, 0, -1, -1][f % 6]  # legs run twice per loop
    wag = [0, 0, -1, -1, 0, 0][f % 6]
    head = [0, 0, 1, 1, 0, 0][(f + 1) % 6]
    legs = [R(x + step * way, 20, 3, 3, FUR) for x, way in ((7, 1), (11, -1), (18, 1), (22, -1))]
    face = [
        # pointed ears in steps, then the head
        R(17, 6, 2, 2, FUR), R(17, 8, 4, 3, FUR), R(28, 6, 2, 2, FUR), R(26, 8, 4, 3, FUR), R(16, 10, 15, 10, FUR, 2),
    ]
    rim = [(kind, (x - 1, y - 1, w + 2, h + 2, r), INK) for kind, (x, y, w, h, r), _ in face]
    return [
        # curled tail
        R(1, 9 + wag, 2, 6, FUR), R(1, 9 + wag, 5, 2, FUR), R(2, 13 + wag, 5, 2, FUR),
        *legs,
        # the rocket: white tube, red fin and stern, blue porthole
        R(6, 4, 3, 4, RED), R(8, 5, 3, 3, RED), R(6, 7, 13, 13, WHI, 2), R(6, 7, 4, 13, RED), R(11, 10, 4, 4, INK, 1), R(12, 11, 2, 2, CYA),
        *moved(rim, 0, head), *moved(face, 0, head),
        # cream muzzle, eyes, nose, mouth, cheeks
        R(19, 15 + head, 9, 5, CRM, 1), R(19, 12 + head, 2, 2, INK), R(26, 12 + head, 2, 2, INK), R(19, 12 + head, 1, 1, WHI), R(26, 12 + head, 1, 1, WHI),
        R(23, 15 + head, 1, 1, INK), R(21, 17 + head, 5, 1, INK), R(21, 16 + head, 1, 1, INK), R(23, 16 + head, 1, 1, INK), R(25, 16 + head, 1, 1, INK),
        R(17, 15 + head, 2, 2, PNK), R(28, 15 + head, 2, 2, PNK),
    ]


def trail(f):
    """Six flat bands in blocks that hop up and down in turn."""
    out = []
    for i in range(6):
        hop = (i + f // 3) % 2
        out += [R(i * 5 - 1, 7 + k * 2 + hop, 5, 2, c) for k, c in enumerate(RAINBOW)]
    return out


def main():
    strip = Image.new("RGBA", (CELL * UP * FRAMES, CELL * UP))
    cards = []
    for f in range(FRAMES):
        bob = round(math.sin(f / FRAMES * math.tau) * 0.6)
        body = moved(dog(f), 0, bob)
        cell = raster(moved(body, 0, 2), CELL, CELL)
        strip.paste(cell.resize((CELL * UP, CELL * UP), Image.NEAREST), (f * CELL * UP, 0))
        behind, front = raster(trail(f), TRAIL + CELL, HEIGHT, outline=False), raster(moved(body, TRAIL, 0), TRAIL + CELL, HEIGHT)
        behind.alpha_composite(front)
        cards.append(behind.resize((behind.width * UP, behind.height * UP), Image.NEAREST))
    strip.quantize(64, method=Image.FASTOCTREE).save(RED_DIR / "sprites" / "shiba.png")
    cards[0].save(RED_DIR / "shiba.webp", save_all=True, append_images=cards[1:], duration=70, loop=0, lossless=True)


if __name__ == "__main__":
    main()
