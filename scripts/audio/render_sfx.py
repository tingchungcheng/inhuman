"""Render every sound effect twice: bit/sfx/ (8-bit) and normal/sfx/ (natural).

    python3 scripts/audio/render_sfx.py [name ...]

To use your own recording, replace the mp3 with the same name; the game skips
any silence at its start.
"""
import os
import sys

import numpy as np

from synth import SR, adsr, chipnoise, decay, filt, fluid, hz, limit, pulse, rng, save_mp3, triangle

OUT = os.path.join(os.path.dirname(__file__), "../../src/assets/audio")
N = lambda s: int(s * SR)
T = lambda s: np.arange(N(s)) / SR


def mix(*layers):
    """layers: (start seconds, signal)"""
    out = np.zeros(max(N(t) + len(x) for t, x in layers))
    for t, x in layers:
        out[N(t):N(t) + len(x)] += x
    return out


def glide(a, b, s, curve=1.0):
    return a * (b / a) ** ((T(s) / s) ** curve)


# ------------------------------------------------------------------ 8-bit

def seq(names, step, duty=0.5, last=None, vol=0.5):
    """Square-wave note run."""
    out = []
    for i, p in enumerate(names):
        d = last if last and i == len(names) - 1 else step
        out.append((i * step, pulse(hz(p), N(d), duty) * adsr(N(d), 0.002, d * 0.5, 0.35, 0.01) * vol))
    return mix(*out)


def sweep(a, b, s, duty=0.5, t=None, curve=1.0):
    return pulse(glide(a, b, s, curve), N(s), duty) * decay(N(s), t or s * 0.5) * 0.5


def boom(s, r0, r1, t):
    return chipnoise(N(s), glide(r0, r1, s)) * decay(N(s), t) * 0.6


def bit_meow():
    s = 0.42
    f = np.interp(T(s), [0, 0.12, 0.25, s], [520, 880, 800, 430])
    duty = np.interp(T(s), [0, 0.12, s], [0.12, 0.5, 0.2])
    return pulse(f, N(s), np.repeat(duty, 4)) * adsr(N(s), 0.02, 0.4, 0.5, 0.1) * 0.4


# The Cat God's entrance (game/descent.ts): a bell, Bb and C while it falls, a breath of
# silence, then D major when it lands at 2.8 s and a short fanfare. Same notes in both styles.
FALL, LAND = 0.8, 2.8
GOD_CHORDS = [(0.0, 0.75, (50, 57, 62), 0.45), (FALL, 0.98, (46, 53, 58, 62, 65), 0.8), (FALL + 1, 0.86, (48, 55, 60, 64, 67), 0.95),
              (LAND, 0.95, (50, 57, 62, 66, 69), 1), (LAND + 1, 0.48, (55, 59, 62, 67, 71), 0.9), (LAND + 1.5, 1.05, (50, 57, 62, 66, 69), 1)]
GOD_TUNE = [(LAND, 0.4, 74), (LAND + 0.5, 0.14, 69), (LAND + 0.667, 0.14, 69), (LAND + 0.833, 0.14, 74), (LAND + 1, 0.45, 79), (LAND + 1.5, 1.05, 81)]
GOD_DRUMS = [FALL, FALL + 0.5, FALL + 0.75, FALL + 1, FALL + 1.25, FALL + 1.5, FALL + 1.625, FALL + 1.75, LAND, LAND + 0.5, LAND + 0.833, LAND + 1, LAND + 1.5]


def god_run():
    """Sixteenths climbing through the two chords of the fall."""
    ps = [58, 62, 65, 70, 74, 77, 82, 86, 60, 64, 67, 72, 76, 79, 84]
    return [(FALL + i * 0.125, p) for i, p in enumerate(ps)]


def bit_descend():
    out = [(0, seq([86, 98], 0.05, 0.25, last=0.6, vol=0.35))]
    for t, d, ps, v in GOD_CHORDS:
        # chords as fast arpeggios, the way a two-voice chip does it
        n = N(d)
        f = hz(np.array(ps)[(np.arange(n) / SR / 0.025).astype(int) % len(ps)])
        out.append((t, pulse(f, n, 0.25) * adsr(n, 0.004, d, 0.6, 0.05) * 0.24 * v))
        out.append((t, triangle(hz(ps[0] - 12), n) * adsr(n, 0.002, d, 0.8, 0.03) * 0.5 * v))
    out += [(t, seq([p + 12], 0.12, 0.125, vol=0.12 + 0.012 * i)) for i, (t, p) in enumerate(god_run())]
    for t, d, p in GOD_TUNE:
        vib = 1 + 0.006 * np.sin(2 * np.pi * 6 * T(d)) * (T(d) > 0.15)
        for q, v in ((p, 0.34), (p - 5 if p != 79 else p - 8, 0.16)):
            out.append((t, pulse(hz(q) * vib, N(d), 0.5) * adsr(N(d), 0.003, 0.5, 0.7, 0.05) * v))
    out += [(t, boom(0.2, 5000, 1200, 0.05) * (0.8 if t < LAND else 1)) for t in GOD_DRUMS]
    out += [(FALL + 1 + i * 0.0625, boom(0.05, 14000, 9000, 0.02) * (0.1 + i * 0.04)) for i in range(14)]
    out.append((FALL + 0.3, triangle(glide(2400, 380, 1.55), N(1.55)) * np.linspace(0.05, 0.3, N(1.55))))
    out += [(LAND, boom(1.1, 7000, 500, 0.35) * 1.5), (LAND, triangle(glide(220, 38, 0.6), N(0.6)) * decay(N(0.6), 0.3))]
    return mix(*out)


def descend():
    choir, brass, strings, kettle, bells, tuba = range(6)
    notes = [(bells, 0, 2, 62, 0.9), (bells, 0, 2, 74, 0.6), (bells, LAND, 2.5, 62, 1), (bells, LAND, 2.5, 74, 0.8)]
    notes += [(kettle, i * 0.08, 0.1, 38, 0.2 + i * 0.03) for i in range(10)]
    for t, d, ps, v in GOD_CHORDS:
        notes += [(choir, t, d, p + 12 if p < 60 else p, v) for p in ps]
        notes += [(strings, t, d, p, v * 0.9) for p in ps]
        notes += [(tuba, t, d, ps[0] - 12, v)]
        if t > 0:
            notes += [(brass, t, d * 0.95, p, v * (0.75 if t < LAND else 1)) for p in ps[1:]]
    notes += [(strings, t, 0.12, p + 12, 0.55 + 0.03 * i) for i, (t, p) in enumerate(god_run())]
    for t, d, p in GOD_TUNE:
        notes += [(6, t, d, p, 1), (6, t, d, p - 12, 0.9), (choir, t, d, p, 0.9)]
    for t in GOD_DRUMS:
        notes += [(kettle, t, 0.4, 38 if t >= LAND or t < FALL + 1 else 36, 1), (9, t, 0.3, 41, 0.9), (9, t, 0.3, 36, 0.9)]
    notes += [(9, FALL + 1 + i * 0.0625, 0.06, 38, 0.2 + i * 0.045) for i in range(14)]
    notes += [(9, t, 2, 49, 1) for t in (LAND, LAND + 1.5)] + [(9, LAND, 2, 57, 1)]
    x = fluid(notes, 5.9, {choir: (52, 110, 64), brass: (61, 104, 74), strings: (48, 92, 50), kettle: (47, 120, 64), bells: (14, 96, 64), tuba: (58, 100, 64), 6: (56, 104, 60), 9: (0, 110, 64)}, gain=0.6).mean(1)
    # everything holds its breath just before it lands
    x *= np.interp(np.arange(len(x)) / SR, [0, LAND - 0.13, LAND - 0.06, LAND - 0.005, LAND + 0.002], [1, 1, 0.08, 0.08, 1])
    x /= np.abs(x).max()
    return mix((0, x), (FALL, whoosh(1.9, 200, 5000, 0.93) * 0.55), (LAND, thump(110, 30, 1.2, 0.4) * 0.8), (LAND, rumble(1.6, 0.4, 3000, 250) * 0.5))


def bit_nuke():
    s = 2.6
    chord = [(i * 0.03, pulse(hz(p), N(s - 0.2), 0.25) * decay(N(s - 0.2), 0.7) * 0.13) for i, p in enumerate((50, 57, 62, 66, 69, 74))]
    return mix((0, boom(s, 9000, 250, 0.75) * 1.5), (0, triangle(glide(170, 26, 1.6), N(1.6)) * decay(N(1.6), 0.7)), (0.28, boom(1.5, 3000, 200, 0.5)), *chord)


def nuke():
    swell = inst(52, [(0, 2.2, p, 1) for p in (50, 57, 62, 66, 69, 74)], 3.4, 0.4)
    return mix((0, burst(0.15, 0.03, 900, 9000) * 1.2), (0, thump(130, 24, 2.4, 0.8) * 1.3), (0, rumble(3.4, 1.0, 5000, 160) * 1.9), (0.3, rumble(2.6, 0.7, 1500, 120) * 1.2), (0.05, swell), (0, inst(61, [(0, 1.4, p, 1) for p in (38, 50, 57, 62, 66)], 2.4, 0.35)))


BIT = {
    "descend": bit_descend,
    "nuke": bit_nuke,
    "hover": lambda: seq([88], 0.035, 0.25, vol=0.3),
    "click": lambda: seq([76, 83], 0.045, vol=0.45),
    "open": lambda: seq([67, 72, 79], 0.045, 0.25),
    "back": lambda: seq([79, 72, 67], 0.045, 0.25),
    "start": lambda: seq([72, 76, 79, 84], 0.07, 0.25, last=0.22),
    "coins": lambda: seq([83, 88] * 4, 0.05, last=0.2, vol=0.4),
    "blip": lambda: seq([81], 0.03, 0.25, vol=0.35),
    "shoot": lambda: sweep(1500, 420, 0.09, 0.25),
    "launch": lambda: mix((0, sweep(240, 900, 0.18, 0.5)), (0, boom(0.12, 4000, 9000, 0.05) * 0.4)),
    "swing": lambda: boom(0.14, 3000, 14000, 0.05) * 0.8,
    "beam": lambda: pulse(glide(1800, 300, 0.35) * (1 + 0.25 * np.sign(np.sin(2 * np.pi * 45 * T(0.35)))), N(0.35), 0.125) * decay(N(0.35), 0.16) * 0.5,
    "nova": lambda: mix((0, triangle(glide(90, 420, 0.3), N(0.3)) * decay(N(0.3), 0.2)), (0, boom(0.3, 2500, 9000, 0.1) * 0.5)),
    "strike": lambda: mix((0, sweep(1200, 90, 0.12, 0.5)), (0.09, boom(0.16, 7000, 1500, 0.05))),
    "hiss": lambda: chipnoise(N(0.32), 22000) * adsr(N(0.32), 0.03, 0.2, 0.4, 0.15) * 0.4,
    "plop": lambda: triangle(glide(500, 110, 0.13), N(0.13)) * decay(N(0.13), 0.06) * 0.8,
    "zoom": lambda: mix((0, sweep(200, 1300, 0.3, 0.125, 0.25)), (0, boom(0.35, 3000, 16000, 0.18) * 0.4)),
    "explode": lambda: mix((0, boom(0.42, 6500, 700, 0.14)), (0, triangle(glide(170, 40, 0.25), N(0.25)) * decay(N(0.25), 0.1) * 0.7)),
    "hit": lambda: mix((0, boom(0.05, 8000, 3000, 0.016)), (0, sweep(420, 180, 0.05, 0.5, 0.02) * 0.6)),
    "crit": lambda: mix((0, boom(0.12, 12000, 3000, 0.035)), (0, sweep(1400, 300, 0.12, 0.25, 0.06))),
    "kill": lambda: mix((0, sweep(700, 110, 0.13, 0.5, 0.07)), (0, boom(0.1, 5000, 1800, 0.04) * 0.6)),
    "gem": lambda: seq([88, 95], 0.03, 0.25, last=0.06, vol=0.35),
    "dash": lambda: mix((0, sweep(300, 1000, 0.12, 0.125) * 0.7), (0, boom(0.16, 6000, 16000, 0.07) * 0.7)),
    "hurt": lambda: mix((0, sweep(380, 90, 0.24, 0.5, 0.14)), (0, boom(0.15, 4000, 1200, 0.06))),
    "heal": lambda: seq([72, 76, 79, 84, 88], 0.05, 0.25, last=0.18, vol=0.4),
    "magnet": lambda: pulse(glide(300, 1500, 0.45) * (1 + 0.06 * np.sin(2 * np.pi * 22 * T(0.45))), N(0.45), 0.25) * adsr(N(0.45), 0.01, 0.5, 0.6, 0.1) * 0.4,
    "chest": lambda: seq([67, 71, 74, 79, 83, 86, 91], 0.065, 0.25, last=0.35),
    "levelup": lambda: seq([72, 79, 76, 84, 79, 88], 0.06, last=0.3),
    "pick": lambda: seq([79, 84, 91], 0.05, last=0.16),
    "event": lambda: mix((0, bit_meow()), (0.34, seq([76, 83], 0.07, 0.25, last=0.18, vol=0.35))),
    "mission": lambda: seq([74, 74, 81], 0.09, 0.25, last=0.25),
    "success": lambda: seq([72, 76, 79, 76, 79, 84], 0.07, last=0.35),
    "fail": lambda: seq([67, 66, 65, 60], 0.12, last=0.35),
    "elite": lambda: seq([57, 63, 57, 63, 57, 63], 0.09, 0.5, last=0.2, vol=0.5),
    "warning": lambda: mix(*[(i * 0.36, pulse(glide(300, 620, 0.3), N(0.3), 0.5) * adsr(N(0.3), 0.01, 1, 0.9, 0.03) * 0.45) for i in range(3)]),
    "rankup": lambda: seq([76, 83, 88], 0.045, 0.25, last=0.2),
    "rankdown": lambda: seq([76, 70], 0.08, 0.5, last=0.14, vol=0.4),
    "mythic": lambda: mix((0, seq([48, 60, 72, 84, 96], 0.05, 0.25, last=0.5)), (0.2, boom(0.8, 9000, 900, 0.28)), (0.2, triangle(glide(200, 35, 0.5), N(0.5)) * decay(N(0.5), 0.25) * 0.8)),
    "timestop": lambda: mix((0, pulse(glide(1600, 60, 0.9, 0.6), N(0.9), 0.25) * decay(N(0.9), 0.6) * 0.45), *[(0.7 + i * 0.22, seq([96 if i % 2 else 91], 0.03, 0.5, vol=0.5)) for i in range(4)]),
    "danger": lambda: mix((0, triangle(75, N(0.1)) * decay(N(0.1), 0.05)), (0.16, triangle(65, N(0.12)) * decay(N(0.12), 0.06) * 0.8)),
    "meow": bit_meow,
}

# ----------------------------------------------------------------- natural

noise = lambda s: rng.normal(0, 0.35, N(s))


def whoosh(s, lo, hi, peak=0.45, q=1.6):
    """Band-passed air noise whose centre moves from lo to hi."""
    x = noise(s)
    k = T(s) / s
    out = np.zeros(N(s))
    centres = np.geomspace(lo, hi, 7)
    pos = k * 6
    for i, c in enumerate(centres):
        out += filt(x, "bandpass", [c / q, min(c * q, 20000)]) * np.clip(1 - np.abs(pos - i), 0, 1)
    return out * np.exp(-(((k - peak) / 0.24) ** 2))


def thump(f0, f1, s, t):
    f = f1 + (f0 - f1) * np.exp(-T(s) / 0.025)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * decay(N(s), t, 0.001)


def burst(s, t, lo, hi):
    return filt(noise(s), "bandpass", [lo, hi]) * decay(N(s), t, 0.0008)


def rumble(s, t, start, end):
    """Noise that gets duller as it fades, for explosions."""
    x = noise(s)
    k = np.clip(T(s) / s, 0, 1)
    return (filt(x, "lowpass", start) * (1 - k) ** 2 + filt(x, "lowpass", end) * 2.2 * (1 - (1 - k) ** 2)) * decay(N(s), t, 0.001)


def inst(prog, notes, s, vol=1.0, reverb=True):
    """notes: [(start, length, pitch, vel)] played by a real instrument (GM program, or 'drums')."""
    ch = 9 if prog == "drums" else 0
    x = fluid([(ch, *n) for n in notes], s, {ch: (0 if prog == "drums" else prog, 120, 64)}, gain=1.0, reverb=reverb).mean(1)
    return x / max(1e-6, np.abs(x).max()) * vol


def run(prog, ps, step, s, vol=1.0, vel=0.85, hold=0.3):
    return inst(prog, [(i * step, hold, p, vel) for i, p in enumerate(ps)], s, vol)


def meow(s=0.62, base=1.0):
    """Source-filter cat voice: glottal pulse through vowel formants gliding m-ee-a-ow."""
    t = T(s)
    u = t / s
    f0 = np.interp(u, [0, 0.18, 0.45, 1], [430, 640, 610, 380]) * base * (1 + 0.012 * np.sin(2 * np.pi * 7 * t))
    ph = np.cumsum(f0) / SR
    src = sum(np.sin(2 * np.pi * h * ph) / h ** 1.1 * (h * f0 < 12000) for h in range(1, 20)) + filt(noise(s), "highpass", 2500) * 0.15
    vowels = [(320, 2300, 3300), (480, 2500, 3500), (1000, 1700, 3200), (800, 1300, 2900), (450, 900, 2700)]
    at = [0, 0.18, 0.45, 0.72, 1]
    out = np.zeros(N(s))
    for i, v in enumerate(vowels):
        w = np.interp(u, at, [1.0 if j == i else 0.0 for j in range(5)])
        out += sum(filt(src, "bandpass", [f * 0.86 * base, f * 1.16 * base], 1) * g for f, g in zip(v, (1, 0.7, 0.35))) * w
    env = np.interp(u, [0, 0.1, 0.3, 0.6, 1], [0, 0.6, 1, 0.75, 0])
    return out * env


NORMAL = {
    "descend": lambda: descend(),
    "nuke": lambda: nuke(),
    "hover": lambda: inst(115, [(0, 0.05, 84, 0.5)], 0.12, 1, False),
    "click": lambda: mix((0, inst(115, [(0, 0.05, 76, 0.9)], 0.16, 1, False)), (0.035, inst(12, [(0, 0.1, 84, 0.7)], 0.3, 0.6, False))),
    "open": lambda: mix((0, whoosh(0.25, 500, 3500) * 1.2), (0.03, run(11, [72, 79], 0.06, 0.6, 0.7))),
    "back": lambda: mix((0, whoosh(0.22, 3000, 500) * 1.2), (0.02, run(11, [79, 72], 0.06, 0.6, 0.7))),
    "start": lambda: mix((0, run(9, [72, 76, 79, 84], 0.07, 1.1, 0.9)), (0, run(46, [60, 64, 67, 72], 0.07, 1.1, 0.7))),
    "coins": lambda: mix(*[(i * 0.055 + rng.uniform(0, 0.015), inst(9, [(0, 0.1, p, 0.8)], 0.35, 0.6, False)) for i, p in enumerate([96, 101, 98, 103, 96, 101, 105])]),
    "blip": lambda: inst(12, [(0, 0.05, 79, 0.6)], 0.12, 1, False),
    "shoot": lambda: mix((0, whoosh(0.13, 2500, 900, 0.25) * 1.6), (0, thump(420, 180, 0.07, 0.02) * 0.4)),
    "launch": lambda: mix((0, thump(200, 90, 0.18, 0.06)), (0, whoosh(0.32, 500, 2200, 0.3) * 1.8)),
    "swing": lambda: whoosh(0.22, 700, 3200, 0.5) * 2,
    "beam": lambda: mix((0, filt(np.sign(np.sin(2 * np.pi * np.cumsum(glide(900, 180, 0.45)) / SR)), "bandpass", [300, 3500]) * decay(N(0.45), 0.18, 0.01) * 0.5), (0, whoosh(0.4, 4500, 900, 0.2) * 1.2), (0, thump(160, 60, 0.3, 0.1) * 0.6)),
    "nova": lambda: mix((0, thump(130, 48, 0.5, 0.16)), (0, whoosh(0.45, 300, 2600, 0.3) * 1.8)),
    "strike": lambda: mix((0, whoosh(0.16, 3000, 800, 0.7) * 1.4), (0.1, thump(190, 60, 0.25, 0.07)), (0.1, burst(0.15, 0.03, 500, 5000) * 1.4)),
    "hiss": lambda: filt(noise(0.45), "bandpass", [3500, 11000]) * adsr(N(0.45), 0.05, 0.3, 0.4, 0.25),
    "plop": lambda: mix((0, np.sin(2 * np.pi * np.cumsum(np.interp(T(0.14), [0, 0.04, 0.14], [260, 150, 520])) / SR) * decay(N(0.14), 0.05)), (0, burst(0.1, 0.02, 300, 1800) * 0.7)),
    "zoom": lambda: mix((0, whoosh(0.6, 350, 2800, 0.5) * 2.2), (0.05, thump(110, 70, 0.4, 0.2) * 0.4)),
    "explode": lambda: mix((0, rumble(0.85, 0.22, 4500, 500) * 1.6), (0, thump(140, 36, 0.6, 0.18)), (0, burst(0.08, 0.012, 1500, 9000))),
    "hit": lambda: mix((0, thump(260, 110, 0.09, 0.022)), (0, burst(0.07, 0.013, 700, 4500) * 1.5)),
    "crit": lambda: mix((0, thump(230, 70, 0.2, 0.05)), (0, burst(0.12, 0.03, 1200, 8000) * 1.8), (0, inst("drums", [(0, 0.1, 56, 0.6)], 0.25, 0.25, False))),
    "kill": lambda: mix((0, thump(320, 70, 0.18, 0.05)), (0, burst(0.12, 0.03, 300, 2500) * 1.4), (0.01, whoosh(0.2, 1500, 500, 0.3) * 0.7)),
    "gem": lambda: inst(9, [(0, 0.08, 96, 0.7), (0.035, 0.08, 103, 0.7)], 0.3, 1, False),
    "dash": lambda: mix((0, whoosh(0.3, 500, 3800, 0.3) * 2.2), (0, thump(150, 70, 0.15, 0.04) * 0.6)),
    "hurt": lambda: mix((0, thump(170, 55, 0.3, 0.08)), (0, burst(0.12, 0.03, 300, 2400) * 1.6), (0.02, meow(0.3, 1.15) * 0.25)),
    "heal": lambda: run(46, [72, 76, 79, 84, 88], 0.05, 1.2),
    "magnet": lambda: mix((0, whoosh(0.7, 300, 4500, 0.7) * 1.4), (0, run(98, [72, 79, 84, 91], 0.1, 1.1, 0.7))),
    "chest": lambda: mix((0, inst("drums", [(0, 0.1, 76, 0.7), (0.08, 0.1, 77, 0.7)], 0.3, 0.5, False)), (0.12, run(9, [79, 83, 86, 91, 95], 0.06, 1.4, 0.9)), (0.12, run(46, [67, 71, 74, 79, 83], 0.06, 1.4, 0.7))),
    "levelup": lambda: mix((0, inst(61, [(0, 0.12, 72, 0.9), (0.13, 0.5, 79, 1), (0.13, 0.5, 76, 0.9), (0.13, 0.5, 84, 0.9)], 1.2, 0.8)), (0.13, run(9, [84, 88, 91, 96], 0.05, 1.1, 0.6)), (0.1, inst("drums", [(0, 0.5, 49, 0.5)], 1.1, 0.25))),
    "pick": lambda: run(11, [79, 84, 91], 0.05, 0.8),
    "event": lambda: mix((0, meow() * 0.9), (0.5, run(11, [76, 83], 0.09, 0.8, 0.5))),
    "mission": lambda: inst(56, [(0, 0.08, 74, 0.8), (0.1, 0.08, 74, 0.8), (0.2, 0.4, 81, 0.95)], 0.95),
    "success": lambda: mix((0, inst(61, [(0, 0.1, 72, 0.9), (0.12, 0.1, 76, 0.9), (0.24, 0.55, 79, 1), (0.24, 0.55, 84, 1)], 1.3, 0.8)), (0.24, run(9, [84, 88, 91, 96], 0.05, 1.0, 0.5))),
    "fail": lambda: inst(57, [(0, 0.2, 63, 0.8), (0.22, 0.2, 62, 0.8), (0.44, 0.2, 61, 0.8), (0.66, 0.6, 60, 0.85)], 1.6),
    "elite": lambda: mix((0, inst(61, [(0, 0.5, 45, 1), (0, 0.5, 51, 1), (0, 0.5, 57, 0.9)], 1.1)), (0, inst(47, [(0, 0.3, 41, 1), (0.12, 0.3, 41, 1)], 1.1, 0.8))),
    "warning": lambda: mix(*[(i * 0.5, mix((0, inst(61, [(0, 0.36, 50, 1), (0, 0.36, 56, 1), (0, 0.36, 62, 0.9)], 0.8, 0.8)), (0, inst(47, [(0, 0.4, 38, 1)], 0.8, 0.9)))) for i in range(3)]),
    "rankup": lambda: mix((0, inst(61, [(0, 0.22, 76, 0.95), (0, 0.22, 83, 0.95), (0, 0.22, 88, 0.8)], 0.6, 0.8)), (0, whoosh(0.25, 800, 5000, 0.3)), (0, thump(140, 60, 0.2, 0.06) * 0.6)),
    "rankdown": lambda: inst(58, [(0, 0.12, 52, 0.8), (0.13, 0.25, 46, 0.8)], 0.6),
    "mythic": lambda: mix((0, whoosh(0.5, 200, 6000, 0.85) * 1.6), (0.4, inst(55, [(0, 0.5, 60, 1)], 1.6, 0.9)), (0.4, rumble(1.6, 0.5, 3500, 300) * 1.5), (0.4, thump(120, 30, 1.2, 0.4)), (0.4, inst(52, [(0, 0.9, p, 1) for p in (50, 57, 62, 69)], 1.8, 0.5))),
    "timestop": lambda: mix((0, whoosh(0.9, 5000, 150, 0.3) * 2), (0, inst(14, [(0, 1.5, 55, 1)], 2.0, 0.5)), (0.1, thump(100, 32, 1.0, 0.35)), *[(0.8 + i * 0.28, inst("drums", [(0, 0.05, 76 if i % 2 else 77, 0.9)], 0.15, 0.5, False)) for i in range(4)]),
    "danger": lambda: mix((0, thump(75, 48, 0.18, 0.06)), (0.2, thump(68, 42, 0.2, 0.07) * 0.8)),
    "meow": meow,
}


def finish(x, peak):
    """Trim silence, fade the ends, normalise."""
    x = filt(x, "highpass", 30)
    x = x / np.abs(x).max()
    on = np.flatnonzero(np.abs(x) > 0.004)
    x = x[max(0, on[0] - 20): on[-1] + 1].copy()
    k = min(len(x) // 4, N(0.02))
    x[-k:] *= np.linspace(1, 0, k)
    # even out how loud effects feel: aim for one RMS in the loudest 50 ms
    w = N(0.05)
    rms = np.sqrt(np.convolve(x ** 2, np.ones(w) / w, "same").max())
    return limit(x * min(peak / rms, 3.5), 0.9)


def main():
    assert BIT.keys() == NORMAL.keys(), BIT.keys() ^ NORMAL.keys()
    for name in sys.argv[1:] or BIT:
        for style, table, level in (("bit", BIT, 0.2), ("normal", NORMAL, 0.26)):
            y = finish(table[name](), level)
            save_mp3(f"{OUT}/{style}/sfx/{name}.mp3", np.concatenate([y, np.zeros(N(0.03))]), 112 if name in ("descend", "nuke") else 64)
            print(f"{style:6s} {name:10s} {len(y) / SR:.2f}s peak {np.abs(y).max():.2f}", end="  " if style == "bit" else "\n")


if __name__ == "__main__":
    main()
