"""Render every song twice: src/assets/audio/bit/ (8-bit) and .../normal/ (real instruments).

    sudo apt-get install fluidsynth fluid-soundfont-gm ffmpeg
    pip install numpy scipy mido
    python3 scripts/audio/render_music.py [song ...]

Loops are cut from the middle of repeated playback, so reverb tails wrap around,
and a 30 ms cross-fade makes the file exactly periodic. PAD seconds of extra audio on both sides hide the
encoder's padding; the game loops between PAD and PAD + length.
"""
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np

from score import JINGLES, LOOPS
from synth import SR, adsr, chipnoise, decay, filt, fluid, hz, limit, loudness, pulse, rng, save_mp3, triangle

OUT = os.path.join(os.path.dirname(__file__), "../../src/assets/audio")
PAD = 0.25
GM = {"d_kick": 36, "d_snare": 38, "d_rim": 37, "d_hat": 42, "d_shaker": 70, "d_crash": 49, "d_clap": 39, "d_tom": 45, "d_bongo": 61, "d_ride": 51}

# role -> [(program, volume, pan, transpose)]; several entries layer instruments
REAL = {
    "menu": {"lead": [(11, 112, 64, 0), (45, 82, 54, 0)], "harm": [(71, 74, 84, 0)], "chords": [(4, 84, 46, 0)], "arp": [(46, 127, 88, 0)], "bass": [(32, 78, 64, 0)]},
    "battle_cat": {"lead": [(61, 92, 64, 0), (81, 58, 60, 0)], "harm": [(61, 90, 84, 0)], "chords": [(27, 78, 38, 0), (17, 52, 90, 0)], "arp": [(12, 74, 92, 0)], "bass": [(34, 90, 64, 0)]},
    "battle_kl": {"lead": [(73, 112, 64, 0), (68, 52, 56, 0)], "harm": [(21, 104, 88, 0)], "chords": [(24, 92, 40, 0), (21, 44, 86, 0)], "arp": [(12, 88, 90, 0), (114, 50, 34, 0)], "bass": [(33, 106, 64, 0)]},
    "boss": {"lead": [(61, 94, 64, 0), (48, 84, 58, 0)], "harm": [(56, 96, 84, 0)], "chords": [(30, 74, 34, 0), (29, 62, 94, 0)], "arp": [(48, 104, 88, 0)], "pad": [(52, 72, 64, 0)], "bass": [(34, 94, 64, 0), (43, 74, 64, 0)]},
    "cozy": {"lead": [(0, 100, 66, 0), (11, 48, 78, 0)], "harm": [(73, 50, 84, 0)], "arp": [(24, 86, 42, 0)], "pad": [(49, 56, 64, 0)], "bass": [(32, 62, 64, 0)]},
    "victory": {"lead": [(56, 112, 64, 0), (61, 90, 58, 0)], "chords": [(61, 78, 74, 0), (48, 70, 50, 0)], "bass": [(58, 100, 64, 0), (47, 100, 64, 0)]},
    "gameover": {"lead": [(71, 104, 64, 0)], "chords": [(48, 74, 56, 0), (0, 66, 74, 0)], "bass": [(32, 104, 64, 0)]},
}

DRUM_VOLUME = {"cozy": 74, "menu": 110, "battle_kl": 118}

# role -> (duty, volume, decay seconds, sustain, vibrato)
CHIP = {
    "lead": (0.25, 0.30, 0.18, 0.62, True),
    "harm": (0.5, 0.12, 0.15, 0.55, True),
    "arp": (0.125, 0.13, 0.07, 0.15, False),
    "chords": (0.5, 0.13, 0.12, 0.35, False),
    "pad": (0.125, 0.07, 0.4, 0.5, False),
}
CHIP_MELLOW = {"lead": (0.5, 0.24, 0.35, 0.4, True), "arp": (0.25, 0.10, 0.12, 0.2, False)}


def real(name, song, tail):
    spb = 60 / song.bpm
    layers, notes, programs, ch = {}, [], {}, 0
    for role, insts in REAL[name].items():
        for prog, vol, pan, tr in insts:
            programs[ch] = (prog, vol, pan)
            layers.setdefault(role, []).append((ch, tr))
            ch += 2 if ch == 8 else 1  # skip the drum channel
    programs[9] = (0, DRUM_VOLUME.get(name, 104), 64)
    reps = 3 if tail is None else 1
    for role, part in song.parts.items():
        for b, d, p, v in part:
            t0 = song.warp(b) * spb
            for r in range(reps):
                j = rng.normal(0, 0.004)
                hv = float(np.clip(v * rng.uniform(0.92, 1.04), 0.05, 1))
                t = t0 + r * song.seconds + j + 0.02
                if role.startswith("d_"):
                    gm = GM[role]
                    if role == "d_bongo":
                        gm = 60 if v < 0.5 else 61 if v < 0.9 else 64
                    notes.append((9, t, 0.15, gm, hv * (0.7 if role in ("d_hat", "d_shaker") else 0.85 if role == "d_crash" else 1)))
                else:
                    for c, tr in layers[role]:
                        notes.append((c, t, d * spb, p + tr, hv))
    total = song.seconds * reps + (tail or 0) + 1
    x = fluid(notes, total, programs, gain=0.35)
    x = filt(x, "highpass", 32)
    return cut(x[int(0.02 * SR):], song, tail)  # sampled notes speak ~20 ms late


def chip(name, song, tail):
    spb = 60 / song.bpm
    reps = 3 if tail is None else 1
    n = int((song.seconds * reps + (tail or 0) + 1) * SR)
    one = np.zeros(int((song.seconds + (tail or 0) + 1) * SR))
    table = {**CHIP, **(CHIP_MELLOW if name in ("cozy", "menu") else {})}

    def put(t, x):
        i = int(t * SR)
        x = x[: len(one) - i]
        one[i:i + len(x)] += x

    for role, part in song.parts.items():
        if role in ("chords", "pad"):
            # the chip has no chords: play the notes as one very fast arpeggio
            groups = {}
            for b, d, p, v in part:
                groups.setdefault((b, d), []).append((p, v))
            duty, vol, dec, sus, _ = table[role]
            for (b, d), ps in groups.items():
                m = int(d * spb * SR)
                seq = sorted(p for p, _ in ps)
                idx = (np.arange(m) / SR * 50).astype(int) % len(seq)
                f = hz(np.array(seq)[idx])
                put(song.warp(b) * spb, pulse(f, m, duty) * adsr(m, 0.002, dec, sus, 0.01) * vol * ps[0][1])
            continue
        for b, d, p, v in part:
            t = song.warp(b) * spb
            if role.startswith("d_"):
                k = role[2:]
                if k in ("kick", "tom"):
                    m = int(0.16 * SR)
                    x = np.arange(m) / SR
                    lo, hi = (45, 190) if k == "kick" else (80, 260)
                    y = triangle(lo + hi * np.exp(-x / 0.03), m) * decay(m, 0.06) * 0.55 + chipnoise(m, 3000) * decay(m, 0.008) * 0.12
                elif k in ("snare", "clap"):
                    m = int(0.16 * SR)
                    y = chipnoise(m, 9000) * decay(m, 0.045) * 0.24 + triangle(190, m) * decay(m, 0.03) * 0.2
                elif k == "crash":
                    m = int(0.9 * SR)
                    y = chipnoise(m, 13000) * decay(m, 0.25) * 0.13
                elif k == "bongo":
                    m = int(0.1 * SR)
                    y = triangle(330 if v > 0.5 else 240, m) * decay(m, 0.03) * 0.34
                elif k == "rim":
                    m = int(0.05 * SR)
                    y = chipnoise(m, 5000, short=True) * decay(m, 0.012) * 0.14
                else:
                    m = int(0.05 * SR)
                    y = chipnoise(m, 20000) * decay(m, 0.014) * 0.09
                put(t, y * v)
                continue
            m = int(d * spb * SR)
            x = np.arange(m) / SR
            if role == "bass":
                put(t, triangle(hz(p), m) * adsr(m, 0.002, 0.5, 0.7, 0.012) * 0.42 * v)
                continue
            duty, vol, dec, sus, vib = table[role]
            f = hz(p)
            if vib:
                f = f * 2 ** (np.where(x > 0.16, np.sin(2 * np.pi * 6 * x), 0) * 0.22 / 12)
            y = pulse(f, m, duty) * adsr(m, 0.002, dec, sus, 0.012) * vol * v
            put(t, y)
            if role == "lead" and d * spb > 0.15:
                put(t + 0.75 * spb, y * 0.22)  # one-tap echo, a classic NES trick
    full = np.zeros(n)
    for r in range(reps):
        i = int(round(r * song.seconds * SR))
        seg = one[: n - i]
        full[i:i + len(seg)] += seg
    full = filt(filt(full, "highpass", 40), "lowpass", 14000)
    return cut(full, song, tail)


def cut(x, song, tail):
    if tail is not None:
        return x
    L = song.seconds
    n, a, f = int(round(L * SR)), int(round(L * SR)), int(0.03 * SR)
    y = x[a:a + n].copy()
    k = np.linspace(0, 1, f)
    k = k[:, None] if y.ndim == 2 else k
    y[-f:] = y[-f:] * np.sqrt(1 - k) + x[a - f:a] * np.sqrt(k)  # end exactly where the start begins
    return np.take(y, np.arange(-int(PAD * SR), n + int(PAD * SR)), axis=0, mode="wrap")


def master(x, target):
    for _ in range(2):
        x = limit(x * 10 ** ((target - loudness(x)) / 20))
    return x


def render(job):
    name, song, loop = job
    tail = None if loop else 1.2
    target = -19 if name == "cozy" else -16
    a = master(real(name, song, tail), target)
    b = master(chip(name, song, tail), target - 1.5)  # square waves sound louder than they measure
    save_mp3(f"{OUT}/normal/music/{name}.mp3", a, 112)
    save_mp3(f"{OUT}/bit/music/{name}.mp3", b, 64)
    print(f"{name:11s} {song.seconds:6.2f}s  real {loudness(a):.1f} LUFS peak {np.abs(a).max():.2f}   chip {loudness(b):.1f} LUFS peak {np.abs(b).max():.2f}")


def main():
    want = sys.argv[1:]
    jobs = []
    meta_path = os.path.join(OUT, "tracks.json")
    meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {}
    for name, make in {**LOOPS, **JINGLES}.items():
        song = make()
        loop = name in LOOPS
        meta[name] = {"start": PAD if loop else 0, "length": round(song.seconds, 6), "loop": loop}
        if not want or name in want:
            jobs.append((name, song, loop))
    with ProcessPoolExecutor(3) as pool:
        list(pool.map(render, jobs))
    json.dump(meta, open(meta_path, "w"), indent=2)


if __name__ == "__main__":
    main()
