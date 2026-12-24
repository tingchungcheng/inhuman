import type { Rect } from "../core/math";
import { CAMERA_PITCH, CAMERA_YAW } from "../render/view";
import { lookOf } from "../content/biomes";
import { CURB, Ground, STEP_HEIGHT, cellIndex, heightAt, kindAt, type Terrain } from "../simulation/terrain";
import type { Building } from "../simulation/types";

/**
 * The picture of the terrain that the minimap and the big map share: a small
 * 3D board of the real terrain grid, seen from the same angle as the game
 * camera, so "up" on the map is "up" on the screen.
 */

const COS = Math.cos(CAMERA_YAW);
const SIN = Math.sin(CAMERA_YAW);
/** How much depth and height the camera pitch leaves visible. */
const SQUASH = Math.sin(CAMERA_PITCH);
const RISE = Math.cos(CAMERA_PITCH) * 1.35; // a bit steeper than reality so levels read at map size
const BUILDING_SCALE = 0.62; // lower than reality so they hide less ground
/** Pixels per world unit in the cached picture. */
export const RELIEF_SCALE = 11;
const SLAB = -3.2; // underside of the board
const MARGIN = 2;

/** World position → map plane (world-unit sized, x right, y down). */
export function project(x: number, z: number, y = 0): { x: number; y: number } {
  return { x: x * COS - z * SIN, y: (x * SIN + z * COS) * SQUASH - y * RISE };
}

/** Direction on the map (radians, 0 = right, clockwise) of a facing angle in the world. */
export function mapAngle(facing: number): number {
  const p = project(Math.cos(facing), Math.sin(facing));
  return Math.atan2(p.y, p.x);
}

export interface Relief {
  canvas: HTMLCanvasElement;
  bounds: ReliefBounds;
}

export interface ReliefBounds {
  /** Map-plane coordinates of the picture's top-left corner, and its size. */
  left: number;
  top: number;
  w: number;
  h: number;
}

export function reliefBounds(t: Terrain): ReliefBounds {
  const r = t.half * (COS + SIN);
  const top = -r * SQUASH - 6;
  const bottom = r * SQUASH - SLAB * RISE + MARGIN;
  return { left: -r - MARGIN, top, w: (r + MARGIN) * 2, h: bottom - top };
}

/** Where a world position lies in the picture, 0..1 on both axes. */
export function toPicture(t: Terrain, x: number, z: number): { u: number; v: number } {
  const b = reliefBounds(t);
  const p = project(x, z, heightAt(t, x, z));
  return { u: (p.x - b.left) / b.w, v: (p.y - b.top) / b.h };
}

type RGB = [number, number, number];
const hex = (s: string): RGB => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const css = (c: RGB, k = 1) => `rgb(${c.map((v) => Math.max(0, Math.min(255, Math.round(v * k)))).join(",")})`;
const INK = "#1d1530";

const GROUND_COLORS: Record<Ground, string> = {
  [Ground.Grass]: "#7cc35a",
  [Ground.Road]: "#5a5c6b",
  [Ground.Plaza]: "#eadfc4",
  [Ground.Dirt]: "#c99a62",
  [Ground.Water]: "#3fb4dc",
  [Ground.Stairs]: "#ffd23f",
  [Ground.Plateau]: "#b9c0d6",
  [Ground.Sidewalk]: "#d3cdc0",
  [Ground.Bridge]: "#c08a55",
  [Ground.Paving]: "#e6dcc6",
};
/** Ground colours on the map of this terrain. */
export const mapColors = (t: Terrain): Record<Ground, string> => ({ ...GROUND_COLORS, ...lookOf(t.biome).map });

function drawRelief(t: Terrain, buildings: readonly Building[]): Relief {
  const TOPS = Object.fromEntries(Object.entries(mapColors(t)).map(([k, v]) => [k, hex(v)])) as Record<Ground, RGB>;
  const CLIFF = hex(lookOf(t.biome).mapCliff);
  const b = reliefBounds(t);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(b.w * RELIEF_SCALE);
  canvas.height = Math.ceil(b.h * RELIEF_SCALE);
  const g = canvas.getContext("2d")!;
  g.scale(RELIEF_SCALE, RELIEF_SCALE);
  g.translate(-b.left, -b.top);
  g.lineJoin = "round";
  g.lineCap = "round";

  type P = [number, number, number]; // x, y (height), z
  const path = (pts: P[]) => {
    g.beginPath();
    pts.forEach(([x, y, z], i) => {
      const p = project(x, z, y);
      if (i) g.lineTo(p.x, p.y);
      else g.moveTo(p.x, p.y);
    });
  };
  const quad = (pts: P[], fill: string) => {
    path(pts);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    // hides the hairline gaps between neighbouring cells
    g.strokeStyle = fill;
    g.lineWidth = 0.08;
    g.stroke();
  };
  const line = (pts: P[], color: string, width: number) => {
    path(pts);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  };

  const dashes = new Set<number>();
  for (const r of t.roads) {
    for (let k = r.a; k <= r.b; k++) if ((k & 3) < 2) dashes.add(r.dir === "v" ? cellIndex(t, r.c, k) : cellIndex(t, k, r.c));
  }

  // cells, far to near
  const cells: { x: number; z: number; d: number }[] = [];
  for (let z = -t.half; z < t.half; z++) for (let x = -t.half; x < t.half; x++) cells.push({ x, z, d: x * SIN + z * COS });
  cells.sort((a, c) => a.d - c.d);
  const inside = (x: number, z: number) => cellIndex(t, x, z) >= 0;
  for (const { x, z } of cells) {
    const h = heightAt(t, x, z);
    const kind = kindAt(t, x, z);
    const noise = ((x * 73 + z * 151) & 7) / 7;
    const lift = 1 + Math.max(-0.12, Math.min(0.1, h * 0.05)); // higher ground is lighter
    // walls that face the camera
    const hx = inside(x + 1, z) ? heightAt(t, x + 1, z) : SLAB;
    const hz = inside(x, z + 1) ? heightAt(t, x, z + 1) : SLAB;
    if (hz < h) quad([[x, h, z + 1], [x + 1, h, z + 1], [x + 1, hz, z + 1], [x, hz, z + 1]], css(CLIFF, 0.92));
    if (hx < h) quad([[x + 1, h, z], [x + 1, h, z + 1], [x + 1, hx, z + 1], [x + 1, hx, z]], css(CLIFF, 0.7));
    const checker = kind === Ground.Paving || kind === Ground.Plateau ? ((x >> 1) + (z >> 1)) % 2 === 0 ? 0.96 : 1 : 0.96 + noise * 0.06;
    quad([[x, h, z], [x + 1, h, z], [x + 1, h, z + 1], [x, h, z + 1]], css(TOPS[kind], lift * checker));
    if (kind === Ground.Stairs) {
      // steps run across the climb direction
      const alongX = Math.abs(heightAt(t, x + 1, z) - heightAt(t, x - 1, z)) > Math.abs(heightAt(t, x, z + 1) - heightAt(t, x, z - 1));
      line(alongX ? [[x + 0.5, h, z], [x + 0.5, h, z + 1]] : [[x, h, z + 0.5], [x + 1, h, z + 0.5]], "#b36b00", 0.22);
    }
    if (kind === Ground.Water && ((x * 5 + z * 3) & 15) === 0) line([[x + 0.1, h, z + 0.5], [x + 1.4, h, z + 0.5]], "#c9f1ff", 0.16);
    if (dashes.has(cellIndex(t, x, z)) && kind === Ground.Road) quad([[x + 0.3, h, z + 0.3], [x + 0.7, h, z + 0.3], [x + 0.7, h, z + 0.7], [x + 0.3, h, z + 0.7]], "#ffe9a8");
    // ink line where the drop is too high to walk: you need the stairs
    const edges: [number, number, P, P][] = [
      [x + 1, z, [x + 1, h, z], [x + 1, h, z + 1]],
      [x - 1, z, [x, h, z], [x, h, z + 1]],
      [x, z + 1, [x, h, z + 1], [x + 1, h, z + 1]],
      [x, z - 1, [x, h, z], [x + 1, h, z]],
    ];
    for (const [nx, nz, p, q] of edges) {
      if (!inside(nx, nz) || h - heightAt(t, nx, nz) > STEP_HEIGHT) line([p, q], INK, inside(nx, nz) ? 0.24 : 0.4);
    }
  }

  const box = (r: Rect, y0: number, y1: number, wall: RGB, roof: string) => {
    const x0 = r.x - r.w / 2, x1 = r.x + r.w / 2, z0 = r.z - r.d / 2, z1 = r.z + r.d / 2;
    quad([[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]], css(wall, 0.95));
    quad([[x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [x1, y0, z0]], css(wall, 0.72));
    quad([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], roof);
    line([[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], INK, 0.34);
    line([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], INK, 0.22);
    line([[x1, y1, z1], [x1, y0, z1]], INK, 0.22);
  };
  for (const r of t.walls ?? []) {
    const y0 = CURB;
    const y1 = CURB + 0.9;
    const [x0, x1, z0, z1] = [r.x - r.w / 2, r.x + r.w / 2, r.z - r.d / 2, r.z + r.d / 2];
    quad([[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]], "#8d8472");
    quad([[x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [x1, y0, z0]], "#6f6757");
    quad([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], INK);
  }
  const near = (o: Building) => o.rect.x * SIN + o.rect.z * COS;
  for (const o of [...buildings].sort((a, c) => near(a) - near(c))) {
    const r = o.rect;
    if (o.style === "fountain") {
      box(r, o.base, o.base + 0.5, hex(o.color), css(hex(o.color)));
      const w = r.w / 2 - 0.6, d = r.d / 2 - 0.6;
      quad([[r.x - w, o.base + 0.5, r.z - d], [r.x + w, o.base + 0.5, r.z - d], [r.x + w, o.base + 0.5, r.z + d], [r.x - w, o.base + 0.5, r.z + d]], GROUND_COLORS[Ground.Water]);
      box({ x: r.x, z: r.z, w: 0.9, d: 0.9 }, o.base + 0.5, o.base + 1.6, hex(o.color), "#ffffff");
      continue;
    }
    const top = o.base + o.height * BUILDING_SCALE;
    const wall = hex(o.color);
    box(r, o.base, top, wall, o.roof);
    // window rows
    const rows = Math.max(1, Math.round((top - o.base) / 1.3));
    for (let i = 0; i < rows; i++) {
      const y = o.base + ((i + 0.55) / rows) * (top - o.base);
      for (let k = 1; k < r.w - 0.4; k += 1.4) line([[r.x - r.w / 2 + k, y, r.z + r.d / 2], [r.x - r.w / 2 + k + 0.5, y, r.z + r.d / 2]], "#4b6a8f", 0.36);
      for (let k = 1; k < r.d - 0.4; k += 1.4) line([[r.x + r.w / 2, y, r.z + r.d / 2 - k], [r.x + r.w / 2, y, r.z + r.d / 2 - k - 0.5]], "#33496a", 0.36);
    }
  }
  return { canvas, bounds: b };
}

const cache = new WeakMap<Terrain, Relief>();

/** The terrain never changes during a run, so it is drawn once. */
export function reliefOf(t: Terrain, buildings: readonly Building[]): Relief {
  let r = cache.get(t);
  if (!r) cache.set(t, (r = drawRelief(t, buildings)));
  return r;
}
