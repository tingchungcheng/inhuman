export interface Vec2 {
  x: number;
  z: number;
}

export interface Rect {
  x: number; // centre
  z: number; // centre
  w: number; // full width (x)
  d: number; // full depth (z)
}

export const TAU = Math.PI * 2;

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function dist2(ax: number, az: number, bx: number, bz: number): number {
  const dx = ax - bx;
  const dz = az - bz;
  return dx * dx + dz * dz;
}

export function len(x: number, z: number): number {
  return Math.sqrt(x * x + z * z);
}

export function angleDiff(a: number, b: number): number {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export function rectsOverlap(a: Rect, b: Rect, pad = 0): boolean {
  return (
    Math.abs(a.x - b.x) * 2 < a.w + b.w + pad * 2 &&
    Math.abs(a.z - b.z) * 2 < a.d + b.d + pad * 2
  );
}

export function pointInRect(x: number, z: number, r: Rect, pad = 0): boolean {
  return Math.abs(x - r.x) <= r.w / 2 + pad && Math.abs(z - r.z) <= r.d / 2 + pad;
}

/**
 * Pushes a circle out of an axis-aligned rectangle.
 * Returns the corrected position, or null when there is no overlap.
 */
export function pushCircleOutOfRect(
  x: number,
  z: number,
  radius: number,
  r: Rect,
): Vec2 | null {
  const hw = r.w / 2;
  const hd = r.d / 2;
  const cx = clamp(x, r.x - hw, r.x + hw);
  const cz = clamp(z, r.z - hd, r.z + hd);
  const dx = x - cx;
  const dz = z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= radius * radius) return null;
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2);
    return { x: cx + (dx / d) * radius, z: cz + (dz / d) * radius };
  }
  // Centre is inside the rect: push out along the shallowest axis.
  const left = x - (r.x - hw);
  const right = r.x + hw - x;
  const top = z - (r.z - hd);
  const bottom = r.z + hd - z;
  const m = Math.min(left, right, top, bottom);
  if (m === left) return { x: r.x - hw - radius, z };
  if (m === right) return { x: r.x + hw + radius, z };
  if (m === top) return { x, z: r.z - hd - radius };
  return { x, z: r.z + hd + radius };
}

/** Does the segment a→b intersect the rect? (slab test) */
export function segmentHitsRect(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  r: Rect,
): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  let tmin = 0;
  let tmax = 1;
  const axes: [number, number, number, number][] = [
    [ax, dx, r.x - r.w / 2, r.x + r.w / 2],
    [az, dz, r.z - r.d / 2, r.z + r.d / 2],
  ];
  for (const [p, d, lo, hi] of axes) {
    if (Math.abs(d) < 1e-9) {
      if (p < lo || p > hi) return false;
    } else {
      let t1 = (lo - p) / d;
      let t2 = (hi - p) / d;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return false;
    }
  }
  return true;
}
