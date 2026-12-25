"""Draw the rocket Shiba of the red power "shiba" (our own pixel art, no outside picture).

    python3 scripts/shiba_sprites.py

Writes src/assets/red/shiba.webp (cards and buttons: the dog with its striped exhaust) and
src/assets/red/sprites/shiba.png (the 3D view: 12 square cells, dog only, facing right).
"""
import math
from pathlib import Path

from PIL import Image

from pixelart import CRM, CYA, E, GRY, INK, L, P, PNK2, R, RED, RED2, SIL, WHI, YEL
from pixelart import moved, raster

RED_DIR = Path(__file__).resolve().parent.parent / "src" / "assets" / "red"
FRAMES = 12
CELL = 48  # art pixels per cell
UP = 4  # screen pixels per art pixel
TRAIL = 44  # art pixels of exhaust left of the dog on the cards
FUR, FUR2, INNER, SHADE = "#f0963c", "#c96f22", "#ffb8a0", "#e6cfa6"


def dog(f):
    t = f / FRAMES * math.tau
    kick, wave, wag = math.sin(t * 2) * 1.6, math.sin(t * 3), math.sin(t * 3) * 0.8
    return [
        # far legs
        L(f"17,30 {7},{34 - kick}", FUR2, 4), L(f"31,31 {41},{35 + kick}", FUR2, 4),
        # curled tail
        E(9 + wag, 23, 5.6, 5.6, FUR), E(10 + wag, 23.4, 2.6, 2.6, CRM),
        # body and belly
        E(21, 27, 12, 7.4, FUR), E(23, 31, 9.5, 3.6, CRM),
        # near legs with cream socks
        L(f"14,30 5,{31 + kick}", FUR, 4.6), L(f"6,{30.9 + kick} 4,{31.2 + kick}", CRM, 4.6),
        L(f"32,33 41,{31 - kick}", FUR, 4.6), L(f"42,{31 - kick} 44,{30.8 - kick}", CRM, 4.6),
        # toy rocket strapped to the back
        R(17, 18, 3, 11, GRY), R(12, 12, 14, 8, SIL, 2), R(12, 17, 14, 3, GRY, 1), R(17, 12, 3, 8, RED), P("26,12 31,16 26,20", RED), P("12,13 8,11 8,21 12,19", RED2),
        # scarf
        P(f"28,24 20,{22 + wave} 15,{25 - wave * 1.6} 16,{28 - wave * 1.6} 21,{26 + wave} 28,28", RED), L(f"19,{22.4 + wave} 19,{26.6 + wave}", WHI, 1.8),
        # head
        P("27,14 27,3 34,9", FUR), P("38,9 44,3 45,14", FUR), P("28.6,11 28.6,6.4 31.6,9", INNER), P("40.6,9 43,6.4 43.4,11", INNER),
        E(36, 17.5, 10, 8.6, FUR), E(31, 21, 4.6, 4.2, CRM), E(42, 21, 4, 4.2, CRM), E(37, 21.6, 5.4, 4.6, CRM), R(29, 24.6, 13, 2.8, RED, 1),
        # pilot goggles pushed up on the forehead
        R(27, 10, 18, 2, INK), E(33, 10.6, 3, 2.6, YEL), E(40, 10.6, 3, 2.6, YEL), E(33, 10.6, 1.9, 1.6, CYA), E(40, 10.6, 1.9, 1.6, CYA),
        # face
        R(32, 15, 2, 3, INK), R(40, 15, 2, 3, INK), R(32, 15, 1, 1, WHI), R(40, 15, 1, 1, WHI), R(36, 18, 3, 2, INK), R(35, 21, 5, 1, INK), R(36, 22, 3, 2, PNK2),
    ]


def trail(f):
    """Red and white stripes that leave the nozzle narrow, swell and end in loose puffs."""
    out, t = [], f / FRAMES * math.tau
    cy = lambda x: 16 + math.sin(t - x * 0.22) * 1.6 * min(1, (TRAIL + 8 - x) / 14)
    half = lambda x: 4 + 7 * min(1, (TRAIL + 8 - x) / 26)
    xs = range(5, TRAIL + 10)
    for k in range(5):
        c = RED if k % 2 == 0 else WHI
        edge = lambda x, q: f"{x},{cy(x) + half(x) * (q / 2.5 - 1)}"
        out.append(P(" ".join([edge(x, k) for x in xs] + [edge(x, k + 1) for x in reversed(xs)]), c))
        r = 2.3 + math.sin(t * 2 + k * 2) * 0.6
        out.append(E(5, cy(5) + half(5) * ((k + 0.5) / 2.5 - 1), r, r, c))
    return out


def main():
    strip = Image.new("RGBA", (CELL * UP * FRAMES, CELL * UP))
    cards = []
    for f in range(FRAMES):
        bob = round(math.sin(f / FRAMES * math.tau))
        body = moved(dog(f), 0, bob)
        cell = raster(moved(body, 0, 5), CELL, CELL)
        strip.paste(cell.resize((CELL * UP, CELL * UP), Image.NEAREST), (f * CELL * UP, 0))
        behind, front = raster(moved(trail(f), 0, bob), TRAIL + CELL, 40), raster(moved(body, TRAIL, 0), TRAIL + CELL, 40)
        behind.alpha_composite(front)
        cards.append(behind.resize((behind.width * UP, behind.height * UP), Image.NEAREST))
    strip.quantize(64, method=Image.FASTOCTREE).save(RED_DIR / "sprites" / "shiba.png")
    cards[0].save(RED_DIR / "shiba.webp", save_all=True, append_images=cards[1:], duration=70, loop=0, lossless=True)


if __name__ == "__main__":
    main()
