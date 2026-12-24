import { BODY_HEIGHT, SOLID_STEP, type SolidMap } from "./solids";
import { Ground, STEP_HEIGHT, type Terrain } from "./terrain";
import type { World } from "./types";

/**
 * Walking distance to the player from every cell, so ground mobs find their way
 * round cars and buildings and up the stairs. Shared by all of them and only
 * recomputed when the player changes cell.
 */
export interface FlowField {
  dist: Float32Array;
  /** 1 = ground mobs cannot stand here (water, or something solid on it). */
  blocked: Uint8Array;
  cell: number;
  queue: Int32Array;
}

/** How close to a solid the middle of a walkable cell may be. */
const CLEARANCE = 0.3;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const AROUND = [...SIDES, [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

export function createFlow(solids: SolidMap): FlowField {
  const t = solids.terrain;
  const blocked = new Uint8Array(t.size * t.size);
  for (let i = 0; i < blocked.length; i++) {
    const h = t.height[i] ?? 0;
    if (t.kind[i] === Ground.Water) blocked[i] = 1;
    else
      solids.near((i % t.size) - t.half + 0.5, Math.floor(i / t.size) - t.half + 0.5, CLEARANCE, (s) => {
        if (s.y1 > h + SOLID_STEP && s.y0 < h + BODY_HEIGHT) blocked[i] = 1;
      });
  }
  return { dist: new Float32Array(blocked.length), blocked, cell: -1, queue: new Int32Array(blocked.length) };
}

const cellOf = (t: Terrain, x: number, z: number) => {
  const at = (v: number) => Math.max(0, Math.min(t.size - 1, Math.floor(v + t.half)));
  return at(z) * t.size + at(x);
};

const walkable = (t: Terrain, a: number, b: number) => Math.abs((t.height[a] ?? 0) - (t.height[b] ?? 0)) <= STEP_HEIGHT;

export function updateFlow(world: World): void {
  const f = world.flow;
  const t = world.terrain;
  const start = cellOf(t, world.player.x, world.player.z);
  if (start === f.cell) return;
  f.cell = start;
  f.dist.fill(Infinity);
  f.dist[start] = 0;
  f.queue[0] = start;
  let tail = 1;
  for (let head = 0; head < tail; head++) {
    const i = f.queue[head]!;
    const cx = i % t.size;
    const cz = (i - cx) / t.size;
    for (const [dx, dz] of SIDES) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= t.size || nz >= t.size) continue;
      const n = nz * t.size + nx;
      if (f.dist[n] !== Infinity) continue;
      // standing on a roof or a car: spread out from under it to its edges
      if (!f.blocked[i] && (f.blocked[n] || !walkable(t, i, n))) continue;
      f.dist[n] = f.dist[i]! + 1;
      f.queue[tail++] = n;
    }
  }
}

/** A random open spot that takes about this many steps to walk to, or null if there is none. */
export function walkableSpot(world: World, minSteps: number, maxSteps: number): { x: number; z: number } | null {
  updateFlow(world);
  const { dist, blocked } = world.flow;
  const { size, half } = world.terrain;
  const spots: number[] = [];
  for (let i = 0; i < dist.length; i++) {
    if (dist[i]! < minSteps || dist[i]! > maxSteps || blocked[i]) continue;
    if (AROUND.every(([dx, dz]) => dist[i + dz * size + dx]! <= maxSteps + 2 && !blocked[i + dz * size + dx])) spots.push(i);
  }
  if (!spots.length) return null;
  const i = world.rng.pick(spots);
  return { x: (i % size) - half + 0.5, z: Math.floor(i / size) - half + 0.5 };
}

/** Can a ground mob walk in a straight line between two points? */
export function straightWay(world: World, ax: number, az: number, bx: number, bz: number): boolean {
  const { blocked } = world.flow;
  const t = world.terrain;
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.45);
  let prev = cellOf(t, ax, az);
  for (let k = 1; k <= n; k++) {
    const c = cellOf(t, ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n);
    if (c !== prev && (blocked[c] || !walkable(t, prev, c))) return false;
    prev = c;
  }
  return true;
}

/** Where a ground mob at (x,z) should walk next to reach the player. */
export function nextStep(world: World, x: number, z: number): { x: number; z: number } {
  const p = world.player;
  if (straightWay(world, x, z, p.x, p.z)) return p;
  const f = world.flow;
  const t = world.terrain;
  const i = cellOf(t, x, z);
  const cx = i % t.size;
  const cz = (i - cx) / t.size;
  const open = (a: number, b: number) => b >= 0 && b < t.size && a >= 0 && a < t.size && !f.blocked[b * t.size + a] && walkable(t, i, b * t.size + a);
  let best = f.blocked[i] ? Infinity : f.dist[i]!;
  let to = -1;
  for (const [dx, dz] of AROUND) {
    if (!open(cx + dx, cz + dz)) continue;
    // diagonals only when both corners are free
    if (dx !== 0 && dz !== 0 && !(open(cx + dx, cz) && open(cx, cz + dz))) continue;
    const n = (cz + dz) * t.size + cx + dx;
    if (f.dist[n]! < best) {
      best = f.dist[n]!;
      to = n;
    }
  }
  if (to < 0) return p;
  return { x: (to % t.size) - t.half + 0.5, z: Math.floor(to / t.size) - t.half + 0.5 };
}
