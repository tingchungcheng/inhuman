import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { RenderMode } from "./GameRenderer";
import { FONT_STACK } from "./textSprites";

/**
 * One description, two looks. A prop is a list of simple solids; Pixel 2.5D
 * turns them into voxels that match the city, Full 3D builds rounded, smooth
 * meshes from the very same list.
 */

export type V3 = [number, number, number];
type Shape = "box" | "cyl" | "ball" | "torus" | "cap";

export interface Solid {
  shape: Shape;
  /** Half extents. cyl: [topR, halfH, bottomR], torus: [R, r, 0], cap: [r, half length of the straight part, 0]. */
  h: V3;
  p: V3;
  r: V3;
  c: string;
  glow: boolean;
}

export interface TextPlate {
  text: string;
  p: V3;
  w: number;
  h: number;
  bg: string;
  fg: string;
  r: V3;
}

export interface Opts {
  r?: V3;
  glow?: boolean;
}

export class Kit {
  readonly solids: Solid[] = [];
  readonly texts: TextPlate[] = [];

  private add(shape: Shape, h: V3, p: V3, c: string, o: Opts = {}): this {
    this.solids.push({ shape, h, p, c, r: o.r ?? [0, 0, 0], glow: !!o.glow });
    return this;
  }
  /** Size is the full width / height / depth; positions are always centres. */
  box(s: V3, p: V3, c: string, o?: Opts): this {
    return this.add("box", [s[0] / 2, s[1] / 2, s[2] / 2], p, c, o);
  }
  /** Upright cylinder; pass [top, bottom] radii for a cone or a cup. */
  cyl(r: number | [number, number], height: number, p: V3, c: string, o?: Opts): this {
    const [t, b] = typeof r === "number" ? [r, r] : r;
    return this.add("cyl", [t, height / 2, b], p, c, o);
  }
  ball(r: number | V3, p: V3, c: string, o?: Opts): this {
    return this.add("ball", typeof r === "number" ? [r, r, r] : r, p, c, o);
  }
  /** Ring standing in the xy plane. */
  torus(R: number, r: number, p: V3, c: string, o?: Opts): this {
    return this.add("torus", [R, r, 0], p, c, o);
  }
  /** Upright pill; `len` is the straight part between the round ends. */
  cap(r: number, len: number, p: V3, c: string, o?: Opts): this {
    return this.add("cap", [r, len / 2, 0], p, c, o);
  }
  text(text: string, p: V3, w: number, h: number, bg: string, fg: string, r: V3 = [0, 0, 0]): this {
    this.texts.push({ text, p, w, h, bg, fg, r });
    return this;
  }
}

/** Bounding half extents in the solid's own axes. */
function extents(s: Solid): V3 {
  const [a, b, c] = s.h;
  switch (s.shape) {
    case "cyl": return [Math.max(a, c), b, Math.max(a, c)];
    case "torus": return [a + b, a + b, b];
    case "cap": return [a, a + b, a];
    default: return [a, b, c];
  }
}

function matrixOf(p: V3, r: V3): THREE.Matrix4 {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], "YXZ"));
  return new THREE.Matrix4().compose(new THREE.Vector3(...p), q, new THREE.Vector3(1, 1, 1));
}

/** World-space bounds of a kit (used by tests and the label height). */
export function kitBounds(k: Kit): THREE.Box3 {
  const box = new THREE.Box3();
  for (const s of k.solids) {
    const e = extents(s);
    box.union(new THREE.Box3(new THREE.Vector3(-e[0], -e[1], -e[2]), new THREE.Vector3(...e)).applyMatrix4(matrixOf(s.p, s.r)));
  }
  return box;
}

// ------------------------------------------------------------ voxels

export const VOXEL = 0.05;

function inside(s: Solid, x: number, y: number, z: number): boolean {
  // Thin parts keep at least one voxel, otherwise ropes and paper would vanish.
  const m = VOXEL * 0.72;
  const [a, b, c] = s.h;
  switch (s.shape) {
    case "box": {
      const e = VOXEL * 0.55;
      return Math.abs(x) <= Math.max(a, e) && Math.abs(y) <= Math.max(b, e) && Math.abs(z) <= Math.max(c, e);
    }
    case "ball": return (x / Math.max(a, m)) ** 2 + (y / Math.max(b, m)) ** 2 + (z / Math.max(c, m)) ** 2 <= 1;
    case "cyl": {
      const hh = Math.max(b, m);
      if (Math.abs(y) > hh) return false;
      const k = (y + hh) / (2 * hh);
      return Math.hypot(x, z) <= Math.max(m, c + (a - c) * k);
    }
    case "torus": return Math.hypot(Math.hypot(x, y) - a, z) <= Math.max(b, m);
    case "cap": return Math.hypot(x, y - Math.max(-b, Math.min(b, y)), z) <= Math.max(a, m);
  }
}

const FACES: { n: V3; v: V3[] }[] = [
  { n: [0, 1, 0], v: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { n: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
  { n: [1, 0, 0], v: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { n: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
];

function voxelize(solids: readonly Solid[]): { lit: THREE.BufferGeometry | null; glow: THREE.BufferGeometry | null } {
  const B = 128; // cells per axis around the origin
  const key = (i: number, j: number, k: number) => ((i + B) * 512 + (j + B)) * 512 + (k + B);
  const cells = new Map<number, { i: number; j: number; k: number; s: Solid }>();
  const v = new THREE.Vector3();
  for (const s of solids) {
    const m = matrixOf(s.p, s.r);
    const inv = m.clone().invert();
    const e = extents(s).map((x) => Math.max(x, VOXEL)) as V3;
    const bb = new THREE.Box3(new THREE.Vector3(-e[0], -e[1], -e[2]), new THREE.Vector3(...e)).applyMatrix4(m);
    const lo = bb.min.divideScalar(VOXEL).floor();
    const hi = bb.max.divideScalar(VOXEL).ceil();
    for (let i = lo.x; i < hi.x; i++)
      for (let j = lo.y; j < hi.y; j++)
        for (let k = lo.z; k < hi.z; k++) {
          v.set((i + 0.5) * VOXEL, (j + 0.5) * VOXEL, (k + 0.5) * VOXEL).applyMatrix4(inv);
          if (inside(s, v.x, v.y, v.z)) cells.set(key(i, j, k), { i, j, k, s });
        }
  }
  const bucket = () => ({ pos: [] as number[], nor: [] as number[], col: [] as number[] });
  const lit = bucket();
  const glow = bucket();
  const c = new THREE.Color();
  for (const { i, j, k, s } of cells.values()) {
    const out = s.glow ? glow : lit;
    // a touch of per-voxel variation, like the city blocks
    const h = Math.sin(i * 12.9898 + j * 78.233 + k * 37.719) * 43758.5453;
    c.set(s.c);
    if (!s.glow) c.multiplyScalar(0.96 + (h - Math.floor(h)) * 0.08);
    for (const f of FACES) {
      if (cells.has(key(i + f.n[0], j + f.n[1], k + f.n[2]))) continue;
      for (const q of [0, 1, 2, 0, 2, 3]) {
        const p = f.v[q]!;
        out.pos.push((i + p[0]) * VOXEL, (j + p[1]) * VOXEL, (k + p[2]) * VOXEL);
        out.nor.push(...f.n);
        out.col.push(c.r, c.g, c.b);
      }
    }
  }
  const geo = (b: typeof lit) => {
    if (!b.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(b.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(b.col, 3));
    return g;
  };
  return { lit: geo(lit), glow: geo(glow) };
}

// ------------------------------------------------------------ smooth meshes

function smoothGeometry(s: Solid): THREE.BufferGeometry {
  const [a, b, c] = s.h;
  let g: THREE.BufferGeometry;
  // small parts need fewer triangles to look round
  const size = Math.max(a, c);
  const fine = <T>(big: T, mid: T, small: T): T => (size > 0.2 ? big : size > 0.07 ? mid : small);
  switch (s.shape) {
    case "box":
      g = new RoundedBoxGeometry(a * 2, b * 2, c * 2, 2, Math.min(0.07, Math.min(a, b, c) * 0.6));
      break;
    case "ball":
      g = new THREE.SphereGeometry(1, ...fine([30, 20], [18, 12], [10, 8])).scale(a, b, c);
      break;
    case "cyl": {
      // bevelled rims catch the light
      const e = Math.min(0.04, b * 0.6, Math.max(a, c) * 0.4);
      const V = (x: number, y: number) => new THREE.Vector2(Math.max(0, x), y);
      const pts = [V(0, -b), V(c - e, -b), V(c - e * 0.3, -b + e * 0.3), V(c, -b + e), V(a, b - e), V(a - e * 0.3, b - e * 0.3), V(a - e, b), V(0, b)];
      g = new THREE.LatheGeometry(pts, fine(36, 22, 10));
      break;
    }
    case "torus":
      g = new THREE.TorusGeometry(a, b, 10, fine(36, 24, 14));
      break;
    case "cap":
      g = new THREE.CapsuleGeometry(a, b * 2, a > 0.1 ? 8 : 4, a > 0.1 ? 22 : 10);
      break;
  }
  const flat = g.index ? g.toNonIndexed() : g;
  if (flat !== g) g.dispose();
  for (const name of Object.keys(flat.attributes)) if (name !== "position" && name !== "normal") flat.deleteAttribute(name);
  flat.clearGroups();
  flat.applyMatrix4(matrixOf(s.p, s.r));
  const n = flat.getAttribute("position").count;
  const col = new THREE.Color(s.c);
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([col.r, col.g, col.b], i * 3);
  flat.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return flat;
}

function smooth(solids: readonly Solid[]): { lit: THREE.BufferGeometry | null; glow: THREE.BufferGeometry | null } {
  const make = (list: Solid[]) => {
    if (!list.length) return null;
    const parts = list.map(smoothGeometry);
    const g = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    return g;
  };
  return { lit: make(solids.filter((s) => !s.glow)), glow: make(solids.filter((s) => s.glow)) };
}

// ------------------------------------------------------------ meshes

const LIT = {
  pixel: new THREE.MeshLambertMaterial({ vertexColors: true }),
  "3d": new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 }),
};
const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

function plate(t: TextPlate): THREE.Mesh {
  const H = 96;
  const W = Math.max(8, Math.round((H * t.w) / t.h));
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, W, H);
  let px = H * 0.74;
  const font = () => `900 ${px}px ${FONT_STACK}`;
  ctx.font = font();
  px *= Math.min(1, (W * 0.88) / ctx.measureText(t.text).width);
  ctx.font = font();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = t.fg;
  ctx.fillText(t.text, W / 2, H * 0.53);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(t.w, t.h), new THREE.MeshLambertMaterial({ map: tex }));
  m.position.set(...t.p);
  m.rotation.set(t.r[0], t.r[1], t.r[2], "YXZ");
  return m;
}

/** Builds a kit for the given graphics mode. Free it with `disposeProp`. */
export function buildKit(k: Kit, mode: RenderMode): THREE.Group {
  const group = new THREE.Group();
  const { lit, glow } = mode === "pixel" ? voxelize(k.solids) : smooth(k.solids);
  if (lit) {
    const m = new THREE.Mesh(lit, LIT[mode]);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }
  if (glow) group.add(new THREE.Mesh(glow, GLOW));
  for (const t of k.texts) {
    const m = plate(t);
    // voxel surfaces can stick out by a cell; keep the writing in front of them
    if (mode === "pixel") m.translateZ(VOXEL);
    group.add(m);
  }
  return group;
}

export function disposeProp(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    const m = o.material as THREE.MeshLambertMaterial;
    if (m.map) {
      m.map.dispose();
      m.dispose();
    }
  });
}
