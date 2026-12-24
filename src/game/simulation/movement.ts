import type { Enemy, World } from "./types";
import { SOLID_STEP } from "./solids";
import { canStep, heightAt, type Terrain } from "./terrain";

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

/** Ground mobs stand on the terrain (stepping over kerbs and benches), never on cars or roofs. */
export function groundUnder(world: World, x: number, z: number): number {
  const g = heightAt(world.terrain, x, z);
  return Math.max(g, world.solids.topUnder(x, z, 0.2, g + SOLID_STEP));
}

/** Where something dropped by, or spawning as, this mob ends up. */
export function surfaceBelow(world: World, e: Enemy): number {
  return e.def.hover ? world.solids.surfaceAt(e.x, e.z) : groundUnder(world, e.x, e.z);
}
