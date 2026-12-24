import { flushSync } from "react-dom";
import { BROWS, EYE_WHITES, FACE, FUR, GLINTS, HEAD, ICON_CENTRE, ICON_TILT, ICON_WIDTH, INK, LIDS, LID_LINES, PUPILS, PUPIL_TRAVEL, RAYS, RAY_DARK, RAY_LIGHT, RAY_STEP, rayAngle } from "./iconArt";

/**
 * The one screen transition of the game. The icon's sun rays burst out of the
 * middle until they fill the screen, the icon pops up, the screen is swapped
 * behind it, and then a hole shaped like the icon opens onto the new screen.
 *
 * If a loading bar is on the new screen, the icon jumps onto it instead (the
 * loading screen has the same rays); when loading ends, finishLoading() lets
 * it jump off again and open the hole.
 */

const COVER_MS = 440;
const HOLD_MS = 170;
const FLY_MS = 340;
const OPEN_MS = 560;
const FADE_MS = 160;
/** Where the loading bar carries the icon. */
export const RIDER_SELECTOR = "[data-icon-rider]";

type Stage = "cover" | "hold" | "fly" | "open";

interface Job {
  swaps: (() => void)[];
  /** Spot the icon starts from, when the rays are on screen already. */
  from: Spot | null;
}
interface Spot {
  x: number;
  y: number;
  /** Pixels per icon unit. */
  s: number;
}

let job: Job | null = null;
let queued: (() => void)[] = [];
let covered = false;
let idle: (() => void)[] = [];

/** Change screens behind the wipe. Calls made before the screen is covered share one wipe; later ones get the next. */
export function wipeTo(swap: () => void): void {
  if (!job) run({ swaps: [swap], from: null });
  else if (!covered) job.swaps.push(swap);
  else queued.push(swap);
}

/** Leave a loading screen: `swap` removes it, then the icon opens the view behind it. */
export function finishLoading(swap: () => void): void {
  if (job) wipeTo(swap);
  else run({ swaps: [swap], from: riderSpot() });
}

/** Calls back once no wipe is running (at once if none is). Heavy work goes here so the animation stays smooth. */
export function whenWipeIdle(fn: () => void): () => void {
  if (!job) {
    fn();
    return () => undefined;
  }
  idle.push(fn);
  return () => {
    idle = idle.filter((f) => f !== fn);
  };
}

/** Smallest hole scale (pixels per icon unit) that leaves no head outline on a w by h screen. */
export function openScale(w: number, h: number): number {
  // the notch between the ears is the part of the outline closest to the centre
  return (Math.hypot(w, h) / 2 / 100) * 1.1;
}

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeIn = (t: number) => t * t;
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
const backOut = (t: number) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;

const homeScale = (w: number, h: number) => (Math.min(w, h) * 0.34) / ICON_WIDTH;

function riderSpot(): Spot | null {
  const el = document.querySelector(RIDER_SELECTOR);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width > 0 ? { x: r.left + r.width / 2, y: r.top + r.height / 2, s: r.width / ICON_WIDTH } : null;
}

const blocked = new Set(["Enter", "Space", "Escape", "KeyP", "KeyM"]);
/** No menu or pause keys while the screens change. Movement keys go through, so a held key still works afterwards. */
const holdKeys = (e: KeyboardEvent) => {
  if (!blocked.has(e.code) && !e.code.startsWith("Digit")) return;
  e.preventDefault();
  e.stopImmediatePropagation();
};

function run(j: Job): void {
  job = j;
  covered = !!j.from;
  const canvas = document.createElement("canvas");
  canvas.className = "wipe";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  window.addEventListener("keydown", holdKeys, true);
  const g = canvas.getContext("2d");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let w = 0;
  let h = 0;
  const fit = () => {
    if (w === window.innerWidth && h === window.innerHeight) return;
    w = window.innerWidth;
    h = window.innerHeight;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    canvas.width = Math.ceil(w * dpr);
    canvas.height = Math.ceil(h * dpr);
    g?.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  let stage: Stage = j.from ? "hold" : "cover";
  let t = 0;
  let last = performance.now();
  let swapFrames = 0;
  let spot: Spot | null = null;

  const release = () => {
    // clicks and keys belong to the new screen as soon as it starts to show
    canvas.style.pointerEvents = "none";
    window.removeEventListener("keydown", holdKeys, true);
  };
  const end = () => {
    release();
    canvas.remove();
    job = null;
    covered = false;
    const next = queued;
    queued = [];
    if (next.length) {
      run({ swaps: next, from: null });
      return;
    }
    const waiting = idle;
    idle = [];
    waiting.forEach((f) => f());
  };
  const swap = () => {
    covered = true;
    flushSync(() => j.swaps.forEach((f) => f()));
  };

  const frame = (now: number) => {
    // a slow frame (a stage being built) pauses the animation instead of skipping it
    t += Math.min(40, now - last);
    last = now;
    fit();
    const home: Spot = { x: w / 2, y: h / 2, s: homeScale(w, h) };

    if (stage === "cover") {
      if (g) calm ? drawCalm(g, w, h, clamp(t / FADE_MS), now) : drawCover(g, w, h, home, clamp(t / COVER_MS), now);
      if (t >= (calm ? FADE_MS : COVER_MS)) {
        stage = "hold";
        t = 0;
      }
    } else if (stage === "hold") {
      // coming off a loading bar, the icon first jumps to the middle
      const p = j.from && !calm ? clamp(t / FLY_MS) : 1;
      const at = j.from ? hop(j.from, home, p) : home;
      if (g) {
        drawRays(g, w, h, now);
        drawIcon(g, at, { look: j.from ? 0 : clamp(t / HOLD_MS), blink: false, turn: j.from ? p * 360 : 0 });
      }
      if (swapFrames === 0) {
        swapFrames = 1;
        // swap after this full frame has been shown
        requestAnimationFrame(() => {
          swap();
          swapFrames = 2;
        });
      }
      if (swapFrames === 2 && t >= (j.from ? FLY_MS : 0) + HOLD_MS) {
        spot = j.from ? null : riderSpot();
        stage = spot ? "fly" : "open";
        t = 0;
        if (stage === "open") release();
      }
    } else if (stage === "fly") {
      const p = calm ? 1 : clamp(t / FLY_MS);
      spot = riderSpot() ?? spot;
      if (g) {
        drawRays(g, w, h, now);
        drawIcon(g, hop(home, spot!, p), { look: 1, blink: false, turn: -360 * p });
      }
      if (p >= 1) return end();
    } else {
      const p = clamp(t / (calm ? FADE_MS : OPEN_MS));
      if (g) calm ? drawCalm(g, w, h, 1 - p, now) : drawOpen(g, w, h, home, p, now);
      if (p >= 1) return end();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** A jump from a to b: straight across, with an arc on top. */
function hop(a: Spot, b: Spot, p: number): Spot {
  const e = easeInOut(p);
  return { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e) - Math.sin(Math.PI * e) * 70, s: lerp(a.s, b.s, e) };
}

type G = CanvasRenderingContext2D;

let shapes: { d: Path2D; fill: string }[] | null = null;
let parts: Record<"head" | "whites" | "pupils" | "glints" | "lids" | "slits" | "brows", Path2D>;
function load(): void {
  if (shapes) return;
  shapes = FACE.map(([d, fill]) => ({ d: new Path2D(d), fill }));
  parts = {
    head: new Path2D(HEAD),
    whites: new Path2D(EYE_WHITES),
    pupils: new Path2D(PUPILS),
    glints: new Path2D(GLINTS),
    lids: new Path2D(LIDS),
    slits: new Path2D(LID_LINES),
    brows: new Path2D(BROWS),
  };
}

function enter(g: G, at: Spot, turn = 0): void {
  load();
  g.translate(at.x, at.y);
  g.rotate(((ICON_TILT + turn) * Math.PI) / 180);
  g.scale(at.s, at.s);
  g.translate(-ICON_CENTRE.x, -ICON_CENTRE.y);
  g.lineJoin = "round";
}

function outline(g: G, width: number, color: string): void {
  g.lineWidth = width;
  g.strokeStyle = color;
  g.stroke(parts.head);
}

function drawIcon(g: G, at: Spot, o: { look: number; blink: boolean; turn?: number; alpha?: number }): void {
  if (at.s <= 0) return;
  g.save();
  g.globalAlpha = o.alpha ?? 1;
  enter(g, at, o.turn);
  g.save();
  g.translate(16, 20);
  g.fillStyle = INK;
  g.fill(parts.head);
  outline(g, 60, INK);
  g.restore();
  outline(g, 60, "#fff");
  outline(g, 20, INK);
  g.fillStyle = FUR;
  g.fill(parts.head);
  for (const s of shapes!) {
    g.fillStyle = s.fill;
    g.fill(s.d);
  }
  const fill = (p: Path2D, c: string) => {
    g.fillStyle = c;
    g.fill(p);
  };
  if (o.blink) {
    fill(parts.lids, FUR);
    fill(parts.slits, INK);
  } else {
    fill(parts.whites, "#fff");
    g.save();
    g.translate(-PUPIL_TRAVEL * (1 - o.look), 0);
    fill(parts.pupils, INK);
    fill(parts.glints, RAY_DARK);
    g.restore();
  }
  fill(parts.brows, INK);
  g.restore();
}

function drawRays(g: G, w: number, h: number, now: number): void {
  g.fillStyle = RAY_DARK;
  g.fillRect(0, 0, w, h);
  const r = Math.hypot(w, h);
  const a0 = rayAngle(now);
  g.fillStyle = RAY_LIGHT;
  g.beginPath();
  for (let i = 0; i < RAYS; i++) {
    const a = ((a0 + i * RAY_STEP) * Math.PI) / 180;
    const b = a + (RAY_STEP / 2 / 180) * Math.PI;
    g.moveTo(w / 2, h / 2);
    g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r);
    g.lineTo(w / 2 + Math.cos(b) * r, h / 2 + Math.sin(b) * r);
  }
  g.fill();
}

/** Comic starburst whose points run ahead along the light rays. */
function burst(cx: number, cy: number, r: number, spin: number): Path2D {
  const p = new Path2D();
  for (let i = 0; i < RAYS * 2; i++) {
    const a = ((spin + (i + 0.5) * (RAY_STEP / 2)) * Math.PI) / 180;
    const d = i % 2 === 0 ? r * 1.7 : r;
    p.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
  }
  p.closePath();
  return p;
}

function drawCover(g: G, w: number, h: number, home: Spot, p: number, now: number): void {
  g.clearRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h / 2;
  // the valleys of the burst have to clear the corners at the end
  const full = (Math.hypot(w, h) / 2) * 1.12;
  const spin = rayAngle(now);
  g.lineJoin = "round";
  const lead = burst(cx, cy, full * easeIn(clamp(p * 1.3)) + 1, spin + RAY_STEP / 2);
  g.fillStyle = "#ffd23f";
  g.fill(lead);
  const main = burst(cx, cy, full * easeIn(clamp(p * 1.12)) + 1, spin);
  g.lineWidth = 40;
  g.strokeStyle = "#fff";
  g.stroke(main);
  g.lineWidth = 16;
  g.strokeStyle = INK;
  g.stroke(main);
  g.save();
  g.clip(main);
  drawRays(g, w, h, now);
  g.restore();
  const pop = clamp((p - 0.3) / 0.7);
  if (pop > 0) drawIcon(g, { ...home, s: home.s * backOut(pop) }, { look: 0, blink: pop < 0.75, turn: (1 - pop) * -40 });
}

function drawOpen(g: G, w: number, h: number, home: Spot, p: number, now: number): void {
  drawRays(g, w, h, now);
  // the icon ducks, then its outline opens up as the way into the new screen
  const small = home.s * 0.4;
  const duck = clamp(p / 0.32);
  if (duck < 1) {
    drawIcon(g, { ...home, s: lerp(home.s, small, easeInOut(duck)) }, { look: 1, blink: duck > 0.45 });
    return;
  }
  const q = clamp((p - 0.32) / 0.68);
  const s = small * (openScale(w, h) / small) ** easeIn(q);
  g.save();
  enter(g, { ...home, s });
  outline(g, 60, "#fff");
  outline(g, 20, INK);
  g.globalCompositeOperation = "destination-out";
  g.fill(parts.head);
  g.restore();
  const left = 1 - q / 0.35;
  if (left > 0) drawIcon(g, { ...home, s }, { look: 1, blink: true, alpha: left });
}

/** Reduced motion: a plain fade with the icon standing still. */
function drawCalm(g: G, w: number, h: number, alpha: number, now: number): void {
  const at: Spot = { x: w / 2, y: h / 2, s: homeScale(w, h) };
  g.clearRect(0, 0, w, h);
  drawRays(g, w, h, now - (now % 5000));
  drawIcon(g, at, { look: 1, blink: false });
  g.canvas.style.opacity = String(alpha);
}
