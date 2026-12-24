import type { AreaId } from "../../i18n/mapText";
import type { Biome } from "../content/stages";
import type { Rect } from "../core/math";
import { Ground, type Plateau, type RoadSeg, type Terrain } from "./terrain";

const HALF = 40;

/** Tools for drawing a hand-designed map onto the terrain grid, in world cells. */
export function terrainPainter(o: { kind: Ground; height: number; roads?: RoadSeg[]; biome?: Biome }) {
  const size = HALF * 2;
  const N = size * size;
  const t: Terrain = {
    ...(o.biome ? { biome: o.biome } : {}),
    half: HALF,
    size,
    height: new Float32Array(N).fill(o.height),
    kind: new Uint8Array(N).fill(o.kind),
    region: new Int16Array(N).fill(-1),
    plateaus: [],
    roadsX: [],
    roadsZ: [],
    roads: o.roads ?? [],
    riverZ: null,
  };
  const idx = (x: number, z: number) => (z + HALF) * size + (x + HALF);
  const inside = (x: number, z: number) => x >= -HALF && z >= -HALF && x < HALF && z < HALF;
  const set = (x: number, z: number, kind: Ground, h: number, region = -1) => {
    if (!inside(x, z)) return;
    const i = idx(x, z);
    t.kind[i] = kind;
    t.height[i] = h;
    t.region[i] = region;
  };
  /** Fill world cells x0..x1, z0..z1 (inclusive). */
  const fill = (x0: number, x1: number, z0: number, z1: number, kind: Ground, h: number, region = -1) => {
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) set(x, z, kind, h, region);
  };
  const addPlateau = (rect: Rect, height: number, area: AreaId, kind: Ground, cells: [number, number, number, number]): Plateau => {
    const p: Plateau = { id: t.plateaus.length, rect, height, ramps: [], area };
    fill(cells[0], cells[1], cells[2], cells[3], kind, height, p.id);
    t.plateaus.push(p);
    return p;
  };
  /** A plateau given by its cells alone. */
  const plateau = (cells: [number, number, number, number], height: number, area: AreaId, kind: Ground): Plateau => {
    const [x0, x1, z0, z1] = cells;
    return addPlateau({ x: (x0 + x1 + 1) / 2, z: (z0 + z1 + 1) / 2, w: x1 - x0 + 1, d: z1 - z0 + 1 }, height, area, kind, cells);
  };
  /**
   * Stairs of `n` steps, 3 wide, starting next to the foot cell (fx,fz) and
   * climbing along (dx,dz) to the plateau.
   */
  const stairs = (p: Plateau, fx: number, fz: number, dx: number, dz: number, n: number, from: number) => {
    for (let s = 1; s <= n; s++) {
      for (let k = -1; k <= 1; k++) set(fx + dx * s + (dz !== 0 ? k : 0), fz + dz * s + (dx !== 0 ? k : 0), Ground.Stairs, from + ((p.height - from) * s) / (n + 1), -2);
    }
    // the foot and landing cells must be plain walkable ground
    for (let k = -1; k <= 1; k++) {
      const x = fx + (dz !== 0 ? k : 0);
      const z = fz + (dx !== 0 ? k : 0);
      if (inside(x, z) && t.kind[idx(x, z)] !== Ground.Road) t.height[idx(x, z)] = from;
    }
    p.ramps.push({ bx: fx + 0.5, bz: fz + 0.5, tx: fx + dx * (n + 2) + 0.5, tz: fz + dz * (n + 2) + 0.5 });
  };
  return { t, idx, inside, set, fill, addPlateau, plateau, stairs };
}
