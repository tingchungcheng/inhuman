import { beforeEach, describe, expect, it } from "vitest";
import { EVENTS_BY_THEME } from "../src/game/content/events";
import { setTheme } from "../src/game/content/theme";
import { WAY, wayTo } from "../src/game/map/way";
import { spawnEnemy } from "../src/game/simulation/entities";
import type { Mission } from "../src/game/simulation/types";
import { createWorld } from "../src/game/simulation/world";

beforeEach(() => setTheme("cat"));

const mission = (m: Partial<Mission>): Mission => ({ kind: "killQuota", title: () => "", timeLeft: 30, progress: 0, goal: 1, zoneX: 0, zoneZ: 0, zoneRadius: 0, buildingId: -1, eliteId: -1, ...m });

describe("the arrow that shows the way", () => {
  it("stays away until the player is sent somewhere", () => {
    const w = createWorld(3, EVENTS_BY_THEME.cat, "city");
    expect(wayTo(w, 0)).toBeNull();
    w.mission = mission({});
    expect(wayTo(w, 0)).toBeNull(); // beating enemies has no place
  });

  it("leads to the event picked on the map, until the player is there or it is done", () => {
    const w = createWorld(3, EVENTS_BY_THEME.cat, "city");
    const e = w.mapEvents[0]!;
    expect(wayTo(w, e.id)).toMatchObject({ x: e.x, z: e.z, color: WAY.event });
    e.used = true;
    expect(wayTo(w, e.id)).toBeNull();
    e.used = false;
    Object.assign(w.player, { x: e.x, z: e.z });
    expect(wayTo(w, e.id)).toBeNull();
  });

  it("puts a mission against the clock first, then the picked event, then the portal", () => {
    const w = createWorld(3, EVENTS_BY_THEME.cat, "city");
    const e = w.mapEvents[0]!;
    const p = w.player;
    w.portal = { x: p.x + 15, z: p.z, at: 0, pullAt: 99 };
    expect(wayTo(w, 0)?.color).toBe(WAY.portal);
    expect(wayTo(w, e.id)?.color).toBe(WAY.event);
    const b = w.buildings[0]!;
    w.mission = mission({ kind: "glowZone", buildingId: b.id, zoneRadius: 2.5 });
    expect(wayTo(w, e.id)?.color).toBe(WAY.zone);
    Object.assign(p, { x: b.rect.x + b.rect.w / 2 + 1, z: b.rect.z });
    expect(wayTo(w, e.id)).toBeNull(); // stay in the lamps, don't walk off
    const foe = spawnEnemy(w, "basic", p.x + 12, p.z, { elite: true });
    w.mission = mission({ kind: "elite", eliteId: foe.id });
    expect(wayTo(w, e.id)?.color).toBe(WAY.elite);
  });
});
