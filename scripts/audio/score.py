"""The game's songs, written once as notes. Both renderers (8-bit and real
instruments) read the same score, so the two versions of a song have the same
length and tempo and the game can cross-fade between them mid-song.

A melody bar is a string of `note:beats` tokens, `-` is a rest. All music here
is original to this project.
"""
import re

PC = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def pitch(name):
    m = re.fullmatch(r"([A-G])([#b]?)(\d)", name)
    return PC[m[1]] + {"#": 1, "b": -1, "": 0}[m[2]] + 12 * (int(m[3]) + 1)


QUAL = {"": (0, 4, 7), "m": (0, 3, 7), "7": (0, 4, 7, 10), "m7": (0, 3, 7, 10), "M7": (0, 4, 7, 11), "5": (0, 7, 12)}


def chord(sym):
    """'Am7' -> (root pitch class, intervals)"""
    m = re.fullmatch(r"([A-G])([#b]?)(.*)", sym)
    return (PC[m[1]] + {"#": 1, "b": -1, "": 0}[m[2]]) % 12, QUAL[m[3]]


def tones(sym, low):
    """Chord tones as pitches, closed voicing starting at or above `low`."""
    root, iv = chord(sym)
    return sorted(low + (root + i - low) % 12 for i in iv)


class Song:
    def __init__(self, bpm, swing=0.0):
        self.bpm, self.swing, self.bars = bpm, swing, 0
        self.parts = {}  # role -> [(beat, length, pitch, velocity 0..1)]

    def add(self, role, beat, length, p, vel=0.8):
        self.parts.setdefault(role, []).append((beat, length, p, vel))

    @property
    def seconds(self):
        return self.bars * 4 * 60 / self.bpm

    def warp(self, beat):
        """Delay the off-beat eighths for swing."""
        whole, frac = divmod(beat, 1)
        s = self.swing
        return whole + (frac * (1 + s) if frac <= 0.5 else 0.5 * (1 + s) + (frac - 0.5) * (1 - s))

    def melody(self, role, bar, bars, vel=0.85, shift=0):
        for i, text in enumerate(bars):
            t = 0.0
            for tok in text.split():
                n, d = tok.split(":")
                if n != "-":
                    self.add(role, (bar + i) * 4 + t, float(d) * 0.94, pitch(n) + shift, vel * (1.0 if t % 1 == 0 else 0.9))
                t += float(d)
            assert abs(t - 4) < 1e-6, (role, bar + i, text, t)

    def harmony(self, role, bar, bars, chords, vel=0.55):
        """Second voice: the chord tone below each melody note."""
        for i, text in enumerate(bars):
            t = 0.0
            tn = [p for o in (36, 48, 60, 72, 84) for p in tones(chords[i], o)]
            for tok in text.split():
                n, d = tok.split(":")
                if n != "-":
                    below = [p for p in tn if p <= pitch(n) - 3]
                    self.add(role, (bar + i) * 4 + t, float(d) * 0.9, max(below), vel)
                t += float(d)

    def bass(self, bar, chords, pat, low=33, vel=0.85):
        """pat: 'step:len:interval ...' with interval r(oot) f(ifth) o(ctave) t(hird) n(ext root approach)."""
        for i, c in enumerate(chords):
            root, iv = chord(c)
            r = low + (root - low) % 12
            nr = chord(chords[(i + 1) % len(chords)])[0]
            nx = r + ((nr - r + 6) % 12) - 6
            for tok in pat.split():
                s, d, k = tok.split(":")
                p = {"r": r, "f": r + iv[2] if len(iv) > 2 else r + 7, "o": r + 12, "t": r + iv[1], "n": nx - 1}[k]
                self.add("bass", (bar + i) * 4 + float(s), float(d), p, vel)

    def comp(self, role, bar, chords, hits, low=57, vel=0.55):
        for i, c in enumerate(chords):
            for tok in hits.split():
                s, d = tok.split(":")
                for p in tones(c, low):
                    self.add(role, (bar + i) * 4 + float(s), float(d), p, vel)

    def arp(self, role, bar, chords, order, step=0.5, low=60, vel=0.5):
        for i, c in enumerate(chords):
            tn = tones(c, low)
            tn = tn[:3] + [tn[0] + 12, tn[1] + 12, tn[2] + 12]
            n = int(4 / step)
            for k in range(n):
                o = order[k % len(order)]
                if o != ".":
                    self.add(role, (bar + i) * 4 + k * step, step * 0.9, tn[int(o)], vel * (1.1 if k % 4 == 0 else 0.9))

    def drums(self, bar, bars, **grid):
        """grid: kick='x...x...' sixteenth steps; X = accent, x = normal, o = ghost."""
        for b in range(bars):
            for role, g in grid.items():
                g = g.replace(" ", "")
                for k, ch in enumerate(g):
                    if ch != ".":
                        self.add("d_" + role, (bar + b) * 4 + k * 4 / len(g), 0.2, 0, {"X": 1, "x": 0.75, "o": 0.4}[ch])


def menu():
    s = Song(112, swing=0.22)
    A = ["FM7", "Dm7", "Gm7", "C7", "FM7", "Dm7", "BbM7", "C7"]
    B = ["Bb", "C7", "Am7", "Dm7", "Gm7", "C7", "FM7", "F7"]
    ma = ["C5:.5 F5:.5 A5:.5 G5:1 F5:.5 D5:.5 -:.5", "F5:.5 D5:.5 C5:.5 D5:1.5 -:1",
          "Bb4:.5 D5:.5 G5:.5 F5:1 D5:.5 Bb4:.5 D5:.5", "C5:1.5 E5:.5 G5:1 -:1",
          "C5:.5 F5:.5 A5:.5 C6:1 A5:.5 G5:.5 F5:.5", "A5:.5 F5:.5 D5:.5 F5:1.5 -:1",
          "D5:.5 F5:.5 Bb5:.5 A5:1 G5:.5 F5:.5 D5:.5", "E5:.5 G5:.5 E5:.5 C5:1.5 -:1"]
    mb = ["D5:1 F5:1 Bb5:1.5 A5:.5", "G5:1 E5:1 C5:2", "C5:1 E5:1 A5:1.5 G5:.5", "F5:1 D5:1 A4:2",
          "Bb4:.5 C5:.5 D5:.5 F5:.5 G5:1 F5:1", "E5:.5 F5:.5 G5:.5 Bb5:.5 A5:1 G5:1",
          "F5:1.5 C5:.5 A4:1 C5:1", "F5:.5 -:.5 Eb5:.5 -:.5 C5:1 -:1"]
    walk = "0:.9:r 1:.4:f 1.5:.4:o 2:.9:f 3:.4:t 3.5:.4:n"
    for bar, ch, mel in ((0, A, ma), (8, B, mb), (16, A, ma)):
        s.melody("lead", bar, mel)
        s.bass(bar, ch, walk, low=33)
        s.comp("chords", bar, ch, ".5:.3 1.5:.3 2.5:.6 3.5:.3", low=55)
    s.harmony("harm", 8, mb, B)
    s.harmony("harm", 16, ma, A)
    s.arp("arp", 16, A, "0.2.4.3.", low=72, vel=0.35)
    s.drums(0, 23, kick="x.....x.x.......", rim="....x.......x...", shaker="x.o.x.o.x.o.x.o.", ride="")
    s.drums(23, 1, kick="x.....x.x.......", snare="....x...o.x.x.xX", shaker="x.o.x.o.........")
    s.bars = 24
    return s


def battle_cat():
    s = Song(150)
    A = ["Am", "F", "C", "G", "Am", "F", "Dm", "E"]
    B = ["F", "G", "Em", "Am", "F", "G", "C", "E"]
    C = ["Am", "Am", "F", "F", "Dm", "Dm", "E", "E"]
    ma = ["A4:.5 C5:.5 E5:1 D5:.5 C5:.5 D5:.5 E5:.5", "C5:1.5 A4:.5 F5:.75 E5:.75 C5:.5",
          "G4:.5 C5:.5 E5:1 G5:.5 E5:.5 D5:.5 C5:.5", "D5:1.5 B4:.5 D5:.5 E5:.5 D5:.5 B4:.5",
          "A4:.5 C5:.5 E5:1 A5:.5 G5:.5 E5:.5 D5:.5", "F5:.75 E5:.75 C5:.5 A4:1 C5:1",
          "D5:.5 E5:.5 F5:.5 D5:.5 A5:.75 G5:.75 F5:.5", "E5:1.5 G#5:.5 B5:1 E5:1"]
    mb = ["A5:1.5 G5:.5 F5:1 C5:1", "B4:.5 D5:.5 G5:2 F5:.5 D5:.5", "E5:1 G5:1 B5:1 G5:1", "A5:3 -:1",
          "A5:.5 A5:.5 G5:.5 F5:.5 C5:1 F5:1", "G5:.5 G5:.5 F5:.5 D5:.5 B4:1 D5:1", "E5:1 G5:1 C6:2",
          "B5:1 G#5:1 E5:1 D5:1"]
    mc = ["A4:.5 -:.5 A4:.25 C5:.25 D5:.5 E5:.5 D5:.5 C5:.5 A4:.5", "-:2 E5:.5 G5:.5 A5:.5 -:.5",
          "F5:.5 -:.5 F5:.25 E5:.25 C5:.5 A4:.5 C5:.5 F5:.5 A5:.5", "-:2 G5:.5 F5:.5 C5:.5 -:.5",
          "D5:.5 -:.5 D5:.25 E5:.25 F5:.5 A5:.5 F5:.5 E5:.5 D5:.5", "-:2 F5:.5 A5:.5 D6:.5 -:.5",
          "E5:.5 G#5:.5 B5:.5 G#5:.5 E5:.5 G#5:.5 B5:.5 D6:.5", "E6:.5 D6:.5 B5:.5 G#5:.5 E5:1 -:1"]
    drive = "0:.45:r .5:.45:r 1:.2:o 1.5:.45:r 2:.45:r 2.5:.2:o 3:.45:f 3.5:.45:n"
    for bar, ch, mel in ((0, A, ma), (8, A, ma), (16, B, mb), (24, C, mc)):
        s.melody("lead", bar, mel)
        s.bass(bar, ch, drive, low=33)
    s.harmony("harm", 8, ma, A)
    s.harmony("harm", 16, mb, B)
    s.comp("chords", 0, A + A, "0:.3 .75:.3 1.5:.3 2.5:.3 3.25:.5", low=52)
    s.comp("chords", 16, B, "0:1.8 2:1.8", low=52)
    s.comp("chords", 24, C, "0:.3 .5:.2 2:.3 2.5:.2 3:.2", low=52)
    s.arp("arp", 8, A, "02430243", step=0.25, low=64, vel=0.35)
    s.arp("arp", 16, B, "0231", step=0.5, low=64, vel=0.4)
    beat = dict(kick="x...x...x...x.o.", snare="....X.......X...", hat="x.o.x.o.x.o.x.o.")
    s.drums(0, 7, **beat)
    s.drums(7, 1, kick="x...x...x.......", snare="....X...x.xxX.xx", hat="x.o.x.o.........")
    s.drums(8, 15, **beat)
    s.drums(23, 1, kick="x...x...x.......", snare="....X.xxX.xxXxXx", hat="x.o.............")
    s.drums(24, 7, kick="x.....x...x.....", snare="....X.......X..o", hat="xoxoxoxoxoxoxoxo")
    s.drums(31, 1, kick="x...x...x...x...", snare="x.x.x.x.xxxxXXXX")
    for b in (0, 8, 16, 24):
        s.drums(b, 1, crash="X...............")
    s.bars = 32
    return s


def battle_kl():
    """Joget-flavoured: kompang-style hand drums, flute and mallets over a dance beat."""
    s = Song(136)
    A = ["Dm", "Dm", "C", "Dm", "Bb", "C", "Dm", "A"]
    B = ["Gm", "Dm", "C", "F", "Gm", "Dm", "Bb", "A"]
    ma = ["D5:.5 F5:.5 G5:.5 A5:1 G5:.5 F5:.5 G5:.5", "A5:1 C6:.5 A5:.5 G5:.5 F5:.5 D5:1",
          "E5:.5 G5:.5 C6:.5 A5:.5 G5:1 E5:1", "F5:.5 E5:.5 D5:2 -:1", "D5:.5 F5:.5 Bb5:1 A5:.5 G5:.5 F5:1",
          "E5:.5 G5:.5 C6:1 Bb5:.5 A5:.5 G5:1", "A5:.75 G5:.75 F5:.5 D5:.5 F5:.5 G5:.5 A5:.5", "A5:1 E5:1 C#5:1 -:1"]
    mb = ["D6:1.5 C6:.5 Bb5:1 G5:1", "A5:1.5 G5:.5 F5:1 D5:1", "G5:.5 A5:.5 C6:1 G5:.5 E5:.5 C5:1", "F5:.5 G5:.5 A5:1 C6:2",
          "Bb5:.5 A5:.5 G5:.5 Bb5:.5 D6:1 Bb5:1", "A5:.5 G5:.5 F5:.5 A5:.5 D5:2", "F5:1 Bb5:1 D6:1 C6:1", "C#6:1.5 A5:.5 E5:1 A5:1"]
    # interlocking gamelan-like break
    g1 = "D5:.25 F5:.25 A5:.25 F5:.25 G5:.25 F5:.25 D5:.25 F5:.25 A5:.25 C6:.25 A5:.25 G5:.25 F5:.25 G5:.25 F5:.25 D5:.25"
    g2 = "C5:.25 E5:.25 G5:.25 E5:.25 A5:.25 G5:.25 E5:.25 G5:.25 C6:.25 A5:.25 G5:.25 E5:.25 G5:.25 E5:.25 D5:.25 C5:.25"
    G = ["Dm", "Dm", "C", "C", "Dm", "Dm", "C", "A"]
    joget = "0:.7:r .75:.7:r 1.5:.45:f 2:.7:o 2.75:.7:f 3.5:.45:n"
    for bar, ch in ((0, A), (8, B), (16, G), (24, A)):
        s.bass(bar, ch, joget, low=33)
    s.melody("lead", 0, ma)
    s.melody("lead", 8, mb)
    s.melody("arp", 16, [g1, g1, g2, g2, g1, g1, g2, g2], vel=0.6)
    s.melody("lead", 20, ["A5:3 G5:1", "F5:2 D5:2", "E5:3 G5:1", "A5:2 C#6:2"], vel=0.7)
    s.melody("lead", 24, ma)
    s.harmony("harm", 8, mb, B)
    s.harmony("harm", 24, ma, A)
    s.comp("chords", 0, A + B, ".5:.3 1.5:.3 2.5:.3 3.5:.3", low=55)
    s.comp("chords", 24, A, ".5:.3 1.5:.3 2.5:.3 3.5:.3", low=55)
    s.arp("arp", 0, A + B, "0.23.243", step=0.5, low=69, vel=0.4)
    s.arp("arp", 24, A, "02430243", step=0.25, low=69, vel=0.4)
    s.drums(0, 16, kick="x...x...x...x...", bongo="x.ox.ox.x.ox.oxx", clap="....x.......x...", shaker="x.o.x.o.x.o.x.o.")
    s.drums(16, 4, kick="x.......x.......", bongo="x.oxxox.x.oxxoxx")
    s.drums(20, 3, kick="x...x...x...x...", bongo="x.oxxox.x.oxxoxx", shaker="x.o.x.o.x.o.x.o.")
    s.drums(23, 1, kick="x...x...x.x.x.x.", bongo="x.xxx.xxxxxxXXXX")
    s.drums(24, 8, kick="x...x...x...x.x.", bongo="x.ox.ox.x.ox.oxx", clap="....X.......X...", shaker="xoxoxoxoxoxoxoxo")
    for b in (0, 8, 24):
        s.drums(b, 1, crash="X...............")
    s.bars = 32
    return s


def boss():
    s = Song(170)
    A = ["Dm", "Dm", "Bb", "A", "Dm", "Gm", "Eb", "A"]
    B = ["Bb", "C", "Dm", "Dm", "Gm", "A", "Dm", "A7"]
    C = ["Dm", "Dm", "Eb", "Eb", "Dm", "Dm", "A", "A"]
    ma = ["D5:1.5 A4:.5 D5:.5 E5:.5 F5:1", "E5:.75 F5:.75 E5:.5 D5:1 A4:1", "Bb4:1 D5:1 F5:1 Bb5:1", "A5:2 E5:1 C#5:1",
          "F5:1.5 D5:.5 F5:.5 G5:.5 A5:1", "Bb5:1 A5:.5 G5:.5 D5:2", "G5:1 Bb5:1 Eb6:1 D6:1", "C#6:2 A5:1 E5:1"]
    mb = ["F5:2 D5:1 F5:1", "G5:2 E5:1 G5:1", "A5:3 G5:.5 F5:.5", "D5:1 F5:1 A5:1 D6:1", "Bb5:1.5 A5:.5 G5:1 D5:1",
          "A5:1.5 G5:.5 E5:1 C#5:1", "D5:.5 E5:.5 F5:.5 G5:.5 A5:.5 Bb5:.5 C#6:.5 D6:.5", "E6:1 C#6:1 A5:2"]
    r1 = "D4:.5 D4:.5 F4:.5 D4:.5 G#4:.5 G4:.5 F4:.5 D4:.5"
    r2 = "Eb4:.5 Eb4:.5 G4:.5 Eb4:.5 Bb4:.5 A4:.5 G4:.5 Eb4:.5"
    r3 = "A4:.5 C#5:.5 E5:.5 G5:.5 Bb5:.5 G5:.5 E5:.5 C#5:.5"
    gallop = "0:.4:r .5:.2:r .75:.2:r 1:.4:r 1.5:.2:r 1.75:.2:r 2:.4:r 2.5:.2:r 2.75:.2:r 3:.4:o 3.5:.4:n"
    for bar, ch, mel in ((0, A, ma), (8, A, ma), (16, B, mb), (24, C, [r1, r1, r2, r2, r1, r1, r3, r3])):
        s.melody("lead", bar, mel)
        s.bass(bar, ch, gallop, low=33)
        s.comp("pad", bar, ch, "0:3.9", low=50, vel=0.5)
    s.harmony("harm", 8, ma, A)
    s.harmony("harm", 16, mb, B)
    s.comp("chords", 0, [c.replace("m", "").replace("7", "") + "5" for c in A + A + B], "0:.4 .5:.2 .75:.2 1:.4 1.5:.2 1.75:.2 2:.4 2.5:.2 2.75:.2 3:.9", low=45, vel=0.55)
    s.arp("arp", 8, A, "0123", step=0.25, low=62, vel=0.4)
    s.arp("arp", 16, B, "0243", step=0.25, low=62, vel=0.4)
    beat = dict(kick="x.xxx.xxx.xxx.xx", snare="....X.......X...", hat="x...x...x...x...")
    s.drums(0, 7, **beat)
    s.drums(7, 1, kick="x...x...x...x...", snare="....X...xxxxXXXX")
    s.drums(8, 15, **beat)
    s.drums(23, 1, kick="x...x...x...x...", snare="x.xxx.xxxxxxXXXX")
    s.drums(24, 7, kick="x.....x.x.....x.", snare="........X.......", tom="x..x..x.x..x..xx")
    s.drums(31, 1, kick="x.x.x.x.xxxxxxxx", snare="....X...xxxxXXXX")
    for b in (0, 4, 8, 12, 16, 20, 24, 28):
        s.drums(b, 1, crash="X...............")
    s.bars = 32
    return s


def cozy():
    """Cat corner, story scenes and the results screen."""
    s = Song(80, swing=0.12)
    A = ["CM7", "Am7", "FM7", "G", "Em7", "Am7", "Dm7", "G7"]
    B = ["FM7", "G", "Em7", "Am7", "Dm7", "G7", "CM7", "G7"]
    ma = ["E5:1.5 G5:.5 B5:1 G5:1", "A5:1 G5:.5 E5:.5 C5:2", "A4:1 C5:1 E5:1 C5:1", "D5:3 -:1", "G5:1.5 E5:.5 B4:1 E5:1",
          "A5:1.5 G5:.5 E5:2", "F5:1 E5:.5 D5:.5 A4:1 D5:1", "G4:1 B4:1 D5:2"]
    mb = ["A5:1 C6:1 A5:1 G5:1", "B5:1.5 A5:.5 G5:2", "G5:1 B5:1 E5:2", "C6:1 B5:.5 A5:.5 E5:2", "F5:.5 G5:.5 A5:1 F5:1 D5:1",
          "E5:.5 F5:.5 G5:1 D5:2", "E5:3 -:1", "-:2 D5:.5 E5:.5 G5:1"]
    for bar, ch, mel in ((0, A, ma), (8, B, mb)):
        s.melody("lead", bar, mel, vel=0.7)
        s.bass(bar, ch, "0:1.4:r 1.5:.4:r 2:1.4:f 3.5:.4:r", low=36, vel=0.65)
        s.arp("arp", bar, ch, "0213", step=0.5, low=55, vel=0.4)
        s.comp("pad", bar, ch, "0:3.9", low=52, vel=0.35)
    s.harmony("harm", 8, mb, B, vel=0.35)
    s.drums(0, 16, kick="x.........x.....", rim="....o.......o...", shaker="o.o.o.o.o.o.o.o.")
    s.bars = 16
    return s


def victory():
    s = Song(140)
    s.melody("lead", 0, ["C5:.33 C5:.33 C5:.34 C5:1 Ab4:1 Bb4:1", "C5:.5 -:.25 Bb4:.25 C5:3"], vel=0.9)
    s.melody("lead", 2, ["E5:.5 G5:.5 C6:3"], vel=0.95)
    s.comp("chords", 0, ["C"], "0:.3 .33:.3 .67:.3 1:.9", low=55)
    s.comp("chords", 0, ["Ab"], "2:.9", low=55)
    s.comp("chords", 0, ["Bb"], "3:.9", low=55)
    s.comp("chords", 1, ["C", "C"], "0:.5 1:2.8", low=55)
    s.melody("bass", 0, ["C3:1 C3:1 Ab2:1 Bb2:1", "C3:1 G2:1 C3:2", "C2:4"])
    s.drums(0, 1, snare="xxx.X...X...X...", kick="x...x...x...x...")
    s.drums(1, 1, crash="X...............", snare="....x.x.xxxxxxxx")
    s.drums(2, 1, crash="....X...........", kick="....X...........")
    s.bars = 3
    return s


def gameover():
    s = Song(96)
    s.melody("lead", 0, ["E5:.75 Eb5:.75 D5:.5 C5:1 A4:1", "B4:.5 G#4:.5 A4:3"], vel=0.8)
    s.comp("chords", 0, ["Am"], "0:1.4 2:.9", low=52, vel=0.45)
    s.comp("chords", 0, ["Dm"], "3:.9", low=52, vel=0.45)
    s.comp("chords", 1, ["E"], "0:.9", low=52, vel=0.45)
    s.comp("chords", 1, ["Am"], "1:2.9", low=52, vel=0.45)
    s.melody("bass", 0, ["A2:2 A2:1 D3:1", "E2:1 A2:3"], vel=0.7)
    s.bars = 2
    return s


LOOPS = {"menu": menu, "battle_cat": battle_cat, "battle_kl": battle_kl, "boss": boss, "cozy": cozy}
JINGLES = {"victory": victory, "gameover": gameover}
