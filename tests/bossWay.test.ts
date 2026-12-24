import { describe, expect, it } from "vitest";
import { EVENTS_BY_THEME } from "../src/game/content/events";
import { CAMPAIGN, levelDef } from "../src/game/content/stages";
import { startStage } from "../src/game/simulation/campaign";
import { spawnEnemy } from "../src/game/simulation/entities";
import { updateFlow } from "../src/game/simulation/flow";
import { placePlayer } from "../src/game/simulation/player";
import { step } from "../src/game/simulation/world";

const CORNERS = [[-30, -30], [30, -30], [30, 28], [-30, 28]] as const;

describe("bosses find their way", () => {
  it.each(CAMPAIGN)("the boss of $stage-$level reaches the player from every corner", (ref) => {
    for (const [x, z] of CORNERS) {
      const w = startStage(40 + ref.level, EVENTS_BY_THEME.cat, ref);
      w.mapEvents.length = 0;
      placePlayer(w, 0, 0);
      // the open cell nearest to this corner
      updateFlow(w);
      const { size, half } = w.terrain;
      const from = [...w.flow.dist.keys()].filter((i) => w.flow.dist[i]! < Infinity && !w.flow.blocked[i]).map((i) => ({ x: (i % size) - half + 0.5, z: Math.floor(i / size) - half + 0.5 })).reduce((a, b) => (Math.hypot(a.x - x, a.z - z) <= Math.hypot(b.x - x, b.z - z) ? a : b));
      const boss = spawnEnemy(w, levelDef(ref).boss, from.x, from.z)!;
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
