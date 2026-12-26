import { beforeEach, describe, expect, it } from "vitest";
import { EVENTS_BY_THEME } from "../src/game/content/events";
import { setTheme } from "../src/game/content/theme";
import { STARTER_WEAPONS } from "../src/game/content/weapons";
import { hitEnemy, hurtPlayer } from "../src/game/simulation/combat";
import { spawnEnemy } from "../src/game/simulation/entities";
import { healPlayer, snackChance } from "../src/game/simulation/heal";
import { HEALING, itemRarity, pickWeight, weaponRarity } from "../src/game/content/rarity";
import { ITEM_BY_ID } from "../src/game/content/items";
import { STAT_PICKS, addXp, applyEffects, makeLevelUp, makeStartChoice, openChest, xpToNext } from "../src/game/simulation/progression";
import { maxHpOf, recomputeStats } from "../src/game/simulation/stats";
import { createWorld, step } from "../src/game/simulation/world";
import type { World } from "../src/game/simulation/types";

beforeEach(() => setTheme("cat"));

const world = (...items: string[]): World => {
  const w = createWorld(3, [], "proto");
  w.phase = "playing";
  w.pending = null;
  w.items = items;
  recomputeStats(w);
  w.player.hp = maxHpOf(w.stats) * 0.2;
  return w;
};
/** Runs the game with nobody around. */
const run = (w: World, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) {
    w.enemies = [];
    w.spawnAcc = 0;
    step(w, { moveX: 0, moveZ: 0, dash: false } as never);
  }
};
const share = (w: World) => w.player.hp / maxHpOf(w.stats);

describe("healing", () => {
  it("a level-up does not heal, and nothing heals above the maximum", () => {
    const w = world();
    const was = share(w);
    addXp(w, xpToNext(1));
    expect(w.player.level).toBe(2);
    expect(share(w)).toBe(was);
    healPlayer(w, 9999);
    expect(share(w)).toBe(1);
  });

  it("regeneration is felt, and the regen stat adds to it", () => {
    const a = world();
    const b = world();
    b.levelStats.regen = 1.2;
    recomputeStats(b);
    run(a, 10);
    run(b, 10);
    expect(share(a) - 0.2).toBeCloseTo(0.06, 2);
    expect(share(b) - 0.2).toBeCloseTo(0.18, 2);
  });

  it("the healing weapon heals without damage, waits at full HP, and never opens a run", () => {
    const w = world();
    w.weapons = [{ id: "nurse", level: 1, cooldownT: 0, extraT: 0 }];
    run(w, 0.1);
    expect(share(w)).toBeCloseTo(0.25, 2);
    w.player.hp = maxHpOf(w.stats);
    const last = w.lastCast.nurse;
    run(w, 10);
    expect(w.lastCast.nurse).toBe(last);
    expect(STARTER_WEAPONS.some((x) => x.id === "nurse")).toBe(false);
    for (let i = 0; i < 50; i++) {
      const c = makeStartChoice(w);
      if (c.kind === "levelup") expect(c.options.some((o) => o.id === "nurse")).toBe(false);
    }
  });

  it("an awakened healing weapon doubles below half HP", () => {
    const w = world();
    w.weapons = [{ id: "nurse", level: 8, cooldownT: 0, extraT: 0 }];
    run(w, 0.05);
    expect(share(w)).toBeCloseTo(0.2 + 0.212, 2);
  });

  it("Lick It Better starts 5 seconds after the last hit", () => {
    const w = world("lick_wounds");
    w.player.hp = 50;
    hurtPlayer(w, 5);
    run(w, 4.9);
    const before = w.player.hp;
    expect(before).toBeLessThan(49);
    run(w, 5);
    expect(w.player.hp - before).toBeGreaterThan(12);
  });

  it("the first-aid kit saves you once per cooldown, but not from a deadly hit", () => {
    const w = world("first_aid");
    w.player.hp = 35;
    hurtPlayer(w, 10);
    expect(w.player.hp).toBeCloseTo(65);
    w.player.hp = 20;
    w.player.invulnT = 0;
    hurtPlayer(w, 5);
    expect(w.player.hp).toBe(15);
    const d = world("first_aid");
    hurtPlayer(d, 500);
    expect(d.phase).toBe("gameover");
  });

  it("snacks drop more often when hurt and with feeders", () => {
    const w = world("auto_feeder");
    const low = snackChance(w);
    w.player.hp = maxHpOf(w.stats);
    expect(low).toBeCloseTo(snackChance(w) * 2);
    w.items = [];
    expect(low).toBeCloseTo(snackChance(w) * 4);
  });

  it("hits and kills heal at most twice a second each, and every one of them gets the bonus per heal", () => {
    const w = world();
    Object.assign(w.levelStats, { atkHeal: 1, killHeal: 2, healPlus: 1 });
    recomputeStats(w);
    const crowd = () => {
      const hp = w.player.hp;
      for (let i = 0; i < 10; i++) hitEnemy(w, spawnEnemy(w, "basic", 9, 9), 1e6);
      return w.player.hp - hp;
    };
    expect(crowd()).toBeCloseTo(2 + 3);
    expect(crowd()).toBe(0);
    run(w, 0.55);
    expect(crowd()).toBeCloseTo(5);
  });

  it("Canned Tuna keeps healing above the maximum, up to 30% per can", () => {
    const w = world("chicken_rice");
    healPlayer(w, 9999);
    expect(share(w)).toBeCloseTo(1.3);
    w.items.push("chicken_rice");
    healPlayer(w, 9999);
    expect(share(w)).toBeCloseTo(1.6);
    w.items = [];
    recomputeStats(w);
    expect(share(w)).toBe(1);
  });

  it("nothing that heals is blue, and it comes up less often than other things", () => {
    for (const id of HEALING) {
      if (STAT_PICKS.some((s) => s.stat === id)) continue;
      expect(ITEM_BY_ID[id] ? itemRarity(id) : weaponRarity(id), id).not.toBe("blue");
      expect(pickWeight(id)).toBeLessThan(1);
    }
    const w = world();
    const seen: Record<string, number> = {};
    for (let i = 0; i < 3000; i++) {
      const c = makeLevelUp(w);
      if (c.kind !== "levelup") throw new Error(c.kind);
      for (const o of c.options) {
        if (HEALING.has(o.id)) expect(o.rarity, o.id).not.toBe("blue");
        seen[o.id] = (seen[o.id] ?? 0) + 1;
      }
      w.pending = null;
      openChest(w, "");
      const chest = w.pending as unknown as { items: string[] };
      for (const id of chest.items) seen[id] = (seen[id] ?? 0) + 1;
    }
    expect(seen.regen!).toBeGreaterThan(0);
    expect(seen.regen!).toBeLessThan(seen.str! * 0.4);
    expect(seen.first_aid!).toBeGreaterThan(0);
    expect(seen.first_aid!).toBeLessThan(seen.box_wings! * 0.7);
  });

  it("events can heal a percentage", () => {
    const w = world();
    applyEffects(w, [{ t: "heal", v: 40, pct: true }]);
    expect(share(w)).toBeCloseTo(0.6);
  });

  it("every city run has a healing event", () => {
    const events = EVENTS_BY_THEME.cat;
    expect(events.filter((e) => e.guaranteed)).toHaveLength(3);
    for (let s = 1; s <= 40; s++) {
      const w = createWorld(s, events, "city");
      expect(w.mapEvents.some((e) => e.def.guaranteed), `seed ${s}`).toBe(true);
      expect(new Set(w.mapEvents.map((e) => e.def.id)).size).toBe(w.mapEvents.length);
    }
  });
});
