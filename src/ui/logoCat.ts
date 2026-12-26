/**
 * How the cat head on the title moves: carried, thrown, bouncing off the edges
 * of the window, and always hopping back. No drawing here, so that a test can
 * throw it a few hundred times and check that it comes home. Positions are
 * pixels from its seat on the title, y pointing down.
 */
export interface Bounds {
  l: number;
  t: number;
  r: number;
  b: number;
}
export type CatMode = "home" | "held" | "fly" | "wait" | "hop" | "duck";
export type CatEvent = "bounce" | "dizzy" | "hop" | "land" | "peek";

const GRAVITY = 2600;
const MAX_SPEED = 3000;
const BOUNCE = 0.62;
/** A throw ends after this long at the latest. */
const FLY_MAX_S = 2.4;
const DUCK_S = 1.7;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
/** The same angle between -180 and 180. */
const near = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

export class CatBody {
  mode: CatMode = "home";
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  /** Degrees. */
  r = 0;
  vr = 0;
  /** Above 0 it is flat and wide, below 0 tall and thin. */
  squash = 0;
  private vs = 0;
  /** The pointer, and where on the head it holds, seen from the head's middle. */
  private px = 0;
  private py = 0;
  private gx = 0;
  private gy = 0;
  private t = 0;
  private waitS = 0;
  private hits = 0;
  private hopsLeft = 0;
  private hop = { x0: 0, y0: 0, x1: 0, y1: 0, r0: 0, r1: 0, h: 0, d: 1 };
  private peeked = false;

  constructor(private size: number, private onEvent: (e: CatEvent) => void = () => {}) {}

  setSize(size: number): void {
    this.size = size;
  }

  /** Off its seat: drawn over the title and the menu. */
  get away(): boolean {
    if (this.mode === "home" || this.mode === "duck") return false;
    // the last bit of the last hop: it drops in behind the letters again
    return !(this.mode === "hop" && this.hopsLeft === 0 && this.t / this.hop.d > 0.86);
  }

  get still(): boolean {
    return this.mode === "home" && Math.abs(this.squash) < 0.004 && Math.abs(this.vs) < 0.05;
  }

  /** A push from above (positive) or a stretch (negative). */
  press(v: number): void {
    this.vs += v;
  }

  /** The pointer takes hold; x and y are pixels from the seat. */
  grab(x: number, y: number): void {
    this.mode = "held";
    this.r = near(this.r);
    this.px = x;
    this.py = y;
    const a = (-this.r * Math.PI) / 180;
    const dx = x - this.x;
    const dy = y - this.y;
    this.gx = dx * Math.cos(a) - dy * Math.sin(a);
    this.gy = dx * Math.sin(a) + dy * Math.cos(a);
    this.vx = this.vy = this.vr = 0;
  }

  pull(x: number, y: number): void {
    this.px = x;
    this.py = y;
  }

  /** Let go. Returns true when that was a throw. */
  release(vx: number, vy: number): boolean {
    const speed = Math.hypot(vx, vy);
    if (speed < 420) {
      this.wait(0.35);
      return false;
    }
    this.launch(vx, vy);
    return true;
  }

  launch(vx: number, vy: number): void {
    const k = Math.min(1, MAX_SPEED / Math.max(1, Math.hypot(vx, vy)));
    this.vx = vx * k;
    this.vy = vy * k;
    this.vr = clamp(this.vx * 0.55, -900, 900);
    this.mode = "fly";
    this.t = 0;
    this.hits = 0;
  }

  /** Stay put for a moment, then go home. */
  wait(s: number): void {
    this.mode = "wait";
    this.t = 0;
    this.waitS = s;
    this.r = near(this.r);
  }

  /** Jump on the spot, turning this many times. */
  jump(height: number, turns: number): void {
    this.hopsLeft = 1;
    this.startHop(height, turns);
  }

  /** Hide behind the letters, peek, come up. */
  duck(): void {
    this.mode = "duck";
    this.t = 0;
    this.peeked = false;
  }

  goHome(): void {
    this.hopsLeft = clamp(Math.ceil(Math.hypot(this.x, this.y) / 300), 1, 4);
    this.startHop();
  }

  private startHop(height?: number, turns = 0): void {
    const n = this.hopsLeft--;
    const dist = Math.hypot(this.x, this.y) / n;
    const r0 = near(this.r);
    this.hop = {
      x0: this.x,
      y0: this.y,
      x1: this.x * (1 - 1 / n),
      y1: this.y * (1 - 1 / n),
      r0,
      r1: turns * 360,
      h: height ?? this.size * 0.45 + dist * 0.28,
      d: height ? 0.3 + height / 500 : 0.3 + dist / 1400,
    };
    this.mode = "hop";
    this.t = 0;
    this.vs -= 5;
    this.onEvent("hop");
  }

  step(dt: number, b: Bounds): void {
    this.t += dt;
    this.vs += (-420 * this.squash - 17 * this.vs) * dt;
    this.squash = clamp(this.squash + this.vs * dt, -0.4, 0.45);
    if (this.mode === "held") this.stepHeld(dt, b);
    else if (this.mode === "fly") this.stepFly(dt, b);
    else if (this.mode === "wait") {
      this.r += (0 - this.r) * Math.min(1, dt * 9);
      if (this.t >= this.waitS) this.goHome();
    } else if (this.mode === "hop") this.stepHop();
    else if (this.mode === "duck") {
      const t = this.t / DUCK_S;
      const down = this.size * 1.05;
      const up = this.size * 0.2;
      if (t < 0.12) this.y = down * smooth(t / 0.12);
      else if (t < 0.36) this.y = down;
      else if (t < 0.46) this.y = down + (up - down) * smooth((t - 0.36) / 0.1);
      else if (t < 0.8) this.y = up;
      else this.y = up * (1 - smooth(Math.min(1, (t - 0.8) / 0.2)));
      if (!this.peeked && t >= 0.36) {
        this.peeked = true;
        this.onEvent("peek");
      }
      if (t >= 1) this.seat(3);
    }
  }

  private stepHeld(dt: number, b: Bounds): void {
    // swings under the pointer like something carried by its scruff
    const a = (this.r * Math.PI) / 180;
    const tx = clamp(this.px - (this.gx * Math.cos(a) - this.gy * Math.sin(a)), b.l, b.r);
    const ty = clamp(this.py - (this.gx * Math.sin(a) + this.gy * Math.cos(a)), b.t, b.b);
    const k = 1 - Math.exp(-dt * 26);
    const ox = this.x;
    const oy = this.y;
    this.x += (tx - this.x) * k;
    this.y += (ty - this.y) * k;
    this.vx = (this.x - ox) / dt;
    this.vy = (this.y - oy) / dt;
    const lean = clamp(this.vx * 0.035, -48, 48);
    this.vr += ((lean - this.r) * 130 - this.vr * 9) * dt;
    this.r = clamp(this.r + this.vr * dt, -75, 75);
    this.vs -= clamp(Math.abs(this.vy) * 0.018, 0, 26) * dt + 34 * dt;
  }

  private stepFly(dt: number, b: Bounds): void {
    this.vy += GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.r += this.vr * dt;
    let hit = 0;
    if ((this.x < b.l && this.vx < 0) || (this.x > b.r && this.vx > 0)) {
      hit = Math.abs(this.vx);
      this.vx *= -BOUNCE;
      this.vr *= -0.7;
    }
    if ((this.y < b.t && this.vy < 0) || (this.y > b.b && this.vy > 0)) {
      hit = Math.max(hit, Math.abs(this.vy));
      this.vy *= -BOUNCE;
      this.vx *= 0.8;
      this.vr = this.vx * 0.9;
    }
    this.x = clamp(this.x, b.l, b.r);
    this.y = clamp(this.y, b.t, b.b);
    if (hit > 150) {
      this.hits++;
      this.vs += Math.min(11, hit / 140);
      this.onEvent("bounce");
    }
    if (this.hits >= 4 || this.t >= FLY_MAX_S) {
      this.wait(1.1);
      this.onEvent("dizzy");
    }
  }

  private stepHop(): void {
    const { x0, y0, x1, y1, r0, r1, h, d } = this.hop;
    const t = Math.min(1, this.t / d);
    this.x = x0 + (x1 - x0) * t;
    this.y = y0 + (y1 - y0) * t - 4 * h * t * (1 - t);
    this.r = r0 + (r1 - r0) * smooth(t);
    if (t < 1) return;
    this.r = 0;
    if (this.hopsLeft > 0) {
      this.vs += 4;
      this.startHop();
    } else this.seat(9);
  }

  private seat(push: number): void {
    this.mode = "home";
    this.x = this.y = this.r = this.vx = this.vy = this.vr = 0;
    this.vs += push;
    this.onEvent("land");
  }
}
