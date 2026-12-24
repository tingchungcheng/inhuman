import { describe, expect, it } from "vitest";
import { createWorld, step } from "../src/game/simulation/world";
import { EVENTS } from "../src/game/content/events";

describe("missions", () => {
  it("keeps the title's time limit fixed while the countdown runs", () => {
    let checked = 0;
    for (let seed = 1; seed <= 20 && checked < 2; seed++) {
      const w = createWorld(seed, EVENTS);
      w.phase = "playing"; // skip the opening weapon choice
      w.nextMissionT = 0;
      step(w, { moveX: 0, moveZ: 0, dash: false }, 1 / 60);
      const m = w.mission;
      if (m?.kind !== "killQuota") continue;
      const before = m.title();
      expect(before).toContain("30");
      m.timeLeft = 24.500000000000313;
      expect(m.title()).toBe(before);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });
});
