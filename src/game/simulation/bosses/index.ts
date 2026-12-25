import { addEffect } from "../entities";
import type { Enemy, World } from "../types";
import { cucumber, shiba, vet } from "./city";
import { boar, croc, owner } from "./forest";
import { Boss, newAi, type Plan } from "./kit";
import { ceo, manager, printer } from "./office";
import { tutor } from "./tutor";

/**
 * How each boss fights. A plan says how eager a boss is (`rest`), how it walks
 * and what it can do; this file runs it. The scenes at the HP gates are in
 * bossScenes.ts, the drawings in render/bossFx.ts.
 */
export const PLANS: Record<string, Plan> = {
  boss: vet, b_cucumber: cucumber, b_shiba: shiba,
  b_owner: owner, b_boar: boar, b_croc: croc,
  b_printer: printer, b_manager: manager, b_ceo: ceo,
  b_tutor: tutor,
};

/** Nobody gets away: this far for this long, and the boss jumps after the player. */
const LEASH = 18;
const LEASH_TIME = 3;
const LEAP = "leap";
const LEAP_TIME = 1.3;

function choose(b: Boss, plan: Plan): string {
  const asked = plan.next?.(b);
  if (asked) return asked;
  const open = Object.entries(plan.moves).filter(([id, m]) => m.weight > 0 && id !== b.ai.last && (!m.when || m.when(b)));
  return b.rng.weighted(open.map(([id, m]) => ({ item: id, weight: m.weight })));
}

/** Jumps out of the picture and lands beside the player. */
function leap(b: Boss): void {
  const { ai, e, p } = b;
  if (b.at(0)) Object.assign(ai, b.near(p.x, p.z, 2.4, 3.6));
  ai.pose = "raise";
  if (b.between(0.3, LEAP_TIME)) {
    const left = LEAP_TIME - ai.t + b.dt;
    b.vx = (ai.x - e.x) / left;
    b.vz = (ai.z - e.z) / left;
    ai.lift = Math.sin(((ai.t - 0.3) / (LEAP_TIME - 0.3)) * Math.PI) * 9;
  }
  if (b.at(0.4)) b.circle(ai.x, ai.z, 2, LEAP_TIME - 0.4, "shock", 0.6);
}

/** One step of a boss. Returns the speed it wants to move with. (nx, nz) is the way to the player. */
export function updateBoss(world: World, e: Enemy, dt: number, nx: number, nz: number, dist: number): { vx: number; vz: number } {
  const plan = PLANS[e.def.id];
  if (!plan) return { vx: 0, vz: 0 };
  const ai = (e.ai ??= newAi(1.2));
  const went = Math.hypot(e.x - ai.fromX, e.z - ai.fromZ);
  ai.blocked = ai.speed > 4 && went < ai.speed * dt * 0.3;
  ai.fromX = e.x;
  ai.fromZ = e.z;
  ai.speed = 0;
  if (ai.due) return { vx: 0, vz: 0 }; // waiting for its scene
  if (ai.stun > 0) {
    ai.stun -= dt;
    ai.pose = ai.stun > 0 ? "stun" : "";
    return { vx: 0, vz: 0 };
  }
  const b = new Boss(world, e, ai, dt, nx, nz, dist);
  ai.farT = dist > LEASH ? ai.farT + dt : 0;
  ai.was = ai.t;
  ai.t += dt;
  ai.pose = "";
  if (ai.move === null) {
    ai.face = b.aim;
    ai.rest -= dt;
    plan.walk(b);
    if (ai.farT > LEASH_TIME) begin(b, LEAP);
    else if (ai.rest <= 0 && dist < LEASH) begin(b, choose(b, plan));
  } else {
    ai.face = b.aim;
    const move = plan.moves[ai.move];
    if (move) move.run(b);
    else leap(b);
    const time = move ? (typeof move.time === "number" ? move.time : move.time(b)) : LEAP_TIME;
    if (ai.move !== null && ai.t >= time) Object.assign(ai, { last: ai.move, move: null, t: 0, was: 0, rest: plan.rest(b), lift: 0, roll: 0, hidden: false, pose: "" });
  }
  const ease = 1 - e.slowAmt * 0.5;
  ai.speed = Math.hypot(b.vx, b.vz);
  return { vx: b.vx * ease, vz: b.vz * ease };
}

function begin(b: Boss, id: string): void {
  const { ai, world, e } = b;
  Object.assign(ai, { move: id, t: 0, was: 0, farT: 0 });
  if (id !== LEAP) ai.count++;
  const name = PLANS[e.def.id]?.moves[id]?.name;
  if (name) b.shout(name);
  else addEffect(world, "burst", e.x, e.z, 0.4, { y: e.y, radius: 1.6, text: "shock" });
}

/** The player ran into a boss: its own trick, if it has one. True = no plain contact damage. */
export function touchBoss(world: World, e: Enemy, dt: number, vx: number, vz: number, dist: number): boolean {
  const ai = e.ai;
  const plan = PLANS[e.def.id];
  if (!ai || !plan) return false;
  if (ai.hidden || ai.lift > 1.2 || ai.stun > 0 || ai.due) return true;
  const b = new Boss(world, e, ai, dt, 0, 0, dist);
  b.vx = vx;
  b.vz = vz;
  return plan.touch?.(b) ?? false;
}
