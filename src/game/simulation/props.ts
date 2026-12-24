import { Random } from "../core/Random";
import type { Rect } from "../core/math";
import { BLUEPRINTS } from "../content/blueprints";
import { PROP_SKETCHES, SCATTER, isSketch, type PropSketchKind } from "../content/propSketches";
import { box, type Solid } from "./solids";
import { CURB, Ground, WALL_HEIGHT, type RoadSeg, type Terrain } from "./terrain";
import type { Building, MapEvent, World } from "./types";

/**
 * Street furniture. The simulation decides where it stands, because it blocks
 * movement and bullets; render/city.ts only draws it. Fixed landmarks (bus,
 * skybridge, excavator...) are drawn by city.ts at the spots listed in
 * `districtLandmarks` / `protoLandmarks`: keep the two in step.
 */
export type PropKind = "car" | "tree" | "rainTree" | "palm" | "bush" | "lamp" | "cone" | "crates" | "climb" | "rail" | PropSketchKind;

export interface Prop {
  kind: PropKind;
  x: number;
  y: number;
  z: number;
  /** Cars: heading. */
  rot: number;
  /** Tree scale, trunk height, palm segments, crates in the stack, or height of a climbing block. */
  size: number;
  /** Lamp arm direction; a rail runs along x when dirX is 1. */
  dirX: number;
  dirZ: number;
  /** For colours and leaves. */
  seed: number;
}

export interface PropLayout {
  props: Prop[];
  solids: Solid[];
}

export interface PropInput {
  seed: number;
  mode: World["mode"];
  terrain: Terrain;
  buildings: readonly Building[];
  mapEvents: readonly MapEvent[];
  spawn: { x: number; z: number };
}

/** Side of a climbing block. */
export const CLIMB_SIZE = 1.3;

export function layoutProps(w: PropInput): PropLayout {
  const t = w.terrain;
  const rng = new Random(w.seed ^ 0xc17);
  const props: Prop[] = [];
  const solids: Solid[] = w.buildings.flatMap(buildingSolids);
  for (const r of t.walls ?? []) solids.push({ ...box(r.x, r.z, r.w, r.d, CURB - 3, CURB + WALL_HEIGHT), wall: true });
  const H = (x: number, z: number) => t.height[Math.floor(z + t.half) * t.size + Math.floor(x + t.half)] ?? 0;
  const put = (kind: PropKind, x: number, z: number, o: Partial<Prop> = {}) => {
    const p: Prop = { kind, x, y: H(x, z), z, rot: 0, size: 1, dirX: 0, dirZ: 0, seed: rng.int(1, 1e9), ...o };
    props.push(p);
    solids.push(...propSolids(p));
  };
  const free = (x: number, z: number, r: number) => !solids.some((s) => Math.abs(x - s.x) < s.hw + r && Math.abs(z - s.z) < s.hd + r);

  const cityStage = w.mode === "stage" && (t.biome ?? "city") === "city";
  if (w.mode === "stage") {
    for (const b of w.buildings) for (const c of climbSpots(b, H)) if (free(c.x, c.z, 0)) put("climb", c.x, c.z, { size: c.size });
    if (t.biome) scatter(w, rng, put, free);
  }
  if (w.mode === "city" || cityStage) {
    // the kopitiam's umbrellas belong to the fixed map only
    solids.push(...districtLandmarks(H, !cityStage));
    // a signature building may stand where something fixed would be
    const clear = (x: number, z: number, r = 0.8) => !cityStage || (!hidesEvent(w.mapEvents, x, z, r) && free(x, z, r));
    // blocks to climb onto each roof, one jump apart, on a side the camera sees
    if (!cityStage) for (const [x, z, size] of [
      [37.4, 5.9, 1.4], [37.4, 4.6, 2.8],
      [-26.2, -4.2, 1.3], [-26.2, -5.5, 2.6], [-26.2, -6.8, 3.9],
      [32.6, -26, 1.4], [32.6, -27.3, 2.8], [32.6, -28.6, 4.2],
      [38.3, 31.6, 1.4], [38.3, 30.3, 2.9],
    ] as const) put("climb", x, z, { size });
    for (const [x, z] of [[-8.5, -2.5], [9.5, -2.5], [-8.5, 10.5], [9.5, 10.5]] as const) if (clear(x, z, 0.4)) put("tree", x, z, { size: 0.85 });
    for (const [x, z] of [[-5, -3], [6, -3], [-5, 10], [6, 10]] as const) if (clear(x, z, 0.2)) put("lamp", x, z);
    for (let k = 0; k < 6; k++) {
      const x = rng.range(-9, 10);
      const z = rng.range(-4, 11);
      if (Math.hypot(x - 0.5, z - 3.5) < 4 || hidesEvent(w.mapEvents, x, z) || !free(x, z, 0.3)) continue;
      put("cone", x, z);
    }
    // parking deck
    for (const z of [-31.5, -24.5]) for (let x = -35; x <= -21; x += 2.3) {
      if (!rng.chance(0.3)) put("car", x, z, { rot: z < -28 ? 0 : Math.PI });
    }
    // riverside park
    for (let k = 0; k < 9; k++) {
      const x = rng.range(-38, -23);
      const z = rng.range(14, 28);
      if (H(x, z) > -0.5 || t.kind[Math.floor(z + t.half) * t.size + Math.floor(x + t.half)] !== Ground.Grass) continue;
      if (hidesEvent(w.mapEvents, x, z, 2.6) || !free(x, z, 0.8) || nearStairs(t, x, z)) continue;
      put("tree", x, z, { size: rng.range(0.75, 1.05) });
    }
    // construction site
    for (let k = 0; k < 9; k++) {
      const x = rng.range(20, 37);
      const z = rng.range(20, 35);
      if (hidesEvent(w.mapEvents, x, z, 2.1) || !free(x, z, 1.1) || nearStairs(t, x, z)) continue;
      put("crates", x, z, { size: rng.int(1, 3) });
    }
  }
  if (w.mode === "proto") {
    solids.push(...protoLandmarks(H));
    // something to practise jumping on
    for (const [x, z, rot] of [[1.7, 11, 0], [-8, 1.7, Math.PI / 2], [-0.7, -8.5, Math.PI]] as const) put("car", x, z, { rot });
    put("crates", 12.5, 4.5, { size: 1 });
    put("crates", 13.5, 4.5, { size: 2 });
    put("climb", 16, -7.9, { size: 1.4 });
    put("climb", 16, -9.2, { size: 2.7 });
  } else if (!t.biome) {
    for (let i = 0; i < 260; i++) {
      const x = rng.range(-t.half + 1, t.half - 1);
      const z = rng.range(-t.half + 1, t.half - 1);
      if (!canPlace(t, w.buildings, x, z, [Ground.Grass])) continue;
      if (Math.hypot(x, z) < 7 || hidesEvent(w.mapEvents, x, z, 2.4) || !free(x, z, 0.8)) continue;
      if (rng.chance(0.5)) put("palm", x, z, { size: rng.int(6, 8) });
      else if (rng.chance(0.7)) put("rainTree", x, z, { size: rng.range(1.4, 2) });
      else put("bush", x, z);
    }
  }
  // street lamps along every road, cars parked or stuck in the jam
  for (const r of t.roads) {
    for (let a = r.a + 3; a < r.b - 2; a += 7) for (const side of [-1, 1]) {
      const off = r.c + 0.5 + side * 3.1;
      const x = r.dir === "v" ? off : a;
      const z = r.dir === "v" ? a : off;
      if (!canPlace(t, w.buildings, x, z, [Ground.Paving, Ground.Grass, Ground.Sidewalk]) || hidesEvent(w.mapEvents, x, z) || !free(x, z, 0.2)) continue;
      put("lamp", x, z, { dirX: r.dir === "v" ? -side : 0, dirZ: r.dir === "v" ? 0 : -side });
    }
  }
  for (let i = 0; i < (w.mode === "proto" || t.roads.length === 0 ? 0 : 24); i++) {
    const r = rng.pick(t.roads);
    const along = rng.range(r.a + 3, r.b - 3);
    const lane = rng.pick([-1.2, 1.2]);
    const v = r.dir === "v";
    const x = v ? r.c + 0.5 + lane : along;
    const z = v ? along : r.c + 0.5 + lane;
    if (Math.hypot(x - w.spawn.x, z - w.spawn.z) < 8) continue;
    if (!canPlace(t, w.buildings, x, z, [Ground.Road]) || !free(x, z, 1.4)) continue;
    if (t.roads.filter((q) => onRoad(q, Math.floor(x), Math.floor(z))).length > 1) continue; // keep junctions clear
    put("car", x, z, { rot: v ? (lane > 0 ? 0 : Math.PI) : lane > 0 ? Math.PI / 2 : -Math.PI / 2 });
  }
  for (const r of railings(t)) put("rail", r.x, r.z, { y: r.y, dirX: r.alongX ? 1 : 0, dirZ: r.alongX ? 0 : 1 });
  if (w.mode === "random") for (const p of t.plateaus) solids.push(box(p.rect.x, p.rect.z, 0.2, 0.2, p.height, p.height + 2.2), box(p.rect.x, p.rect.z, 3, 2, p.height + 2.2, p.height + 2.35));
  return { props, solids };
}

function propSolids(p: Prop): Solid[] {
  const { x, y, z, size } = p;
  if (isSketch(p.kind)) return PROP_SKETCHES[p.kind].solids.map(([dx, dz, bw, bd, h]) => box(x + dx * size, z + dz * size, bw * size, bd * size, y, y + h * size));
  switch (p.kind) {
    case "car": {
      const side = Math.abs(Math.sin(p.rot)) > 0.5;
      const b = (w: number, l: number, y0: number, y1: number) => (side ? box(x, z, l, w, y + y0, y + y1) : box(x, z, w, l, y + y0, y + y1));
      return [b(1, 1.9, 0, 0.6), b(0.85, 1, 0.6, 0.95)];
    }
    // trunks reach into the leaves, so you only stand on a tree after a very high jump
    case "tree":
      return [box(x, z, 0.5 * size, 0.5 * size, y, y + 3.3 * size)];
    case "rainTree":
      return [box(x, z, 0.34, 0.34, y, y + size + 0.9)];
    case "palm":
      return [box(x, z, 0.3, 0.3, y, y + size * 0.45)];
    case "bush":
      return [box(x, z, 0.9, 0.9, y, y + 0.5)];
    case "lamp":
      return [box(x, z, 0.16, 0.16, y, y + 2.65)];
    case "crates":
      return [box(x, z, 0.86, 0.86, y, y + size * 0.8)];
    case "climb":
      return [box(x, z, CLIMB_SIZE, CLIMB_SIZE, y, y + size)];
    case "rail":
      return [box(x, z, p.dirX ? 1 : 0.1, p.dirX ? 0.1 : 1, y, y + 0.5)];
    case "cone":
      return []; // small enough to kick through
  }
}

/** The solid parts of each building style, matching buildBuilding in render/city.ts. */
function buildingSolids(b: Building): Solid[] {
  const { x, z, w, d } = b.rect;
  const y = b.base;
  const H = b.height;
  const fz = z + d / 2;
  switch (b.style) {
    case "blueprint":
      return (BLUEPRINTS[b.themeId]?.blocks ?? []).filter((k) => !k.soft).map((k) => box(x + k.x, z + k.z, k.w, k.d, y + k.y, y + k.y + k.h));
    case "tower":
      return [box(x, z, w, d, y, y + 1.2), box(x, z, w - 0.8, d - 0.8, y, y + H - 1.2), box(x, z, w - 1.7, d - 1.7, y, y + H - 0.33)];
    case "condo":
      return [box(x, z, w, d, y, y + H), box(x, z, w * 0.6, d * 0.6, y + H, y + H + 0.9)];
    case "mall":
      return [
        box(x, z, w, d, y, y + H),
        box(x, z, w + 0.3, d + 0.3, y + H, y + H + 0.25),
        ...[0, 1, 2, 3].map((k) => box(x - w / 2 + 1 + k * 2.2, z - 1, 1.2, 0.8, y + H, y + H + 0.85)),
      ];
    case "construction": {
      const top = Math.floor(H / 1.4) * 1.4 + 0.18;
      return [
        box(x, z, w, d, y, y + top),
        box(x + w / 2 - 0.6, z - d / 2 + 0.6, 0.45, 0.45, y, y + H + 5),
        box(x, fz + 0.9, Math.floor(w), 0.2, y, y + 0.5),
      ];
    }
    case "temple":
      return [box(x, z, w + 0.6, d + 0.6, y, y + 0.4), box(x, z, w - 0.4, d - 0.4, y, y + H), box(x, z, w + 0.6, d + 0.6, y + H, y + H + 0.35), box(x, z, w - 0.2, d - 0.2, y + H, y + H + 0.7)];
    case "stall":
      return [
        box(x, z - 0.3, w - 0.4, d - 0.6, y, y + H),
        box(x, z + 0.2, w, d + 0.6, y + H, y + H + 0.18),
        ...[0, 1, 2].map((k) => box(x - w / 2 + 1 + k * ((w - 2) / 2), fz + 1.1, 0.7, 0.7, y, y + 0.55)),
      ];
    case "shoplot":
      return [box(x, z, w, d, y, y + H), box(x, z, w + 0.2, d + 0.2, y + H, y + H + 0.3)];
    case "university": {
      const ez = fz + 0.5;
      const out = [box(x, z, w + 0.8, d + 0.8, y - 0.05, y + 0.25), box(x, z, w, d, y, y + H), box(x, z + 0.5, 4.4, d, y, y + H + 1.15), box(x, ez + 0.25, 4.4, 0.4, y, y + H + 0.05)];
      for (let k = 0; k < 4; k++) out.push(box(x, z, w + 0.5 - k * 1.3, d + 0.5 - k * 1.5, y + H, y + H + 0.3 * (k + 1)));
      out.push(box(x + w / 2 - 0.8, fz + 1.6, 0.1, 0.1, y, y + 4.2));
      return out;
    }
    case "kopitiam": {
      // the upper floor hangs over an open walkway, like the real thing
      const g = 1.8;
      const out = [
        box(x, z - 0.6, w, d - 1.2, y, y + g),
        box(x, z, w, d, y + g, y + H),
        box(x, z, w + 0.15, d + 0.15, y + H, y + H + 0.38),
        box(x + w / 2 - 1.2, z - 0.6, 1, 1, y + H, y + H + 1.37),
        box(x - w / 2 + 1.2, z - 0.8, 0.9, 0.6, y + H, y + H + 0.85),
        box(x, fz + 0.4, w, 0.8, y + g + 0.05, y + g + 0.15),
        box(x, fz + 1, w, 0.5, y + g - 0.12, y + g - 0.02),
        box(x - w * 0.25, fz - 1.6, 1.8, 0.6, y, y + 1),
        box(x + w / 2 - 0.6, fz + 0.6, 0.6, 0.45, y, y + 0.7),
      ];
      for (let k = 0; k < 5; k++) out.push(box(x - w / 2 + 0.15 + (k * (w - 0.3)) / 4, fz - 0.15, 0.3, 0.3, y, y + g));
      for (let k = 0; k < 3; k++) {
        const tx = x - w / 2 + 1.4 + k * ((w - 2.8) / 2);
        const tz = fz + 1.3 + (k % 2) * 0.3;
        out.push(box(tx, tz, 0.72, 0.72, y, y + 0.68));
      }
      return out;
    }
    case "fountain": {
      const R = w / 2;
      const top = y + 0.4;
      // an octagonal basin you can wade into, with the column in the middle
      return [box(x, z, R * 2.1, R, y, top), box(x, z, R, R * 2.1, y, top), box(x, z, R * 1.6, R * 1.6, y, top), box(x, z, 0.7, 0.7, y, y + 1.9), box(x, z, 1.6, 1.6, y + 0.9, y + 1.08)];
    }
  }
}

/** Blocks to climb onto a building's roof, one jump apart, along its right side. */
function climbSpots(b: Building, H: Height): { x: number; z: number; size: number }[] {
  const roof = b.style === "blueprint" ? (BLUEPRINTS[b.themeId]?.roof ?? 0) : (ROOFS[b.style]?.(b.height) ?? 0);
  if (roof <= 1.4) return [];
  const n = Math.ceil(roof / 1.4) - 1;
  const x = b.rect.x + b.rect.w / 2 + CLIMB_SIZE / 2 + 0.1;
  const out = [];
  for (let i = 0; i < n; i++) {
    const z = b.rect.z + b.rect.d / 2 - CLIMB_SIZE / 2 - i * CLIMB_SIZE;
    if (Math.abs(H(x, z) - b.base) > 0.1) return []; // no room on this side
    out.push({ x, z, size: (roof * (i + 1)) / (n + 1) });
  }
  return out;
}
const ROOFS: Partial<Record<Building["style"], (h: number) => number>> = { mall: (h) => h, kopitiam: (h) => h, shoplot: (h) => h, stall: (h) => h, university: (h) => h };

/** Trees, rocks, desks...: what grows (or piles up) on each kind of map. */
function scatter(w: PropInput, rng: Random, put: (kind: PropKind, x: number, z: number, o?: Partial<Prop>) => void, free: (x: number, z: number, r: number) => boolean): void {
  const t = w.terrain;
  for (const s of SCATTER[t.biome ?? "city"] ?? []) {
    for (let i = 0, left = s.count; i < s.count * 6 && left > 0; i++) {
      const x = rng.range(-t.half + 1.5, t.half - 1.5);
      const z = rng.range(-t.half + 1.5, t.half - 1.5);
      if (!canPlace(t, w.buildings, x, z, s.on)) continue;
      // whole footprint on level ground, and nothing in front of building doors, stairs or events
      const h = t.height[Math.floor(z + t.half) * t.size + Math.floor(x + t.half)] ?? 0;
      const flat = [-s.r, s.r].every((dx) => [-s.r, s.r].every((dz) => (t.height[Math.floor(z + dz + t.half) * t.size + Math.floor(x + dx + t.half)] ?? -9) === h));
      if (!flat || Math.hypot(x - w.spawn.x, z - w.spawn.z) < 5 || hidesEvent(w.mapEvents, x, z, 1.7 + s.r) || !free(x, z, s.r + 0.35) || nearStairs(t, x, z)) continue;
      if (s.tall && hidesBuilding(w.buildings, x, z)) continue;
      put(s.kind, x, z, { size: rng.range(...s.size) });
      left--;
    }
  }
}

type Height = (x: number, z: number) => number;

/** Fixed things of the main map; drawn by districtProps in render/city.ts. */
function districtLandmarks(H: Height, umbrellas: boolean): Solid[] {
  const on = (x: number, z: number, w: number, d: number, h: number) => box(x, z, w, d, H(x, z), H(x, z) + h);
  const deck = H(-27, -27);
  const by = 4.2;
  const out: Solid[] = [
    // plaza and park benches, pier
    on(0.5, -1.2, 1.6, 0.5, 0.36), on(0.5, 8.2, 1.6, 0.5, 0.36), on(-4.4, 3.5, 0.5, 1.6, 0.36), on(5.4, 3.5, 0.5, 1.6, 0.36), on(-27, 27.5, 1.6, 0.5, 0.3),
    box(-25, 31.5, 2.2, 3.5, -1.65, -0.95),
    // parking gate and sign poles
    box(-19.6, -22.8, 0.3, 0.3, deck, deck + 1), box(-19.6, -21.6, 0.12, 2.4, deck + 0.9, deck + 1.02),
    on(-17, -16.5, 0.12, 0.12, 3), on(4, 36.5, 0.12, 0.12, 2.4),
    // skybridge: pillars, floor, glass walls, roof, hazard posts
    box(-4.5, -21, 0.5, 0.5, 0, by), box(5.5, -21, 0.5, 0.5, 0, by),
    box(0.5, -21, 14, 2.4, by, by + 0.3), box(0.5, -22.15, 13.6, 0.1, by + 0.3, by + 1.65), box(0.5, -19.85, 13.6, 0.1, by + 0.3, by + 1.65),
    box(0.5, -21, 14, 2.6, by + 1.7, by + 1.88), box(-6, -21, 1, 0.3, 0, by + 0.4), box(7, -21, 1, 0.3, 0, by + 0.4),
    // construction site: pipes, excavator (tracks, body, cab, bucket), tarp pile
    on(23.1, 33.6, 3.2, 2.6, 1),
    on(27, 25, 2.2, 1.6, 0.5), on(27, 25, 1.8, 1.4, 1.4), on(26.6, 25, 0.9, 1.1, 2.2), on(29.45, 25, 0.8, 0.7, 2.2),
    on(31, 35, 2.4, 1.6, 1),
    // bus stuck on the west road
    box(-27, 5.7, 5.2, 1.7, 0, 1.8),
    // exit gate
    box(-2.7, -38.5, 0.5, 0.5, 0, 3.6), box(3.7, -38.5, 0.5, 0.5, 0, 3.6), box(0.5, -38.5, 7, 0.6, 3.6, 4.1),
  ];
  for (let x = 18.5; x < 40; x += 1) if (Math.abs(x - 27.5) >= 2) out.push(on(x, 17.5, 1, 0.18, 0.5));
  if (umbrellas) for (const x of [26.5, 35.5]) out.push(on(x, 8.6, 0.12, 0.12, 1.9), box(x, 8.6, 1.8, 1.8, H(x, 8.6) + 1.9, H(x, 8.6) + 2.14));
  return out;
}

/** Fixed things of the training ground; drawn by protoProps in render/city.ts. */
function protoLandmarks(H: Height): Solid[] {
  const on = (x: number, z: number, w: number, d: number, h: number) => box(x, z, w, d, H(x, z), H(x, z) + h);
  const c = 0.5; // centre of the crossroads
  const out = [on(-10, 10, 0.55, 0.55, 3.8), on(-15.5, 13, 0.48, 0.48, 3.1), on(-12.5, 8, 1.6, 0.5, 0.36), on(-8, 7.6, 0.4, 0.4, 0.6)];
  for (let x = -21; x <= -6; x += 1) if (x < -12 || x > -10) out.push(on(x + 0.5, 6.4, 1, 0.6, 0.5));
  for (let z = 6; z <= 21; z += 1) if (z < 12 || z > 14) out.push(on(-5.6, z + 0.5, 0.6, 1, 0.5));
  for (const sx of [-3, 3]) for (const sz of [-3, 3]) out.push(on(c + sx, c + sz, 0.3, 0.3, 3.1));
  for (const [x, z, h] of [[4.1, 5.1, 2.6], [-3.9, 4.1, 2.2], [5.1, -3.1, 2.2]] as const) out.push(on(x, z, 0.12, 0.12, h));
  for (let k = 0; k < 4; k++) out.push(on(c + 3.15, c + 6 + k * 1.2, 0.18, 0.18, 0.55));
  out.push(on(c - 3.3, c - 6.5, 0.3, 0.3, 0.67), on(c + 6.2, c - 5.6, 1.2, 0.35, 0.54));
  return out;
}

/** The camera looks from +x+z: a tall tree there would stand in front of the building. */
function hidesBuilding(buildings: readonly Building[], x: number, z: number): boolean {
  return [1, 2.5, 4].some((k) => buildings.some((b) => Math.abs(x - 0.64 * k - b.rect.x) < b.rect.w / 2 + 0.6 && Math.abs(z - 0.77 * k - b.rect.z) < b.rect.d / 2 + 0.6));
}

/** On a staircase, or right where people step off it. */
function nearStairs(t: Terrain, x: number, z: number): boolean {
  const kind = (dx: number, dz: number) => t.kind[Math.floor(z + dz + t.half) * t.size + Math.floor(x + dx + t.half)];
  return [0, 1.2, -1.2].some((dx) => [0, 1.2, -1.2].some((dz) => kind(dx, dz) === Ground.Stairs));
}

function onRoad(r: RoadSeg, x: number, z: number): boolean {
  return r.dir === "v" ? Math.abs(x - r.c) <= 2 && z >= r.a - 2 && z <= r.b + 2 : Math.abs(z - r.c) <= 2 && x >= r.a - 2 && x <= r.b + 2;
}

function canPlace(t: Terrain, buildings: readonly Building[], x: number, z: number, kinds: Ground[]): boolean {
  if (Math.abs(x) > t.half - 1 || Math.abs(z) > t.half - 1) return false;
  const k = t.kind[Math.floor(z + t.half) * t.size + Math.floor(x + t.half)] as Ground;
  if (!kinds.includes(k)) return false;
  return !buildings.some((b) => Math.abs(x - b.rect.x) < b.rect.w / 2 + 0.8 && Math.abs(z - b.rect.z) < b.rect.d / 2 + 0.8);
}

/** Keep trees and clutter off event props, and out of the camera's view of them. */
function hidesEvent(events: readonly MapEvent[], x: number, z: number, r = 1.9): boolean {
  // a tree up to 3 units towards the camera (yaw 40°) would cover the prop
  const cx = 0.643;
  const cz = 0.766;
  return events.some((e) => {
    const along = Math.max(0, Math.min(3, (x - e.x) * cx + (z - e.z) * cz));
    return Math.hypot(x - e.x - cx * along, z - e.z - cz * along) < r;
  });
}

/** Fences along bridges and every drop: on top of raised decks, and on the rim of sunken areas. */
function railings(t: Terrain): { x: number; y: number; z: number; alongX: boolean }[] {
  const out: { x: number; y: number; z: number; alongX: boolean }[] = [];
  const at = <T>(grid: ArrayLike<T>, x: number, z: number, none: T): T => {
    const cx = Math.floor(x + t.half);
    const cz = Math.floor(z + t.half);
    return cx < 0 || cz < 0 || cx >= t.size || cz >= t.size ? none : (grid[cz * t.size + cx] ?? none);
  };
  const kind = (x: number, z: number) => at(t.kind, x, z, -1);
  const height = (x: number, z: number) => at(t.height, x, z, -9);
  for (let cz = 0; cz < t.size; cz++) for (let cx = 0; cx < t.size; cx++) {
    if (t.kind[cz * t.size + cx] !== Ground.Bridge) continue;
    const x = cx - t.half + 0.5;
    const z = cz - t.half + 0.5;
    const wet = (k: number) => k === Ground.Water || k === Ground.Dirt;
    if (wet(kind(x - 1, z))) out.push({ x: x - 0.45, y: 0.3, z, alongX: false });
    else if (wet(kind(x + 1, z))) out.push({ x: x + 0.45, y: 0.3, z, alongX: false });
  }
  // no rail where stairs meet the edge
  const open = (x: number, z: number) => [[0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]].every(([dx, dz]) => kind(x + dx!, z + dz!) !== Ground.Stairs);
  const rail = (x: number, z: number, ox: number, oz: number, alongX: boolean) => {
    const y = height(x, z);
    if (y - height(x + ox, z + oz) >= 0.6 && open(x, z) && open(x + ox, z + oz)) out.push({ x, y, z, alongX });
  };
  for (const p of t.plateaus) {
    const r: Rect = p.rect;
    const e = p.height < 0 ? -0.5 : 0.5; // rim cell: outside for pits, inside for decks
    const o = e * 2;
    const [x0, x1, z0, z1] = [r.x - r.w / 2, r.x + r.w / 2, r.z - r.d / 2, r.z + r.d / 2];
    for (let x = x0 + 0.5; x < x1; x += 1) {
      rail(x, z0 + e, 0, -o, true);
      rail(x, z1 - e, 0, o, true);
    }
    for (let z = z0 + 0.5; z < z1; z += 1) {
      rail(x0 + e, z, -o, 0, false);
      rail(x1 - e, z, o, 0, false);
    }
  }
  return out;
}
