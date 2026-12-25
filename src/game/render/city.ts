import { buildingName, signText } from "../../i18n/mapText";
import * as THREE from "three";
import { splitTiles } from "./tiles";
import { Random } from "../core/Random";
import { CURB, Ground, WALL_HEIGHT, type RoadSeg, type Terrain } from "../simulation/terrain";
import type { Rect } from "../core/math";
import { CLIMB_SIZE, type Prop } from "../simulation/props";
import type { Building, World } from "../simulation/types";
import { lookOf, type GroundPalette } from "../content/biomes";
import { BLUEPRINTS } from "../content/blueprints";
import { PROP_SKETCHES, isSketch } from "../content/propSketches";
import type { Biome } from "../content/stages";
import { VoxelBuilder } from "./voxelBuilder";
import { FONT_STACK } from "./textSprites";

/**
 * Builds the static KL city: voxel terrain, water, buildings, street props,
 * LRT guideway and the skyline. Everything here is presentation only.
 */

export interface BuildingVisual {
  building: Building;
  solid: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  glow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  /** Facade signs etc. that fade with the building. */
  extras: THREE.Mesh[];
}

export interface CityVisual {
  group: THREE.Group;
  buildings: BuildingVisual[];
  water: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhongMaterial>;
  train: THREE.Group | null;
  trainPath: { ax: number; az: number; bx: number; bz: number; y: number } | null;
  dispose: () => void;
}

const C = (hex: string) => new THREE.Color(hex);

function shade(c: THREE.Color, k: number): THREE.Color {
  return c.clone().multiplyScalar(k);
}

type Colors<T> = { [K in keyof T]: T[K] extends string ? THREE.Color : THREE.Color[] };
const palettes = new Map<Biome, Colors<GroundPalette>>();
/** Ground colours of the map's biome. */
function palOf(t: Terrain): Colors<GroundPalette> {
  const biome = t.biome ?? "city";
  let p = palettes.get(biome);
  if (!p) {
    p = Object.fromEntries(Object.entries(lookOf(biome).ground).map(([k, v]) => [k, typeof v === "string" ? C(v) : v.map(C)])) as unknown as Colors<GroundPalette>;
    palettes.set(biome, p);
  }
  return p;
}

function topColor(t: Terrain, cx: number, cz: number, sx: number, sz: number, rng: Random): THREE.Color {
  const PAL = palOf(t);
  const i = cz * t.size + cx;
  const kind = t.kind[i] as Ground;
  const x = cx - t.half;
  const z = cz - t.half;
  const j = 1 + (rng.next() - 0.5) * 0.08;
  switch (kind) {
    case Ground.Grass: {
      if (rng.chance(0.025)) return rng.pick(PAL.flower).clone();
      return rng.pick(PAL.grass).clone().multiplyScalar(j);
    }
    case Ground.Paving: {
      return PAL.paving[((cx >> 1) + (cz >> 1)) % 2]!.clone().multiplyScalar(j);
    }
    case Ground.Road:
    case Ground.Bridge: {
      const base = kind === Ground.Bridge ? PAL.bridge : PAL.road;
      const segs = t.roads.filter((r) => onSeg(r, x, z));
      const hasV = segs.some((r) => r.dir === "v");
      const hasH = segs.some((r) => r.dir === "h");
      if (hasV !== hasH) {
        const r = segs[0]!;
        const d = r.dir === "v" ? x - r.c : z - r.c;
        const sub = r.dir === "v" ? sx : sz;
        const along = r.dir === "v" ? z : x;
        if (d === 0 && sub === 0 && Math.floor(along) % 3 !== 0) return PAL.lineYellow.clone();
        if (d === -2 && sub === 0) return PAL.roadEdge.clone();
        if (d === 2 && sub === 1) return PAL.roadEdge.clone();
      }
      return base.clone().multiplyScalar(1 + (rng.next() - 0.5) * 0.05);
    }
    case Ground.Plaza: {
      const r = Math.hypot(x + 0.5, z + 0.5);
      if (r < 2) return PAL.plaza[2]!.clone();
      if (Math.abs(r - 4) < 0.5) return PAL.plaza[1]!.clone();
      return (((cx + cz) % 2 === 0 ? PAL.plaza[0] : PAL.plaza[1]) as THREE.Color).clone().multiplyScalar(j);
    }
    case Ground.Sidewalk:
      return ((cx + cz) % 2 === 0 ? PAL.sidewalk[0] : PAL.sidewalk[1])!.clone().multiplyScalar(j);
    case Ground.Dirt:
      return PAL.bank.clone().multiplyScalar(j);
    case Ground.Water:
      return PAL.riverBed.clone();
    case Ground.Stairs:
      return (cx + cz) % 2 === 0 ? PAL.stairs[0]!.clone() : PAL.stairs[1]!.clone();
    case Ground.Plateau: {
      const edge = isPlateauEdge(t, cx, cz);
      if (edge) return PAL.deckEdge.clone();
      return ((cx + cz) % 2 === 0 ? PAL.deck[0] : PAL.deck[1])!.clone().multiplyScalar(j);
    }
    default:
      return PAL.paving[0]!.clone();
  }
}

function isPlateauEdge(t: Terrain, cx: number, cz: number): boolean {
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const nx = cx + dx;
    const nz = cz + dz;
    if (nx < 0 || nz < 0 || nx >= t.size || nz >= t.size) return true;
    const k = t.kind[nz * t.size + nx];
    if (k !== Ground.Plateau && k !== Ground.Stairs) return true;
  }
  return false;
}

function sideColor(t: Terrain, kind: Ground, y: number, top: THREE.Color, cx = 0, cz = 0): THREE.Color {
  const PAL = palOf(t);
  if (kind === Ground.Sidewalk && y < 0.16) return ((cx + cz) % 2 === 0 ? CURB_A : CURB_B).clone().multiplyScalar(0.85);
  if (kind === Ground.Plateau) return (Math.floor(y / 0.4) % 2 === 0 ? PAL.cliff[0] : PAL.cliff[1])!.clone();
  if (kind === Ground.Grass) return y > -0.01 && y < 0.2 ? shade(top, 0.7) : PAL.soil.clone();
  return shade(top, 0.72);
}

const TEX = 8; // texels per terrain cell
const CURB_A = C("#e9e5da");
const CURB_B = C("#2b2b2e");

function onSeg(r: RoadSeg, x: number, z: number): boolean {
  return r.dir === "v" ? Math.abs(x - r.c) <= 2 && z >= r.a - 2 && z <= r.b + 2 : Math.abs(z - r.c) <= 2 && x >= r.a - 2 && x <= r.b + 2;
}

/** Points where a vertical and a horizontal road meet. */
function junctions(t: Terrain): [number, number][] {
  const out: [number, number][] = [];
  for (const v of t.roads) {
    if (v.dir !== "v") continue;
    for (const h of t.roads) {
      if (h.dir !== "h") continue;
      if (v.c >= h.a - 2 && v.c <= h.b + 2 && h.c >= v.a - 2 && h.c <= v.b + 2) out.push([v.c, h.c]);
    }
  }
  return out;
}

const junctionCache = new WeakMap<Terrain, [number, number][]>();

/** Zebra crossings just outside every intersection. */
function isCrosswalk(t: Terrain, wx: number, wz: number): boolean {
  let js = junctionCache.get(t);
  if (!js) {
    js = junctions(t);
    junctionCache.set(t, js);
  }
  {
    for (const [rx, rz] of js) {
      const cx = rx + 0.5;
      const cz = rz + 0.5;
      const dx = Math.abs(wx - cx);
      const dz = Math.abs(wz - cz);
      // crossing the vertical road (stripes run along z)
      if (dx < 2.35 && dz > 2.9 && dz < 4.3) return (wx - cx + 10) % 0.5 < 0.25;
      if (dz < 2.35 && dx > 2.9 && dx < 4.3) return (wz - cz + 10) % 0.5 < 0.25;
    }
  }
  return false;
}

function isRoadKind(k: number | undefined): boolean {
  return k === Ground.Road || k === Ground.Bridge;
}

/** The outer texel row of a sidewalk cell that borders the road is the curb stone. */
function curbEdge(t: Terrain, cx: number, cz: number, u: number, v: number): boolean {
  const at = (x: number, z: number) => (x < 0 || z < 0 || x >= t.size || z >= t.size ? undefined : t.kind[z * t.size + x]);
  if (u <= 1 && isRoadKind(at(cx - 1, cz))) return true;
  if (u >= TEX - 2 && isRoadKind(at(cx + 1, cz))) return true;
  if (v <= 1 && isRoadKind(at(cx, cz - 1))) return true;
  if (v >= TEX - 2 && isRoadKind(at(cx, cz + 1))) return true;
  return false;
}

function buildingAO(buildings: readonly Building[], x: number, z: number): number {
  let k = 1;
  for (const b of buildings) {
    const dx = Math.max(0, Math.abs(x - b.rect.x) - b.rect.w / 2);
    const dz = Math.max(0, Math.abs(z - b.rect.z) - b.rect.d / 2);
    const d = Math.hypot(dx, dz);
    if (d < 0.9) k = Math.min(k, 0.62 + 0.38 * (d / 0.9));
  }
  return k;
}

/** Paints the terrain tops into a pixel texture: tiles, asphalt grain, lawn speckle. */
function paintGround(t: Terrain, rng: Random, buildings: readonly Building[]): THREE.CanvasTexture {
  const PAL = palOf(t);
  const canvas = document.createElement("canvas");
  canvas.width = t.size * TEX;
  canvas.height = t.size * TEX;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  const img = ctx.createImageData(canvas.width, canvas.height);
  const data = img.data;
  const put = (px: number, pz: number, c: THREE.Color, k: number) => {
    const o = (pz * canvas.width + px) * 4;
    const cc = c.clone().convertLinearToSRGB();
    data[o] = Math.min(255, cc.r * 255 * k);
    data[o + 1] = Math.min(255, cc.g * 255 * k);
    data[o + 2] = Math.min(255, cc.b * 255 * k);
    data[o + 3] = 255;
  };
  for (let cz = 0; cz < t.size; cz++) {
    for (let cx = 0; cx < t.size; cx++) {
      const kind = t.kind[cz * t.size + cx] as Ground;
      for (let v = 0; v < TEX; v++) {
        for (let u = 0; u < TEX; u++) {
          const sx = u < TEX / 2 ? 0 : 1;
          const sz = v < TEX / 2 ? 0 : 1;
          const base = topColor(t, cx, cz, sx, sz, rng);
          let k = 1 + (rng.next() - 0.5) * 0.06;
          switch (kind) {
            case Ground.Paving:
            case Ground.Sidewalk:
            case Ground.Plaza:
            case Ground.Plateau:
            case Ground.Stairs:
              // fine grout lines between small tiles
              if (u === 0 || v === 0 || (kind === Ground.Paving && (u === TEX / 2 || v === TEX / 2))) k *= 0.93;
              if (kind === Ground.Stairs && v >= TEX - 2) k *= 0.75;
              break;
            case Ground.Road:
            case Ground.Bridge:
              k = 1 + (rng.next() - 0.5) * (t.biome === "office" ? 0.06 : 0.16);
              if (!t.biome && rng.chance(0.01)) k *= 0.6; // cracks / oil
              if (t.biome && kind === Ground.Bridge && v % 4 === 0) k *= t.biome === "office" ? (u < 3 ? 0.35 : 1) : 0.7; // planks, or the marks of the ruler
              break;
            case Ground.Grass:
              k = 0.85 + rng.next() * 0.3;
              if (rng.chance(0.06)) k *= 1.25;
              break;
            default:
              break;
          }
          const wx = cx - t.half + (u + 0.5) / TEX;
          const wz = cz - t.half + (v + 0.5) / TEX;
          let col = base;
          if (kind === Ground.Road && isCrosswalk(t, wx, wz)) col = PAL.lineWhite;
          if (kind === Ground.Sidewalk && curbEdge(t, cx, cz, u, v)) col = (cx + cz) % 2 === 0 ? CURB_A : CURB_B;
          // contact shading around building footprints (fake AO)
          const ao = buildingAO(buildings, wx, wz);
          put(cx * TEX + u, cz * TEX + v, col, k * ao);
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  return tex;
}

function buildTops(t: Terrain): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  for (let cz = 0; cz < t.size; cz++) {
    for (let cx = 0; cx < t.size; cx++) {
      const h = t.height[cz * t.size + cx] ?? 0;
      const x0 = cx - t.half;
      const z0 = cz - t.half;
      const u0 = cx / t.size;
      const u1 = (cx + 1) / t.size;
      const v0 = 1 - cz / t.size;
      const v1 = 1 - (cz + 1) / t.size;
      const verts: [number, number, number, number][] = [
        [x0, z0, u0, v0],
        [x0, z0 + 1, u0, v1],
        [x0 + 1, z0 + 1, u1, v1],
        [x0, z0, u0, v0],
        [x0 + 1, z0 + 1, u1, v1],
        [x0 + 1, z0, u1, v0],
      ];
      for (const [x, z, u, v] of verts) {
        pos.push(x, h, z);
        nor.push(0, 1, 0);
        uv.push(u, v);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  return g;
}

function buildTerrain(t: Terrain, rng: Random): { ground: THREE.BufferGeometry; water: THREE.BufferGeometry } {
  const vb = new VoxelBuilder(() => rng.next());
  const wb = new VoxelBuilder(() => rng.next());
  const H = (cx: number, cz: number) =>
    cx < 0 || cz < 0 || cx >= t.size || cz >= t.size ? -2.2 : (t.height[cz * t.size + cx] ?? 0);
  for (let cz = 0; cz < t.size; cz++) {
    for (let cx = 0; cx < t.size; cx++) {
      const i = cz * t.size + cx;
      const h = t.height[i] ?? 0;
      const kind = t.kind[i] as Ground;
      const x0 = cx - t.half;
      const z0 = cz - t.half;
      const top = topColor(t, cx, cz, 0, 0, rng);
      const sides: [number, number, number, number, number, number, number, number][] = [
        [1, 0, x0 + 1, z0, x0 + 1, z0 + 1, 1, 0],
        [-1, 0, x0, z0 + 1, x0, z0, -1, 0],
        [0, 1, x0 + 1, z0 + 1, x0, z0 + 1, 0, 1],
        [0, -1, x0, z0, x0 + 1, z0, 0, -1],
      ];
      for (const [dx, dz, ax, az, bx, bz, nx, nz] of sides) {
        const nh = H(cx + dx, cz + dz);
        if (nh >= h - 0.001) continue;
        // Band the wall so tall cliffs read as layered concrete.
        const step = 0.4;
        for (let y = nh; y < h - 1e-4; y += step) {
          const y1 = Math.min(h, y + step);
          vb.wall(ax, az, bx, bz, y, y1, nx, nz, sideColor(t, kind, y, top, cx, cz));
        }
      }
      if (kind === Ground.Water) {
        wb.quad(x0, z0, x0 + 1, z0 + 1, h + 0.42, C(lookOf(t.biome).water.color));
      }
    }
  }
  return { ground: vb.build(), water: wb.build() };
}

// ------------------------------------------------------------ buildings

const WIN_WARM = C("#ffd27a");
const WIN_COOL = C("#7dd3fc");
const WIN_DARK = C("#1f2a3a");

function windowColor(rng: Random): THREE.Color {
  const r = rng.next();
  if (r < 0.35) return WIN_WARM;
  if (r < 0.6) return WIN_COOL;
  return WIN_DARK;
}

/** Facade windows on the camera-facing (+z) and side faces. */
function facade(solid: VoxelBuilder, glow: VoxelBuilder, b: Building, y0: number, y1: number, floorH: number, rng: Random, inset = 0.02): void {
  const r = b.rect;
  const floors = Math.max(1, Math.floor((y1 - y0) / floorH));
  const colsX = Math.max(1, Math.floor(r.w / 0.9));
  const colsZ = Math.max(1, Math.floor(r.d / 0.9));
  for (let f = 0; f < floors; f++) {
    const y = y0 + f * floorH + floorH * 0.25;
    const h = floorH * 0.5;
    for (let c = 0; c < colsX; c++) {
      const x = r.x - r.w / 2 + (c + 0.5) * (r.w / colsX);
      const col = windowColor(rng);
      (col === WIN_DARK ? solid : glow).box(x, y, r.z + r.d / 2 + inset, (r.w / colsX) * 0.62, h, 0.06, col, 0, 0);
    }
    for (let c = 0; c < colsZ; c++) {
      const z = r.z - r.d / 2 + (c + 0.5) * (r.d / colsZ);
      for (const side of [-1, 1]) {
        const col = windowColor(rng);
        (col === WIN_DARK ? solid : glow).box(r.x + side * (r.w / 2 + inset), y, z, 0.06, h, (r.d / colsZ) * 0.62, col, 0, 0);
      }
    }
  }
}

export function buildBuilding(b: Building, rng: Random): { solid: THREE.BufferGeometry; glow: THREE.BufferGeometry } {
  const s = new VoxelBuilder(() => rng.next());
  const g = new VoxelBuilder(() => rng.next());
  const r = b.rect;
  const y = b.base;
  const H = b.height;
  const neon = C(b.roof);

  switch (b.style) {
    case "blueprint":
      for (const k of BLUEPRINTS[b.themeId]?.blocks ?? []) (k.glow ? g : s).box(r.x + k.x, y + k.y, r.z + k.z, k.w, k.h, k.d, k.c, k.rot, k.glow ? 0 : 0.03);
      break;
    case "tower": {
      // Podium + setback glass shaft + crown
      s.box(r.x, y, r.z, r.w, 1.2, r.d, "#3a4250");
      g.box(r.x, y + 0.2, r.z + r.d / 2 + 0.02, r.w * 0.5, 0.7, 0.05, "#bfe9ff", 0, 0); // lobby
      const w2 = r.w - 0.8;
      const d2 = r.d - 0.8;
      s.box(r.x, y + 1.2, r.z, w2, H - 2.4, d2, b.color, 0, 0.02);
      // vertical fins
      for (let k = 0; k <= Math.floor(w2 / 1.1); k++) {
        s.box(r.x - w2 / 2 + k * 1.1, y + 1.2, r.z + d2 / 2 + 0.06, 0.1, H - 2.4, 0.12, "#273041", 0, 0);
      }
      facade(s, g, { ...b, rect: { ...r, w: w2, d: d2 } }, y + 1.4, y + H - 1.4, 0.8, rng, 0.04);
      // crown
      s.box(r.x, y + H - 1.2, r.z, w2 - 1, 0.8, d2 - 1, "#273041");
      g.box(r.x, y + H - 0.45, r.z, w2 - 0.9, 0.12, d2 - 0.9, neon, 0, 0);
      s.box(r.x + 0.6, y + H - 0.4, r.z - 0.4, 0.2, 2.4, 0.2, "#9aa3b2");
      g.box(r.x + 0.6, y + H + 2.0, r.z - 0.4, 0.3, 0.3, 0.3, "#ff3b3b", 0, 0);
      break;
    }
    case "condo": {
      s.box(r.x, y, r.z, r.w, H, r.d, b.color, 0, 0.02);
      for (let f = 1; f < Math.floor(H / 1.1); f++) {
        // balcony slabs + glass rails
        s.box(r.x, y + f * 1.1 - 0.08, r.z + r.d / 2 + 0.25, r.w + 0.2, 0.12, 0.5, "#efeae0", 0, 0);
        g.box(r.x, y + f * 1.1 + 0.04, r.z + r.d / 2 + 0.49, r.w + 0.1, 0.3, 0.04, "#9fd8ea", 0, 0);
      }
      facade(s, g, b, y + 0.2, y + H, 1.1, rng);
      s.box(r.x, y + H, r.z, r.w * 0.6, 0.9, r.d * 0.6, "#bdb6a8");
      g.box(r.x, y + H + 0.9, r.z + r.d * 0.3, r.w * 0.6, 0.25, 0.08, neon, 0, 0);
      break;
    }
    case "mall": {
      s.box(r.x, y, r.z, r.w, H, r.d, b.color, 0, 0.02);
      s.box(r.x, y + H, r.z, r.w + 0.3, 0.25, r.d + 0.3, "#8e877b");
      // glass atrium + LED billboard
      g.box(r.x, y + 0.1, r.z + r.d / 2 + 0.03, r.w * 0.4, H * 0.55, 0.06, "#a5e3f5", 0, 0);
      g.box(r.x - r.w * 0.28, y + H * 0.6, r.z + r.d / 2 + 0.05, r.w * 0.3, H * 0.32, 0.06, rng.pick(["#ff4fa3", "#22d3ee", "#facc15"]), 0, 0);
      g.box(r.x, y + H - 0.35, r.z + r.d / 2 + 0.06, r.w * 0.9, 0.12, 0.06, neon, 0, 0);
      for (let k = 0; k < 4; k++) s.box(r.x - r.w / 2 + 1 + k * 2.2, y + H + 0.25, r.z - 1, 1.2, 0.6, 0.8, "#c9c4bb"); // rooftop AC
      break;
    }
    case "shoplot": {
      const units = Math.max(2, Math.floor(r.w / 2.2));
      const uw = r.w / units;
      for (let u = 0; u < units; u++) {
        const ux = r.x - r.w / 2 + (u + 0.5) * uw;
        const col = C(b.color).offsetHSL((rng.next() - 0.5) * 0.12, 0, (rng.next() - 0.5) * 0.1);
        // ground floor recessed five-foot way
        s.box(ux, y, r.z - 0.4, uw - 0.05, 1.6, r.d - 0.8, shade(col, 0.8));
        s.box(ux, y + 1.6, r.z, uw - 0.05, H - 1.6, r.d, col, 0, 0.02);
        s.box(ux - uw / 2 + 0.15, y, r.z + r.d / 2 - 0.25, 0.22, 1.6, 0.22, "#efe6d2"); // column
        // shop sign (neon) + roller shutter/door glow
        g.box(ux, y + 1.7, r.z + r.d / 2 + 0.04, uw * 0.8, 0.4, 0.06, rng.pick([b.roof, "#22d3ee", "#facc15", "#ff4fa3", "#4ade80"]), 0, 0);
        g.box(ux, y + 0.1, r.z + r.d / 2 - 0.78, uw * 0.6, 1.1, 0.04, rng.chance(0.6) ? "#ffd9a0" : "#8fd3ff", 0, 0);
        // upper windows with shutters
        for (let f = 0; f < Math.floor((H - 1.6) / 1.0); f++) {
          const wy = y + 2.0 + f * 1.0;
          s.box(ux - uw * 0.2, wy, r.z + r.d / 2 + 0.03, uw * 0.25, 0.55, 0.05, "#6b4a33");
          const wc = windowColor(rng);
          (wc === WIN_DARK ? s : g).box(ux + uw * 0.2, wy, r.z + r.d / 2 + 0.03, uw * 0.25, 0.55, 0.05, wc, 0, 0);
        }
      }
      s.box(r.x, y + H, r.z, r.w + 0.2, 0.3, r.d + 0.2, b.roof);
      break;
    }
    case "stall": {
      s.box(r.x, y, r.z - 0.3, r.w - 0.4, H, r.d - 0.6, b.color, 0, 0.03);
      // striped canopy
      const stripes = 6;
      for (let k = 0; k < stripes; k++) {
        s.box(r.x - r.w / 2 + (k + 0.5) * (r.w / stripes), y + H, r.z + 0.2, r.w / stripes, 0.18, r.d + 0.6, k % 2 === 0 ? b.roof : "#f8fafc", 0, 0);
      }
      g.box(r.x, y + H - 0.55, r.z + r.d / 2 - 0.58, r.w * 0.7, 0.35, 0.05, "#fff3c4", 0, 0);
      // tables and red plastic chairs out front
      for (let k = 0; k < 3; k++) {
        const tx = r.x - r.w / 2 + 1 + k * ((r.w - 2) / 2);
        const tz = r.z + r.d / 2 + 1.1;
        s.box(tx, y, tz, 0.7, 0.55, 0.7, "#e5e7eb");
        s.box(tx - 0.55, y, tz, 0.35, 0.35, 0.35, "#dc2626");
        s.box(tx + 0.55, y, tz, 0.35, 0.35, 0.35, "#dc2626");
      }
      break;
    }
    case "construction": {
      const floors = Math.floor(H / 1.4);
      for (let f = 0; f <= floors; f++) s.box(r.x, y + f * 1.4, r.z, r.w, 0.18, r.d, "#9ca3af", 0, 0.04);
      for (let px = 0; px <= 3; px++) {
        for (let pz = 0; pz <= 2; pz++) {
          s.box(r.x - r.w / 2 + 0.2 + (px * (r.w - 0.4)) / 3, y, r.z - r.d / 2 + 0.2 + (pz * (r.d - 0.4)) / 2, 0.22, floors * 1.4, 0.22, "#7b8088");
        }
      }
      // scaffolding on the front
      for (let f = 0; f < floors; f++) s.box(r.x, y + f * 1.4 + 0.7, r.z + r.d / 2 + 0.3, r.w, 0.06, 0.06, "#facc15", 0, 0);
      // tower crane
      const cx = r.x + r.w / 2 - 0.6;
      const cz = r.z - r.d / 2 + 0.6;
      s.box(cx, y, cz, 0.45, H + 5, 0.45, "#f59e0b");
      s.box(cx - 3, y + H + 5, cz, 9, 0.35, 0.35, "#f59e0b");
      s.box(cx + 1.2, y + H + 4.4, cz, 1, 0.6, 0.8, "#4b5563");
      g.box(cx, y + H + 5.5, cz, 0.25, 0.25, 0.25, "#ff3b3b", 0, 0);
      // barriers
      for (let k = 0; k < Math.floor(r.w); k += 1) s.box(r.x - r.w / 2 + k + 0.5, y, r.z + r.d / 2 + 0.9, 0.9, 0.5, 0.2, k % 2 ? "#f8fafc" : "#ef4444", 0, 0);
      break;
    }
    case "temple": {
      s.box(r.x, y, r.z, r.w + 0.6, 0.4, r.d + 0.6, "#d6c9b0");
      s.box(r.x, y + 0.4, r.z, r.w - 0.4, H - 0.4, r.d - 0.4, b.color, 0, 0.02);
      s.box(r.x, y + H, r.z, r.w + 0.6, 0.35, r.d + 0.6, b.roof);
      s.box(r.x, y + H + 0.35, r.z, r.w - 0.2, 0.35, r.d - 0.2, b.roof);
      s.box(r.x, y + H + 0.7, r.z, r.w - 1.2, 0.3, 0.4, "#fbbf24");
      for (const sx of [-1, 1]) g.box(r.x + sx * (r.w / 2 - 0.4), y + H - 0.8, r.z + r.d / 2 + 0.35, 0.35, 0.45, 0.35, "#ff4040", 0, 0);
      g.box(r.x, y + 0.4, r.z + r.d / 2 - 0.18, 1.2, 1.6, 0.05, "#ffcf70", 0, 0);
      break;
    }
    case "university": {
      const w = r.w;
      const d = r.d;
      const fz = r.z + d / 2;
      s.box(r.x, y - 0.05, r.z, w + 0.8, 0.3, d + 0.8, "#cfc6b4", 0, 0.02); // plinth
      s.box(r.x, y + 0.25, r.z, w, H - 0.25, d, b.color, 0, 0.015);
      const floorH = 1.6;
      const floors = Math.floor((H - 0.4) / floorH);
      for (let f = 1; f <= floors; f++) s.box(r.x, y + 0.25 + f * floorH - 0.1, r.z, w + 0.1, 0.14, d + 0.1, "#bcae94", 0, 0);
      const entW = 4.4;
      // window grid (front and both sides) with dark frames and sills
      for (let f = 0; f < floors; f++) {
        const wy = y + 0.25 + f * floorH + 0.35;
        const cols = Math.floor(w / 1.15);
        for (let c = 0; c < cols; c++) {
          const x = r.x - w / 2 + (c + 0.5) * (w / cols);
          if (Math.abs(x - r.x) < entW / 2 + 0.2) continue;
          s.box(x, wy - 0.06, fz + 0.03, 0.72, 0.92, 0.06, "#5b5145", 0, 0);
          const lit = rng.chance(0.3);
          (lit ? g : s).box(x, wy, fz + 0.065, 0.58, 0.8, 0.04, lit ? "#ffe2a0" : "#5e8fae", 0, lit ? 0 : 0.08);
          s.box(x, wy - 0.12, fz + 0.12, 0.8, 0.08, 0.2, "#efe7d6", 0, 0);
        }
        const colsZ = Math.floor(d / 1.15);
        for (let c = 0; c < colsZ; c++) {
          const z = r.z - d / 2 + (c + 0.5) * (d / colsZ);
          for (const side of [-1, 1]) {
            s.box(r.x + side * (w / 2 + 0.03), wy - 0.06, z, 0.06, 0.92, 0.72, "#5b5145", 0, 0);
            const lit = rng.chance(0.25);
            (lit ? g : s).box(r.x + side * (w / 2 + 0.065), wy, z, 0.04, 0.8, 0.58, lit ? "#ffe2a0" : "#5e8fae", 0, lit ? 0 : 0.08);
          }
        }
      }
      // projecting entrance hall with columns, steps and a pediment + clock
      const ez = fz + 0.5;
      s.box(r.x, y + 0.25, r.z + 0.5, entW, H + 0.9, d, "#f2ebdd", 0, 0.01);
      for (let k = 0; k < 4; k++) s.box(r.x - entW / 2 + 0.45 + (k * (entW - 0.9)) / 3, y + 0.25, ez + 0.25, 0.36, H - 0.2, 0.36, "#fbf7ee", 0, 0);
      s.box(r.x, y + 0.25 + H - 0.4, ez + 0.2, entW + 0.2, 0.3, 0.6, "#e7dcc6", 0, 0);
      g.box(r.x, y + 0.25, ez + 0.02, 1.8, 1.4, 0.05, "#bfe9ff", 0, 0); // glass doors
      s.box(r.x, y + 0.25, ez + 0.05, 0.08, 1.4, 0.06, "#4b5563", 0, 0);
      for (let k = 0; k < 3; k++) s.box(r.x, y - 0.05 - k * 0.0, ez + 0.6 + k * 0.35, entW - 0.4 - k * 0.0, 0.3 - k * 0.1, 0.35, "#ddd4c2", 0, 0);
      for (let k = 0; k < 4; k++) s.box(r.x, y + H + 1.15 + k * 0.22, r.z + 0.5 + d / 2 - 0.3, entW + 0.3 - k * 1.1, 0.22, 0.7, b.roof, 0, 0.02);
      s.box(r.x, y + H + 1.35, ez + 0.06, 0.7, 0.7, 0.06, "#fbf7ee", 0, 0);
      s.box(r.x, y + H + 1.68, ez + 0.1, 0.06, 0.28, 0.04, "#1f2937", 0, 0);
      s.box(r.x + 0.1, y + H + 1.68, ez + 0.1, 0.2, 0.06, 0.04, "#1f2937", 0, 0);
      // stepped terracotta hip roof
      const roofLayers = 4;
      for (let k = 0; k < roofLayers; k++) {
        s.box(r.x, y + H + k * 0.3, r.z, w + 0.5 - k * 1.3, 0.3, d + 0.5 - k * 1.5, k % 2 ? shade(neon, 0.9) : neon, 0, 0.03);
      }
      s.box(r.x, y + H + roofLayers * 0.3, r.z, w - roofLayers * 1.3, 0.12, 0.3, shade(neon, 0.7), 0, 0);
      // flagpole
      const fx = r.x + w / 2 - 0.8;
      s.box(fx, y, fz + 1.6, 0.08, 4.2, 0.08, "#d1d5db", 0, 0);
      s.box(fx + 0.4, y + 3.6, fz + 1.6, 0.7, 0.45, 0.03, "#2563eb", 0, 0);
      s.box(fx + 0.4, y + 3.75, fz + 1.6, 0.7, 0.1, 0.035, "#facc15", 0, 0);
      break;
    }
    case "kopitiam": {
      const w = r.w;
      const d = r.d;
      const fz = r.z + d / 2;
      const groundH = 1.8;
      const tile = C(b.roof);
      // recessed shop interior behind a five-foot way
      s.box(r.x, y, r.z - 0.6, w, groundH, d - 1.2, b.color, 0, 0.02);
      s.box(r.x, y, r.z - 0.6 + (d - 1.2) / 2 + 0.01, w, 0.45, 0.04, tile, 0, 0); // green tile dado
      g.box(r.x, y + 0.6, r.z - 0.6 + (d - 1.2) / 2 + 0.02, w * 0.8, 0.9, 0.03, "#ffe7b0", 0, 0); // warm interior
      g.box(r.x, y + groundH - 0.12, fz - 0.9, w * 0.7, 0.05, 0.08, "#f8fafc", 0, 0); // fluorescent tube
      s.box(r.x - w * 0.25, y, fz - 1.6, 1.8, 0.95, 0.6, "#dbe4ea", 0, 0); // drinks counter
      s.box(r.x - w * 0.25, y + 0.95, fz - 1.6, 1.8, 0.06, 0.62, "#9aa5ad", 0, 0);
      // columns of the five-foot way
      const cols = 5;
      for (let k = 0; k < cols; k++) {
        const x = r.x - w / 2 + 0.15 + (k * (w - 0.3)) / (cols - 1);
        s.box(x, y, fz - 0.15, 0.28, groundH, 0.28, "#efe6d2", 0, 0);
        s.box(x, y, fz - 0.15, 0.32, 0.35, 0.32, tile, 0, 0);
      }
      // upper floor with green louvred shutters
      s.box(r.x, y + groundH, r.z, w, H - groundH, d, b.color, 0, 0.02);
      for (let k = 0; k < 3; k++) {
        const x = r.x - w / 2 + (k + 0.5) * (w / 3);
        s.box(x, y + groundH + 0.45, fz + 0.03, 1.5, 1.0, 0.05, "#e8dcc0", 0, 0);
        for (const sd of [-1, 1]) {
          s.box(x + sd * 0.36, y + groundH + 0.5, fz + 0.06, 0.66, 0.9, 0.05, tile, 0, 0.04);
          for (let l = 0; l < 5; l++) s.box(x + sd * 0.36, y + groundH + 0.6 + l * 0.16, fz + 0.09, 0.6, 0.04, 0.03, shade(tile, 0.75), 0, 0);
        }
      }
      // parapet + rooftop water tank and AC units
      s.box(r.x, y + H, r.z, w + 0.15, 0.35, d + 0.15, "#e6d8b8", 0, 0);
      s.box(r.x, y + H + 0.35, r.z, w - 0.4, 0.06, d - 0.4, "#9ca3af", 0, 0);
      s.box(r.x + w / 2 - 1.2, y + H + 0.35, r.z - 0.6, 1.0, 0.9, 1.0, "#d4d8dd", 0, 0.03);
      s.box(r.x + w / 2 - 1.2, y + H + 1.25, r.z - 0.6, 0.8, 0.12, 0.8, "#b6bcc4", 0, 0);
      s.box(r.x - w / 2 + 1.2, y + H + 0.35, r.z - 0.8, 0.9, 0.5, 0.6, "#e5e7eb", 0, 0);
      // striped awning, two sloped steps
      const stripes = 10;
      for (let k = 0; k < stripes; k++) {
        const x = r.x - w / 2 + (k + 0.5) * (w / stripes);
        const c = k % 2 === 0 ? "#1f7a5c" : "#f8fafc";
        s.box(x, y + groundH + 0.05, fz + 0.4, w / stripes, 0.1, 0.8, c, 0, 0);
        s.box(x, y + groundH - 0.12, fz + 1.0, w / stripes, 0.1, 0.5, c, 0, 0);
        s.box(x, y + groundH - 0.32, fz + 1.22, w / stripes, 0.22, 0.04, c, 0, 0);
      }
      // hanging red lanterns
      for (const sx of [-1, 1]) {
        g.box(r.x + sx * (w / 2 - 1.2), y + groundH - 0.75, fz + 0.2, 0.3, 0.36, 0.3, "#ff3b30", 0, 0);
        s.box(r.x + sx * (w / 2 - 1.2), y + groundH - 0.4, fz + 0.2, 0.04, 0.4, 0.04, "#1f2937", 0, 0);
      }
      // marble tables + plastic stools out front
      for (let k = 0; k < 3; k++) {
        const tx = r.x - w / 2 + 1.4 + k * ((w - 2.8) / 2);
        const tz = fz + 1.3 + (k % 2) * 0.3;
        s.box(tx, y, tz, 0.1, 0.62, 0.1, "#374151", 0, 0);
        s.box(tx, y + 0.62, tz, 0.72, 0.06, 0.72, "#f3f4f6", 0, 0);
        s.box(tx, y, tz, 0.4, 0.05, 0.4, "#374151", 0, 0);
        const stoolCol = k % 2 ? "#2563eb" : "#dc2626";
        for (const [ox, oz] of [[-0.6, 0], [0.6, 0], [0, 0.6]] as const) {
          s.box(tx + ox, y, tz + oz, 0.3, 0.36, 0.3, stoolCol, 0, 0.05);
          s.box(tx + ox, y + 0.36, tz + oz, 0.34, 0.05, 0.34, shade(C(stoolCol), 1.15), 0, 0);
        }
      }
      // crates of drinks by the door
      s.box(r.x + w / 2 - 0.6, y, fz + 0.6, 0.6, 0.35, 0.45, "#f59e0b", 0, 0.05);
      s.box(r.x + w / 2 - 0.6, y + 0.35, fz + 0.6, 0.6, 0.35, 0.45, "#16a34a", 0, 0.05);
      break;
    }
    case "fountain": {
      const R = r.w / 2;
      // octagonal basin from boxes, water, tiered centre column and jets
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        s.box(r.x + Math.cos(a) * R * 0.92, y, r.z + Math.sin(a) * R * 0.92, R * 0.82, 0.55, 0.4, b.color, -a + Math.PI / 2, 0.03);
      }
      s.box(r.x, y, r.z, R * 1.5, 0.1, R * 1.5, "#2a6f8a", 0, 0);
      g.box(r.x, y + 0.36, r.z, R * 1.55, 0.04, R * 1.55, "#5cc8f0", Math.PI / 8, 0);
      g.box(r.x, y + 0.36, r.z, R * 1.55, 0.04, R * 1.55, "#5cc8f0", 0, 0);
      s.box(r.x, y, r.z, 0.7, 1.3, 0.7, "#e7e1d4", 0, 0);
      s.box(r.x, y + 0.9, r.z, 1.6, 0.18, 1.6, "#e7e1d4", 0, 0);
      g.box(r.x, y + 1.08, r.z, 1.4, 0.05, 1.4, "#7fd6f5", 0, 0);
      s.box(r.x, y + 1.3, r.z, 0.35, 0.6, 0.35, "#e7e1d4", 0, 0);
      g.box(r.x, y + 1.9, r.z, 0.16, 0.7, 0.16, "#d6f3ff", 0, 0);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        g.box(r.x + Math.cos(a) * 0.9, y + 1.2, r.z + Math.sin(a) * 0.9, 0.1, 0.35, 0.1, "#d6f3ff", 0, 0);
      }
      break;
    }
  }
  return { solid: s.build(), glow: g.build() };
}

/** A canvas text sign on a plane, facing +z. */
function makeSign(text: string, w: number, h: number, bg: string, fg: string, border?: string): THREE.Mesh {
  const ppu = 64;
  const c = document.createElement("canvas");
  c.width = Math.max(16, Math.round(w * ppu));
  c.height = Math.max(16, Math.round(h * ppu));
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = Math.max(3, c.height * 0.08);
    ctx.strokeRect(0, 0, c.width, c.height);
  }
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let size = c.height * 0.62;
  ctx.font = `bold ${size}px ${FONT_STACK}`;
  while (ctx.measureText(text).width > c.width * 0.9 && size > 8) {
    size -= 2;
    ctx.font = `bold ${size}px ${FONT_STACK}`;
  }
  ctx.fillText(text, c.width / 2, c.height / 2 + size * 0.04);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 1, toneMapped: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.userData.dispose = () => {
    tex.dispose();
    mat.dispose();
    m.geometry.dispose();
  };
  return m;
}

function buildingSign(b: Building): THREE.Mesh | null {
  if (b.style === "fountain") return null;
  const name = buildingName(b.themeId);
  const r = b.rect;
  const fz = r.z + r.d / 2;
  switch (b.style) {
    case "blueprint": {
      const [sy, sz, sw] = BLUEPRINTS[b.themeId]!.sign;
      const m = makeSign(name, sw, 0.6, "#0c0e1c", "#ffffff", b.roof);
      m.position.set(r.x, b.base + sy, r.z + sz + 0.03);
      return m;
    }
    case "university": {
      const m = makeSign(name, 2.6, 0.55, "#7a2424", "#ffe9b0", "#d9b26a");
      m.position.set(r.x, b.base + b.height + 0.55, fz + 0.5 + 0.52);
      return m;
    }
    case "kopitiam": {
      const m = makeSign(name, r.w * 0.8, 0.55, "#b91c1c", "#ffe066", "#7f1d1d");
      m.position.set(r.x, b.base + 2.15, fz + 0.12);
      return m;
    }
    case "stall": {
      const m = makeSign(name, Math.min(r.w * 0.8, 3), 0.45, "#fff3c4", "#7c2d12");
      m.position.set(r.x, b.base + b.height - 0.3, fz - 0.5);
      return m;
    }
    default: {
      const m = makeSign(name, Math.min(r.w * 0.7, 3.2), 0.6, "#0c0e1c", "#ffffff", b.roof);
      m.position.set(r.x, b.base + Math.min(b.height, 6) - 0.3, fz + 0.12);
      return m;
    }
  }
}

// ------------------------------------------------------------ props

function rainTree(vb: VoxelBuilder, x: number, y: number, z: number, rng: Random, h: number): void {
  vb.box(x, y, z, 0.3, h, 0.3, "#5b4331");
  const greens = ["#2f6b34", "#3a7d3a", "#4d8f3f", "#2a5e30"];
  for (let k = 0; k < 6; k++) {
    const s = rng.range(0.8, 1.4);
    vb.box(x + rng.range(-0.7, 0.7), y + h - 0.2 + rng.range(0, 0.7), z + rng.range(-0.7, 0.7), s, s * 0.75, s, rng.pick(greens), 0, 0.1);
  }
}

function palm(vb: VoxelBuilder, x: number, y: number, z: number, rng: Random, segs: number): void {
  let px = x;
  let pz = z;
  const lean = rng.range(0, Math.PI * 2);
  for (let k = 0; k < segs; k++) {
    vb.box(px, y + k * 0.45, pz, 0.24, 0.45, 0.24, k % 2 ? "#8a6a48" : "#9c7a55", 0, 0.04);
    px += Math.cos(lean) * 0.06;
    pz += Math.sin(lean) * 0.06;
  }
  const top = y + segs * 0.45;
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + rng.range(-0.2, 0.2);
    for (let s = 0; s < 3; s++) {
      vb.box(px + Math.cos(a) * (0.35 + s * 0.4), top - s * 0.18, pz + Math.sin(a) * (0.35 + s * 0.4), 0.5, 0.1, 0.3, s === 2 ? "#4d8a3a" : "#3f7d33", -a, 0.08);
    }
  }
  vb.box(px, top - 0.25, pz, 0.3, 0.25, 0.3, "#6b4f2a");
}

function streetLamp(vb: VoxelBuilder, glow: VoxelBuilder, x: number, y: number, z: number, dirX: number, dirZ: number): void {
  vb.box(x, y, z, 0.14, 2.6, 0.14, "#4b5563", 0, 0);
  vb.box(x + dirX * 0.4, y + 2.55, z + dirZ * 0.4, Math.abs(dirX) > 0 ? 0.9 : 0.14, 0.1, Math.abs(dirZ) > 0 ? 0.9 : 0.14, "#4b5563", 0, 0);
  glow.box(x + dirX * 0.75, y + 2.4, z + dirZ * 0.75, 0.3, 0.14, 0.3, "#fff1c2", 0, 0);
}

function car(vb: VoxelBuilder, glow: VoxelBuilder, x: number, y: number, z: number, rotY: number, rng: Random): void {
  const body = rng.pick(["#e11d48", "#f8fafc", "#1f2937", "#2563eb", "#9ca3af", "#facc15"]);
  vb.box(x, y + 0.15, z, 1.0, 0.45, 1.9, body, rotY, 0.03);
  vb.box(x, y + 0.6, z, 0.85, 0.35, 1.0, "#1e293b", rotY, 0);
  const fx = Math.sin(rotY);
  const fz = Math.cos(rotY);
  glow.box(x + fx * 0.96, y + 0.35, z + fz * 0.96, 0.8, 0.1, 0.04, "#fff7d6", rotY, 0);
  for (const s of [-1, 1]) for (const e of [-0.6, 0.6]) {
    vb.box(x + Math.cos(rotY) * s * 0.5 + fx * e, y, z - Math.sin(rotY) * s * 0.5 + fz * e, 0.12, 0.3, 0.3, "#111827", rotY, 0);
  }
}

/** A big voxel rain tree: flared trunk, two limbs, layered canopy lit from above. */
const TREE_GREEN = [["#2c5f31", "#336b36"], ["#3b7a3a", "#437f3c", "#3a7436"], ["#559546", "#5d9e4b"], ["#74b55a", "#7fbf60"]];
const TREE_PINK = [["#b04a7a", "#a8436f"], ["#d0679a", "#c95f92"], ["#e78ab4", "#ec95bd"], ["#f7b6d2", "#fbc4dc"]];

function bigTree(vb: VoxelBuilder, x: number, y: number, z: number, rng: Random, size = 1, palette = TREE_GREEN): void {
  const s = size;
  vb.box(x, y, z, 0.62 * s, 0.25 * s, 0.62 * s, "#5a3f2b", 0, 0.05);
  vb.box(x, y, z, 0.42 * s, 1.7 * s, 0.42 * s, "#6b4a32", 0, 0.05);
  vb.box(x + 0.35 * s, y + 1.3 * s, z, 0.7 * s, 0.25 * s, 0.25 * s, "#6b4a32", 0, 0.05);
  vb.box(x - 0.3 * s, y + 1.5 * s, z + 0.2 * s, 0.6 * s, 0.22 * s, 0.22 * s, "#5e4230", 0.6, 0.05);
  const layers: [number, number, string[]][] = [
    [1.65, 1.9, palette[0]!],
    [2.15, 1.6, palette[1]!],
    [2.6, 1.15, palette[2]!],
    [2.95, 0.6, palette[3]!],
  ];
  for (const [ly, rad, cols] of layers) {
    const n = Math.round(4 + rad * 4);
    for (let k = 0; k < n; k++) {
      const a = rng.range(0, Math.PI * 2);
      const rr = rng.range(0, rad) * s;
      const b = rng.range(0.55, 1.0) * s;
      vb.box(x + Math.cos(a) * rr, y + ly * s + rng.range(-0.1, 0.15) * s, z + Math.sin(a) * rr, b, b * 0.72, b, rng.pick(cols), rng.range(0, 1.5), 0.06);
    }
  }
}

function trafficLight(vb: VoxelBuilder, glow: VoxelBuilder, x: number, y: number, z: number, dirX: number, dirZ: number, green: boolean): void {
  vb.box(x, y, z, 0.3, 0.2, 0.3, "#3a3f47", 0, 0);
  vb.box(x, y, z, 0.14, 3.1, 0.14, "#2f3640", 0, 0);
  const len = 1.9;
  vb.box(x + dirX * len / 2, y + 3.0, z + dirZ * len / 2, Math.abs(dirX) ? len : 0.1, 0.1, Math.abs(dirZ) ? len : 0.1, "#2f3640", 0, 0);
  const hx = x + dirX * (len - 0.1);
  const hz = z + dirZ * (len - 0.1);
  vb.box(hx, y + 2.1, hz, 0.32, 0.9, 0.32, "#1c1f24", 0, 0);
  vb.box(hx, y + 2.98, hz, 0.36, 0.06, 0.36, "#1c1f24", 0, 0);
  const lamps: [number, string, boolean][] = [
    [2.78, "#ff3b30", !green],
    [2.52, "#ffb020", false],
    [2.26, "#34d36b", green],
  ];
  for (const [ly, col, on] of lamps) {
    for (const [fx, fz] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
      const target = on ? glow : vb;
      target.box(hx + fx * 0.17, y + ly - 0.08, hz + fz * 0.17, fx ? 0.03 : 0.17, 0.17, fz ? 0.03 : 0.17, on ? col : shade(C(col), 0.25), 0, 0);
    }
  }
  // pedestrian signal + push button on the pole
  vb.box(x, y + 1.8, z, 0.26, 0.4, 0.26, "#1c1f24", 0, 0);
  glow.box(x + 0.14, y + 1.9, z, 0.02, 0.14, 0.14, green ? "#ff5a4f" : "#5af08a", 0, 0);
  glow.box(x, y + 1.9, z + 0.14, 0.14, 0.14, 0.02, green ? "#ff5a4f" : "#5af08a", 0, 0);
  vb.box(x, y + 1.05, z, 0.2, 0.26, 0.2, "#facc15", 0, 0);
}

/**
 * Fixed landmarks of the KL City District map. Their hitboxes are in
 * simulation/props.ts (districtLandmarks): move both together.
 */
function districtProps(world: World, props: VoxelBuilder, glow: VoxelBuilder, group: THREE.Group, disposables: { dispose: () => void }[]): void {
  const t = world.terrain;
  const H = (x: number, z: number) => t.height[Math.floor(z + t.half) * t.size + Math.floor(x + t.half)] ?? 0;
  const addSign = (m: THREE.Mesh) => {
    group.add(m);
    disposables.push({ dispose: () => (m.userData.dispose as () => void)() });
  };
  const pole = (x: number, z: number, h: number) => props.box(x, H(x, z), z, 0.1, h, 0.1, "#9ca3af", 0, 0);

  // Central plaza: benches facing the fountain
  for (const [x, z, rot] of [[0.5, -1.2, 0], [0.5, 8.2, 0], [-4.4, 3.5, Math.PI / 2], [5.4, 3.5, Math.PI / 2]] as const) {
    props.box(x, H(x, z), z, 1.6, 0.3, 0.5, "#8b5a2b", rot, 0.03);
    props.box(x, H(x, z) + 0.3, z, 1.6, 0.06, 0.5, "#a16a35", rot, 0.03);
  }
  // Parking deck: bay lines, boom gate, P sign
  const deckY = LEVEL_TOP(t);
  for (let x = -36; x <= -20; x += 2.3) props.box(x - 1.15, deckY, -28, 0.08, 0.02, 4.5, "#f8fafc", 0, 0);
  props.box(-19.6, deckY, -22.8, 0.3, 1.0, 0.3, "#facc15", 0, 0);
  props.box(-19.6, deckY + 0.9, -21.6, 0.12, 0.12, 2.4, "#ef4444", 0, 0);
  pole(-17, -16.5, 3);
  const p = makeSign(signText("parking"), 1.4, 0.7, "#1d4ed8", "#ffffff", "#ffffff");
  p.position.set(-17, H(-17, -16.5) + 2.7, -16.44);
  addSign(p);

  // Pedestrian skybridge over the north road
  const by = 4.2;
  for (const x of [-4.5, 5.5]) props.box(x, 0, -21, 0.5, by, 0.5, "#cbd5e1", 0, 0);
  props.box(0.5, by, -21, 14, 0.3, 2.4, "#d6dbe2", 0, 0);
  props.box(0.5, by + 1.7, -21, 14, 0.18, 2.6, "#94a3b8", 0, 0);
  for (const sz of [-1, 1]) {
    glow.box(0.5, by + 0.3, -21 + sz * 1.15, 13.6, 1.35, 0.06, "#9fd8f0", 0, 0);
    props.box(0.5, by + 0.3, -21 + sz * 1.18, 14, 0.12, 0.1, "#64748b", 0, 0);
  }
  for (const x of [-6, 7]) props.box(x, 0, -21, 1.0, by + 0.4, 0.3, "#facc15", 0, 0); // hazard posts

  // Riverside park: bench, a small pier
  props.box(-27, H(-27, 27.5), 27.5, 1.6, 0.3, 0.5, "#8b5a2b", 0, 0.03);
  props.box(-25, -1.1, 31.5, 2.2, 0.15, 3.5, "#9a6b3f", 0, 0.05); // pier

  // Construction site: pipes, excavator and a barrier on the rim
  const g = (x: number, z: number) => H(x, z);
  for (let k = 0; k < 3; k++) {
    const x = 22 + k * 1.1;
    props.box(x, g(x, 33.6), 33.6, 1.0, 1.0, 2.6, "#7b8088", 0, 0.03);
    props.box(x, g(x, 33.6) + 0.2, 33.6, 0.6, 0.6, 2.62, "#2b2e33", 0, 0);
  }
  const ex = 27;
  const ez = 25;
  const ey = g(ex, ez);
  props.box(ex, ey, ez, 2.2, 0.5, 1.6, "#2b2e33", 0, 0); // tracks
  props.box(ex, ey + 0.5, ez, 1.8, 0.9, 1.4, "#facc15", 0, 0);
  props.box(ex - 0.4, ey + 1.4, ez, 0.9, 0.8, 1.1, "#fde047", 0, 0);
  glow.box(ex - 0.4, ey + 1.55, ez + 0.56, 0.7, 0.45, 0.02, "#a5e3f5", 0, 0);
  props.box(ex + 1.4, ey + 1.7, ez, 1.8, 0.25, 0.3, "#eab308", 0, 0);
  props.box(ex + 2.4, ey + 0.6, ez, 0.3, 1.6, 0.3, "#eab308", 0, 0);
  props.box(ex + 2.5, ey, ez, 0.8, 0.5, 0.7, "#57534e", 0, 0);
  props.box(31, g(31, 35), 35, 2.4, 1.0, 1.6, "#2563eb", 0, 0.04); // blue tarp pile
  for (let x = 18.5; x < 40; x += 1) {
    if (Math.abs(x - 27.5) < 2) continue;
    props.box(x, H(x, 17.5), 17.5, 0.9, 0.5, 0.18, Math.floor(x) % 2 ? "#f8fafc" : "#ef4444", 0, 0);
  }

  // Umbrellas of the kopitiam that is always there on the fixed map
  if (world.mode === "city") for (const x of [26.5, 35.5]) {
    const z = 8.6;
    props.box(x, H(x, z), z, 0.08, 1.9, 0.08, "#e5e7eb", 0, 0);
    props.box(x, H(x, z) + 1.9, z, 1.8, 0.12, 1.8, "#facc15", 0, 0);
    props.box(x, H(x, z) + 2.02, z, 1.0, 0.12, 1.0, "#f97316", 0, 0);
  }

  // A red bus stuck on the west road
  props.box(-27, 0.3, 5.7, 5.2, 1.5, 1.7, "#dc2626", 0, 0.02);
  props.box(-27, 0, 5.7, 5.2, 0.3, 1.5, "#1f2937", 0, 0);
  glow.box(-27, 1.05, 6.56, 4.6, 0.5, 0.04, "#bfe9ff", 0, 0);
  glow.box(-27, 1.05, 4.84, 4.6, 0.5, 0.04, "#bfe9ff", 0, 0);

  // Spawn A and exit B markers
  const exit = { x: 0.5, z: -38.5 };
  for (const sx of [-3.2, 3.2]) props.box(exit.x + sx, 0, exit.z, 0.5, 3.6, 0.5, "#7c3aed", 0, 0);
  props.box(exit.x, 3.6, exit.z, 7, 0.5, 0.6, "#6d28d9", 0, 0);
  const b = makeSign(signText("exit"), 2.6, 0.5, "#7c3aed", "#ffffff", "#ddd6fe");
  b.position.set(exit.x, 3.85, exit.z + 0.32);
  addSign(b);
  const a = makeSign(signText("entrance"), 2.2, 0.45, "#7c3aed", "#ffffff", "#ddd6fe");
  pole(4, 36.5, 2.4);
  a.position.set(4, 2.35, 36.56);
  addSign(a);
}

function LEVEL_TOP(t: Terrain): number {
  return t.plateaus[0]?.height ?? 2.55;
}

/** The hand-made props of the training ground. Hitboxes: protoLandmarks in simulation/props.ts. */
function protoProps(t: Terrain, props: VoxelBuilder, glow: VoxelBuilder, group: THREE.Group, disposables: { dispose: () => void }[], rng: Random): void {
  const H = (x: number, z: number) => t.height[Math.floor(z + t.half) * t.size + Math.floor(x + t.half)] ?? 0;
  const rx = (t.roadsX[0] ?? 0) + 0.5;
  const rz = (t.roadsZ[0] ?? 0) + 0.5;
  // two rain trees on the lawn
  bigTree(props, -10, H(-10, 10), 10, rng, 1.15);
  bigTree(props, -15.5, H(-15.5, 13), 13, rng, 0.95);
  // hedge along the lawn edge, with a gap for the path
  for (let x = -21; x <= -6; x += 1) if (x < -12 || x > -10) props.box(x + 0.5, H(x + 0.5, 6.4), 6.4, 1, 0.5, 0.6, "#3f7d33", 0, 0.08);
  for (let z = 6; z <= 21; z += 1) if (z < 12 || z > 14) props.box(-5.6, H(-5.6, z + 0.5), z + 0.5, 0.6, 0.5, 1, "#3f7d33", 0, 0.08);
  // park bench + bin
  props.box(-12.5, H(-12.5, 8), 8, 1.6, 0.3, 0.5, "#8b5a2b", 0, 0.03);
  props.box(-12.5, H(-12.5, 8) + 0.3, 7.78, 1.6, 0.35, 0.08, "#8b5a2b", 0, 0.03);
  for (const sx of [-0.7, 0.7]) props.box(-12.5 + sx, H(-12.5, 8), 8, 0.08, 0.3, 0.45, "#374151", 0, 0);
  props.box(-8, H(-8, 7.6), 7.6, 0.4, 0.6, 0.4, "#15803d", 0, 0);
  // traffic lights on all four corners
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
    const x = rx + sx * 3.0;
    const z = rz + sz * 3.0;
    const alongX = sx * sz > 0;
    trafficLight(props, glow, x, H(x, z), z, alongX ? -sx : 0, alongX ? 0 : -sz, alongX);
  }
  // street name sign + speed limit sign
  const pole = (x: number, z: number, h: number) => props.box(x, H(x, z), z, 0.1, h, 0.1, "#9ca3af", 0, 0);
  pole(rx + 3.6, rz + 4.6, 2.6);
  const name = makeSign(signText("street"), 2.0, 0.42, "#1e40af", "#ffffff", "#ffffff");
  name.position.set(rx + 3.6, H(rx + 3.6, rz + 4.6) + 2.45, rz + 4.66);
  pole(rx - 4.4, rz + 3.6, 2.2);
  const speed = makeSign("50", 0.6, 0.6, "#ffffff", "#111111", "#dc2626");
  speed.position.set(rx - 4.4, H(rx - 4.4, rz + 3.6) + 2.05, rz + 3.66);
  pole(rx + 4.6, rz - 3.6, 2.2);
  const kopi = makeSign(signText("coffee"), 1.2, 0.42, "#065f46", "#fef3c7", "#fef3c7");
  kopi.position.set(rx + 4.6, H(rx + 4.6, rz - 3.6) + 2.05, rz - 3.54);
  for (const m of [name, speed, kopi]) {
    group.add(m);
    disposables.push({ dispose: () => (m.userData.dispose as () => void)() });
  }
  // bollards and a fire hydrant
  for (let k = 0; k < 4; k++) props.box(rx + 3.15, H(rx + 3.15, rz + 6 + k * 1.2), rz + 6 + k * 1.2, 0.18, 0.55, 0.18, k % 2 ? "#f8fafc" : "#facc15", 0, 0);
  props.box(rx - 3.3, H(rx - 3.3, rz - 6.5), rz - 6.5, 0.3, 0.55, 0.3, "#dc2626", 0, 0);
  props.box(rx - 3.3, H(rx - 3.3, rz - 6.5) + 0.55, rz - 6.5, 0.2, 0.12, 0.2, "#b91c1c", 0, 0);
  // motorbike parked by the kopitiam
  const mx = rx + 6.2;
  const mz = rz - 5.6;
  const my = H(mx, mz);
  props.box(mx, my + 0.12, mz, 1.2, 0.3, 0.3, "#1d4ed8", 0, 0);
  props.box(mx - 0.2, my + 0.42, mz, 0.5, 0.12, 0.28, "#111827", 0, 0);
  props.box(mx + 0.5, my + 0.42, mz, 0.08, 0.5, 0.08, "#9ca3af", 0, 0);
  props.box(mx + 0.5, my + 0.9, mz, 0.08, 0.08, 0.6, "#111827", 0, 0);
  for (const wx of [-0.45, 0.5]) props.box(mx + wx, my, mz, 0.36, 0.36, 0.1, "#111827", 0, 0);
}

/** Draws one piece of street furniture laid out by simulation/props.ts. */
function drawProp(p: Prop, vb: VoxelBuilder, glow: VoxelBuilder, railColors: readonly [string, string]): void {
  const { x, y, z, size } = p;
  const rng = new Random(p.seed);
  if (isSketch(p.kind)) {
    for (const [dx, dy, dz, w, h, d, c] of PROP_SKETCHES[p.kind].parts) vb.box(x + dx * size, y + dy * size, z + dz * size, w * size, h * size, d * size, c, 0, 0.06);
    return;
  }
  switch (p.kind) {
    case "car":
      return car(vb, glow, x, y, z, p.rot, rng);
    case "tree":
      return bigTree(vb, x, y, z, rng, size, rng.chance(0.3) ? TREE_PINK : TREE_GREEN);
    case "rainTree":
      return rainTree(vb, x, y, z, rng, size);
    case "palm":
      return palm(vb, x, y, z, rng, size);
    case "bush":
      return vb.box(x, y, z, 0.9, 0.5, 0.9, "#3f7d33", 0, 0.1);
    case "lamp":
      return streetLamp(vb, glow, x, y, z, p.dirX, p.dirZ);
    case "cone":
      vb.box(x, y, z, 0.3, 0.5, 0.3, "#f97316", 0, 0.05);
      return vb.box(x, y + 0.5, z, 0.12, 0.12, 0.12, "#f8fafc", 0, 0);
    case "crates":
      for (let s = 0; s < size; s++) vb.box(x, y + s * 0.8, z, 0.8, 0.8, 0.8, s % 2 ? "#a16207" : "#b45309", rng.range(-0.1, 0.1), 0.06);
      return;
    case "climb":
      return climbBlock(vb, x, y, z, size);
    case "rail":
      vb.box(x, y, z, p.dirX ? 1 : 0.08, 0.45, p.dirX ? 0.08 : 1, railColors[0], 0, 0);
      return vb.box(x, y, z, 0.1, 0.5, 0.1, railColors[1], 0, 0);
  }
}

/** A tower of giant parcels with a cushion on top: steps for jumping onto roofs. */
function climbBlock(vb: VoxelBuilder, x: number, y: number, z: number, h: number): void {
  const w = CLIMB_SIZE;
  const n = Math.max(1, Math.round((h - 0.15) / 1.25));
  const each = (h - 0.15) / n;
  for (let k = 0; k < n; k++) {
    const by = y + k * each;
    vb.box(x, by, z, w, each - 0.05, w, k % 2 ? "#c08a4e" : "#d19a5b", 0, 0.02);
    vb.box(x, by + each - 0.05, z, w - 0.08, 0.05, w - 0.08, "#8a5f33", 0, 0);
    // packing tape and a paw stamp on the two sides the camera sees
    vb.box(x, by + 0.02, z, 0.22, each - 0.08, w + 0.02, "#ecd29a", 0, 0);
    vb.box(x, by + 0.02, z, w + 0.02, each - 0.08, 0.22, "#ecd29a", 0, 0);
    const py = by + each * 0.35;
    for (const [u, v, s] of [[0.38, 0, 0.18], [0.27, 0.2, 0.08], [0.38, 0.24, 0.08], [0.49, 0.2, 0.08]] as const) {
      vb.box(x + u, py + v, z + w / 2 + 0.01, s, s, 0.02, "#5b3b1e", 0, 0);
      vb.box(x + w / 2 + 0.01, py + v, z - u, 0.02, s, s, "#5b3b1e", 0, 0);
    }
  }
  vb.box(x, y + h - 0.15, z, w + 0.06, 0.15, w + 0.06, "#ffd23f", 0, 0.02);
}

/** An office partition: panelling below, glass above, so the aisle behind it stays in view. */
function wallPiece(r: Rect, vb: VoxelBuilder, glass: VoxelBuilder): void {
  const SOLID = 0.95;
  const y = CURB;
  vb.box(r.x, y, r.z, r.w, SOLID, r.d, "#dcd6c8", 0, 0.01);
  vb.box(r.x, y, r.z, r.w + 0.06, 0.2, r.d + 0.06, "#7a5c43", 0, 0);
  vb.box(r.x, y + SOLID, r.z, r.w + 0.04, 0.07, r.d + 0.04, "#7a5c43", 0, 0);
  glass.box(r.x, y + SOLID + 0.07, r.z, r.w - 0.02, WALL_HEIGHT - SOLID - 0.17, 0.08 + (r.d > r.w ? r.d - 0.1 : 0), "#bfe6f5", 0, 0);
  vb.box(r.x, y + WALL_HEIGHT - 0.1, r.z, r.w > r.d ? r.w : 0.16, 0.1, r.d > r.w ? r.d : 0.16, "#475569", 0, 0);
  const len = Math.max(r.w, r.d);
  const n = Math.max(1, Math.round(len / 3));
  for (let i = 0; i <= n; i++) {
    const u = -len / 2 + 0.1 + ((len - 0.2) * i) / n;
    vb.box(r.x + (r.w > r.d ? u : 0), y + SOLID, r.z + (r.d > r.w ? u : 0), 0.14, WALL_HEIGHT - SOLID, 0.14, "#475569", 0, 0);
  }
}

// ------------------------------------------------------------ main

export function buildCity(world: World, castShadows: boolean): CityVisual {
  const t = world.terrain;
  const rng = new Random(world.seed ^ 0xc17);
  const group = new THREE.Group();
  const lambert = new THREE.MeshLambertMaterial({ vertexColors: true });
  const basic = new THREE.MeshBasicMaterial({ vertexColors: true });
  const disposables: { dispose: () => void }[] = [lambert, basic];

  const { ground, water } = buildTerrain(t, rng);
  const tiled = (geo: THREE.BufferGeometry, mat: THREE.Material, casts: boolean, receives: boolean, tile = TILE) => {
    for (const part of splitTiles(geo, tile)) {
      const m = new THREE.Mesh(part, mat);
      m.castShadow = casts;
      m.receiveShadow = receives;
      group.add(m);
      disposables.push(part);
    }
  };
  tiled(ground, lambert, false, true);
  const groundTex = paintGround(t, new Random(world.seed ^ 0x7e7), world.buildings);
  const topsGeo = buildTops(t);
  const topsMat = new THREE.MeshLambertMaterial({ map: groundTex });
  tiled(topsGeo, topsMat, false, true);
  const grass = buildGrass(t, new Random(world.seed ^ 0x9a55), world.buildings);
  group.add(...grass.tiles);
  disposables.push(groundTex, topsMat, grass);

  const look = lookOf(t.biome);
  const waterMat = new THREE.MeshPhongMaterial({ color: look.water.color, transparent: true, opacity: look.water.opacity, shininess: 90, specular: new THREE.Color("#ffd9a0"), emissive: new THREE.Color(look.water.glow) });
  const waterMesh = new THREE.Mesh(water, waterMat);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);
  disposables.push(water, waterMat);

  // Outer ground (beyond the playable area)
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: look.outer }));
  disposables.push(outer.geometry, outer.material);
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -(look.outerDrop ?? 2.2);
  outer.receiveShadow = true;
  group.add(outer);

  // Buildings
  const buildings: BuildingVisual[] = [];
  for (const b of world.buildings) {
    const geo = buildBuilding(b, rng);
    // see-through only while it hides the player (GameRenderer)
    const sm = new THREE.MeshLambertMaterial({ vertexColors: true });
    const gm = new THREE.MeshBasicMaterial({ vertexColors: true });
    const solid = new THREE.Mesh(geo.solid, sm);
    solid.castShadow = castShadows;
    solid.receiveShadow = true;
    const glow = new THREE.Mesh(geo.glow, gm);
    const sign = buildingSign(b);
    group.add(solid, glow);
    if (sign) {
      group.add(sign);
      disposables.push({ dispose: () => (sign.userData.dispose as () => void)() });
    }
    buildings.push({ building: b, solid, glow, extras: sign ? [sign] : [] });
    disposables.push(geo.solid, geo.glow, sm, gm);
  }

  // Props
  const props = new VoxelBuilder(() => rng.next());
  const glow = new VoxelBuilder(() => rng.next());
  const proto = world.mode === "proto";
  if (proto) protoProps(t, props, glow, group, disposables, rng);
  const district = world.mode === "city" || world.mode === "stage";
  if (district && !t.biome) districtProps(world, props, glow, group, disposables);
  for (const p of world.props) drawProp(p, props, glow, t.biome === "forest" ? ["#9a6b3f", "#7d4f2a"] : ["#cbd5e1", "#94a3b8"]);
  if (world.mode === "random") for (const { rect: r, height } of t.plateaus) {
    // a kiosk / shelter roof on the deck
    props.box(r.x, height, r.z, 0.2, 2.2, 0.2, "#64748b");
    props.box(r.x, height + 2.2, r.z, 3, 0.15, 2, "#0ea5e9");
    glow.box(r.x, height + 2.05, r.z, 2.6, 0.06, 1.6, "#e0f2fe", 0, 0);
  }

  if (t.walls) {
    const glass = new VoxelBuilder(() => rng.next());
    for (const r of t.walls) wallPiece(r, props, glass);
    const geo = glass.build();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.3, depthWrite: false });
    group.add(new THREE.Mesh(geo, mat));
    disposables.push(geo, mat);
  }

  const propGeo = props.build();
  tiled(propGeo, lambert, castShadows, true);

  const glowGeo = glow.build();
  tiled(glowGeo, basic, false, false);
  const skyline = t.biome === "forest" ? hills : t.biome === "office" ? officeWalls : buildSkyline;
  group.add(skyline(t.half, rng, castShadows, lambert, basic, disposables));
  if (proto || district) {
    return { group, buildings, water: waterMesh, train: null, trainPath: null, dispose: () => disposables.forEach((d) => d.dispose()) };
  }

  // LRT guideway along the first vertical road
  const lrtX = (t.roadsX[0] ?? -20) + 0.5;
  const lrtY = 6.2;
  const lrt = new VoxelBuilder(() => rng.next());
  lrt.box(lrtX, lrtY, 0, 1.8, 0.5, t.half * 2 + 30, "#c9ced6", 0, 0);
  lrt.box(lrtX - 0.6, lrtY + 0.5, 0, 0.12, 0.12, t.half * 2 + 30, "#6b7280", 0, 0);
  lrt.box(lrtX + 0.6, lrtY + 0.5, 0, 0.12, 0.12, t.half * 2 + 30, "#6b7280", 0, 0);
  for (let z = -t.half - 12; z < t.half + 12; z += 7) {
    lrt.box(lrtX, -1, z, 0.7, lrtY + 1, 0.7, "#b4b9c2", 0, 0.03);
    lrt.box(lrtX, lrtY - 0.4, z, 2.4, 0.4, 0.9, "#b4b9c2", 0, 0.03);
  }
  const lrtGeo = lrt.build();
  const lrtMesh = new THREE.Mesh(lrtGeo, lambert);
  lrtMesh.castShadow = castShadows;
  lrtMesh.receiveShadow = true;
  group.add(lrtMesh);

  // Train (moved every frame by the renderer)
  const train = new THREE.Group();
  const tb = new VoxelBuilder(() => rng.next());
  const tg = new VoxelBuilder(() => rng.next());
  for (let c = 0; c < 3; c++) {
    const z = c * 3.3;
    tb.box(0, 0, z, 1.5, 1.4, 3.1, "#e5e7eb", 0, 0);
    tb.box(0, 1.4, z, 1.3, 0.15, 2.9, "#9ca3af", 0, 0);
    tb.box(0, 0.05, z, 1.52, 0.25, 3.12, "#2563eb", 0, 0);
    for (const s of [-1, 1]) tg.box(s * 0.76, 0.6, z, 0.04, 0.45, 2.6, "#bae6fd", 0, 0);
  }
  const trainSolid = new THREE.Mesh(tb.build(), lambert);
  trainSolid.castShadow = castShadows;
  train.add(trainSolid, new THREE.Mesh(tg.build(), basic));
  group.add(train);

  disposables.push(lrtGeo);

  return {
    group,
    buildings,
    water: waterMesh,
    train,
    trainPath: { ax: lrtX, az: -t.half - 25, bx: lrtX, bz: t.half + 25, y: lrtY + 0.5 },
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

/** Side of the tiles the map is drawn in, in world units; the view is about 23 wide. */
const TILE = 16;
const SKYLINE_TILE = 40;

interface Grass {
  tiles: THREE.InstancedMesh[];
  dispose: () => void;
}

/** Instanced grass tufts on park lawns, swaying in the wind. */
export const grassUniforms = { uTime: { value: 0 } };

function buildGrass(t: Terrain, rng: Random, buildings: readonly Building[]): Grass {
  const blades = lookOf(t.biome).grassBlades;
  const blade = new THREE.BoxGeometry(0.07, 0.32, 0.07);
  blade.translate(0, 0.16, 0);
  const colors: number[] = [];
  const pos = blade.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const k = pos.getY(i) > 0.2 ? 1.25 : 0.6;
    colors.push(k, k, k);
  }
  blade.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nfloat sway = sin(uTime * 1.8 + instanceMatrix[3].x * 0.6 + instanceMatrix[3].z * 0.4);\ntransformed.x += sway * 0.07 * position.y * 3.0;",
      );
  };
  const spots: [number, number, number][] = [];
  for (let cz = 0; cz < t.size; cz++) for (let cx = 0; cx < t.size; cx++) {
    if (t.kind[cz * t.size + cx] !== Ground.Grass) continue;
    const h = t.height[cz * t.size + cx] ?? 0;
    for (let k = 0; k < blades.perCell; k++) {
      const x = cx - t.half + rng.next();
      const z = cz - t.half + rng.next();
      if (buildings.some((b) => Math.abs(x - b.rect.x) < b.rect.w / 2 && Math.abs(z - b.rect.z) < b.rect.d / 2)) continue;
      spots.push([x, h, z]);
    }
  }
  const tiles = new Map<string, [number, number, number][]>();
  for (const s of spots) {
    const key = `${Math.floor(s[0] / TILE)},${Math.floor(s[2] / TILE)}`;
    const list = tiles.get(key);
    if (list) list.push(s);
    else tiles.set(key, [s]);
  }
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const c = new THREE.Color();
  const up = new THREE.Vector3(0, 1, 0);
  const at = new THREE.Vector3();
  const meshes = [...tiles.values()].map((list) => {
    // any first part of the list covers the whole tile, so a lower quality just draws fewer
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      [list[i], list[j]] = [list[j]!, list[i]!];
    }
    const mesh = new THREE.InstancedMesh(blade, mat, list.length);
    mesh.receiveShadow = true;
    mesh.userData.grass = list.length;
    list.forEach(([x, y, z], i) => {
      q.setFromAxisAngle(up, rng.next() * Math.PI);
      const hgt = 0.7 + rng.next() * 0.9;
      sc.set(1, hgt, 1);
      m.compose(at.set(x, y, z), q, sc);
      mesh.setMatrixAt(i, m);
      c.set(rng.pick(blades.colors));
      mesh.setColorAt(i, c);
    });
    mesh.computeBoundingSphere();
    return mesh;
  });
  return {
    tiles: meshes,
    dispose: () => {
      for (const g of meshes) g.dispose();
      blade.dispose();
      mat.dispose();
    },
  };
}

/**
 * West Malaysia's landmarks around the map, taller than anything on it. The
 * streets lie on a rise, so from the edge you look out over the roofs below.
 */
function buildSkyline(
  half: number,
  rng: Random,
  castShadows: boolean,
  lambert: THREE.Material,
  basic: THREE.Material,
  disposables: { dispose: () => void }[],
): THREE.Group {
  const s = new VoxelBuilder(() => rng.next());
  const w = new VoxelBuilder(() => rng.next());
  const FLOOR = -(lookOf("city").outerDrop ?? 2.2);
  // the rise the streets stand on
  s.box(0, FLOOR, 0, half * 2, -2.2 - FLOOR, half * 2, "#c4a593", 0, 0);
  for (let y = FLOOR + 1; y < -2.6; y += 1.6) s.box(0, y, 0, half * 2 + 0.3, 0.3, half * 2 + 0.3, "#a98a80", 0, 0);

  // Petronas Twin Towers
  const petronas = (x: number, z: number) => {
    let y = FLOOR;
    for (const [r, h] of [[6, 26], [5.2, 9], [4.4, 6.5], [3.4, 4.5], [2.4, 3], [1.5, 2.2]] as const) {
      s.box(x, y, z, r, h, r, "#e3dfe0", 0, 0.02);
      s.box(x, y, z, r * 0.72, h, r * 1.14, "#cfc8cd", 0, 0.02);
      s.box(x, y, z, r * 1.14, h, r * 0.72, "#cfc8cd", 0, 0.02);
      for (let k = 0.5; k < h - 0.3; k += 1.1) {
        w.box(x, y + k, z + r * 0.57 + 0.03, r * 0.64, 0.3, 0.05, "#ffe0a0", 0, 0);
        w.box(x + r * 0.57 + 0.03, y + k, z, 0.05, 0.3, r * 0.64, "#ffcf8a", 0, 0);
      }
      y += h;
    }
    s.box(x, y, z, 0.4, 8, 0.4, "#f1edec", 0, 0);
    s.box(x, y + 2, z, 1, 1, 1, "#f1edec", 0, 0);
    w.box(x, y + 8, z, 0.5, 0.5, 0.5, "#ff5a5a", 0, 0);
  };
  const [tx, tz] = [-30, -half - 15];
  petronas(tx - 5.5, tz);
  petronas(tx + 5.5, tz);
  s.box(tx, FLOOR + 19, tz, 6, 1.3, 1.6, "#b9b2ba", 0, 0); // skybridge and its legs
  w.box(tx, FLOOR + 19.4, tz + 0.84, 5.6, 0.5, 0.05, "#ffe7b8", 0, 0);
  for (const d of [-1, 1]) for (let i = 0; i < 5; i++) s.box(tx + d * (0.4 + i * 0.5), FLOOR + 18 - i * 1.5, tz, 0.4, 1.6, 0.4, "#b9b2ba", 0, 0);
  s.box(tx, FLOOR, tz + 1, 24, 5, 10, "#d8cbc4", 0, 0.02);
  for (let x = -11; x <= 11; x += 1.6) w.box(tx + x, FLOOR + 1, tz + 6.04, 1, 2.6, 0.05, "#ffdf9e", 0, 0);

  // Merdeka 118: a faceted shard with a very long spire
  const [mx, mz] = [-half - 17, 11];
  for (let i = 0; i < 26; i++) {
    const k = i / 25;
    const r = 9.5 - 5.2 * k;
    const twist = i % 2 ? 0.16 : -0.1;
    s.box(mx, FLOOR + i * 2, mz, r, 2.02, r, i % 3 ? "#b9c9da" : "#cfdbe6", twist, 0.03);
    s.box(mx, FLOOR + i * 2, mz, r * 0.92, 2.02, r * 0.92, "#9fb3c8", Math.PI / 4 + twist, 0.03);
    if (i % 2) w.box(mx, FLOOR + i * 2 + 0.7, mz + r / 2 + 0.08, r * 0.7, 0.4, 0.05, "#ffe2a6", 0, 0);
    if (i % 2) w.box(mx + r / 2 + 0.08, FLOOR + i * 2 + 0.7, mz, 0.05, 0.4, r * 0.7, "#ffcb8a", 0, 0);
  }
  for (const [h, r, y] of [[4, 3, 52], [4, 2, 56], [13, 0.8, 60]] as const) s.box(mx, FLOOR + y, mz, r, h, r, "#dfe7ee", 0.2, 0.02);
  w.box(mx, FLOOR + 73, mz, 0.6, 0.6, 0.6, "#ff5a5a", 0, 0);

  // Menara KL on its green hill
  const [kx, kz] = [-half - 15, -17];
  for (let i = 0; i < 5; i++) s.box(kx, FLOOR + i * 1.5, kz, 17 - i * 2.8, 1.6, 17 - i * 2.8, i % 2 ? "#5d9a4c" : "#6aa957", 0, 0.05);
  s.box(kx, FLOOR + 7, kz, 2.6, 27, 2.6, "#ece4dc", 0, 0);
  for (let y = 11; y < 33; y += 3) s.box(kx, FLOOR + y, kz, 2.8, 0.3, 2.8, "#cfc4bd", 0, 0);
  for (const [r, h, y, c] of [[4.4, 1.4, 34, "#d8cdc8"], [6.6, 1.2, 35.4, "#c7bcc0"], [8, 2.6, 36.6, "#b5aeba"], [6, 1.4, 39.2, "#d8cdc8"], [3.4, 1.6, 40.6, "#ece4dc"]] as const) {
    s.box(kx, FLOOR + y, kz, r, h, r * 0.7, c, 0, 0);
    s.box(kx, FLOOR + y, kz, r * 0.7, h, r, c, 0, 0);
  }
  w.box(kx, FLOOR + 37.4, kz, 8.1, 0.7, 5.7, "#ffe09a", 0, 0);
  w.box(kx, FLOOR + 37.4, kz, 5.7, 0.7, 8.1, "#ffe09a", 0, 0);
  s.box(kx, FLOOR + 42, kz, 0.8, 6, 0.8, "#ef6a5a", 0, 0);
  s.box(kx, FLOOR + 48, kz, 0.4, 7, 0.4, "#f8f4ef", 0, 0);
  w.box(kx, FLOOR + 55, kz, 0.5, 0.5, 0.5, "#ff5a5a", 0, 0);

  // The Exchange 106: a glass slab with a lit crown
  const [ex, ez] = [2, -half - 15];
  s.box(ex, FLOOR, ez, 8, 38, 8, "#a9bccf", 0, 0);
  for (let y = 1.4; y < 37; y += 1.4) s.box(ex, FLOOR + y, ez, 8.1, 0.2, 8.1, "#c5d3e0", 0, 0);
  for (const d of [-4, 4]) for (const e of [-4, 4]) s.box(ex + d, FLOOR, ez + e, 0.5, 44, 0.5, "#dfe7ee", 0, 0);
  w.box(ex, FLOOR + 38, ez, 7.4, 5, 7.4, "#ffe9b8", 0, 0);
  for (let i = 0; i < 14; i++) w.box(ex - 3 + rng.int(0, 6), FLOOR + 2 + rng.int(0, 24) * 1.4, ez + 4.08, 0.8, 0.8, 0.05, "#ffdf9e", 0, 0);

  // KOMTAR, over from Penang for the photo
  const [px, pz] = [22, -half - 16];
  for (let i = 0; i < 12; i++) s.box(px, FLOOR + i * 2.2, pz, 6.6, 1.8, 6.6, "#efe4d6", i % 2 ? Math.PI / 4 : 0, 0.02);
  for (let i = 0; i < 12; i++) w.box(px, FLOOR + i * 2.2 + 1.8, pz, 6, 0.42, 6, "#e8b48a", 0, 0);
  s.box(px, FLOOR + 26.4, pz, 4, 2, 4, "#efe4d6", 0, 0);

  // roofs below: shophouses in pastel rows, flats and palms, lower than the streets
  const walls = ["#f0d2b4", "#e8b7a2", "#d9c3d0", "#f3e2c4", "#c9d3dc", "#e6c79a"];
  const roofs = ["#c4664c", "#b5563f", "#d07e58", "#a8584a", "#8f7f8c"];
  const marks = [[tx, tz, 14], [mx, mz, 8], [kx, kz, 10], [ex, ez, 6], [px, pz, 6]] as const;
  for (let i = 0; i < 230; i++) {
    const side = i % 4;
    const along = rng.range(-half - 34, half + 34);
    const out = half + rng.range(4, 34);
    const x = side < 2 ? along : side === 2 ? -out : out;
    const z = side === 0 ? -out : side === 1 ? out : along;
    if (marks.some(([ax, az, r]) => Math.abs(x - ax) < r + 1 && Math.abs(z - az) < r + 1)) continue;
    const near = side === 1 || side === 3;
    const h = near ? rng.range(2, 4.5) : rng.chance(0.2) ? rng.range(9, 15) : rng.range(3, 6.5);
    const [bw, bd] = [rng.range(3.5, 7), rng.range(3, 5)];
    s.box(x, FLOOR, z, bw, h, bd, rng.pick(walls), 0, 0.05);
    if (h < 7) for (let q = 0; q < 3; q++) s.box(x, FLOOR + h + q * 0.4, z, bw + 0.4, 0.42, (bd + 0.5) * (1 - q * 0.3), rng.pick(roofs), 0, 0.05);
    else s.box(x + 0.6, FLOOR + h, z, 1.4, 1, 1.2, "#cfc4bd", 0, 0.05);
    for (let y = 0.8; y < h - 0.6; y += 1.2) for (let q = -1; q <= 1; q++) if (rng.chance(0.5)) {
      w.box(x + (q * bw) / 3.4, FLOOR + y, z + bd / 2 + 0.03, 0.7, 0.55, 0.05, rng.chance(0.75) ? "#ffd88f" : "#ffb27a", 0, 0);
    }
  }
  return skylineGroup(s, w, castShadows, lambert, basic, disposables);
}

type Skyline = typeof buildSkyline;

function skylineGroup(s: VoxelBuilder, w: VoxelBuilder, castShadows: boolean, lambert: THREE.Material, basic: THREE.Material, disposables: { dispose: () => void }[]): THREE.Group {
  const g = new THREE.Group();
  for (const part of splitTiles(s.build(), SKYLINE_TILE)) {
    const m = new THREE.Mesh(part, lambert);
    m.castShadow = castShadows;
    m.receiveShadow = true;
    g.add(m);
    disposables.push(part);
  }
  for (const part of splitTiles(w.build(), SKYLINE_TILE)) {
    g.add(new THREE.Mesh(part, basic));
    disposables.push(part);
  }
  return g;
}

/** Rainforest: wooded hills all around, a tall mountain behind and a waterfall. */
const hills: Skyline = (half, rng, castShadows, lambert, basic, disposables) => {
  const s = new VoxelBuilder(() => rng.next());
  const w = new VoxelBuilder(() => rng.next());
  const green = ["#2c5a30", "#336637", "#3d7440", "#28522c", "#4a8447"];
  const mound = (x: number, z: number, r: number, h: number) => {
    const n = Math.max(3, Math.round(h / 1.6));
    for (let i = 0; i < n; i++) {
      const k = 1 - i / n;
      s.box(x + rng.range(-0.5, 0.5), -2.2 + (h * i) / n, z + rng.range(-0.5, 0.5), r * 2 * k + 1, h / n + 0.1, r * 2 * k + 1, rng.pick(green), 0, 0.06);
    }
    for (let i = 0; i < r * 2.4; i++) {
      const a = rng.range(0, Math.PI * 2);
      const q = rng.range(0.1, 0.95);
      const y = -2.2 + h * (1 - q);
      const size = rng.range(1.2, 2.3);
      s.box(x + Math.cos(a) * r * q, y, z + Math.sin(a) * r * q, size, size * 0.9, size, rng.pick(["#3b7a3a", "#4d8f3f", "#5f9f48", "#2f6b34"]), 0, 0.08);
    }
  };
  for (let i = 0; i < 46; i++) {
    const side = i % 4;
    const along = rng.range(-half - 12, half + 12);
    const front = side === 1 || side === 3;
    const out = half + rng.range(front ? 6 : 7, front ? 13 : 20);
    const x = side < 2 ? along : side === 2 ? -out : out;
    const z = side === 0 ? -out : side === 1 ? out : along;
    mound(x, z, rng.range(4, 6), front ? rng.range(1.5, 3) : rng.range(6, 13));
  }
  // the mountain: bare granite on top
  for (let i = 0; i < 14; i++) s.box(-6 + i * 0.35, -2.2 + i * 2.1, -half - 30, 46 - i * 3, 2.2, 22 - i * 1.3, i > 8 ? "#8d9895" : i > 6 ? "#6f8a6a" : rng.pick(green), 0, 0.05);
  w.box(-2, -2, -half - 18.6, 2.4, 15, 0.4, "#d9f3f5", 0, 0.05);
  return skylineGroup(s, w, castShadows, lambert, basic, disposables);
};

/** Office floor: the walls of a giant room, with windows, a clock and posters. */
const officeWalls: Skyline = (half, rng, castShadows, lambert, basic, disposables) => {
  const s = new VoxelBuilder(() => rng.next());
  const w = new VoxelBuilder(() => rng.next());
  const at = half + 3;
  const H = 17;
  // back wall (-z) and left wall (-x): the two sides the camera looks at
  for (const back of [true, false]) {
    const put = (vb: VoxelBuilder, along: number, y: number, len: number, h: number, thick: number, c: string, out = 0) =>
      back ? vb.box(along, y, -at + out, len, h, thick, c, 0, 0) : vb.box(-at + out, y, along, thick, h, len, c, 0, 0);
    put(s, 0, -2.2, at * 2 + 4, H + 2.2, 1, "#ece7dc");
    put(s, 0, -2.2, at * 2 + 4, 2.9, 1.3, "#9c7a5a");
    put(s, 0, H, at * 2 + 4, 0.8, 1.6, "#c9c2b4");
    for (let k = -3; k <= 3; k++) {
      if (k === 0) continue;
      const a = k * 11.5;
      put(s, a, 4, 8.6, 9, 1.2, "#64748b");
      put(w, a, 4.5, 7.8, 8, 0.1, k % 2 ? "#bfe3f7" : "#cdeafa", 0.62);
      put(s, a, 4.2, 0.3, 8.6, 0.2, "#64748b", 0.66);
      put(s, a, 8.4, 8, 0.3, 0.2, "#64748b", 0.66);
      // towers outside
      for (let i = 0; i < 4; i++) put(w, a - 3 + i * 1.9, 4.5, 1.4, rng.range(1.5, 5), 0.06, rng.pick(["#8fb4cc", "#9dc0d6", "#84a8c0"]), 0.68);
    }
  }
  // wall clock, one minute to go
  s.box(0, 6, -at + 0.6, 5, 5, 0.3, "#1f2937", 0, 0);
  w.box(0, 6.4, -at + 0.78, 4.2, 4.2, 0.05, "#ffffff", 0, 0);
  s.box(0, 8.4, -at + 0.84, 0.25, 1.7, 0.05, "#1f2937", 0, 0);
  s.box(-0.6, 8.4, -at + 0.84, 1.3, 0.25, 0.05, "#ef4444", 0, 0);
  // framed cat poster on the side wall
  s.box(-at + 0.62, 5, 0, 0.2, 6, 5, "#1f2937", 0, 0);
  w.box(-at + 0.76, 5.3, 0, 0.06, 5.4, 4.4, "#ffd23f", 0, 0);
  for (const z of [-1, 1]) s.box(-at + 0.84, 8.6, z, 0.06, 1, 0.9, "#1f2937", 0, 0);
  s.box(-at + 0.84, 6.2, 0, 0.06, 2.6, 3, "#1f2937", 0, 0);
  for (const z of [-0.7, 0.7]) w.box(-at + 0.9, 7.6, z, 0.06, 0.5, 0.4, "#86efac", 0, 0);
  // skirting on the two near sides, low enough to see over
  s.box(0, -2.2, at, at * 2, 2.6, 1, "#9c7a5a", 0, 0);
  s.box(at, -2.2, 0, 1, 2.6, at * 2, "#9c7a5a", 0, 0);
  return skylineGroup(s, w, castShadows, lambert, basic, disposables);
};
