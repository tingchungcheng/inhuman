import type { AreaId } from "../../i18n/mapText";
import { BUILDING_THEMES } from "../content/buildings";
import type { EventDef } from "../content/types";
import type { Random } from "../core/Random";
import type { Rect } from "../core/math";
import type { GeneratedMap } from "./mapgen";
import { CURB, Ground, type Plateau, type Ramp, type RoadSeg, type Terrain } from "./terrain";
import type { Building, MapEvent } from "./types";

/**
 * "KL City District · Stage 01" — the hand-designed main map, following the
 * team's top-down layout sketch:
 *
 *   Parking (Lv +2)      [B exit]      Universiti (Lv +1)
 *   Mall (Lv 0)       Central Plaza     Kopitiam (Lv 0)
 *   Riverside Park (Lv -1)  [A spawn]   Construction (Lv -1)
 *
 * The layout is fixed; trees, cars, crates and map events still vary per run.
 */

export const LEVEL = {
  low: -1.05,
  ground: CURB,
  high: 1.35,
  top: 2.55,
  water: -1.65,
} as const;

const HALF = 40;

export const DISTRICT_ROADS: RoadSeg[] = [
  { dir: "v", c: 0, a: -40, b: -10 }, // north spoke to exit B
  { dir: "v", c: 0, a: 17, b: 39 }, // south spoke from spawn A
  { dir: "h", c: -9, a: -15, b: 15 }, // plaza ring
  { dir: "h", c: 16, a: -15, b: 15 },
  { dir: "v", c: -15, a: -9, b: 16 },
  { dir: "v", c: 15, a: -9, b: 16 },
  { dir: "h", c: 4, a: -40, b: -15 }, // west road past the mall
  { dir: "h", c: 12, a: 15, b: 39 }, // east road past the kopitiam
];

export function generateDistrictTerrain(): Terrain {
  const size = HALF * 2;
  const N = size * size;
  const t: Terrain = {
    half: HALF,
    size,
    height: new Float32Array(N).fill(LEVEL.ground),
    kind: new Uint8Array(N).fill(Ground.Paving),
    region: new Int16Array(N).fill(-1),
    plateaus: [],
    roadsX: [],
    roadsZ: [],
    roads: DISTRICT_ROADS,
    riverZ: null,
  };
  const idx = (x: number, z: number) => (z + HALF) * size + (x + HALF);
  const inside = (x: number, z: number) => x >= -HALF && z >= -HALF && x < HALF && z < HALF;
  /** Fill world cells x0..x1, z0..z1 (inclusive). */
  const fill = (x0: number, x1: number, z0: number, z1: number, kind: Ground, h: number, region = -1) => {
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      if (!inside(x, z)) continue;
      const i = idx(x, z);
      t.kind[i] = kind;
      t.height[i] = h;
      t.region[i] = region;
    }
  };

  // Roads
  for (const r of DISTRICT_ROADS) {
    if (r.dir === "v") fill(r.c - 2, r.c + 2, r.a, r.b, Ground.Road, 0);
    else fill(r.a, r.b, r.c - 2, r.c + 2, Ground.Road, 0);
  }
  // Sidewalks hug every road
  for (let z = -HALF; z < HALF; z++) for (let x = -HALF; x < HALF; x++) {
    const i = idx(x, z);
    if (t.kind[i] === Ground.Road) continue;
    let near = false;
    for (let dz = -3; dz <= 3 && !near; dz++) for (let dx = -3; dx <= 3 && !near; dx++) {
      if (inside(x + dx, z + dz) && t.kind[idx(x + dx, z + dz)] === Ground.Road) near = true;
    }
    if (near) t.kind[i] = Ground.Sidewalk;
  }

  // Central plaza (Lv 0) with lawn planters in the corners
  fill(-11, 11, -5, 12, Ground.Paving, LEVEL.ground);
  for (const [x0, z0] of [[-10, -4], [8, -4], [-10, 9], [8, 9]] as const) fill(x0, x0 + 2, z0, z0 + 2, Ground.Grass, LEVEL.ground + 0.15);
  // Lawns south of the plaza, either side of the spawn road
  fill(6, 16, 20, 36, Ground.Grass, LEVEL.ground + 0.15);
  fill(-17, -6, 21, 34, Ground.Grass, LEVEL.ground + 0.15);

  const plateaus: Plateau[] = [];
  const addPlateau = (rect: Rect, height: number, area: AreaId, kind: Ground, cells: [number, number, number, number]) => {
    const id = plateaus.length;
    fill(cells[0], cells[1], cells[2], cells[3], kind, height, id);
    const p: Plateau = { id, rect, height, ramps: [], area };
    plateaus.push(p);
    return p;
  };
  /**
   * Stairs of `n` steps, 3 wide, starting next to the foot cell (fx,fz) and
   * climbing along (dx,dz) to the plateau.
   */
  const stairs = (p: Plateau, fx: number, fz: number, dx: number, dz: number, n: number, from: number) => {
    for (let s = 1; s <= n; s++) {
      for (let k = -1; k <= 1; k++) {
        const x = fx + dx * s + (dz !== 0 ? k : 0);
        const z = fz + dz * s + (dx !== 0 ? k : 0);
        if (!inside(x, z)) continue;
        const i = idx(x, z);
        t.kind[i] = Ground.Stairs;
        t.height[i] = from + ((p.height - from) * s) / (n + 1);
        t.region[i] = -2;
      }
    }
    const ramp: Ramp = { bx: fx + 0.5, bz: fz + 0.5, tx: fx + dx * (n + 2) + 0.5, tz: fz + dz * (n + 2) + 0.5 };
    // the foot and landing cells must be plain walkable ground
    for (let k = -1; k <= 1; k++) {
      const x = fx + (dz !== 0 ? k : 0);
      const z = fz + (dx !== 0 ? k : 0);
      if (inside(x, z) && t.kind[idx(x, z)] !== Ground.Road) t.height[idx(x, z)] = from;
    }
    p.ramps.push(ramp);
  };

  // Parking deck (Lv +2), top-left
  const parking = addPlateau({ x: -27.5, z: -26.5, w: 19, d: 17 }, LEVEL.top, "parking", Ground.Plateau, [-37, -19, -35, -19]);
  stairs(parking, -11, -23, -1, 0, 7, LEVEL.ground); // east stairs, up towards -x
  stairs(parking, -23, -11, 0, -1, 7, LEVEL.ground); // south stairs, up towards -z

  // University terrace (Lv +1), top-right
  const uni = addPlateau({ x: 22, z: -26.5, w: 34, d: 21 }, LEVEL.high, "campus", Ground.Paving, [5, 38, -37, -17]);
  fill(8, 11, -21, -19, Ground.Grass, LEVEL.high + 0.15, uni.id);
  fill(30, 33, -21, -19, Ground.Grass, LEVEL.high + 0.15, uni.id);
  stairs(uni, 22, -12, 0, -1, 4, LEVEL.ground);
  stairs(uni, 35, -12, 0, -1, 4, LEVEL.ground);

  // Riverside park (Lv -1), bottom-left, with the river along its edge
  const park = addPlateau({ x: -30, z: 25, w: 20, d: 30 }, LEVEL.low, "riverside", Ground.Grass, [-40, -21, 10, 39]);
  for (let z = 10; z < HALF; z++) for (let x = -HALF; x <= -21; x++) {
    const shore = 31 + Math.round(Math.sin(x * 0.35) * 1.5);
    if (z >= shore || (x < -33 && z >= 25)) {
      const i = idx(x, z);
      t.kind[i] = Ground.Water;
      t.height[i] = LEVEL.water;
    }
  }
  fill(-20, -6, 37, 39, Ground.Water, LEVEL.water); // river runs on below the lawns
  stairs(park, -29, 9, 0, 1, 4, LEVEL.ground); // from the west road, down towards +z
  stairs(park, -20, 20, -1, 0, 4, LEVEL.ground); // from the ring road side, down towards -x

  // Construction pit (Lv -1), bottom-right
  const site = addPlateau({ x: 29, z: 29, w: 22, d: 22 }, LEVEL.low, "site", Ground.Dirt, [18, 39, 18, 39]);
  fill(18, 39, 37, 39, Ground.Water, LEVEL.water); // flooded trench
  stairs(site, 27, 17, 0, 1, 4, LEVEL.ground);
  stairs(site, 17, 30, 1, 0, 4, LEVEL.ground);

  t.plateaus = plateaus;
  return t;
}

/** A random set of events with at least one guaranteed (healing) one in it. */
export function pickEvents(rng: Random, events: readonly EventDef[], n: number): EventDef[] {
  const out = rng.sample(events, Math.min(events.length, n));
  const sure = events.filter((e) => e.guaranteed);
  if (sure.length > 0 && out.length > 0 && !out.some((e) => e.guaranteed)) out[0] = rng.pick(sure);
  return out;
}

export function generateDistrictMap(rng: Random, events: readonly EventDef[], nextId: () => number, eventCount: number): GeneratedMap {
  const terrain = generateDistrictTerrain();
  const theme = (id: string) => {
    const th = BUILDING_THEMES.find((b) => b.id === id);
    if (!th) throw new Error(`theme ${id}`);
    return th;
  };
  const heightAt = (x: number, z: number) => terrain.height[(Math.floor(z) + HALF) * terrain.size + Math.floor(x) + HALF] ?? 0;
  const place = (id: string, x: number, z: number, w: number, d: number, height: number): Building => {
    const th = theme(id);
    return { id: nextId(), themeId: th.id, style: th.style, rect: { x, z, w, d }, base: heightAt(x, z), height, color: th.color, roof: th.roof };
  };
  const buildings: Building[] = [
    place("university", 21.5, -29.5, 20, 9, 5.4),
    place("kopitiam", 31, 4, 11, 5.5, 3.8),
    place("mall", -33, -8, 12, 11, 4.6),
    place("construction", 34, 30, 7, 6, 5),
    {
      id: nextId(),
      themeId: "fountain",
      style: "fountain",
      rect: { x: 0.5, z: 3.5, w: 4.4, d: 4.4 },
      base: LEVEL.ground,
      height: 1.6,
      color: "#d9d2c3",
      roof: "#4fb3e8",
    },
  ];

  // Map events: dashed "event" spots from the layout, a random subset each run.
  const spots: [number, number][] = [
    [6.4, -0.2], [-6.2, 7.2], [31, 9], [-28, -27], [13, -21], [-30, 18], [26, 28.3], [11, 27], [-33, 0.5], [-11, 28], [28, -20],
  ];
  const mapEvents: MapEvent[] = [];
  const picks = rng.sample(spots, Math.min(eventCount, spots.length));
  const defs = pickEvents(rng, events, picks.length);
  picks.forEach(([x, z], i) => {
    const def = defs[i % defs.length];
    if (def) mapEvents.push({ id: nextId(), def, x, z, radius: 1.6, used: false });
  });

  return { terrain, buildings, mapEvents, spawn: { x: 0.5, z: 36 }, exit: { x: 0.5, z: -38 } };
}
