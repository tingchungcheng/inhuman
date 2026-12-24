import { areaName, buildingName } from "../../i18n/mapText";
import { pointInRect } from "../core/math";
import type { World } from "../simulation/types";

export interface Place {
  key: string;
  name: string;
  x: number;
  z: number;
  /** Floor level relative to the street: +2, +1, 0, -1. */
  level: number;
}

const levelOf = (h: number) => (h > 1.9 ? 2 : h > 0.8 ? 1 : h < -0.6 ? -1 : 0);

export function placesOf(world: World): Place[] {
  const out: Place[] = [];
  for (const b of world.buildings) {
    out.push({ key: `b${b.id}`, name: buildingName(b.themeId), x: b.rect.x, z: b.rect.z, level: levelOf(b.base) });
  }
  for (const p of world.terrain.plateaus) {
    // a building on it already names the area
    if (world.buildings.some((b) => pointInRect(b.rect.x, b.rect.z, p.rect))) continue;
    out.push({ key: `p${p.id}`, name: areaName(p.area), x: p.rect.x, z: p.rect.z, level: levelOf(p.height) });
  }
  return out;
}

export interface LabelBox {
  /** Centre, in pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
}

const overlap = (a: LabelBox, b: LabelBox) =>
  Math.max(0, (a.w + b.w) / 2 - Math.abs(a.x - b.x)) * Math.max(0, (a.h + b.h) / 2 - Math.abs(a.y - b.y));

/** Moves each name a little so it covers as few pins, and other names, as possible. */
export function placeLabels(names: readonly { x: number; y: number; text: string }[], taken: readonly LabelBox[]): LabelBox[] {
  const done: LabelBox[] = [];
  for (const n of names) {
    const w = [...n.text].reduce((s, c) => s + (c > "\u2e80" ? 13 : 7.5), 6);
    let best: LabelBox | null = null;
    let cost = Infinity;
    for (const dy of [0, -26, 26, -48, 48, 66]) {
      for (const dx of [0, -40, 40, -72, 72]) {
        const box = { x: n.x + dx, y: n.y + dy, w, h: 18 };
        const c = [...taken, ...done].reduce((s, t) => s + overlap(box, t), 0) * 10 + Math.hypot(dx, dy);
        if (c < cost) [best, cost] = [box, c];
      }
    }
    done.push(best!);
  }
  return done;
}
