import { addEffect } from "./entities";
import { FOREST_BRIDGES, riverMid } from "./stageMaps";
import { jumpSpeed } from "./stats";
import type { World } from "./types";

/**
 * Crocodiles and the boat in the forest river. Where they are depends only on
 * the game's clock, so the rules and the drawing (render/ambience.ts) always
 * agree. Coming down on one bounces the player back up, like a trampoline.
 */
export const CROC_COUNT = 8;
/** Index of the boat, after the crocodiles. */
export const BOAT = CROC_COUNT;

export interface Float {
  x: number;
  y: number;
  z: number;
  /** Turn about the y axis; the nose points along +x at 0. */
  yaw: number;
  /** 0 = afloat, 1 = under water, out of sight below a bridge. */
  under: number;
}

export function floatAt(i: number, time: number): Float {
  if (i === BOAT) {
    // between the first two bridges, to and fro
    const x = -13 + Math.sin(time * 0.05) * 8;
    return { x, y: -0.72, z: riverMid(x), yaw: Math.atan2(-0.6 * Math.cos(x * 0.12), 1), under: 0 };
  }
  const dir = i % 2 ? 1 : -1;
  const speed = 0.7 + (i % 4) * 0.16;
  const x = ((((-40 + i * 10.3 + dir * time * speed) + 41) % 82) + 82) % 82 - 41;
  // out of sight below the bridges and at both ends of the map
  const gap = Math.min(...FOREST_BRIDGES.map((b) => Math.abs(x - b - 0.5) - 2.9), 39.6 - Math.abs(x));
  const under = Math.max(0, Math.min(1, 1 - gap / 1.6));
  return { x, y: -0.8 - under * 0.75, z: riverMid(x) + dir * (0.75 + (i % 3) * 0.3), yaw: Math.atan2(-0.6 * Math.cos(x * 0.12) * dir, dir), under };
}

/** Seconds since somebody bounced on it, for the drawing. */
export const sinceBounce = (world: World, i: number, time: number): number => time - (world.floatHits[i] ?? -99);

/** Height of the top above the float's y at `along` its length, or null beside it. */
function topOf(i: number, along: number, across: number, r: number): number | null {
  if (i === BOAT) {
    if (Math.abs(along) > 1.45 + r || Math.abs(across) > 0.48 + r) return null;
    return Math.abs(along) < 0.75 + r ? 1.14 : 0.42;
  }
  return along > -0.95 - r && along < 1.5 + r && Math.abs(across) < 0.36 + r ? 0.34 : null;
}

/** Call while the player is falling. True when they came down on something and now fly up again. */
export function bounceOnFloat(world: World): boolean {
  if (world.terrain.biome !== "forest") return false;
  const p = world.player;
  for (let i = 0; i <= BOAT; i++) {
    const f = floatAt(i, world.time);
    if (f.under > 0.5) continue;
    const [dx, dz] = [p.x - f.x, p.z - f.z];
    if (Math.hypot(dx, dz) > 2.2) continue;
    const [c, s] = [Math.cos(f.yaw), Math.sin(f.yaw)];
    const top = topOf(i, dx * c - dz * s, dx * s + dz * c, p.radius);
    if (top === null || p.y > f.y + top) continue;
    p.vy = jumpSpeed(world.stats);
    p.peakY = p.y;
    p.airJumps = Math.max(0, Math.floor(world.stats.jumps));
    p.jumps++;
    world.floatHits[i] = world.time;
    addEffect(world, "ring", p.x, p.z, 0.45, { y: f.y + 0.3, radius: 1.5, color: "#c9f7ec" });
    return true;
  }
  return false;
}
