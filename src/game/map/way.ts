import { pointInRect } from "../core/math";
import { heightAt } from "../simulation/terrain";
import type { World } from "../simulation/types";

export const WAY = { event: "#ffd23f", zone: "#62e2f5", elite: "#ff9f1a", portal: "#a974ff" };

export interface Way {
  x: number;
  /** Where the tip of the arrow hangs, above whatever stands there. */
  y: number;
  z: number;
  /** The same colours as on the minimap. */
  color: string;
}

/**
 * The one place the player is sent to right now, or null when there is none or
 * they are there already. A mission runs out of time, so it goes before the
 * event picked on the map, and that goes before the portal, which waits.
 */
export function wayTo(w: World, tracked: number): Way | null {
  if (w.tutorial) return w.tutorial.goal && { ...w.tutorial.goal, y: w.tutorial.goal.y + 0.6, color: WAY.event };
  const p = w.player;
  const to = (x: number, z: number, up: number, color: string, there: number): Way | null =>
    Math.hypot(x - p.x, z - p.z) < there ? null : { x, y: heightAt(w.terrain, x, z) + up, z, color };
  const m = w.mission;
  if (m?.kind === "glowZone") {
    const b = w.buildings.find((x) => x.id === m.buildingId);
    if (b) {
      if (pointInRect(p.x, p.z, b.rect, m.zoneRadius)) return null;
      // the nearest wall: any side of the building will do
      const { x, z, w: bw, d } = b.rect;
      return to(Math.max(x - bw / 2, Math.min(x + bw / 2, p.x)), Math.max(z - d / 2, Math.min(z + d / 2, p.z)), 0.8, WAY.zone, 0);
    }
  }
  if (m?.kind === "elite") {
    const e = w.enemies.find((x) => x.id === m.eliteId && !x.dead);
    if (e) return to(e.x, e.z, 3.2, WAY.elite, 5);
  }
  const e = w.mapEvents.find((x) => x.id === tracked && !x.used);
  if (e) return to(e.x, e.z, 2, WAY.event, e.radius + 1);
  return w.portal ? to(w.portal.x, w.portal.z, 3, WAY.portal, 4) : null;
}
