import { OPENING } from "../../content/bossLines";
import { getTheme } from "../../content/theme";
import type { Bilingual } from "../../content/types";
import { BOSS_KITS } from "../../content/stages";
import { TAU, angleDiff } from "../../core/math";
import { tr } from "../../../i18n/lang";
import { addEffect, nextId, spawnEnemy } from "../entities";
import { addHazard, type Hazard } from "../hazards";
import { isBlocked } from "../mapgen";
import type { Enemy, EnemyBullet, World } from "../types";

/** How a boss holds itself; render/bossFx.ts turns this into arms and legs. */
export type BossPose = "" | "raise" | "slam" | "squat" | "throw" | "aim" | "charge" | "hug" | "stun" | "sneak" | "freeze" | "flop" | "shake";

/** Everything a boss remembers between two steps. */
export interface BossAi {
  /** The move under way, or null while it walks. */
  move: string | null;
  /** Seconds into the move, now and one step ago. */
  t: number;
  was: number;
  /** Seconds left until the next move. */
  rest: number;
  last: string | null;
  /** Moves made so far. */
  count: number;
  /** HP gates already passed; `due` = the next one is reached and its scene must play. */
  gate: number;
  due: boolean;
  /** Seconds it stays dazed. It takes extra damage meanwhile. */
  stun: number;
  /** Grows with every refused offer. */
  fury: number;
  /** Seconds the player has been far away. */
  farT: number;
  /** Direction it looks. */
  face: number;
  pose: BossPose;
  /** Height above the ground, and rolling around its long axis. */
  lift: number;
  roll: number;
  /** Under the ground: can't be seen, can't touch. */
  hidden: boolean;
  /** Direction and spot a move works with. */
  dx: number;
  dz: number;
  /** How far a charge still goes; 0 = it is over. */
  reach: number;
  /** Second of the move at which the charge sets off, and how many more follow. */
  goAt: number;
  again: number;
  /** This charge no longer turns after the player. */
  locked: boolean;
  x: number;
  z: number;
  /** Speed asked for in the last step, and where it started. */
  speed: number;
  fromX: number;
  fromZ: number;
  /** A wall stopped it in the last step. */
  blocked: boolean;
}

export const newAi = (rest: number): BossAi => ({
  move: null, t: 0, was: 0, rest, last: null, count: 0, gate: 0, due: false, stun: 0, fury: 0, farT: 0, face: 0, pose: "", lift: 0, roll: 0,
  hidden: false, dx: 1, dz: 0, reach: 0, goAt: 0, again: 0, locked: false, x: 0, z: 0, speed: 0, fromX: 0, fromZ: 0, blocked: false,
});

export interface Move {
  name: Bilingual;
  /** How often it is picked. 0 = only when another move or the plan asks for it. */
  weight: number;
  time: number | ((b: Boss) => number);
  when?: (b: Boss) => boolean;
  run: (b: Boss) => void;
}

/** Length of a move that is over when its last charge is. */
export const tillCharged = (b: Boss): number => (b.ai.reach > 0 || b.ai.again > 0 ? Infinity : 0);

/** How one boss fights: how eager it is, how it walks, what it can do. */
export interface Plan {
  /** Seconds between two moves: the lower, the hungrier. */
  rest: (b: Boss) => number;
  /** Runs while no move is under way. */
  walk: (b: Boss) => void;
  moves: Record<string, Move>;
  /** Decides the next move itself; null = by weight. */
  next?: (b: Boss) => string | null;
  /** Shares of max HP where the fight stops for a scene. */
  gates?: { at: number; scene: "qte" | "talk" | "offer" | "bind" | "morph" | "scan" }[];
  /** The player ran into it. Returns true if that has been dealt with. */
  touch?: (b: Boss) => boolean;
}

export const GATES: Record<string, NonNullable<Plan["gates"]>> = {
  boss: [0.75, 0.5, 0.25].map((at) => ({ at, scene: "bind" as const })),
  b_shiba: [0.75, 0.5, 0.25].map((at) => ({ at, scene: "qte" as const })),
  b_croc: [{ at: 0.5, scene: "morph" }],
  b_printer: [2 / 3, 1 / 3].map((at) => ({ at, scene: "scan" as const })),
  b_manager: [0.75, 0.5, 0.25, 0].map((at) => ({ at, scene: "talk" as const })),
  b_ceo: [2 / 3, 1 / 3, 0].map((at) => ({ at, scene: "offer" as const })),
};

/** A dazed boss takes this much more. */
export const STUN_DAMAGE = 1.5;

/** What is left of a hit on a boss: a gate stops it, and nothing gets through until its scene has played. */
export function bossTakes(e: Enemy, damage: number): number {
  if (!e.boss || (!e.ai && (!GATES[e.def.id] || getTheme() !== "cat"))) return damage;
  const ai = (e.ai ??= newAi(1.2)); // hit before its first step
  if (ai.due) return 0;
  const dmg = ai.stun > 0 ? damage * STUN_DAMAGE : damage;
  const gates = GATES[e.def.id];
  if (!gates) return dmg;
  // the last gate is at the very end: the boss hangs on by a thread
  const floor = (at: number) => Math.max(1, at * e.maxHp);
  while (gates[ai.gate] && e.hp < floor(gates[ai.gate]!.at) - 0.01) ai.gate++;
  const gate = gates[ai.gate];
  if (!gate || e.hp - dmg > floor(gate.at)) return dmg;
  ai.due = true;
  return Math.max(0, e.hp - floor(gate.at));
}

/** Does a scene of its fight still lie ahead? One big hit then takes it exactly there (bossTakes). */
export const hasNextPhase = (e: Enemy): boolean => {
  const gates = GATES[e.def.id];
  return !!gates && getTheme() === "cat" && (e.ai?.gate ?? 0) < gates.length;
};

export function stunBoss(world: World, e: Enemy, seconds: number): void {
  const ai = e.ai;
  if (!ai) return;
  Object.assign(ai, { move: null, stun: seconds, pose: "stun", lift: 0, roll: 0, hidden: false, rest: 0.6 });
  const cheer = OPENING[nextId(world) % OPENING.length]!;
  addEffect(world, "text", e.x, e.z - 2.2, 1.5, { y: e.y + 1, text: tr(cheer.zh, cheer.en), color: "#ffe14d", big: true });
}

type Shot = Partial<Pick<EnemyBullet, "radius" | "damage" | "life" | "slow" | "pierce" | "vy" | "x" | "z">>;

/** A boss and its hands: what the moves are written with. */
export class Boss {
  vx = 0;
  vz = 0;
  constructor(readonly world: World, readonly e: Enemy, readonly ai: BossAi, readonly dt: number, /** Way to the player, round the walls. */ readonly nx: number, readonly nz: number, readonly dist: number) {}

  get p() {
    return this.world.player;
  }
  get rng() {
    return this.world.rng;
  }
  /** Below half its HP. */
  get angry(): boolean {
    return this.e.hp < this.e.maxHp * 0.5;
  }
  /** Angle to the player. */
  get aim(): number {
    return Math.atan2(this.p.z - this.e.z, this.p.x - this.e.x);
  }

  /** True once, when the move gets to this second. */
  at(s: number): boolean {
    return this.ai.was <= s && s < this.ai.t;
  }
  /** True again and again: at `from`, then every `gap` seconds until `to`. */
  every(gap: number, from: number, to: number): boolean {
    const { was, t } = this.ai;
    if (t <= from || was >= to) return false;
    return was <= from || Math.floor((was - from) / gap) !== Math.floor((t - from) / gap);
  }
  /** Which turn of `every` this is. */
  turn(gap: number, from: number): number {
    return Math.floor((this.ai.t - from) / gap + 1e-6);
  }
  between(a: number, b: number): boolean {
    return this.ai.t > a && this.ai.t <= b;
  }

  /** Walks to the player; `share` of its usual speed. */
  follow(share = 1, stopAt = 0): void {
    if (this.dist <= stopAt) return;
    const s = this.e.speed * share;
    this.vx = this.nx * s;
    this.vz = this.nz * s;
  }
  /** Moves in a straight line. */
  run(dx: number, dz: number, speed: number): void {
    this.vx = dx * speed;
    this.vz = dz * speed;
    this.ai.face = Math.atan2(dz, dx);
  }
  /** Remembers the way to the player for a charge, and marks it on the ground. */
  takeAim(length: number, seconds: number, color = "#ff3333"): void {
    const a = this.aim;
    this.ai.dx = Math.cos(a);
    this.ai.dz = Math.sin(a);
    addEffect(this.world, "dashline", this.e.x, this.e.z, seconds, { y: this.e.y, x2: this.e.x + this.ai.dx * length, z2: this.e.z + this.ai.dz * length, color, radius: this.e.radius * 0.9 });
  }

  /** Takes aim for a charge that goes through the spot where the player is now, however far away, and `past` it. */
  aimCharge(seconds: number, least: number, past = 3, color?: string): void {
    const { ai, e } = this;
    Object.assign(ai, { reach: Math.max(least, this.dist + past), goAt: ai.t + seconds, again: 0, locked: false, x: e.x, z: e.z });
    this.takeAim(ai.reach, seconds, color);
  }
  /** While it aims: the red line follows the player, to where a player who keeps walking will be when a charge this fast gets there. */
  follows(speed: number, past = 3): void {
    const { ai, e, p, world } = this;
    // a dash or a flight says nothing about where the player walks next
    const free = p.dashT > 0 || p.flung ? 0 : 1 / this.dt;
    const [vx, vz] = [(p.x - p.px) * free, (p.z - p.pz) * free];
    let [x, z] = [p.x, p.z];
    for (let i = 0; i < 3; i++) {
      const t = ai.goAt - ai.t + Math.max(0, Math.hypot(x - e.x, z - e.z) - e.radius) / speed;
      [x, z] = [p.x + vx * t, p.z + vz * t];
    }
    const far = Math.hypot(x - e.x, z - e.z) || 1;
    ai.dx = (x - e.x) / far;
    ai.dz = (z - e.z) / far;
    ai.reach = Math.max(ai.reach, far + past);
    const line = world.effects.find((f) => f.kind === "dashline" && f.x === ai.x && f.z === ai.z);
    if (line) Object.assign(line, { x2: e.x + ai.dx * ai.reach, z2: e.z + ai.dz * ai.reach });
  }
  /** Turns a running charge after the player, at most `rate` radians a second. */
  steer(rate: number): void {
    const { ai } = this;
    const was = Math.atan2(ai.dz, ai.dx);
    const a = was + Math.max(-rate * this.dt, Math.min(rate * this.dt, angleDiff(this.aim, was)));
    ai.dx = Math.cos(a);
    ai.dz = Math.sin(a);
  }
  /** Runs the charge once the aiming is done. False = it is over: far enough, or a wall. */
  charge(speed: number): boolean {
    const { ai, e } = this;
    if (ai.t < ai.goAt) return true;
    const u = ai.t - ai.goAt;
    if (ai.reach > 0 && u < 3 && !(ai.blocked && u > 0.1) && Math.hypot(e.x - ai.x, e.z - ai.z) < ai.reach) {
      this.run(ai.dx, ai.dz, speed);
      return true;
    }
    ai.reach = 0;
    return false;
  }

  shoot(angle: number, speed: number, look: string, o: Shot = {}): void {
    const { world, e } = this;
    if (world.enemyBullets.length > 600) return;
    // from the chest of the boss to the chest of someone standing where the player is; a jump goes over it
    const y = e.y + 1.4;
    const slope = Math.max(-0.7, Math.min(0.7, (this.p.floorY + 0.55 - y) / Math.max(2.5, this.dist)));
    const x = o.x ?? e.x + Math.cos(angle) * e.radius;
    const z = o.z ?? e.z + Math.sin(angle) * e.radius;
    world.enemyBullets.push({
      id: nextId(world), px: x, pz: z, y, py: y, vy: slope * speed, blast: 0, vx: Math.cos(angle) * speed, vz: Math.sin(angle) * speed,
      radius: 0.3, damage: Math.max(4, e.damage * 0.6), life: 6, glyph: "•", color: "#ffd700", look, dead: false, ...o, x, z,
    });
  }
  /** Shots side by side towards the player. */
  fan(n: number, spread: number, speed: number, look: string, o: Shot = {}): void {
    const a = this.aim;
    for (let i = 0; i < n; i++) this.shoot(n === 1 ? a : a - spread / 2 + (spread * i) / (n - 1), speed, look, o);
  }
  ring(n: number, speed: number, look: string, turn = 0, o: Shot = {}): void {
    for (let i = 0; i < n; i++) this.shoot(turn + (i / n) * TAU, speed, look, o);
  }

  /** `power`: share of the boss's own damage. */
  circle(x: number, z: number, radius: number, delay: number, look: string, power: number, o: Partial<Hazard> = {}): Hazard {
    return addHazard(this.world, { shape: "circle", look, x, z, radius, delay, damage: this.e.damage * power, ...o });
  }
  /** A strip through (x, z) at an angle. */
  line(x: number, z: number, angle: number, length: number, half: number, delay: number, look: string, power: number, o: Partial<Hazard> = {}): Hazard {
    const [dx, dz] = [(Math.cos(angle) * length) / 2, (Math.sin(angle) * length) / 2];
    return addHazard(this.world, { shape: "line", look, x: x - dx, z: z - dz, x2: x + dx, z2: z + dz, radius: half, delay, damage: this.e.damage * power, ...o });
  }
  /** A ring that runs outwards over the floor. */
  wave(look: string, speed: number, reach: number, power: number, o: Partial<Hazard> = {}): Hazard {
    return addHazard(this.world, { shape: "wave", look, x: this.e.x, z: this.e.z, radius: this.e.radius * 0.8, speed, reach, damage: this.e.damage * power, ...o });
  }
  /** Somewhere open around a point. */
  near(x: number, z: number, min: number, max: number): { x: number; z: number } {
    for (let i = 0; i < 8; i++) {
      const a = this.rng.range(0, TAU);
      const r = this.rng.range(min, max);
      const at = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r };
      if (!isBlocked(this.world, at.x, at.z, 0.4)) return at;
    }
    return { x, z };
  }

  /** Calls its helpers, unless there are plenty already. */
  helpers(n: number): void {
    const kit = BOSS_KITS[this.e.def.id];
    if (!kit || this.world.enemies.length > 70) return;
    const name = kit.minionName;
    for (let i = 0; i < n; i++) {
      const at = this.near(this.e.x, this.e.z, 2, 3.4);
      spawnEnemy(this.world, kit.minion, at.x, at.z, name ? { label: () => tr(name.zh, name.en) } : {});
    }
  }
  shout(name: Bilingual): void {
    addEffect(this.world, "text", this.e.x, this.e.z - 2.2, 1, { y: this.e.y, text: tr(name.zh, name.en), color: "#ffd700", big: true });
  }
  stun(seconds: number): void {
    stunBoss(this.world, this.e, seconds);
  }
  shake(v: number): void {
    this.world.screenShake = Math.max(this.world.screenShake, v);
  }
  /** Ends the move under way. */
  stop(): void {
    this.ai.t = Infinity;
  }
  /** Is the player looking at the boss? */
  watched(): boolean {
    return Math.abs(angleDiff(this.p.facing, Math.atan2(this.e.z - this.p.z, this.e.x - this.p.x))) < 1.15;
  }
}
