"""Cut the cats out of Tenor GIFs (transparent background) and write game files.

    pip install "rembg[cpu]" pillow scipy
    python3 scripts/cutout_gifs.py <source_dir> [frames_cache_dir]
    REMBG_MODEL=birefnet-general-lite python3 scripts/cutout_gifs.py ...   # slower, keeps more of the cat

Source GIFs are named:
  main_<name>.gif  -> src/assets/main/<name>.gif   (menu / loading / end screens)
  w_<weaponId>.gif -> src/assets/gif/<weaponId>.gif + <weaponId>.png (12-frame 64 px strip)
  m_<enemyId>.gif  -> src/assets/mobs/<enemyId>.gif + <enemyId>.png (cat stage GIF mobs)

(.webp Tenor stickers are used as they are: their background is already gone.)

Each frame goes through rembg (isnet-general-use by default; birefnet-general-lite
is about 20x slower but keeps fur and moving cats much better, so use it when a
cat gets cut away). Check the result frame by frame before committing. Close-up GIFs where the
cat fills the whole frame get a soft oval mask instead. Strip cells get a white
sticker outline so they read well over the 3D map. Sources: CREDITS.md.
"""
import glob
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter, ImageSequence
from scipy import ndimage

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC = sys.argv[1]
CACHE = sys.argv[2] if len(sys.argv) > 2 else os.path.join(SRC, ".frames")
CELL = 64


def cut_frames(path, name):
    """rembg every sampled frame once; cached as PNGs."""
    od = os.path.join(CACHE, name)
    meta = os.path.join(od, "meta.json")
    if os.path.exists(meta):
        m = json.load(open(meta))
        return [Image.open(os.path.join(od, f"{i:03d}.png")).convert("RGBA") for i in range(m["n"])], m["dur"]
    if path.endswith(".webp"):  # Tenor sticker: already transparent
        im = Image.open(path)
        fr = [(f.convert("RGBA"), f.info.get("duration", 80) or 80) for f in ImageSequence.Iterator(im)]
        step = max(1, -(-len(fr) // 24))
        return [f for f, _ in fr[::step]], max(40, sum(d for _, d in fr) // len(fr[::step]))
    from rembg import new_session, remove

    sess = new_session(os.environ.get("REMBG_MODEL", "isnet-general-use"))
    os.makedirs(od, exist_ok=True)
    im = Image.open(path)
    fr = [(f.convert("RGB"), f.info.get("duration", im.info.get("duration", 80)) or 80) for f in ImageSequence.Iterator(im)]
    cap = 30 if name.startswith("main_") else 12 if name.startswith("m_") else 24
    step = max(1, -(-len(fr) // cap))
    sel = fr[::step]
    out = []
    for i, (f, _) in enumerate(sel):
        o = remove(f, session=sess)
        o.save(os.path.join(od, f"{i:03d}.png"))
        out.append(o)
    dur = max(40, sum(d for _, d in sel) * step // len(sel))
    json.dump({"n": len(sel), "dur": dur}, open(meta, "w"))
    return out, dur


def clean(frames):
    """Harden alpha, keep the main blob, crop all frames to the union box."""
    out = []
    for f in frames:
        a = np.asarray(f.getchannel("A"))
        keep = ndimage.binary_fill_holes(a > 50)
        lab, k = ndimage.label(keep)
        if k > 1:
            sizes = ndimage.sum(keep, lab, range(1, k + 1))
            big = max(sizes)
            keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s > big * 0.15])
        g = f.copy()
        g.putalpha(Image.fromarray((keep * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6)))
        out.append(g)
    w, h = out[0].size
    cover = np.mean([np.asarray(g.getchannel("A")).mean() / 255 for g in out])
    if cover > 0.55:  # close-up: the cat is the frame, use a soft oval vignette
        yy, xx = np.mgrid[0:h, 0:w]
        d = ((xx - w / 2) / (w * 0.5)) ** 2 + ((yy - h / 2) / (h * 0.5)) ** 2
        oval = Image.fromarray((np.clip((1.0 - d) / 0.12, 0, 1) * 255).astype(np.uint8))
        out = []
        for f in frames:
            g = f.copy()
            g.putalpha(oval)
            out.append(g)
    box = None
    for g in out:
        b = g.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()
        if b:
            box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    if box:
        pad = int(max(box[2] - box[0], box[3] - box[1]) * 0.04)
        box = (max(0, box[0] - pad), max(0, box[1] - pad), min(w, box[2] + pad), min(h, box[3] + pad))
        out = [g.crop(box) for g in out]
    return out


def save_gif(frames, dur, path, size, cap):
    step = max(1, -(-len(frames) // cap))
    pal = []
    for f in frames[::step]:
        g = f.copy()
        g.thumbnail((size, size), Image.LANCZOS)
        rgb = g.convert("RGB").quantize(colors=255, method=Image.MEDIANCUT)
        p = np.asarray(rgb).copy()
        p[np.asarray(g.getchannel("A")) < 110] = 255
        q = Image.fromarray(p.astype(np.uint8), "P")
        palette = rgb.getpalette()[: 255 * 3] + [0, 0, 0]
        q.putpalette(palette)
        pal.append(q)
    tmp = path + ".tmp.gif"
    pal[0].save(tmp, save_all=True, append_images=pal[1:], duration=dur * step, loop=0, transparency=255, disposal=2, optimize=False)
    os.replace(tmp, path)
    return len(pal)


def sticker(f):
    """Cutout on a transparent 64x64 cell with a white outline."""
    inner = CELL - 8
    g = f.copy()
    g.thumbnail((inner, inner), Image.LANCZOS)
    cell = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    ox, oy = (CELL - g.width) // 2, (CELL - g.height) // 2
    a = Image.new("L", (CELL, CELL), 0)
    a.paste(g.getchannel("A"), (ox, oy))
    ring = a.filter(ImageFilter.MaxFilter(5)).point(lambda v: 255 if v > 30 else 0).filter(ImageFilter.GaussianBlur(0.7))
    cell.paste((255, 255, 255, 255), (0, 0), ring)
    cell.alpha_composite(g, (ox, oy))
    return cell


for path in sorted(glob.glob(os.path.join(SRC, "*.gif")) + glob.glob(os.path.join(SRC, "*.webp"))):
    base = os.path.splitext(os.path.basename(path))[0]
    frames, dur = cut_frames(path, base)
    frames = clean(frames)
    if base.startswith("main_"):
        name = base[5:]
        n = save_gif(frames, dur, os.path.join(ROOT, "src", "assets", "main", f"{name}.gif"), 160, 30)
        print(f"main {name}: {n} frames")
    elif base.startswith("w_") or base.startswith("m_"):
        wid = base[2:]
        out = os.path.join(ROOT, "src", "assets", "gif" if base.startswith("w_") else "mobs")
        os.makedirs(out, exist_ok=True)
        n = save_gif(frames, dur, os.path.join(out, f"{wid}.gif"), 128, 24)
        step = max(1, -(-len(frames) // 12))
        cells = [sticker(f) for f in frames[::step][:12]]
        strip = Image.new("RGBA", (CELL * len(cells), CELL), (0, 0, 0, 0))
        for i, c in enumerate(cells):
            strip.paste(c, (i * CELL, 0))
        strip.save(os.path.join(out, f"{wid}.png"))
        print(f"weapon {wid}: gif {n}, strip {len(cells)}")
