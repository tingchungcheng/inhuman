"""Turn your own GIFs in src/assets/gif/<weaponId>.gif into game-ready files.

    python3 scripts/gif_to_strip.py [source_dir]

For each GIF (from source_dir, default src/assets/gif) it writes into src/assets/gif:
  <id>.gif  smaller copy for the menus (max 128 px, up to 24 frames)
  <id>.png  strip of up to 12 square 64x64 "sticker" frames for the 3D game
Sources are listed in CREDITS.md.
"""
import glob
import os
import sys
from PIL import Image, ImageDraw, ImageSequence

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "assets", "gif")
SRC = sys.argv[1] if len(sys.argv) > 1 else OUT
CELL, BORDER = 64, 3


def frames_of(path):
    im = Image.open(path)
    out = []
    for f in ImageSequence.Iterator(im):
        out.append((f.convert("RGBA"), f.info.get("duration", im.info.get("duration", 80))))
    return out


def sticker(f):
    w, h = f.size
    s = min(w, h)
    f = f.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s)).resize((CELL - 2 * BORDER, CELL - 2 * BORDER), Image.LANCZOS)
    card = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    ImageDraw.Draw(card).rounded_rectangle((0, 0, CELL - 1, CELL - 1), radius=8, fill=(255, 255, 255, 255))
    mask = Image.new("L", f.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, f.width - 1, f.height - 1), radius=6, fill=255)
    card.paste(f, (BORDER, BORDER), mask)
    return card


os.makedirs(OUT, exist_ok=True)
for path in sorted(glob.glob(os.path.join(SRC, "*.gif"))):
    name = os.path.splitext(os.path.basename(path))[0]
    fr = frames_of(path)
    # menu GIF
    step = max(1, len(fr) // 24)
    small = []
    for f, _ in fr[::step][:24]:
        g = f.copy()
        g.thumbnail((128, 128), Image.LANCZOS)
        small.append(g.convert("RGB").convert("P", palette=Image.ADAPTIVE, colors=128))
    dur = sum(d for _, d in fr[::step][:24]) // max(1, len(small))
    tmp = os.path.join(OUT, f".{name}.tmp.gif")
    small[0].save(tmp, save_all=True, append_images=small[1:], duration=max(40, dur * step), loop=0, optimize=False)
    os.replace(tmp, os.path.join(OUT, f"{name}.gif"))
    # game strip
    step = max(1, len(fr) // 12)
    cells = [sticker(f) for f, _ in fr[::step][:12]]
    strip = Image.new("RGBA", (CELL * len(cells), CELL), (0, 0, 0, 0))
    for i, c in enumerate(cells):
        strip.paste(c, (i * CELL, 0))
    strip.save(os.path.join(OUT, f"{name}.png"))
    print(f"{name}: {len(fr)} frames -> gif {len(small)}, strip {len(cells)}")
