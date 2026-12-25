import type { Random } from "./core/Random";

/**
 * Rules of the mini-games that open at some map events (`小游戏:` in events txt).
 * No drawing and no DOM here: src/ui/MiniGame.tsx feeds them time and input and
 * draws their state, tests/minigames.test.ts plays them with bots.
 * `level` is 1-3, the level inside the stage; later levels are harder.
 */
export type MiniGameId = "gate" | "tea" | "cone";
export const MINI_GAMES: Record<string, MiniGameId> = { 闸门: "gate", 拉茶: "tea", 路锥: "cone" };

export interface MiniGame {
  readonly id: MiniGameId;
  /** Seconds since play began; negative while counting down. */
  t: number;
  /** Null while it is still running. */
  won: boolean | null;
  update(dt: number): void;
  /** The one button: a tap, a click, Space or Enter. */
  press(): void;
}

const COUNTDOWN = 3;

// ---------------------------------------------------------------- 闸门: let people through, nobody else

export const GATE_TOTAL = 10;
/** More than half. */
export const GATE_NEED = 6;
/** Exactly half are people, so always pressing and never pressing both fail. */
const GATE_PEOPLE = 5;
/** Path of a visitor runs 0..1; the gate can be opened in this stretch. */
export const GATE_ZONE = [0.44, 0.68] as const;
/** Shadows show who they are from here on. */
export const GATE_REVEAL = 0.3;

export interface Visitor {
  human: boolean;
  /** Picks the picture. Later visitors come from the trickier half. */
  look: number;
  tricky: boolean;
  /** Only a shadow until GATE_REVEAL. */
  shadow: boolean;
  /** Seconds for the whole path. */
  time: number;
}

export class GateGame implements MiniGame {
  readonly id = "gate";
  t = -COUNTDOWN;
  won: boolean | null = null;
  readonly visitors: Visitor[];
  /** Right or wrong, per visitor so far. */
  readonly marks: boolean[] = [];
  at = 0;
  /** Where the current visitor is, 0..1. */
  pos = 0;
  /** What happened with the current visitor: opened, or pressed too early or too late. */
  opened = false;
  missed = false;
  private rest = 0;

  constructor(rng: Random, level = 1) {
    const kinds = Array.from({ length: GATE_TOTAL }, (_, i) => i < GATE_PEOPLE);
    for (let i = kinds.length - 1; i > 0; i--) {
      const j = rng.int(0, i);
      [kinds[i], kinds[j]] = [kinds[j]!, kinds[i]!];
    }
    this.visitors = kinds.map((human, i) => ({
      human,
      look: rng.next(),
      tricky: i >= 3,
      shadow: i >= 6,
      time: (2.7 - i * 0.1) * (1 - (level - 1) * 0.1) * rng.range(0.9, 1.08),
    }));
  }

  get visitor(): Visitor {
    return this.visitors[Math.min(this.at, GATE_TOTAL - 1)]!;
  }
  get inZone(): boolean {
    return this.pos >= GATE_ZONE[0] && this.pos <= GATE_ZONE[1];
  }
  get right(): number {
    return this.marks.filter(Boolean).length;
  }

  /** One press per visitor: pressing outside the zone uses it up. */
  press(): void {
    if (this.t < 0 || this.won !== null || this.rest > 0 || this.opened || this.missed) return;
    if (this.inZone) this.opened = true;
    else this.missed = true;
    this.judge();
  }

  private judge(): void {
    if (this.marks.length > this.at) return;
    this.marks.push(this.missed ? false : this.opened === this.visitor.human);
  }

  update(dt: number): void {
    if (this.won !== null) return;
    this.t += dt;
    if (this.t < 0) return;
    if (this.rest > 0) {
      this.rest -= dt;
      if (this.rest > 0) return;
      this.at++;
      this.pos = 0;
      this.opened = this.missed = false;
      if (this.at >= GATE_TOTAL) this.won = this.right >= GATE_NEED;
      return;
    }
    this.pos += dt / this.visitor.time;
    if (this.pos > GATE_ZONE[1]) this.judge();
    if (this.pos >= 1) this.rest = 0.18;
  }
}

// ---------------------------------------------------------------- 拉茶: keep the cup under the stream

export const TEA_NEED = 0.65;
export const TEA_SECONDS = 14;
/** The pot takes off before the countdown. */
export const TEA_LIFTOFF = 1.6;
/** Half the cup's mouth; the table runs from 0 to 1. */
export const CUP_HALF = 0.085;
/** The cup is full after this share of the pour is caught. */
const CUP_FULL = 0.8;

export class TeaGame implements MiniGame {
  readonly id = "tea";
  t = -COUNTDOWN - TEA_LIFTOFF;
  won: boolean | null = null;
  /** Where the stream lands, and where it leaves the pot far above. */
  stream = 0.5;
  source = 0.5;
  cup = 0.5;
  /** Where the player wants the cup. */
  aim = 0.5;
  /** Held keys: -1, 0 or 1. */
  steer = 0;
  /** 0..1, share of a full cup. */
  fill = 0;
  catching = false;
  private from = 0.5;
  private to = 0.5;
  private moveT = 0;
  private moveTime = 0.8;

  constructor(private rng: Random, private level = 1) {}

  press(): void {}

  update(dt: number): void {
    if (this.won !== null) return;
    this.t += dt;
    // the cup is quick but not instant, so sudden jumps of the stream cost tea
    if (this.steer) this.aim = this.cup + this.steer * 0.1;
    this.aim = Math.max(CUP_HALF, Math.min(1 - CUP_HALF, this.aim));
    const step = 1.15 * dt;
    this.cup += Math.max(-step, Math.min(step, this.aim - this.cup));
    if (this.t < 0) return;

    this.moveT += dt / this.moveTime;
    if (this.moveT >= 1) this.nextMove();
    const k = this.moveT;
    const wobble = Math.sin(this.t * 5.3) * 0.018;
    this.stream = this.from + (this.to - this.from) * k * k * (3 - 2 * k) + wobble;
    this.source = 0.5 + Math.sin(this.t * 0.9) * 0.38;
    this.catching = Math.abs(this.stream - this.cup) <= CUP_HALF;
    if (this.catching) this.fill = Math.min(1, this.fill + dt / (TEA_SECONDS * CUP_FULL));
    if (this.t >= TEA_SECONDS || this.fill >= 1) this.won = this.fill >= TEA_NEED;
  }

  /** Mostly steady swings, now and then a sudden jump or a fake stop. */
  private nextMove(): void {
    const { rng } = this;
    const pace = 1 + (this.level - 1) * 0.08 + (this.t / TEA_SECONDS) * 0.35;
    this.moveT = 0;
    this.from = this.to;
    const roll = rng.next();
    if (roll < 0.2) {
      this.moveTime = rng.range(0.25, 0.5);
      return;
    }
    const far = rng.range(0.2, 0.55);
    const dir = this.from + far > 0.92 ? -1 : this.from - far < 0.08 ? 1 : rng.chance(0.5) ? 1 : -1;
    this.to = Math.max(0.08, Math.min(0.92, this.from + dir * far));
    this.moveTime = Math.abs(this.to - this.from) / ((roll < 0.45 ? 0.72 : 0.4) * pace);
  }
}

// ---------------------------------------------------------------- 路锥: out-click the cone

export const CONE_SECONDS = 10;
/**
 * People average about 4.5 to 6.7 clicks a second over ten seconds with a mouse
 * (clickspersecond.com, measurehuman.com, cpstest.app), so 7.5 is above average
 * without being elite. Two thumbs on glass are quicker than one finger on a mouse.
 */
export const coneTarget = (level: number, touch: boolean): number => (touch ? 90 : 75) + (level - 1) * 5;

export class ConeGame implements MiniGame {
  readonly id = "cone";
  t = -COUNTDOWN;
  won: boolean | null = null;
  clicks = 0;
  readonly target: number;

  constructor(level = 1, touch = false) {
    this.target = coneTarget(level, touch);
  }

  press(): void {
    if (this.t < 0 || this.won !== null) return;
    if (++this.clicks >= this.target) this.won = true;
  }

  update(dt: number): void {
    if (this.won !== null) return;
    this.t += dt;
    if (this.t >= CONE_SECONDS) this.won = false;
  }
}

export function createMiniGame(id: MiniGameId, rng: Random, level: number, touch: boolean): MiniGame {
  return id === "gate" ? new GateGame(rng, level) : id === "tea" ? new TeaGame(rng, level) : new ConeGame(level, touch);
}
