import { angleDiff } from "../core/math";
import { hurtPlayer, killEnemy } from "./combat";
import { addEffect, nextId } from "./entities";
import { launch } from "./player";
import { heightAt } from "./terrain";
import type { World } from "./types";

/**
 * Attacks on the ground: marked first (`delay`), then they strike once, and
 * some stay for a while (`hold`). A wave is a ring that runs over the floor;
 * jumping over it, or standing on something, keeps the player clear.
 */
export interface Hazard {
  id: number;
  /** Which drawing it uses (render/bossFx.ts). */
  look: string;
  shape: "circle" | "line" | "wave";
  x: number;
  z: number;
  /** Lines end here. */
  x2: number;
  z2: number;
  /** Circle: radius. Line: half its width. Wave: how far out the ring is now. */
  radius: number;
  /** Seconds until it strikes, and the full wait (for drawing). */
  delay: number;
  wait: number;
  /** Seconds it stays on the ground after striking, and the full time. */
  hold: number;
  stay: number;
  damage: number;
  /** Knocks the player through the air: speed and lift. */
  knock: number;
  lift: number;
  /** Share of speed it takes away. */
  slow: number;
  /** Waves: speed of the ring (below 0 = closing in) and where it ends. */
  speed: number;
  reach: number;
  /** Waves: middle and half width of the safe opening. */
  gap: { angle: number; half: number } | null;
  /** Sticks to the player until this many seconds before it strikes. */
  follow: number | null;
  /** Sits on this enemy, and takes it along when it strikes. */
  on: number | null;
  /** For the drawing: which one of a series this is. */
  n: number;
  /** Has already caught the player. */
  hit: boolean;
}

/** The ring of a wave is this thick, and this high off the ground. */
const WAVE_WIDTH = 0.45;
const WAVE_HEIGHT = 0.7;

export function addHazard(world: World, init: Partial<Hazard> & Pick<Hazard, "look" | "shape" | "x" | "z">): Hazard {
  const h: Hazard = {
    id: nextId(world), x2: init.x, z2: init.z, radius: 1, delay: 0, wait: 0, hold: 0, stay: 0, damage: 0, knock: 0, lift: 0,
    slow: 0, speed: 0, reach: 0, gap: null, follow: null, on: null, n: 0, hit: false, ...init,
  };
  h.wait = h.delay;
  h.stay = h.hold;
  world.hazards.push(h);
  return h;
}

/** Distance from the player to the middle line of a hazard. */
function distanceTo(h: Hazard, x: number, z: number): number {
  if (h.shape !== "line") return Math.hypot(x - h.x, z - h.z);
  const [dx, dz] = [h.x2 - h.x, h.z2 - h.z];
  const k = Math.max(0, Math.min(1, ((x - h.x) * dx + (z - h.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - h.x - dx * k, z - h.z - dz * k);
}

function touches(world: World, h: Hazard): boolean {
  const p = world.player;
  // the height of the ground here: up on a car or in the air is out of reach
  if (p.y > heightAt(world.terrain, p.x, p.z) + WAVE_HEIGHT) return false;
  const d = distanceTo(h, p.x, p.z);
  if (h.shape !== "wave") return d < h.radius + p.radius * 0.5;
  if (h.gap && Math.abs(angleDiff(Math.atan2(p.z - h.z, p.x - h.x), h.gap.angle)) < h.gap.half) return false;
  return Math.abs(d - h.radius) < WAVE_WIDTH + p.radius * 0.5;
}

function catchPlayer(world: World, h: Hazard): void {
  const p = world.player;
  if (h.slow > 0 && p.dashT <= 0) {
    p.slowAmt = Math.max(p.slowAmt, h.slow);
    p.slowT = Math.max(p.slowT, 0.35);
  }
  if (h.damage > 0 && hurtPlayer(world, h.damage)) {
    h.hit = true;
    if (h.knock > 0) launch(world, p.x - h.x || 0.01, p.z - h.z, h.knock, h.lift);
  }
}

export function updateHazards(world: World, dt: number): void {
  if (!world.hazards.length) return;
  const p = world.player;
  const done = new Set<Hazard>();
  for (const h of [...world.hazards]) {
    if (h.on !== null) {
      const e = world.enemies.find((x) => x.id === h.on);
      if (!e || e.dead) {
        done.add(h);
        continue;
      }
      h.x = e.x;
      h.z = e.z;
    }
    if (h.delay > 0) {
      if (h.follow !== null && h.delay > h.follow) {
        const k = 1 - Math.exp(-dt * 7);
        h.x += (p.x - h.x) * k;
        h.z += (p.z - h.z) * k;
      }
      h.delay -= dt;
      if (h.delay > 0) continue;
      h.delay = 0;
      if (h.shape !== "wave") {
        addEffect(world, "burst", h.x, h.z, 0.45, { x2: h.x2, z2: h.z2, radius: h.radius, text: h.look, angle: h.n, big: h.shape === "line" });
        world.screenShake = Math.max(world.screenShake, Math.min(0.6, h.radius * 0.18));
        if (h.on !== null) {
          const e = world.enemies.find((x) => x.id === h.on);
          if (e) killEnemy(world, e);
        }
        if (touches(world, h)) catchPlayer(world, h);
        if (h.hold <= 0) done.add(h);
      }
      continue;
    }
    if (h.shape === "wave") {
      h.radius += h.speed * dt;
      if (h.speed > 0 ? h.radius >= h.reach : h.radius <= h.reach) done.add(h);
      else if (!h.hit && touches(world, h)) catchPlayer(world, h);
      continue;
    }
    h.hold -= dt;
    if (h.hold <= 0) done.add(h);
    else if (touches(world, h)) catchPlayer(world, h);
  }
  world.hazards = world.hazards.filter((h) => !done.has(h));
}
