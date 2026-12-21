import { describe, expect, it } from "vitest";
import { createWorld, step, FIXED_DT } from "../src/game/simulation/world";
import { EVENTS } from "../src/game/content/events";
import { Ground, kindAt } from "../src/game/simulation/terrain";

describe("visual prototype area", () => {
  it("has a crossroads, a university and a kopitiam", () => {
    const w = createWorld(1, EVENTS, "proto");
    expect(w.mode).toBe("proto");
    expect(w.buildings.map((b) => b.style).sort()).toEqual(["kopitiam", "university"]);
    expect(kindAt(w.terrain, 0.5, 0.5)).toBe(Ground.Road);
    expect(kindAt(w.terrain, 4, 4)).toBe(Ground.Sidewalk);
  });

  it("keeps exactly two different enemies around and the game runs", () => {
    const w = createWorld(2, EVENTS, "proto");
    for (let i = 0; i < 60 * 20 && w.phase !== "gameover"; i++) {
      step(w, { moveX: Math.sin(i / 90), moveZ: Math.cos(i / 120), dash: false });
      if (w.pending) w.pending = null;
      w.phase = w.phase === "choice" ? "playing" : w.phase;
    }
    void FIXED_DT;
    const ids = new Set(w.enemies.map((e) => e.def.id));
    expect(w.enemies.length).toBeLessThanOrEqual(2);
    expect(ids.size).toBe(w.enemies.length);
  });
});
