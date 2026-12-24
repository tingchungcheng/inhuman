import { STEP_HEIGHT, heightAt, type Terrain } from "./terrain";

/**
 * Everything standing on the terrain that can be bumped into, stood on or hidden
 * behind: cars, fences, crates, trunks, and buildings floor by floor. Boxes are
 * axis-aligned; y0..y1 is the height span, so there can be room underneath.
 */
export interface Solid {
  x: number;
  z: number;
  /** Half extents. */
  hw: number;
  hd: number;
  y0: number;
  y1: number;
  /** A partition wall: blocks people at any height. Flyers and thrown things pass above y1. */
  wall?: boolean;
}

export const box = (x: number, z: number, w: number, d: number, y0: number, y1: number): Solid => ({ x, z, hw: w / 2, hd: d / 2, y0, y1 });

/** Tops this low are walked onto without jumping (benches, stools, kerbs). */
export const SOLID_STEP = 0.4;
/** Head room a character needs. */
export const BODY_HEIGHT = 1.2;
const CELL = 2;

/** Static lookup of the solids near a point. */
export class SolidMap {
  private cells: Solid[][];
  private n: number;

  constructor(
    readonly list: readonly Solid[],
    readonly terrain: Terrain,
  ) {
    this.n = Math.ceil((terrain.half * 2) / CELL);
    this.cells = Array.from({ length: this.n * this.n }, () => []);
    for (const s of list) this.eachCell(s.x, s.z, s.hw, s.hd, (i) => this.cells[i]!.push(s));
  }

  private at(v: number): number {
    return Math.max(0, Math.min(this.n - 1, Math.floor((v + this.terrain.half) / CELL)));
  }

  private eachCell(x: number, z: number, hw: number, hd: number, fn: (i: number) => void): void {
    const x1 = this.at(x + hw);
    const z1 = this.at(z + hd);
    for (let cz = this.at(z - hd); cz <= z1; cz++) for (let cx = this.at(x - hw); cx <= x1; cx++) fn(cz * this.n + cx);
  }

  /** Calls fn for solids overlapping the square of half-size r (one spanning several cells may come twice). */
  near(x: number, z: number, r: number, fn: (s: Solid) => void): void {
    this.eachCell(x, z, r, r, (i) => {
      for (const s of this.cells[i]!) if (Math.abs(x - s.x) < s.hw + r && Math.abs(z - s.z) < s.hd + r) fn(s);
    });
  }

  /** Highest solid top under a foot circle that is not above maxY; -Infinity when there is none. */
  topUnder(x: number, z: number, r: number, maxY: number): number {
    let top = -Infinity;
    this.near(x, z, r, (s) => {
      if (s.y1 <= maxY && s.y1 > top && touches(s, x, z, r)) top = s.y1;
    });
    return top;
  }

  /** What a character at height y would stand on here: ground or the top of something. */
  floorAt(x: number, z: number, r: number, y: number): number {
    return Math.max(heightAt(this.terrain, x, z), this.topUnder(x, z, r, y + SOLID_STEP));
  }

  /** Highest surface here, whatever it is. */
  surfaceAt(x: number, z: number, r = 0.01): number {
    return Math.max(heightAt(this.terrain, x, z), this.topUnder(x, z, r, Infinity));
  }

  /** Lowest underside above height y (Infinity in the open). */
  ceilingAt(x: number, z: number, r: number, y: number): number {
    let c = Infinity;
    this.near(x, z, r, (s) => {
      if (s.y0 >= y && s.y0 < c && touches(s, x, z, r)) c = s.y0;
    });
    return c;
  }

  /** Is this point inside something? `pad` thickens it vertically and sideways a little. */
  inside(x: number, y: number, z: number, pad = 0.1): boolean {
    let hit = false;
    this.near(x, z, 0.01, (s) => {
      if (y + pad > s.y0 && y - pad < s.y1) hit = true;
    });
    return hit;
  }

  /** Nothing solid (and no cliff) between two points in the air. */
  clear(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.4);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const x = ax + (bx - ax) * t;
      const y = ay + (by - ay) * t;
      const z = az + (bz - az) * t;
      if (heightAt(this.terrain, x, z) > y || this.inside(x, y, z)) return false;
    }
    return true;
  }

  /** Pushes a character of radius r at height y out of whatever it cannot step onto or walk under. */
  pushOut(m: { x: number; z: number }, r: number, y: number, height = BODY_HEIGHT, flying = false): boolean {
    let moved = false;
    this.near(m.x, m.z, r, (s) => {
      if ((s.y1 <= y + SOLID_STEP || s.y0 >= y + height) && !(s.wall && !flying)) return;
      const cx = Math.max(s.x - s.hw, Math.min(s.x + s.hw, m.x));
      const cz = Math.max(s.z - s.hd, Math.min(s.z + s.hd, m.z));
      const dx = m.x - cx;
      const dz = m.z - cz;
      const d = Math.hypot(dx, dz);
      if (d >= r) return;
      moved = true;
      if (d > 1e-5) {
        m.x = cx + (dx / d) * r;
        m.z = cz + (dz / d) * r;
        return;
      }
      // centre is inside: leave through the nearest side
      const px = s.hw + r - Math.abs(m.x - s.x);
      const pz = s.hd + r - Math.abs(m.z - s.z);
      if (px < pz) m.x += m.x < s.x ? -px : px;
      else m.z += m.z < s.z ? -pz : pz;
    });
    return moved;
  }
}

function touches(s: Solid, x: number, z: number, r: number): boolean {
  const dx = Math.max(0, Math.abs(x - s.x) - s.hw);
  const dz = Math.max(0, Math.abs(z - s.z) - s.hd);
  return dx * dx + dz * dz < r * r;
}

/**
 * Moves something flying straight (bullet, shot) up over gentle rises.
 * Returns false when it ran into a cliff or a solid.
 */
export function glide(map: SolidMap, b: { x: number; y: number; z: number; px: number; pz: number }): boolean {
  const g = heightAt(map.terrain, b.x, b.z);
  if (g + 0.2 > b.y) {
    if (g - heightAt(map.terrain, b.px, b.pz) > STEP_HEIGHT || g > b.y + STEP_HEIGHT) return false;
    b.y = g + 0.5;
  }
  return !map.inside(b.x, b.y, b.z, 0.15);
}
