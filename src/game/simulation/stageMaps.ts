import type { BuildingId } from "../../i18n/mapText";
import { BLUEPRINTS } from "../content/blueprints";
import { BUILDING_THEMES } from "../content/buildings";
import {
  BUILDINGS_PER_LEVEL, CAT_EVENTS_PER_LEVEL, EVENTS_PER_LEVEL, STAGE_EVENTS_PER_LEVEL, buildOf,
  type Biome, type StageId,
} from "../content/stages";
import { itemRarity } from "../content/rarity";
import type { EventDef } from "../content/types";
import type { Random } from "../core/Random";
import type { Rect } from "../core/math";
import { generateDistrictTerrain } from "./district";
import type { GeneratedMap } from "./mapgen";
import { CURB, Ground, heightAt, type Terrain } from "./terrain";
import { terrainPainter } from "./terrainPainter";
import type { Building, MapEvent } from "./types";

/**
 * Maps of the campaign stages. Terrain and building plots are designed by hand
 * and the same every time; which signature buildings stand on which plot, and
 * the events, are drawn again for every level.
 */

type XZ = readonly [x: number, z: number];
/** A place for one building: centre, and the largest footprint that fits. */
type Plot = readonly [x: number, z: number, w: number, d: number];

interface Layout {
  terrain: () => Terrain;
  plots: Plot[];
  /** Where events can stand; more than a level needs. */
  spots: XZ[];
  spawn: XZ;
  /** Signature buildings that every level has, each in its own room. */
  rooms?: Partial<Record<BuildingId, Plot>>;
  /** Plots in the town half; the rest is jungle. The listed buildings go there, and only there. */
  town?: { plots: Plot[]; ids: BuildingId[] };
  /** Things that are always there and don't count as signature buildings. */
  fixed?: (nextId: () => number) => Building[];
}

const LOW = -1.05;
const HIGH = 1.35;
const TOP = 2.55;

/** A bridge: 3 wide, running along z across the water. */
function bridge(p: ReturnType<typeof terrainPainter>, x: number): void {
  for (let z = -40; z < 40; z++) for (let dx = -1; dx <= 1; dx++) if (p.t.kind[p.idx(x + dx, z)] === Ground.Water) p.set(x + dx, z, Ground.Bridge, 0.3);
}

function trail(p: ReturnType<typeof terrainPainter>, pts: XZ[], r: number, over: Ground): void {
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1]!;
    const [bx, bz] = pts[i]!;
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
    for (let k = 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n;
      const z = az + ((bz - az) * k) / n + Math.sin((x + az) * 0.45) * 0.7;
      for (let cz = Math.floor(z - r); cz <= z + r; cz++) for (let cx = Math.floor(x - r); cx <= x + r; cx++) {
        if (p.inside(cx, cz) && Math.hypot(cx + 0.5 - x, cz + 0.5 - z) <= r && p.t.kind[p.idx(cx, cz)] === over && p.t.region[p.idx(cx, cz)] === -1) p.t.kind[p.idx(cx, cz)] = Ground.Road;
      }
    }
  }
}

/** Middle of the river of the forest map. */
export const riverMid = (x: number): number => 4 + 5 * Math.sin(x * 0.12);
/** Where bridges cross it. */
export const FOREST_BRIDGES = [-26, 0, 26] as const;

/**
 * East Malaysia: a river winds across the middle with three bridges. South of it
 * lies an old river town with two streets; north of it the rainforest, with a
 * limestone hill (+2) between a swamp (-1) and a ridge (+1). The jungle comes
 * back over the river in the south-east, round a hillock (+1).
 */
export function forestTerrain(): Terrain {
  const p = terrainPainter({ kind: Ground.Grass, height: CURB, biome: "forest" });
  const { t, idx } = p;
  for (let x = -40; x < 40; x++) {
    const mid = riverMid(x);
    for (let z = -40; z < 40; z++) {
      const d = Math.abs(z + 0.5 - mid);
      if (d < 2.4) p.set(x, z, Ground.Water, LOW);
      else if (d < 3.5) p.set(x, z, Ground.Dirt, CURB);
    }
  }
  // the town: tiled ground with lawns, asphalt streets
  const paint = (x0: number, x1: number, z0: number, z1: number, kind: Ground) => {
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (t.kind[idx(x, z)] !== Ground.Water && z > riverMid(x)) t.kind[idx(x, z)] = kind;
  };
  for (let x = -40; x <= 17; x++) paint(x, x, Math.ceil(riverMid(x) + 3), 39, Ground.Sidewalk);
  for (const [x0, x1, z0, z1] of [[-40, -37, 23, 32], [-24, -21, 24, 32], [-9, -6, 24, 29], [14, 17, 24, 39], [-22, -5, 38, 39], [4, 8, 17, 18]] as const) paint(x0, x1, z0, z1, Ground.Grass);
  paint(-40, 17, 19, 21, Ground.Paving);
  paint(-40, 1, 34, 36, Ground.Paving);
  paint(-1, 1, 0, 39, Ground.Paving);
  paint(-27, -25, 0, 21, Ground.Paving);
  for (const x of FOREST_BRIDGES) bridge(p, x);
  const hill = p.plateau([-11, 12, -34, -20], TOP, "karst", Ground.Plateau);
  p.stairs(hill, 0, -12, 0, -1, 7, CURB);
  p.stairs(hill, 20, -27, -1, 0, 7, CURB);
  const ridge = p.plateau([22, 38, -32, -14], HIGH, "ridge", Ground.Grass);
  p.stairs(ridge, 30, -9, 0, -1, 4, CURB);
  p.stairs(ridge, 17, -18, 1, 0, 4, CURB);
  const swamp = p.plateau([-38, -20, -34, -16], LOW, "swamp", Ground.Grass);
  // shallow pools in the swamp's corners
  for (let z = -34; z <= -16; z++) for (let x = -38; x <= -20; x++) {
    if (Math.hypot((x + 36) / 3, (z + 19) / 2.6) < 1 || Math.hypot((x + 22.5) / 2.4, (z + 32) / 2.6) < 1) {
      t.kind[idx(x, z)] = Ground.Water;
      t.height[idx(x, z)] = LOW - 0.6;
    }
  }
  p.stairs(swamp, -15, -24, -1, 0, 4, CURB);
  p.stairs(swamp, -30, -11, 0, -1, 4, CURB);
  const mound = p.plateau([20, 36, 18, 33], HIGH, "hillock", Ground.Grass);
  p.stairs(mound, 15, 25, 1, 0, 4, CURB);
  p.stairs(mound, 28, 13, 0, 1, 4, CURB);
  // footpaths of the jungle side
  for (const path of [
    [[0, 4], [0, -13]],
    [[-26, 4], [-26, -9], [-14, -11], [0, -11]],
    [[18, 20], [23, 14], [26, 12], [26, -8], [14, -11], [0, -11]],
    [[-12, -11], [-15, -17], [-15, -24]],
    [[26, -8], [30, -8]],
    [[-26, -9], [-30, -10]],
    [[17, -11], [17, -18], [20, -27]],
  ] as XZ[][]) trail(p, path, 1.5, Ground.Grass);
  return t;
}

type Cells = readonly [x0: number, x1: number, z0: number, z1: number];

/** Rooms of the office floor (inner cells). What is left between them are the aisles, 3 cells wide. */
const OFFICE_ROOMS: Cells[] = [
  [-40, -23, -40, -23], [-17, -3, -40, -23], [3, 39, -40, -23], // meeting room, open office, the boss
  [-40, -23, -17, -13], [-40, -23, -7, -3], [-17, -3, -17, -3], [3, 7, -17, -3], [13, 17, -17, -3], [23, 39, -17, -3],
  [-40, -23, 3, 17], [-17, -13, 3, 7], [-7, -3, 3, 7], [-17, -13, 13, 17], [-7, -3, 13, 17], [3, 17, 3, 17], [23, 39, 3, 17],
  [-40, -23, 23, 39], [-17, -3, 23, 39], [3, 17, 23, 39], [23, 39, 23, 39], // ..., pantry
];
/** Gaps in the room walls. */
const OFFICE_DOORS: Cells[] = [
  [-22, -22, -32, -30], [-26, -24, -22, -22],
  [-18, -18, -32, -30], [-2, -2, -32, -30], [-11, -9, -22, -22],
  [2, 2, -32, -30], [9, 11, -22, -22], [19, 21, -22, -22], [29, 31, -22, -22],
  [-22, -22, -16, -14], [-31, -29, -18, -18], [-38, -36, -12, -12], [-38, -36, -8, -8], [-31, -29, -2, -2],
  [-11, -9, -18, -18], [-11, -9, -2, -2], [-18, -18, -11, -9], [-2, -2, -11, -9],
  [2, 2, -11, -9], [8, 8, -5, -3], [12, 12, -16, -14], [18, 18, -11, -9],
  [22, 22, -11, -9], [29, 31, -18, -18], [29, 31, -2, -2],
  [-22, -22, 9, 11], [-26, -24, 2, 2], [-26, -24, 18, 18],
  [-12, -12, 4, 6], [-8, -8, 4, 6], [-17, -15, 12, 12], [-5, -3, 12, 12], [-16, -14, 2, 2], [-2, -2, 4, 6], [-18, -18, 14, 16], [-6, -4, 18, 18],
  [2, 2, 9, 11], [18, 18, 9, 11], [9, 11, 2, 2], [9, 11, 18, 18],
  [26, 28, 2, 2], [22, 22, 3, 5], [26, 28, 18, 18],
  [-31, -29, 22, 22], [-22, -22, 30, 32],
  [-18, -18, 30, 32], [-2, -2, 30, 32], [-11, -9, 22, 22],
  [2, 2, 30, 32], [18, 18, 30, 32], [9, 11, 22, 22],
  [23, 25, 22, 22], [22, 22, 30, 32],
];
const WALL_THICK = 0.4;

/** Walls round the rooms, joined into long straight pieces that run through the middle of their cells. */
function officeWallRects(): Rect[] {
  const key = (x: number, z: number) => x * 1000 + z;
  const cells = new Set<number>();
  for (const [x0, x1, z0, z1] of OFFICE_ROOMS) {
    for (let x = x0 - 1; x <= x1 + 1; x++) for (const z of [z0 - 1, z1 + 1]) cells.add(key(x, z));
    for (let z = z0 - 1; z <= z1 + 1; z++) for (const x of [x0 - 1, x1 + 1]) cells.add(key(x, z));
  }
  for (const [x0, x1, z0, z1] of OFFICE_DOORS) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) cells.delete(key(x, z));
  const has = (x: number, z: number) => x >= -40 && z >= -40 && x < 40 && z < 40 && cells.has(key(x, z));
  const out: Rect[] = [];
  for (let c = -40; c < 40; c++) for (let a = -40; a < 40; a++) for (const alongX of [true, false]) {
    const on = (k: number) => (alongX ? has(k, c) : has(c, k));
    if (!on(a) || on(a - 1)) continue;
    let b = a;
    while (on(b + 1)) b++;
    if (b === a) continue;
    // up to the edge of the map, otherwise to the middle of the last cell
    const from = a === -40 ? -40 : a + 0.5 - WALL_THICK / 2;
    const to = b === 39 ? 40 : b + 0.5 + WALL_THICK / 2;
    const [mid, len] = [(from + to) / 2, to - from];
    out.push(alongX ? { x: mid, z: c + 0.5, w: len, d: WALL_THICK } : { x: c + 0.5, z: mid, w: WALL_THICK, d: len });
  }
  return out;
}

/**
 * The office floor: rooms with walls, and long narrow aisles that run right
 * through between them. The boss sits on a deck (+2), the meeting room (+1) and
 * the pantry lounge (+1) are raised, the server pit (-1) is sunken, and one room
 * is under spilled coffee with a ruler for a bridge.
 */
export function officeTerrain(): Terrain {
  const p = terrainPainter({ kind: Ground.Road, height: CURB, biome: "office" });
  for (const [x0, x1, z0, z1] of OFFICE_ROOMS) p.fill(x0 - 1, x1 + 1, z0 - 1, z1 + 1, Ground.Paving, CURB);
  for (const [x0, x1, z0, z1] of OFFICE_DOORS) p.fill(x0, x1, z0, z1, Ground.Road, CURB);
  p.t.walls = officeWallRects();
  // spilled coffee
  for (let z = 5; z <= 15; z++) for (let x = 23; x < 40; x++) {
    const wobble = Math.sin(x * 0.9) * 0.09 + Math.cos(z * 1.3) * 0.08;
    if (Math.hypot((x + 0.5 - 32) / 8.4, (z + 0.5 - 10.5) / 4.2) + wobble < 1) p.set(x, z, Ground.Water, -0.75);
  }
  bridge(p, 27);
  const deck = p.plateau([16, 39, -40, -26], TOP, "execdeck", Ground.Plateau);
  p.stairs(deck, 8, -36, 1, 0, 7, CURB);
  p.stairs(deck, 8, -28, 1, 0, 7, CURB);
  const mezz = p.plateau([-40, -28, -40, -23], HIGH, "mezzanine", Ground.Plateau);
  p.stairs(mezz, -23, -31, -1, 0, 4, CURB);
  const pit = p.plateau([-40, -28, 3, 17], LOW, "serverpit", Ground.Dirt);
  p.stairs(pit, -23, 10, -1, 0, 4, CURB);
  const lounge = p.plateau([28, 39, 23, 39], HIGH, "lounge", Ground.Grass);
  p.stairs(lounge, 23, 31, 1, 0, 4, CURB);
  return p.t;
}

const LAYOUTS: Record<Biome, Layout> = {
  city: {
    terrain: generateDistrictTerrain,
    plots: [
      [12.5, -31, 11, 8], [30, -31, 11, 8], [24, -2.8, 7.5, 8], [35, -2.8, 7.5, 8], [-34, -8.5, 11, 10],
      [11, 23.4, 9.5, 4.6], [-12, 25.2, 10, 6], [32.5, 29.5, 9, 6.5], [-36, 17, 6.5, 5], [-11, -32, 9.2, 7],
    ],
    spots: [[6.4, -0.2], [-6.2, 7.2], [31, 9], [-28, -27], [13, -21], [-27, 23.5], [21.5, 27.5], [11, 31], [-33, 0.5], [-11, 32], [28, -20]],
    spawn: [0.5, 36],
    fixed: (nextId) => [
      { id: nextId(), themeId: "fountain", style: "fountain", rect: { x: 0.5, z: 3.5, w: 4.4, d: 4.4 }, base: CURB, height: 1.6, color: "#d9d2c3", roof: "#4fb3e8" },
    ],
  },
  forest: {
    terrain: forestTerrain,
    plots: [
      [0.5, -30, 12, 7], [30, -27, 11, 8], [-31, -27.5, 10, 7.5], [29.5, 28, 11, 8], [-34, -3.5, 9, 7], [10, -4.4, 9, 6.5], [9, -15.2, 9, 5],
    ],
    town: { plots: [[-34, 14.5, 9, 6], [-31.5, 28, 9.5, 7], [-14.8, 28, 9.5, 7], [8.5, 28, 9.5, 7]], ids: ["ranger", "watchtower", "stilthouse", "boathouse"] },
    spots: [[8, -22.5], [34, -18], [-25, -19.5], [23.5, 21.5], [-33.5, 20.5], [-9, 20.5], [9, 20.5], [-18, -4], [18, -3], [-6, -15], [-4, 35.5], [34, 13], [-24, 35.5]],
    spawn: [0.5, 36],
    // the old street that is always there
    fixed: (nextId) => ([["townkopitiam", -9, 13], ["woodshops", -19, 13], ["tamu", 9.5, 35.8]] as const).map(([id, x, z]) => signatureBuilding(id, nextId, x, z, CURB)),
  },
  office: {
    terrain: officeTerrain,
    rooms: { ceo: [30, -34, 9, 6], meetingroom: [-34, -33, 9, 6], pantry: [33.8, 31, 8, 5] },
    plots: [
      [-10, -31.5, 9.5, 6.5], [-10, -10, 9.5, 6.5], [31, -10, 9.5, 6.5], [-35, 9.3, 9, 6], [10, 10, 9.5, 6.5], [-32, 31, 9.5, 7], [-10, 31, 9.5, 6.5], [10, 31, 9.5, 6.5],
    ],
    spots: [
      [-15, -25], [5.5, -24.5], [35, -28], [-35.5, -15], [-28.5, -5], [5.2, -14.5], [15.2, -5], [37, -5], [-15, 5.2], [-5, 15.2], [15.5, 5], [36.5, 16],
      [-25.5, 37], [-5, 37.5], [15.5, 37.5], [25, 37], [-15.5, -4.8],
    ],
    spawn: [0.5, 36],
  },
};

/** Building sizes (footprint and height) of the older recipes; blueprints carry their own. */
const SIZES: Partial<Record<BuildingId, readonly [w: number, d: number, h: number]>> = {
  mall: [10.5, 8, 4.6],
  university: [11, 7.5, 5.4],
  kopitiam: [7.5, 4.5, 3.6],
  mamak: [5.5, 3.6, 2],
  shoplot: [8, 4, 3.6],
  condo: [6, 4.6, 11],
  construction: [6.5, 5.5, 5],
};

/** One signature building standing at (x, z); also used for its codex picture. */
export function signatureBuilding(id: BuildingId, nextId: () => number, x = 0, z = 0, base = 0): Building {
  const bp = BLUEPRINTS[id];
  if (bp) return { id: nextId(), themeId: id, style: "blueprint", rect: { x, z, w: bp.w, d: bp.d }, base, height: bp.height, color: bp.color, roof: bp.top };
  const th = BUILDING_THEMES.find((b) => b.id === id);
  const size = SIZES[id];
  if (!th || !size) throw new Error(`No signature building "${id}"`);
  return { id: nextId(), themeId: id, style: th.style, rect: { x, z, w: size[0], d: size[1] }, base, height: size[2], color: th.color, roof: th.roof };
}

const at = (b: Building, plot: Plot, t: Terrain): Building => ({ ...b, rect: { ...b.rect, x: plot[0], z: plot[1] }, base: heightAt(t, plot[0], plot[1]) });

/** Puts each building on a plot of its own that it fits on. */
function placeBuildings(rng: Random, ids: readonly BuildingId[], plots: readonly Plot[], t: Terrain, nextId: () => number): Building[] {
  // big ones choose first, so everything finds a place
  const chosen = ids
    .map((id) => signatureBuilding(id, nextId))
    .sort((a, b) => b.rect.w * b.rect.d - a.rect.w * a.rect.d);
  const free = [...plots];
  const out: Building[] = [];
  for (const b of chosen) {
    const fits = free.filter(([, , w, d]) => b.rect.w <= w && b.rect.d <= d);
    if (fits.length === 0) continue;
    const plot = rng.pick(fits);
    free.splice(free.indexOf(plot), 1);
    out.push(at(b, plot, t));
  }
  return out;
}

const givesGold = (e: EventDef): boolean => e.options.some((o) => o.effects.some((f) => f.t === "item" && itemRarity(f.id) === "gold"));

/**
 * Events of one level: always the same number of ordinary ones (a few from the
 * stage's own list, at least one that heals) and one or two affection events.
 */
export function pickLevelEvents(rng: Random, events: readonly EventDef[], stage: StageId, gold = true): EventDef[] {
  // early in a run nothing hands out a gold item
  const plain = events.filter((e) => !e.scene && (gold || !givesGold(e)));
  const own = rng.sample(plain.filter((e) => e.stage === stage), STAGE_EVENTS_PER_LEVEL);
  const common = plain.filter((e) => e.stage === undefined);
  const heal = own.some((e) => e.guaranteed) ? [] : rng.sample(common.filter((e) => e.guaranteed), 1);
  const rest = rng.sample(common.filter((e) => !heal.includes(e)), Math.max(0, EVENTS_PER_LEVEL - own.length - heal.length));
  const cats = rng.sample(events.filter((e) => e.scene), rng.int(...CAT_EVENTS_PER_LEVEL));
  return [...own, ...heal, ...rest, ...cats];
}

export function generateStageMap(rng: Random, stage: StageId, events: readonly EventDef[], gold: boolean, nextId: () => number): GeneratedMap {
  const def = buildOf(stage);
  const map = LAYOUTS[def.biome];
  const terrain = map.terrain();
  const fixed = (map.fixed?.(nextId) ?? []).map((b): Building => ({ ...b, extra: true }));
  const total = rng.int(...BUILDINGS_PER_LEVEL);
  const own = (Object.entries(map.rooms ?? {}) as [BuildingId, Plot][]).map(([id, plot]) => at(signatureBuilding(id, nextId), plot, terrain));
  const taken = new Set(own.map((b) => b.themeId));
  const chosen = rng.sample(def.buildings.filter((id) => !taken.has(id)), total - own.length);
  const inTown = (id: BuildingId) => !!map.town?.ids.includes(id);
  const buildings = [
    ...fixed, ...own,
    ...placeBuildings(rng, chosen.filter((id) => !inTown(id)), map.plots, terrain, nextId),
    ...placeBuildings(rng, chosen.filter(inTown), map.town?.plots ?? [], terrain, nextId),
  ];
  const defs = pickLevelEvents(rng, events, stage, gold);
  const mapEvents: MapEvent[] = rng.sample(map.spots, defs.length).map(([x, z], i) => ({ id: nextId(), def: defs[i]!, x, z, radius: 1.6, used: false }));
  return { terrain, buildings, mapEvents, spawn: { x: map.spawn[0], z: map.spawn[1] } };
}
