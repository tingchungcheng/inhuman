import { describe, expect, it } from "vitest";
import { createWorld } from "../src/game/simulation/world";
import { EVENTS } from "../src/game/content/events";
import { rectsOverlap } from "../src/game/core/math";
import { Ground, canStep, heightAt, kindAt, regionAt } from "../src/game/simulation/terrain";
import { moveGround, waypoint } from "../src/game/simulation/movement";
import { LEVEL } from "../src/game/simulation/district";

describe("KL City District map", () => {
  const w = createWorld(11, EVENTS);
  const t = w.terrain;

  it("follows the layout: four height levels and the key locations", () => {
    const labels = t.plateaus.map((p) => p.label).join(" ");
    for (const k of ["Parking", "Universiti", "Riverside", "Construction"]) expect(labels).toContain(k);
    expect(heightAt(t, -27, -27)).toBeCloseTo(LEVEL.top);
    expect(heightAt(t, 10, -30)).toBeCloseTo(LEVEL.high);
    expect(heightAt(t, -28, 20)).toBeCloseTo(LEVEL.low);
    expect(heightAt(t, 24, 26)).toBeCloseTo(LEVEL.low);
    expect(w.buildings.map((b) => b.style).sort()).toEqual(["construction", "fountain", "kopitiam", "mall", "university"]);
    for (const a of w.buildings) for (const b of w.buildings) if (a !== b) expect(rectsOverlap(a.rect, b.rect)).toBe(false);
  });

  it("spawns the player on the south road, away from buildings", () => {
    expect(kindAt(t, w.player.x, w.player.z)).toBe(Ground.Road);
    expect(w.player.z).toBeGreaterThan(30);
  });

  it("every raised or sunken area is reachable by its stairs", () => {
    for (const p of t.plateaus) {
      expect(p.ramps.length).toBe(2);
      for (const r of p.ramps) {
        expect(canStep(t, r.bx, r.bz, r.bx, r.bz)).toBe(true);
        const m = { x: r.bx, z: r.bz };
        for (let i = 0; i < 600 && regionAt(t, m.x, m.z) !== p.id; i++) {
          const wp = waypoint(t, m.x, m.z, r.tx, r.tz);
          const dx = wp.x - m.x;
          const dz = wp.z - m.z;
          const d = Math.hypot(dx, dz) || 1;
          moveGround(t, m, (dx / d) * 0.05, (dz / d) * 0.05);
        }
        expect(regionAt(t, m.x, m.z)).toBe(p.id);
      }
    }
  });

  it("event spots change between runs", () => {
    const a = createWorld(1, EVENTS).mapEvents.map((e) => `${e.def.id}@${e.x},${e.z}`);
    const b = createWorld(2, EVENTS).mapEvents.map((e) => `${e.def.id}@${e.x},${e.z}`);
    expect(a.length).toBeGreaterThanOrEqual(5);
    expect(a).not.toEqual(b);
  });
});
