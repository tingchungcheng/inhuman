import { describe, expect, it } from "vitest";
import { EVENTS_BY_THEME } from "../src/game/content/events";
import { startStage } from "../src/game/simulation/campaign";
import { BOAT, floatAt } from "../src/game/simulation/floats";
import { placePlayer } from "../src/game/simulation/player";
import { Ground, heightAt, kindAt } from "../src/game/simulation/terrain";
import type { World } from "../src/game/simulation/types";
import { step } from "../src/game/simulation/world";

const still = { moveX: 0, moveZ: 0, dash: false };
function river(): World {
  const w = startStage(3, EVENTS_BY_THEME.cat, { stage: 2, level: 1 });
  Object.assign(w, { pending: null, pendingLevelUps: 0, phase: "playing", items: [], weapons: [], levelStats: {} });
  w.mapEvents.length = 0;
  return w;
}
/** Drops the player on something and returns the highest point after the first touch. */
function drop(w: World, x: number, z: number): { top: number; hp: number } {
  const p = w.player;
  Object.assign(p, { x, z, px: x, pz: z, y: 2.5, py: 2.5, peakY: 2.5, vy: 0, grounded: false });
  let top = -Infinity;
  const jumps = p.jumps;
  for (let i = 0; i < 60; i++) {
    step(w, still, 1 / 60);
    if (p.jumps > jumps) top = Math.max(top, p.y);
  }
  return { top, hp: p.hp };
}

describe("things in the river", () => {
  it("stay on the water, and bounce whoever lands on them", () => {
    for (let i = 0; i <= BOAT; i++) {
      const w = river();
      const f = [0, 5, 10, 15].map((dt) => ((w.time = 1 + dt), floatAt(i, w.time))).map((q, n) => ({ ...q, time: 1 + n * 5 })).find((q) => q.under === 0)!;
      w.time = f.time;
      expect(kindAt(w.terrain, f.x, f.z)).toBe(Ground.Water);
      expect(f.y + 0.34).toBeGreaterThan(heightAt(w.terrain, f.x, f.z));
      const hp = w.player.hp;
      const r = drop(w, f.x, f.z);
      expect(r.top, `float ${i}`).toBeGreaterThan(0.5);
      expect(r.hp).toBe(hp);
      expect(w.floatHits[i]).toBeGreaterThan(0);
    }
  });
  it("open water is still wet", () => {
    const w = river();
    placePlayer(w, 13, 20);
    const hp = w.player.hp;
    const x = Array.from({ length: 60 }, (_, i) => -20 + i * 0.5).find((q) => kindAt(w.terrain, q, 4 + 5 * Math.sin(q * 0.12)) === Ground.Water && Array.from({ length: BOAT + 1 }, (_, i) => floatAt(i, w.time + 0.5)).every((f) => Math.abs(f.x - q) > 4))!;
    expect(drop(w, x, 4 + 5 * Math.sin(x * 0.12)).top).toBe(-Infinity);
    expect(w.player.hp).toBeLessThan(hp);
  });
});
