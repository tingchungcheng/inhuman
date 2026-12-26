"""Cut Handshake Cat out of its Tenor GIF and write the game files.

    pip install pillow scipy numpy
    python3 scripts/cutout_handshake.py <source.gif>

rembg (cutout_gifs.py) kept pieces of the stool behind this cat and cut its ears.
The cat is black, the room is bright and the camera barely moves, so each frame is
compared with the empty room instead: whatever is much darker is cat. That keeps
fingers, ears and the tail, and gives soft edges. Source: CREDITS.md (use the
276x498 copy). Writes:
  src/assets/main/handshake.webp   menu, bonds
  src/assets/gif/relatives.webp    weapon picture for the UI
  src/assets/gif/relatives.png     12-frame 64 px strip for the 3D game
"""
import os
import sys

import numpy as np
from PIL import Image, ImageFilter, ImageSequence
from scipy import ndimage

ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "assets")
CELL = 64
# Brightness compared with the empty room: below SOLID is cat, above CLEAR is room or shadow.
SOLID, CLEAR = 0.42, 0.62
# Teeth, eyes and fingertips are bright; gaps in the cat smaller than this are filled.
MAX_HOLE = 300


def empty_room(light):
    """Brightness of the room without the cat; spots it never leaves borrow the floor next to them."""
    room = np.percentile(light, 85, axis=0)
    hidden = ndimage.binary_dilation(room < 110, iterations=4)
    near = ndimage.distance_transform_edt(hidden, return_distances=False, return_indices=True)
    return np.maximum(ndimage.gaussian_filter(room[tuple(near)], 2), 1)


def cut(rgb, light, room):
    alpha = np.clip((CLEAR - light / room) / (CLEAR - SOLID), 0, 1)
    lab, n = ndimage.label(alpha > 0.3)
    cat = lab == 1 + np.argmax(ndimage.sum(alpha > 0.3, lab, range(1, n + 1)))
    alpha *= ndimage.binary_dilation(cat, iterations=2)
    solid = alpha > 0.5
    holes, n = ndimage.label(ndimage.binary_fill_holes(solid) & ~solid)
    for i in range(1, n + 1):
        if (holes == i).sum() < MAX_HOLE:
            alpha[holes == i] = 1
    # Nothing inside the cat may stay half see-through (pale fingertips in front of the body).
    alpha[ndimage.binary_erosion(alpha > 0.25, iterations=4)] = 1
    # Edge pixels are mixed with the floor: take the colour of the nearest solid cat pixel.
    near = ndimage.distance_transform_edt(alpha < 0.97, return_distances=False, return_indices=True)
    return Image.fromarray(np.dstack([rgb[tuple(near)], (alpha * 255).astype(np.uint8)]), "RGBA")


def fit(im, width, height):
    s = min(width / im.width, height / im.height)
    small = im.convert("RGBa").resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    return small.convert("RGBA")


def sticker(im):
    """Same look as sticker() in cutout_gifs.py: a white outline on a see-through cell."""
    g = fit(im, CELL - 8, CELL - 8)
    at = ((CELL - g.width) // 2, (CELL - g.height) // 2)
    a = Image.new("L", (CELL, CELL), 0)
    a.paste(g.getchannel("A"), at)
    ring = a.filter(ImageFilter.MaxFilter(5)).point(lambda v: 255 if v > 90 else 0).filter(ImageFilter.GaussianBlur(0.7))
    cell = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    cell.paste((255, 255, 255, 255), (0, 0), ring)
    cell.alpha_composite(g, at)
    return cell


def save_webp(frames, height, dur, *path):
    small = [fit(f, 999, height) for f in frames]
    small[0].save(os.path.join(ASSETS, *path), save_all=True, append_images=small[1:], duration=dur, loop=0, quality=82, alpha_quality=95, method=5)


src = Image.open(sys.argv[1])
step_ms = src.info.get("duration", 30)
rgb = np.stack([np.asarray(f.convert("RGB")) for f in ImageSequence.Iterator(src)])
light = np.stack([f @ np.array([0.3, 0.59, 0.11], np.float32) for f in rgb]).astype(np.float32)
room = empty_room(light)
STEP = 5
frames = [cut(rgb[i], light[i], room) for i in range(0, len(rgb), STEP)]
boxes = np.array([f.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox() for f in frames])
box = (max(0, boxes[:, 0].min() - 4), max(0, boxes[:, 1].min() - 4), min(src.width, boxes[:, 2].max() + 4), min(src.height, boxes[:, 3].max() + 4))
frames = [f.crop(tuple(int(v) for v in box)) for f in frames]

save_webp(frames, 320, step_ms * STEP, "main", "handshake.webp")
save_webp(frames, 192, step_ms * STEP, "gif", "relatives.webp")
strip = Image.new("RGBA", (CELL * 12, CELL), (0, 0, 0, 0))
for i in range(12):
    strip.paste(sticker(frames[i * len(frames) // 12]), (i * CELL, 0))
strip.save(os.path.join(ASSETS, "gif", "relatives.png"))
print(f"{len(frames)} frames, {frames[0].size}")
