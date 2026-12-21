import { canStep, regionAt, type Terrain } from "./terrain";

interface Mover {
  x: number;
  z: number;
}

/**
 * Moves a ground unit, sliding along cliffs and water instead of stopping dead.
 * Returns false when the unit could not move at all.
 */
export function moveGround(t: Terrain, m: Mover, dx: number, dz: number): boolean {
  if (dx === 0 && dz === 0) return true;
  const nx = m.x + dx;
  const nz = m.z + dz;
  if (canStep(t, m.x, m.z, nx, nz)) {
    m.x = nx;
    m.z = nz;
    return true;
  }
  let moved = false;
  if (dx !== 0 && canStep(t, m.x, m.z, nx, m.z)) {
    m.x = nx;
    moved = true;
  }
  if (dz !== 0 && canStep(t, m.x, m.z, m.x, nz)) {
    m.z = nz;
    moved = true;
  }
  return moved;
}

/**
 * Where a ground enemy should walk to reach (px,pz): straight at it when both
 * are on the same level, otherwise via the nearest stairs.
 */
export function waypoint(t: Terrain, ex: number, ez: number, px: number, pz: number): { x: number; z: number } {
  const pr = regionAt(t, px, pz);
  const er = regionAt(t, ex, ez);
  if (pr === er || pr === -2 || er === -2) return { x: px, z: pz };

  // Leave the enemy's own plateau first, otherwise climb the player's.
  const goingDown = er >= 0;
  const plateau = t.plateaus[goingDown ? er : pr];
  if (!plateau || plateau.ramps.length === 0) return { x: px, z: pz };
  let best = plateau.ramps[0];
  let bestD = Infinity;
  for (const r of plateau.ramps) {
    const sx = goingDown ? r.tx : r.bx;
    const sz = goingDown ? r.tz : r.bz;
    const d = Math.hypot(sx - ex, sz - ez) + Math.hypot((goingDown ? r.bx : r.tx) - px, (goingDown ? r.bz : r.tz) - pz) * 0.5;
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  if (!best) return { x: px, z: pz };
  const sx = goingDown ? best.tx : best.bx;
  const sz = goingDown ? best.tz : best.bz;
  const ox = goingDown ? best.bx : best.tx;
  const oz = goingDown ? best.bz : best.tz;
  // Close to the entrance: walk through the stairs.
  return Math.hypot(sx - ex, sz - ez) < 1.2 ? { x: ox, z: oz } : { x: sx, z: sz };
}
