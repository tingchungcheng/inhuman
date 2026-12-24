"""Shared sound tools: NES-style voices, filters, FluidSynth rendering, mp3 export."""
import os
import subprocess
import tempfile
import wave

import mido
import numpy as np
from scipy.signal import butter, sosfilt

SR = 44100
SF2 = os.environ.get("SOUNDFONT", "/usr/share/sounds/sf2/FluidR3_GM.sf2")
rng = np.random.default_rng(7)


def hz(p):
    return 440.0 * 2 ** ((np.asarray(p, float) - 69) / 12)


def filt(x, kind, freq, order=2):
    return sosfilt(butter(order, np.asarray(freq) / (SR / 2), kind, output="sos"), x, axis=0)


def _osc(freq, n, shape):
    """freq: scalar or per-sample array. 4x oversampled, then averaged down."""
    f = np.broadcast_to(freq, (n,)).astype(float)
    ph = np.repeat(np.cumsum(f) / SR, 4) + np.tile(np.arange(4) / 4, n) * np.repeat(f, 4) / SR
    return shape(ph % 1).reshape(n, 4).mean(1)


def pulse(freq, n, duty=0.5):
    return _osc(freq, n, lambda p: np.where(p < duty, 1.0, -1.0) - (2 * duty - 1))


def triangle(freq, n):
    """4-bit stepped triangle, like the NES bass channel."""
    return _osc(freq, n, lambda p: np.round((1 - 4 * np.abs(p - 0.5)) * 7.5) / 7.5)


def chipnoise(n, rate, short=False):
    """Held-sample noise. `short` loops 93 steps for a metallic tone."""
    rate = np.broadcast_to(rate, (n,)).astype(float)
    steps = (np.cumsum(rate) / SR).astype(int)
    tab = np.where(np.random.default_rng(3).random(93 if short else 32767) < 0.5, -1.0, 1.0)
    return tab[steps % len(tab)]


def decay(n, t, attack=0.002):
    x = np.arange(n) / SR
    return np.minimum(1, x / attack) * np.exp(-x / t)


def adsr(n, a, d, s, r):
    x = np.arange(n) / SR
    env = np.where(x < a, x / max(a, 1e-4), s + (1 - s) * np.exp(-(x - a) / d))
    k = min(n, max(1, int(r * SR)))
    env[-k:] *= np.linspace(1, 0, k)
    return env


def fluid(notes, seconds, programs, gain=0.5, reverb=True, bpm=120):
    """notes: [(channel, start s, length s, pitch, vel 0..1)] -> stereo float array.
    programs: {channel: (program, volume 0..127, pan 0..127)}; channel 9 is drums."""
    mid = mido.MidiFile(ticks_per_beat=960)
    tr = mido.MidiTrack()
    mid.tracks.append(tr)
    tr.append(mido.MetaMessage("set_tempo", tempo=500000))
    ev = []
    for ch, (prog, vol, pan) in programs.items():
        tr.append(mido.Message("program_change", channel=ch, program=prog))
        tr.append(mido.Message("control_change", channel=ch, control=7, value=vol))
        tr.append(mido.Message("control_change", channel=ch, control=10, value=pan))
    tick = lambda t: int(round(max(0, t) * 1920))
    for ch, t, d, p, v in notes:
        ev.append((tick(t), 1, mido.Message("note_on", channel=ch, note=int(p), velocity=int(np.clip(v * 127, 1, 127)))))
        ev.append((max(tick(t) + 1, tick(t + d)), 0, mido.Message("note_off", channel=ch, note=int(p))))
    ev.sort(key=lambda e: (e[0], e[1]))
    last = 0
    for t, _, m in ev:
        tr.append(m.copy(time=t - last))
        last = t
    tr.append(mido.MetaMessage("end_of_track", time=max(0, tick(seconds) - last)))
    with tempfile.TemporaryDirectory() as d:
        mid.save(f"{d}/a.mid")
        subprocess.run(["fluidsynth", "-ni", "-q", "-g", str(gain), "-r", str(SR), "-R", "1" if reverb else "0", "-C", "0",
                        "-o", "synth.reverb.room-size=0.45", "-o", "synth.reverb.level=0.35", "-o", "synth.reverb.damp=0.4",
                        "-F", f"{d}/a.wav", SF2, f"{d}/a.mid"], check=True, stdout=subprocess.DEVNULL)
        with wave.open(f"{d}/a.wav") as w:
            x = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, 2) / 32768
    n = int(seconds * SR)
    return np.pad(x, ((0, max(0, n - len(x))), (0, 0)))[:n]


def limit(x, ceiling=0.89):
    """Look-ahead peak limiter (5 ms attack, 80 ms release)."""
    peak = np.abs(x).max(axis=1) if x.ndim == 2 else np.abs(x)
    need = np.minimum(1, ceiling / np.maximum(peak, 1e-9))
    hop = 64
    m = len(need) // hop + 1
    blocks = np.pad(need, (0, m * hop - len(need)), constant_values=1).reshape(m, hop).min(1)
    look = int(0.005 * SR / hop) + 1
    g = np.array([blocks[max(0, i - 1):i + look + 1].min() for i in range(m)])
    rel = 1 - np.exp(-hop / (0.08 * SR))
    cur = 1.0
    for i in range(m):
        cur = min(g[i], cur + (1 - cur) * rel)
        g[i] = cur
    gain = np.interp(np.arange(len(need)), np.arange(m) * hop, g)
    return x * (gain[:, None] if x.ndim == 2 else gain)


def write_wav(path, x):
    x = np.atleast_2d(x.T).T
    with wave.open(path, "wb") as w:
        w.setnchannels(x.shape[1])
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())


def loudness(x):
    """Integrated loudness (LUFS)."""
    with tempfile.TemporaryDirectory() as d:
        write_wav(f"{d}/a.wav", x)
        out = subprocess.run(["ffmpeg", "-hide_banner", "-i", f"{d}/a.wav", "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(out.rsplit("I:", 1)[1].split("LUFS")[0])


def save_mp3(path, x, kbps):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        write_wav(f"{d}/a.wav", x)
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", f"{d}/a.wav", "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", f"{kbps}k", path], check=True)
