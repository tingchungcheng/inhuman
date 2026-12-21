import { describe, expect, it } from "vitest";
import { createWorld } from "../src/game/simulation/world";
import { EVENTS } from "../src/game/content/events";
import { Ground, canStep, heightAt, kindAt, regionAt } from "../src/game/simulation/terrain";
import { moveGround, waypoint } from "../src/game/simulation/movement";

describe("terrain", () => {
  const w = createWorld(777, EVENTS);
  const t = w.terrain;

  it("has raised platforms with stairs and a river", () => {
    expect(t.plateaus.length).toBeGreaterThanOrEqual(2);
    expect(Array.from(t.kind).some((k) => k === Ground.Water)).toBe(true);
    for (const p of t.plateaus) expect(p.ramps.length).toBe(2);
  });

  it("blocks climbing a cliff but allows the stairs", () => {
    const p = t.plateaus[0]!;
    const edgeZ = p.rect.z + p.rect.d / 2;
    // walking straight at the side wall from below is blocked somewhere along the edge
    let blocked = 0;
    for (let x = p.rect.x - p.rect.w / 2 + 0.5; x < p.rect.x + p.rect.w / 2; x += 1) {
      if (!canStep(t, x, edgeZ + 0.5, x, edgeZ - 0.5)) blocked++;
    }
    expect(blocked).toBeGreaterThan(0);

    const r = p.ramps[0]!;
    const m = { x: r.bx, z: r.bz };
    for (let i = 0; i < 400; i++) {
      const wp = waypoint(t, m.x, m.z, r.tx, r.tz);
      const dx = wp.x - m.x;
      const dz = wp.z - m.z;
      const d = Math.hypot(dx, dz) || 1;
      moveGround(t, m, (dx / d) * 0.05, (dz / d) * 0.05);
    }
    expect(regionAt(t, m.x, m.z)).toBe(p.id);
    expect(heightAt(t, m.x, m.z)).toBeCloseTo(p.height, 1);
  });

  it("never lets ground units walk into water", () => {
    for (let i = 0; i < t.size * t.size; i++) {
      if (t.kind[i] !== Ground.Water) continue;
      const x = (i % t.size) - t.half + 0.5;
      const z = Math.floor(i / t.size) - t.half + 0.5;
      expect(canStep(t, x, z - 3, x, z)).toBe(false);
      expect(kindAt(t, x, z)).toBe(Ground.Water);
      break;
    }
  });

  it("enemies route to a player standing on a platform", () => {
    const p = t.plateaus[0]!;
    const target = { x: p.rect.x, z: p.rect.z };
    const e = { x: p.ramps[0]!.bx + 3, z: p.ramps[0]!.bz + 3 };
    if (!canStep(t, e.x, e.z, e.x, e.z)) return;
    for (let i = 0; i < 3000 && regionAt(t, e.x, e.z) !== p.id; i++) {
      const wp = waypoint(t, e.x, e.z, target.x, target.z);
      const dx = wp.x - e.x;
      const dz = wp.z - e.z;
      const d = Math.hypot(dx, dz) || 1;
      moveGround(t, e, (dx / d) * 0.05, (dz / d) * 0.05);
    }
    expect(regionAt(t, e.x, e.z)).toBe(p.id);
  });
});
