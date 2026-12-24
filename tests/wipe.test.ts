import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BROWS, EYE_WHITES, FACE, GLINTS, HEAD, ICON_CENTRE, ICON_TILT, PUPILS } from "../src/ui/iconArt";
import { openScale } from "../src/ui/wipe";

/** Corners of the head outline ("M92 74 H188 V126 ... Z"). */
function corners(): [number, number][] {
  let x = 0;
  let y = 0;
  const out: [number, number][] = [];
  for (const m of HEAD.matchAll(/([MHV])([\d.]+)(?: ([\d.]+))?/g)) {
    if (m[1] === "M") [x, y] = [Number(m[2]), Number(m[3])];
    else if (m[1] === "H") x = Number(m[2]);
    else y = Number(m[2]);
    out.push([x, y]);
  }
  return out;
}

function inside(px: number, py: number, poly: [number, number][]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

describe("icon wipe", () => {
  it("draws the same shapes as the icon file", () => {
    const svg = readFileSync("docs/icon.svg", "utf8");
    for (const d of [HEAD, EYE_WHITES, PUPILS, GLINTS, BROWS, ...FACE.map((f) => f[0])]) expect(svg).toContain(d);
  });

  it("ends with the whole screen inside the head-shaped hole", () => {
    const poly = corners();
    for (const [w, h] of [[1280, 720], [2560, 1080], [390, 844], [1024, 1024]] as const) {
      const s = openScale(w, h);
      const a = (-ICON_TILT * Math.PI) / 180;
      for (let i = 0; i <= 40; i++) {
        const f = i / 40 - 0.5;
        for (const [x, y] of [[f * w, -h / 2], [f * w, h / 2], [-w / 2, f * h], [w / 2, f * h]] as const) {
          const u = (x * Math.cos(a) - y * Math.sin(a)) / s + ICON_CENTRE.x;
          const v = (x * Math.sin(a) + y * Math.cos(a)) / s + ICON_CENTRE.y;
          expect(inside(u, v, poly)).toBe(true);
        }
      }
    }
  });
});
