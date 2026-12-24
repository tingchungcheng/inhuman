"""Download the Tenor stickers used inside the red powers and pack them for the 3D view.

    python3 scripts/red_sprites.py

Writes src/assets/red/sprites/<name>.png (horizontal strips of square cells, content
bottom-centred). src/assets/red-gaze.webp, the giant cat of Time Stop, was cut out with
rembg (isnet-general-use) instead. The stickers already have transparent backgrounds. Sources are also listed in CREDITS.md.
"""
import io
import os
import subprocess

from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "assets", "red")
T = "https://media.tenor.com/"
# name: (url, cell size, max frames)
SPRITES = {
    "stomp": ("W5ppfXKF4msAAAAl/ore-tsushima.webp", 256, 12),
    "nyan": ("z32Db6mvztoAAAAl/nyan-cat.webp", 192, 12),
    "scuba": ("GQAsycjoZG8AAAAl/scuba-scuba-cat.webp", 160, 24),
    "meme0": ("CtOA3KjpwowAAAAl/cat-vomit-cat-disgust.webp", 128, 1),
    "meme1": ("9MlInP80F58AAAAl/cat-tongue-shake-cat-meme.webp", 128, 1),
    "meme2": ("vnkvXD3l-vgAAAAl/happy-cat.webp", 128, 1),
    "meme3": ("3b88NzIqifUAAAAl/cat-cool-cat-sungl.webp", 128, 1),
    "meme4": ("KCKDTPigCugAAAAl/cat-heart-cat-love.webp", 128, 1),
    "meme5": ("QIL_2SBkkQ4AAAAl/cat-bleh-meme-cat-blehh.webp", 128, 1),
    "meme6": ("bPAj0VPUsNoAAAAl/cat-thumbs-up.webp", 128, 1),
    "meme7": ("5wirO0wUoFEAAAAl/cute-sphynx-cat-yawning---mouth-closed-to-wide-open-yawn-eyes-closed.webp", 128, 1),
    "meme8": ("rsB1gU-erYUAAAAl/cat-cats.webp", 128, 1),
    "meme9": ("G5NyhSoiMPoAAAAl/cat-cat-meme.webp", 128, 1),
    "meme10": ("fG15dB5OWVMAAAAl/neko-cat-emoji.webp", 128, 1),
    "meme11": ("H291r5XVCUwAAAAl/cat-cat-meme.webp", 128, 1),
    "meme12": ("anoP5tMXdYgAAAAl/cat-cat-emoji.webp", 128, 1),
    "meme13": ("u4mpua8vD3IAAAAl/%C3%BCzg%C3%BCnkedikuzeyefe.webp", 128, 1),
    "meme14": ("E6BAeeW1KFwAAAAl/cat-meme-angry-cat.webp", 128, 1),
    "meme15": ("EGUX1i2lR6AAAAAl/grumpy-snackcat.webp", 128, 1),
}


def frames(url):
    data = subprocess.run(["curl", "-sfL", "-m", "30", url], capture_output=True, check=True).stdout
    im = Image.open(io.BytesIO(data))
    out = []
    for i in range(getattr(im, "n_frames", 1)):
        im.seek(i)
        out.append(im.convert("RGBA"))
    boxes = [b for b in (f.getchannel("A").point(lambda v: 255 if v > 30 else 0).getbbox() for f in out) if b]
    box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
    return [f.crop(box) for f in out]


def main():
    os.makedirs(os.path.join(OUT, "sprites"), exist_ok=True)
    for name, (url, cell, cap) in SPRITES.items():
        fr = frames(T + url)
        n = min(cap, len(fr))
        fr = [fr[i * len(fr) // n] for i in range(n)]
        k = min(cell / fr[0].width, cell / fr[0].height)
        strip = Image.new("RGBA", (cell * n, cell))
        for i, f in enumerate(fr):
            g = f.resize((max(1, round(f.width * k)), max(1, round(f.height * k))), Image.LANCZOS)
            strip.paste(g, (i * cell + (cell - g.width) // 2, cell - g.height))
        path = os.path.join(OUT, "sprites", f"{name}.png")
        strip.quantize(256, method=Image.FASTOCTREE).save(path)
        print(name, fr[0].size, n, os.path.getsize(path) // 1024, "KB")


if __name__ == "__main__":
    main()
