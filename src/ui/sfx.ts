/** Tiny synthesized UI sounds (no audio files): hover tick, click blip, open whoosh. */
let ctx: AudioContext | null = null;
let volume = 0.6;

export function setVolume(v: number): void {
  volume = Math.max(0, Math.min(1, v));
}

function ac(): AudioContext | null {
  if (volume <= 0) return null;
  if (!ctx) {
    try {
      ctx = new AudioContext();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType, gain: number, slide = 0): void {
  const a = ac();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, a.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), a.currentTime + dur);
  g.gain.setValueAtTime(gain * volume, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
  o.connect(g).connect(a.destination);
  o.start();
  o.stop(a.currentTime + dur);
}

export const sfx = {
  hover: () => tone(880, 0.05, "square", 0.04),
  click: () => {
    tone(520, 0.08, "square", 0.08, 380);
    setTimeout(() => tone(1040, 0.08, "square", 0.05), 50);
  },
  open: () => tone(300, 0.18, "triangle", 0.08, 500),
  back: () => tone(600, 0.12, "triangle", 0.07, -300),
  start: () => {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.14, "square", 0.07), i * 70));
  },
};
