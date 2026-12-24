import type { AreaId } from "../../i18n/mapText";
import type { Biome } from "../content/stages";
import type { Random } from "../core/Random";
import type { Rect } from "../core/math";

/**
 * Gameplay terrain on a 1×1 grid. This is the authority for floor height and
 * what can be walked on; the renderer only draws it.
 */
export const Ground = {
  Grass: 0,
  Road: 1,
  Plaza: 2,
  Dirt: 3,
  Water: 4,
  Stairs: 5,
  Plateau: 6,
  Sidewalk: 7,
  Bridge: 8,
  Paving: 9,
} as const;
export type Ground = (typeof Ground)[keyof typeof Ground];

export interface Ramp {
  /** Point at the foot of the stairs (ground level). */
  bx: number;
  bz: number;
  /** Point at the top of the stairs (on the plateau). */
  tx: number;
  tz: number;
}

export interface RoadSeg {
  dir: "v" | "h";
  c: number;
  a: number;
  b: number;
}

/** Full-length road lines (random city / proto) as segments. */
export function linesToSegments(t: Terrain): RoadSeg[] {
  return [
    ...t.roadsX.map((c) => ({ dir: "v" as const, c, a: -t.half, b: t.half - 1 })),
    ...t.roadsZ.map((c) => ({ dir: "h" as const, c, a: -t.half, b: t.half - 1 })),
  ];
}

export interface Plateau {
  id: number;
  rect: Rect;
  height: number;
  ramps: Ramp[];
  area: AreaId;
}

export interface Terrain {
  /** Decides colours, scenery and what the ground kinds look like; "city" when missing. */
  biome?: Biome;
  half: number;
  size: number;
  height: Float32Array;
  kind: Uint8Array;
  /** Plateau id per cell, -1 for ground level, -2 for stairs. */
  region: Int16Array;
  plateaus: Plateau[];
  roadsX: number[];
  roadsZ: number[];
  /** Road centre-line segments (5 wide). "v" runs along z at x=c, "h" runs along x at z=c; a..b is the extent. */
  roads: RoadSeg[];
  /** Partition walls: nobody jumps over them, whatever they pick up. */
  walls?: Rect[];
  /** Water channel centre line samples (x → z) for the renderer. */
  riverZ: number | null;
}

/** Max height difference that can be walked over without stairs. */
export const STEP_HEIGHT = 0.55;
const PLATEAU_HEIGHT = 2.4;
const WATER_HEIGHT = -0.7;
/** How tall partition walls are drawn; low enough to see the aisle behind them. */
export const WALL_HEIGHT = 1.9;
/** Pavement height above the road surface. */
export const CURB = 0.15;

export function cellIndex(t: Terrain, x: number, z: number): number {
  const cx = Math.floor(x + t.half);
  const cz = Math.floor(z + t.half);
  if (cx < 0 || cz < 0 || cx >= t.size || cz >= t.size) return -1;
  return cz * t.size + cx;
}

export function heightAt(t: Terrain, x: number, z: number): number {
  const i = cellIndex(t, x, z);
  return i < 0 ? 0 : (t.height[i] ?? 0);
}

export function kindAt(t: Terrain, x: number, z: number): Ground {
  const i = cellIndex(t, x, z);
  return i < 0 ? Ground.Grass : ((t.kind[i] ?? 0) as Ground);
}

export function regionAt(t: Terrain, x: number, z: number): number {
  const i = cellIndex(t, x, z);
  return i < 0 ? -1 : (t.region[i] ?? -1);
}

export function isWalkableCell(t: Terrain, x: number, z: number): boolean {
  const i = cellIndex(t, x, z);
  return i >= 0 && t.kind[i] !== Ground.Water;
}

/** Can a ground unit step from (ax,az) to (bx,bz)? Flyers ignore terrain. */
export function canStep(t: Terrain, ax: number, az: number, bx: number, bz: number): boolean {
  const j = cellIndex(t, bx, bz);
  if (j < 0) return false;
  if (t.kind[j] === Ground.Water) return false;
  const i = cellIndex(t, ax, az);
  if (i === j || i < 0) return true;
  return Math.abs((t.height[j] ?? 0) - (t.height[i] ?? 0)) <= STEP_HEIGHT;
}

// ------------------------------------------------------------ generation

function valueNoise(rng: Random, size: number, cell: number): (x: number, z: number) => number {
  const n = Math.ceil(size / cell) + 2;
  const grid = new Float32Array(n * n);
  for (let i = 0; i < grid.length; i++) grid[i] = rng.next();
  const at = (x: number, z: number) => grid[z * n + x] ?? 0;
  return (x, z) => {
    const fx = x / cell;
    const fz = z / cell;
    const x0 = Math.floor(fx);
    const z0 = Math.floor(fz);
    const tx = fx - x0;
    const tz = fz - z0;
    const sx = tx * tx * (3 - 2 * tx);
    const sz = tz * tz * (3 - 2 * tz);
    const a = at(x0, z0) + (at(x0 + 1, z0) - at(x0, z0)) * sx;
    const b = at(x0, z0 + 1) + (at(x0 + 1, z0 + 1) - at(x0, z0 + 1)) * sx;
    return a + (b - a) * sz;
  };
}

export function generateTerrain(rng: Random, half: number): Terrain {
  const size = half * 2;
  const N = size * size;
  const t: Terrain = {
    half,
    size,
    height: new Float32Array(N),
    kind: new Uint8Array(N),
    region: new Int16Array(N).fill(-1),
    plateaus: [],
    roadsX: [],
    roadsZ: [],
    roads: [],
    riverZ: null,
  };
  const idx = (cx: number, cz: number) => cz * size + cx;
  const world = (c: number) => c - half + 0.5;

  // 1. Gentle rolling ground, quantised so it reads as voxels.
  const hills = valueNoise(rng, size, 12);
  const patches = valueNoise(rng, size, 5);
  for (let cz = 0; cz < size; cz++) {
    for (let cx = 0; cx < size; cx++) {
      // City ground: paved streets with raised park lawns.
      // Pavement sits a curb (0.15) above the road; lawns are raised planters.
      const park = patches(cx, cz) > 0.56;
      const h = CURB + Math.max(0, hills(cx, cz) - 0.45) * 1.2 + (park ? 0.15 : 0);
      t.height[idx(cx, cz)] = Math.round(h / 0.15) * 0.15;
      t.kind[idx(cx, cz)] = park ? Ground.Grass : Ground.Paving;
    }
  }

  // 3. Roads: a loose grid
  t.roadsX = [-20 + rng.int(-4, 4), 0, 20 + rng.int(-4, 4)];
  t.roadsZ = [-20 + rng.int(-4, 4), 0, 20 + rng.int(-4, 4)];
  const paintRoad = (cx: number, cz: number) => {
    if (cx < 0 || cz < 0 || cx >= size || cz >= size) return;
    t.kind[idx(cx, cz)] = Ground.Road;
    t.height[idx(cx, cz)] = 0;
  };
  for (const rx of t.roadsX) for (let cz = 0; cz < size; cz++) for (let d = -2; d <= 2; d++) paintRoad(rx + half + d, cz);
  for (const rz of t.roadsZ) for (let cx = 0; cx < size; cx++) for (let d = -2; d <= 2; d++) paintRoad(cx, rz + half + d);
  // Ease the ground down towards the roads so every curb stays walkable.
  for (let cz = 0; cz < size; cz++) {
    for (let cx = 0; cx < size; cx++) {
      const i = idx(cx, cz);
      if (t.kind[i] === Ground.Road) continue;
      const x = cx - half;
      const z = cz - half;
      let d = 99;
      for (const rx of t.roadsX) d = Math.min(d, Math.abs(x - rx) - 2);
      for (const rz of t.roadsZ) d = Math.min(d, Math.abs(z - rz) - 2);
      const cap = CURB + Math.max(0, d - 1) * 0.3;
      t.height[i] = Math.min(t.height[i] ?? 0, cap);
    }
  }

  // 4. A river (sungai) between two horizontal roads, with bridges where roads cross.
  const zA = t.roadsZ[0] ?? -20;
  const zB = t.roadsZ[1] ?? 0;
  const zC = t.roadsZ[2] ?? 20;
  const between = rng.chance(0.5) ? [zA, zB] : [zB, zC];
  const riverZ = Math.round(((between[0] ?? 0) + (between[1] ?? 0)) / 2);
  t.riverZ = riverZ;
  const phase = rng.range(0, Math.PI * 2);
  for (let cx = 0; cx < size; cx++) {
    const centre = riverZ + half + Math.round(Math.sin(cx * 0.12 + phase) * 2.2);
    for (let d = -2; d <= 2; d++) {
      const cz = centre + d;
      if (cz < 0 || cz >= size) continue;
      const i = idx(cx, cz);
      if (t.kind[i] === Ground.Road) {
        t.kind[i] = Ground.Bridge;
        t.height[i] = 0.3;
      } else if (Math.abs(d) <= 1) {
        t.kind[i] = Ground.Water;
        t.height[i] = WATER_HEIGHT;
      } else {
        t.kind[i] = Ground.Dirt; // concrete river bank
        t.height[i] = CURB;
      }
    }
  }

  // 5. Plateaus (raised hills / car-park decks) reached by stairs.
  const areas = ["station", "skybridge", "rooftop"] as const;
  for (let tries = 0; tries < 200 && t.plateaus.length < 3; tries++) {
    const w = rng.int(6, 10);
    const d = rng.int(5, 8);
    const cx0 = rng.int(7, size - w - 7);
    const cz0 = rng.int(7, size - d - 7);
    // The deck sits on plain ground; its stairs may run onto pavement or road.
    let ok = Math.abs(cx0 + w / 2 - half) > 9 || Math.abs(cz0 + d / 2 - half) > 9;
    for (let cz = cz0 - 6; cz < cz0 + d + 6 && ok; cz++) {
      for (let cx = cx0 - 6; cx < cx0 + w + 6 && ok; cx++) {
        if (cx < 0 || cz < 0 || cx >= size || cz >= size) continue;
        const k = t.kind[idx(cx, cz)];
        const inner = cx >= cx0 - 1 && cx < cx0 + w + 1 && cz >= cz0 - 1 && cz < cz0 + d + 1;
        if (inner && k !== Ground.Grass && k !== Ground.Paving) ok = false;
        if (k === Ground.Water || k === Ground.Bridge || k === Ground.Plaza) ok = false;
        if (t.region[idx(cx, cz)] !== -1) ok = false;
      }
    }
    if (!ok) continue;
    const id = t.plateaus.length;
    const rect: Rect = { x: cx0 - half + w / 2, z: cz0 - half + d / 2, w, d };
    for (let cz = cz0; cz < cz0 + d; cz++) {
      for (let cx = cx0; cx < cx0 + w; cx++) {
        const i = idx(cx, cz);
        t.kind[i] = Ground.Plateau;
        t.height[i] = PLATEAU_HEIGHT;
        t.region[i] = id;
      }
    }
    // Two stairways on different sides.
    const sides = rng.sample([0, 1, 2, 3], 2);
    const ramps: Ramp[] = [];
    const steps = 5;
    for (const side of sides) {
      const along = side < 2 ? rng.int(cx0 + 2, cx0 + w - 4) : rng.int(cz0 + 2, cz0 + d - 4);
      const cellAt = (s: number, k: number): [number, number] => {
        if (side === 0) return [along + k, cz0 - 1 - s]; // north
        if (side === 1) return [along + k, cz0 + d + s]; // south
        if (side === 2) return [cx0 - 1 - s, along + k]; // west
        return [cx0 + w + s, along + k]; // east
      };
      for (let s = 0; s < steps; s++) {
        for (let k = 0; k < 3; k++) {
          const [cx, cz] = cellAt(s, k);
          // Steps climb evenly from whatever ground the stairs land on.
          const [fx, fz] = cellAt(steps, k);
          const foot = fx >= 0 && fz >= 0 && fx < size && fz < size ? (t.height[idx(fx, fz)] ?? 0) : 0;
          const h = foot + ((PLATEAU_HEIGHT - foot) * (steps - s)) / (steps + 1);
          const i = idx(cx, cz);
          t.kind[i] = Ground.Stairs;
          t.height[i] = h;
          t.region[i] = -2;
        }
      }
      const mid = along + 1.5;
      const off = steps + 1;
      if (side === 0) ramps.push({ bx: world(mid - 0.5), bz: world(cz0 - off), tx: world(mid - 0.5), tz: world(cz0 + 1) });
      else if (side === 1) ramps.push({ bx: world(mid - 0.5), bz: world(cz0 + d - 1 + off), tx: world(mid - 0.5), tz: world(cz0 + d - 2) });
      else if (side === 2) ramps.push({ bx: world(cx0 - off), bz: world(mid - 0.5), tx: world(cx0 + 1), tz: world(mid - 0.5) });
      else ramps.push({ bx: world(cx0 + w - 1 + off), bz: world(mid - 0.5), tx: world(cx0 + w - 2), tz: world(mid - 0.5) });
    }
    t.plateaus.push({ id, rect, height: PLATEAU_HEIGHT, ramps, area: areas[id % areas.length] ?? "skybridge" });
  }

  t.roads = linesToSegments(t);
  return t;
}

/** Flattens ground under a building footprint and returns the base height. */
export function flattenFor(t: Terrain, r: Rect, pad = 1): number {
  const x0 = Math.floor(r.x - r.w / 2 - pad + t.half);
  const x1 = Math.ceil(r.x + r.w / 2 + pad + t.half);
  const z0 = Math.floor(r.z - r.d / 2 - pad + t.half);
  const z1 = Math.ceil(r.z + r.d / 2 + pad + t.half);
  let sum = 0;
  let n = 0;
  for (let cz = z0; cz < z1; cz++) for (let cx = x0; cx < x1; cx++) {
    if (cx < 0 || cz < 0 || cx >= t.size || cz >= t.size) continue;
    sum += t.height[cz * t.size + cx] ?? 0;
    n++;
  }
  const base = n ? Math.round(sum / n / 0.15) * 0.15 : 0;
  for (let cz = z0; cz < z1; cz++) for (let cx = x0; cx < x1; cx++) {
    if (cx < 0 || cz < 0 || cx >= t.size || cz >= t.size) continue;
    const i = cz * t.size + cx;
    t.height[i] = base;
    if (t.kind[i] === Ground.Grass || t.kind[i] === Ground.Paving) t.kind[i] = Ground.Sidewalk;
  }
  return base;
}

/** True if the rect only covers plain ground (grass/dirt). */
export function rectIsPlainGround(t: Terrain, r: Rect, pad: number): boolean {
  const x0 = Math.floor(r.x - r.w / 2 - pad + t.half);
  const x1 = Math.ceil(r.x + r.w / 2 + pad + t.half);
  const z0 = Math.floor(r.z - r.d / 2 - pad + t.half);
  const z1 = Math.ceil(r.z + r.d / 2 + pad + t.half);
  for (let cz = z0; cz < z1; cz++) for (let cx = x0; cx < x1; cx++) {
    if (cx < 0 || cz < 0 || cx >= t.size || cz >= t.size) return false;
    const k = t.kind[cz * t.size + cx];
    if (k !== Ground.Grass && k !== Ground.Paving) return false;
  }
  return true;
}

/**
 * Hand-made visual test area: one crossroads with sidewalks and curbs, lawns
 * and pavement. Buildings are placed by the map generator.
 */
export function generateProtoTerrain(half: number): Terrain {
  const size = half * 2;
  const N = size * size;
  const t: Terrain = {
    half,
    size,
    height: new Float32Array(N).fill(CURB),
    kind: new Uint8Array(N).fill(Ground.Paving),
    region: new Int16Array(N).fill(-1),
    plateaus: [],
    roadsX: [0],
    roadsZ: [0],
    roads: [],
    riverZ: null,
  };
  for (let cz = 0; cz < size; cz++) {
    for (let cx = 0; cx < size; cx++) {
      const x = cx - half;
      const z = cz - half;
      const i = cz * size + cx;
      const onRoad = (x >= -2 && x <= 2) || (z >= -2 && z <= 2);
      if (onRoad) {
        t.kind[i] = Ground.Road;
        t.height[i] = 0;
        continue;
      }
      // 2-wide sidewalks hug the road; lawns fill the rest of each block
      const nearRoad = (x >= -5 && x <= 5) || (z >= -5 && z <= 5);
      if (nearRoad) {
        t.kind[i] = Ground.Sidewalk;
        continue;
      }
      const lawn = (x < 0 && z > 0) || Math.abs(x) > 22 || Math.abs(z) > 22;
      if (lawn) {
        t.kind[i] = Ground.Grass;
        t.height[i] = CURB + 0.15;
      }
    }
  }
  t.roads = linesToSegments(t);
  return t;
}
