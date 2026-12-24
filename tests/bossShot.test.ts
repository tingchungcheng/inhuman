import { describe, expect, it } from "vitest";
import { SHOT_LAND, SHOT_OUT, SHOT_TOTAL, shotCloseness, shotDrop } from "../src/game/bossShot";
import { EVENTS_BY_THEME } from "../src/game/content/events";
import { LEVEL_MAX_SECONDS } from "../src/game/content/stages";
import { startStage } from "../src/game/simulation/campaign";
import { giveRed } from "../src/game/simulation/red";
import { step } from "../src/game/simulation/world";

describe("boss entrance", () => {
  it("starts and ends at the player, and is on the boss when it lands", () => {
    expect(shotCloseness(0)).toBe(0);
    expect(shotCloseness(SHOT_TOTAL)).toBe(0);
    expect(shotCloseness(SHOT_LAND)).toBe(1);
    expect(shotCloseness(SHOT_TOTAL - SHOT_OUT)).toBe(1);
    expect(shotDrop(0)).toBeGreaterThan(10);
    expect(shotDrop(SHOT_LAND)).toBe(0);
  });

  it("the boss waits for a red power to finish", () => {
    const w = startStage(5, EVENTS_BY_THEME.cat, { stage: 1, level: 1 });
    w.pending = null;
    w.phase = "playing";
    giveRed(w, "zawarudo");
    w.red!.activeT = 0.5;
    w.time = LEVEL_MAX_SECONDS;
    w.player.invulnT = 9;
    const idle = { moveX: 0, moveZ: 0, dash: false };
    step(w, idle);
    expect(w.bossSpawned).toBe(false);
    for (let i = 0; i < 40 && !w.bossSpawned; i++) step(w, idle);
    expect(w.bossSpawned).toBe(true);
  });
});
