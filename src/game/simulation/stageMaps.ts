import type { BuildingId } from "../../i18n/mapText";
import { BLUEPRINTS } from "../content/blueprints";
import { BUILDING_THEMES } from "../content/buildings";
import {
  BUILDINGS_PER_LEVEL, CAT_EVENTS_PER_LEVEL, EVENTS_PER_LEVEL, STAGE_EVENTS_PER_LEVEL, buildOf,
  type Biome, type StageId,
} from "../content/stages";
import type { EventDef } from "../content/types";
import type { Random } from "../core/Random";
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

/**
 * East Malaysian rainforest: a river winds across the middle with three rope
 * bridges; a limestone hill (+2) in the north between a swamp (-1) and a ridge
 * (+1), and a hillock (+1) in the south-east.
 */
export function forestTerrain(): Terrain {
  const p = terrainPainter({ kind: Ground.Grass, height: CURB, biome: "forest" });
  const { t, idx } = p;
  for (let x = -40; x < 40; x++) {
    const mid = 4 + 5 * Math.sin(x * 0.12);
    for (let z = -40; z < 40; z++) {
      const d = Math.abs(z + 0.5 - mid);
      if (d < 2.4) p.set(x, z, Ground.Water, LOW);
      else if (d < 3.5) p.set(x, z, Ground.Dirt, CURB);
    }
  }
  for (const x of [-26, 0, 26]) bridge(p, x);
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
  // footpaths
  for (const path of [
    [[0, 39], [0, -13]],
    [[0, 18], [-14, 19], [-26, 14], [-26, -9], [-14, -11], [0, -11]],
    [[0, 17], [14, 13], [26, 12], [26, -8], [14, -11], [0, -11]],
    [[0, 23], [15, 25]],
    [[-12, -11], [-15, -17], [-15, -24]],
    [[26, -8], [30, -8]],
    [[-26, -9], [-30, -10]],
    [[17, -11], [17, -18], [20, -27]],
  ] as XZ[][]) trail(p, path, 1.5, Ground.Grass);
  return t;
}

/**
 * The office floor: executive deck (+2) and meeting mezzanine (+1) at the back,
 * a sunken server pit (-1), a lounge (+1), and a lake of spilled coffee with a
 * ruler for a bridge.
 */
export function officeTerrain(): Terrain {
  const p = terrainPainter({ kind: Ground.Paving, height: CURB, biome: "office" });
  // walkways between the departments
  const lane = (x0: number, x1: number, z0: number, z1: number) => p.fill(x0, x1, z0, z1, Ground.Road, CURB);
  lane(-2, 2, -38, 39);
  lane(-39, 12, 1, 4);
  lane(-39, 39, -17, -14);
  lane(2, 39, 13, 15);
  // spilled coffee: a big puddle and a trickle
  for (let z = -3; z <= 12; z++) for (let x = 10; x < 40; x++) {
    const wobble = Math.sin(x * 0.9) * 0.09 + Math.cos(z * 1.3) * 0.08;
    if (Math.hypot((x + 0.5 - 27) / 10.5, (z + 0.5 - 5.5) / 4.6) + wobble < 1 || (x >= 35 && Math.abs(z - 5) < 2)) p.set(x, z, Ground.Water, -0.75);
  }
  bridge(p, 26);
  const deck = p.plateau([14, 38, -37, -22], TOP, "execdeck", Ground.Plateau);
  p.stairs(deck, 6, -29, 1, 0, 7, CURB);
  p.stairs(deck, 26, -14, 0, -1, 7, CURB);
  const mezz = p.plateau([-38, -16, -37, -20], HIGH, "mezzanine", Ground.Plateau);
  p.stairs(mezz, -11, -28, -1, 0, 4, CURB);
  p.stairs(mezz, -27, -15, 0, -1, 4, CURB);
  const pit = p.plateau([-38, -20, 8, 26], LOW, "serverpit", Ground.Dirt);
  p.stairs(pit, -15, 17, -1, 0, 4, CURB);
  p.stairs(pit, -29, 3, 0, 1, 4, CURB);
  const lounge = p.plateau([14, 37, 20, 35], HIGH, "lounge", Ground.Grass);
  p.stairs(lounge, 9, 27, 1, 0, 4, CURB);
  p.stairs(lounge, 25, 15, 0, 1, 4, CURB);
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
      [0.5, -30, 12, 7], [30, -27, 11, 8], [-31, -27.5, 10, 7.5], [29.5, 28, 11, 8], [-31, 28, 11, 9],
      [-15.5, 28.5, 10, 8], [10, 31.5, 8.5, 7], [-34, -3.5, 9, 7], [10, -4.4, 9, 6.5], [9, -15.2, 9, 5],
    ],
    spots: [[8, -22.5], [34, -18], [-25, -19.5], [23.5, 21.5], [-32, 20], [-9, 21.5], [8, 21.5], [-18, -4], [18, -3], [-6, -15], [-4, 34], [34, 13]],
    spawn: [0.5, 36],
  },
  office: {
    terrain: officeTerrain,
    plots: [
      [29, -32, 12, 7.5], [-28, -32, 12, 7.5], [-30, 20.5, 11, 7.5], [28.5, 30, 12, 7], [-11, -7, 9.5, 7],
      [9, -7, 9, 7], [-11.5, 28, 9.5, 7.5], [-28.5, 34, 11, 6.5], [-33, -6.5, 10, 7], [31, -8.5, 11, 6],
    ],
    spots: [[18, -25], [-20.5, -23], [-23.5, 11.5], [18.5, 23], [-21, -5], [18, -9], [6, 20], [-8, 11], [8, 35], [35, 17.5], [-7, -21], [9.5, 7]],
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

/** Puts `n` different buildings on different plots they fit on. */
function placeBuildings(rng: Random, ids: readonly BuildingId[], plots: readonly Plot[], n: number, t: Terrain, nextId: () => number): Building[] {
  // big ones choose first, so everything finds a place
  const chosen = rng
    .sample(ids, n)
    .map((id) => signatureBuilding(id, nextId))
    .sort((a, b) => b.rect.w * b.rect.d - a.rect.w * a.rect.d);
  const free = [...plots];
  const out: Building[] = [];
  for (const b of chosen) {
    const fits = free.filter(([, , w, d]) => b.rect.w <= w && b.rect.d <= d);
    if (fits.length === 0) continue;
    const plot = rng.pick(fits);
    free.splice(free.indexOf(plot), 1);
    out.push({ ...b, rect: { ...b.rect, x: plot[0], z: plot[1] }, base: heightAt(t, plot[0], plot[1]) });
  }
  return out;
}

/**
 * Events of one level: always the same number of ordinary ones (a few from the
 * stage's own list, at least one that heals) and one or two affection events.
 */
export function pickLevelEvents(rng: Random, events: readonly EventDef[], stage: StageId): EventDef[] {
  const plain = events.filter((e) => !e.scene);
  const own = rng.sample(plain.filter((e) => e.stage === stage), STAGE_EVENTS_PER_LEVEL);
  const common = plain.filter((e) => e.stage === undefined);
  const heal = own.some((e) => e.guaranteed) ? [] : rng.sample(common.filter((e) => e.guaranteed), 1);
  const rest = rng.sample(common.filter((e) => !heal.includes(e)), Math.max(0, EVENTS_PER_LEVEL - own.length - heal.length));
  const cats = rng.sample(events.filter((e) => e.scene), rng.int(...CAT_EVENTS_PER_LEVEL));
  return [...own, ...heal, ...rest, ...cats];
}

export function generateStageMap(rng: Random, stage: StageId, events: readonly EventDef[], nextId: () => number): GeneratedMap {
  const def = buildOf(stage);
  const map = LAYOUTS[def.biome];
  const terrain = map.terrain();
  const buildings = [...(map.fixed?.(nextId) ?? []), ...placeBuildings(rng, def.buildings, map.plots, rng.int(...BUILDINGS_PER_LEVEL), terrain, nextId)];
  const defs = pickLevelEvents(rng, events, stage);
  const mapEvents: MapEvent[] = rng.sample(map.spots, defs.length).map(([x, z], i) => ({ id: nextId(), def: defs[i]!, x, z, radius: 1.6, used: false }));
  return { terrain, buildings, mapEvents, spawn: { x: map.spawn[0], z: map.spawn[1] } };
}
