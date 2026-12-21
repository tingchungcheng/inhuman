import { BUILDING_THEMES } from "../content/buildings";
import type { EventDef } from "../content/types";
import type { Random } from "../core/Random";
import { pointInRect, rectsOverlap, type Rect } from "../core/math";
import type { Building, MapEvent } from "./types";

export const MAP_HALF = 40;
const CLEAR_CENTRE = 7;

export interface GeneratedMap {
  buildings: Building[];
  mapEvents: MapEvent[];
}

/** Random building layout + event placement. Same seed → same map. */
export function generateMap(
  rng: Random,
  events: readonly EventDef[],
  nextId: () => number,
  buildingCount = 18,
  eventCount = 7,
): GeneratedMap {
  const buildings: Building[] = [];
  const centre: Rect = { x: 0, z: 0, w: CLEAR_CENTRE * 2, d: CLEAR_CENTRE * 2 };

  let attempts = 0;
  while (buildings.length < buildingCount && attempts < 2000) {
    attempts++;
    const theme = rng.pick(BUILDING_THEMES);
    const w = rng.range(theme.minW, theme.maxW);
    const d = rng.range(theme.minD, theme.maxD);
    const limit = MAP_HALF - 3;
    const rect: Rect = {
      x: rng.range(-limit + w / 2, limit - w / 2),
      z: rng.range(-limit + d / 2, limit - d / 2),
      w,
      d,
    };
    if (rectsOverlap(rect, centre)) continue;
    // Keep at least ~3 units of walkway between buildings.
    if (buildings.some((b) => rectsOverlap(rect, b.rect, 1.6))) continue;
    buildings.push({
      id: nextId(),
      themeId: theme.id,
      sign: theme.sign,
      rect,
      height: rng.range(theme.height[0], theme.height[1]),
      color: theme.color,
      roof: theme.roof,
    });
  }

  const mapEvents: MapEvent[] = [];
  const chosen = rng.sample(events, eventCount);
  for (const def of chosen) {
    for (let tries = 0; tries < 300; tries++) {
      const x = rng.range(-MAP_HALF + 4, MAP_HALF - 4);
      const z = rng.range(-MAP_HALF + 4, MAP_HALF - 4);
      if (Math.hypot(x, z) < 10) continue;
      if (buildings.some((b) => pointInRect(x, z, b.rect, 2))) continue;
      if (mapEvents.some((e) => Math.hypot(e.x - x, e.z - z) < 12)) continue;
      mapEvents.push({ id: nextId(), def, x, z, radius: 1.3, used: false });
      break;
    }
  }

  return { buildings, mapEvents };
}

export function isBlocked(buildings: readonly Building[], x: number, z: number, pad = 0): boolean {
  if (Math.abs(x) > MAP_HALF - pad || Math.abs(z) > MAP_HALF - pad) return true;
  return buildings.some((b) => pointInRect(x, z, b.rect, pad));
}
