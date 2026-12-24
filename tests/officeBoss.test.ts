import { describe, expect, it } from "vitest";
import { EVENTS_BY_THEME } from "../src/game/content/events";
import { LEVELS, levelDef } from "../src/game/content/stages";
import { startStage } from "../src/game/simulation/campaign";
import { spawnEnemy } from "../src/game/simulation/entities";
import { placePlayer } from "../src/game/simulation/player";
import { step } from "../src/game/simulation/world";

const CORNERS = [[-30, -30], [30, -30], [30, 28], [-30, 28]] as const;

describe("office aisles", () => {
  it.each(LEVELS)("the boss of level %i finds the player from every corner", (level) => {
    for (const [x, z] of CORNERS) {
      const w = startStage(40 + level, EVENTS_BY_THEME.cat, { stage: 4, level });
      w.mapEvents.length = 0;
      placePlayer(w, 0, 0);
      const boss = spawnEnemy(w, levelDef({ stage: 4, level }).boss, x, z)!;
      let near = Infinity;
      for (let i = 0; i < 60 * 70 && near > 4; i++) {
        Object.assign(w, { pending: null, phase: "playing", time: 5 });
        w.player.hp = 999;
        boss.hp = 1e9;
        step(w, { moveX: 0, moveZ: 0, dash: false }, 1 / 60);
        near = Math.min(near, Math.hypot(boss.x - w.player.x, boss.z - w.player.z));
      }
      expect(near, `from ${x},${z}`).toBeLessThanOrEqual(4);
    }
  });
});
