import { BUILDING_THEMES } from "../content/buildings";
import { generateDistrictMap, pickEvents } from "./district";
import { rarityShares } from "./limits";
import { generateStageMap } from "./stageMaps";
import type { StageRef } from "../content/stages";
import type { EventDef } from "../content/types";
import type { Random } from "../core/Random";
import { pointInRect, rectsOverlap, type Rect } from "../core/math";
import { SOLID_STEP } from "./solids";
import type { Building, MapEvent, World } from "./types";
import { Ground, flattenFor, generateProtoTerrain, generateTerrain, heightAt, kindAt, rectIsPlainGround, type Terrain } from "./terrain";

export const MAP_HALF = 40;
const CLEAR_CENTRE = 7;

export type MapMode = World["mode"];

export interface GeneratedMap {
  terrain: Terrain;
  buildings: Building[];
  mapEvents: MapEvent[];
  /** Player start (defaults to the map centre). */
  spawn?: { x: number; z: number };
  /** Exit marker for the next area (visual for now). */
  exit?: { x: number; z: number };
}

/** Random building layout + event placement. Same seed → same map. */
export function generateMap(
  rng: Random,
  events: readonly EventDef[],
  nextId: () => number,
  buildingCount = 18,
  eventCount = 7,
  mode: MapMode = "city",
  stage: StageRef | null = null,
): GeneratedMap {
  if (stage) return generateStageMap(rng, stage.stage, events, rarityShares({ stage, training: null }).gold > 0.05, nextId);
  // the campaign's own events make no sense anywhere else
  events = events.filter((e) => e.stage === undefined);
  if (mode === "proto") return generateProtoMap(rng, events, nextId);
  if (mode === "city") return generateDistrictMap(rng, events, nextId, eventCount);
  const terrain = generateTerrain(rng, MAP_HALF);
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
    if (!rectIsPlainGround(terrain, rect, 1.2)) continue;
    const base = flattenFor(terrain, rect, 1);
    buildings.push({
      id: nextId(),
      themeId: theme.id,
      style: theme.style,
      rect,
      base,
      height: rng.range(theme.height[0], theme.height[1]),
      color: theme.color,
      roof: theme.roof,
    });
  }

  const mapEvents: MapEvent[] = [];
  const chosen = pickEvents(rng, events, eventCount);
  for (const def of chosen) {
    for (let tries = 0; tries < 300; tries++) {
      const x = rng.range(-MAP_HALF + 4, MAP_HALF - 4);
      const z = rng.range(-MAP_HALF + 4, MAP_HALF - 4);
      if (Math.hypot(x, z) < 10) continue;
      if (buildings.some((b) => pointInRect(x, z, b.rect, 2))) continue;
      const k = kindAt(terrain, x, z);
      if (k === Ground.Water || k === Ground.Stairs) continue;
      if (mapEvents.some((e) => Math.hypot(e.x - x, e.z - z) < 12)) continue;
      mapEvents.push({ id: nextId(), def, x, z, radius: 1.6, used: false });
      break;
    }
  }

  return { terrain, buildings, mapEvents };
}

/** No room for a mob here: off the map, in the water, or something solid in the way. */
export function isBlocked(world: Pick<World, "terrain" | "solids">, x: number, z: number, pad = 0): boolean {
  if (Math.abs(x) > MAP_HALF - pad || Math.abs(z) > MAP_HALF - pad) return true;
  if (kindAt(world.terrain, x, z) === Ground.Water) return true;
  return world.solids.surfaceAt(x, z, pad) > heightAt(world.terrain, x, z) + SOLID_STEP;
}

/** The small hand-made test area used to approve the visual style. */
function generateProtoMap(rng: Random, events: readonly EventDef[], nextId: () => number): GeneratedMap {
  const terrain = generateProtoTerrain(MAP_HALF);
  const theme = (id: string) => {
    const t = BUILDING_THEMES.find((b) => b.id === id);
    if (!t) throw new Error(`theme ${id}`);
    return t;
  };
  const place = (id: string, x: number, z: number, w: number, d: number, height: number): Building => {
    const t = theme(id);
    const rect: Rect = { x, z, w, d };
    const base = flattenFor(terrain, rect, 0);
    return { id: nextId(), themeId: t.id, style: t.style, rect, base, height, color: t.color, roof: t.roof };
  };
  const buildings = [
    place("university", -12.5, -12, 13, 8, 5.4),
    place("kopitiam", 11, -9.5, 8, 4.5, 3.6),
  ];
  const mapEvents: MapEvent[] = [];
  const ev = events.find((e) => e.id === "utar_milo") ?? events[0];
  if (ev) mapEvents.push({ id: nextId(), def: ev, x: 9, z: 9, radius: 1.6, used: false });
  void rng;
  return { terrain, buildings, mapEvents };
}
