"""Turn your own GIFs in src/assets/gif/<weaponId>.gif into the frame strips the 3D game uses.

    python3 scripts/gif_to_strip.py

Each GIF becomes <weaponId>.png next to it: up to 12 square 64x64 frames in a row.
The GIF itself is still used for the menus. Files in that folder are not committed.
"""
import glob
import os
from PIL import Image, ImageSequence

SIZE = 64
MAX_FRAMES = 12
HERE = os.path.join(os.path.dirname(__file__), "..", "src", "assets", "gif")

for path in sorted(glob.glob(os.path.join(HERE, "*.gif"))):
    im = Image.open(path)
    frames = [f.convert("RGBA") for f in ImageSequence.Iterator(im)]
    step = max(1, len(frames) // MAX_FRAMES)
    frames = frames[::step][:MAX_FRAMES]
    strip = Image.new("RGBA", (SIZE * len(frames), SIZE), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        f.thumbnail((SIZE, SIZE), Image.LANCZOS)
        strip.paste(f, (i * SIZE + (SIZE - f.width) // 2, (SIZE - f.height) // 2))
    out = os.path.splitext(path)[0] + ".png"
    strip.save(out)
    print(f"{os.path.basename(path)} -> {os.path.basename(out)} ({len(frames)} frames)")
