import { describe, expect, it } from "vitest";
import { ITEMS, MAX_ITEMS } from "../src/game/content/items";
import { hitEnemy } from "../src/game/simulation/combat";
import { spawnEnemy } from "../src/game/simulation/entities";
import { addItem, openChest, resolveChoice } from "../src/game/simulation/progression";
import { recomputeStats } from "../src/game/simulation/stats";
import { createWorld, step } from "../src/game/simulation/world";
import { WEAPONS } from "../src/game/content/weapons";
import { DEFAULT_TRAINING, startTraining } from "../src/game/simulation/training";

const world = (...items: string[]) => {
  const w = createWorld(3, [], "proto");
  w.phase = "playing";
  w.pending = null;
  w.items = items;
  recomputeStats(w);
  return w;
};

/** What one plain hit does to a sturdy enemy. */
const hit = (...items: string[]) => {
  const w = world(...items);
  spawnEnemy(w, "basic", w.player.x + 3, w.player.z);
  const e = w.enemies.at(-1)!;
  e.hp = e.maxHp = 1e6;
  hitEnemy(w, e, 10);
  return e;
};

describe("items stack in a run", () => {
  it("the same item can be taken again and its stats add up", () => {
    const w = world();
    const str = w.stats.str;
    addItem(w, "teh_tarik");
    const one = w.stats.str - str;
    addItem(w, "teh_tarik");
    addItem(w, "teh_tarik");
    expect(w.items).toHaveLength(3);
    expect(w.stats.str - str).toBe(one * 3);
  });

  it("chests can offer an item already held, and a full bag still asks what to drop", () => {
    const w = world(...Array<string>(MAX_ITEMS).fill("teh_tarik"));
    let again = false;
    for (let i = 0; i < 200 && !again; i++) {
      openChest(w, "");
      const c = w.pending;
      again = c?.kind === "chest" && c.items.includes("teh_tarik");
      if (c?.kind === "chest") expect(new Set(c.items).size).toBe(3);
      resolveChoice(w, -1);
    }
    expect(again).toBe(true);
    addItem(w, "milo_ice");
    expect(w.pending?.kind).toBe("swap");
    resolveChoice(w, 4);
    expect(w.items.filter((x) => x === "teh_tarik")).toHaveLength(MAX_ITEMS - 1);
    expect(w.items).toContain("milo_ice");
  });

  it("special effects grow with every copy, and slowing never reaches a full stop", () => {
    expect(hit("sambal_jar", "sambal_jar").burnDps).toBeCloseTo(hit("sambal_jar").burnDps * 2);
    expect(hit().slowAmt).toBe(0);
    expect(hit("aircond").slowAmt).toBeCloseTo(0.35);
    expect(hit("aircond", "aircond").slowAmt).toBeCloseTo(0.5775);
    expect(hit(...Array<string>(10).fill("aircond")).slowAmt).toBe(0.85);
  });

  it.each(ITEMS.map((i) => i.id))("ten of %s keeps the game sane", (id) => {
    const w = createWorld(1, [], "proto");
    const weapons = WEAPONS.slice(0, 5).map((x) => ({ id: x.id, level: 8 }));
    startTraining(w, { weapons, items: Array<string>(MAX_ITEMS).fill(id), red: null }, { ...DEFAULT_TRAINING, foe: "crowd" });
    for (let i = 0; i < 240; i++) step(w, { moveX: 1, moveZ: 0.3, dash: i % 60 === 0, jump: i % 40 === 0 } as never);
    expect(w.phase).toBe("playing");
    for (const v of [w.player.x, w.player.y, w.player.z, w.player.hp, ...Object.values(w.stats)]) expect(Number.isFinite(v)).toBe(true);
    expect(w.shots.length).toBeLessThan(1500);
  });
});
