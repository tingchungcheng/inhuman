import { beforeEach, describe, expect, it } from "vitest";
import { ITEMS, MAX_ITEMS } from "../src/game/content/items";
import { setTheme } from "../src/game/content/theme";
import type { ItemFlag, StatKey } from "../src/game/content/types";
import { WEAPONS } from "../src/game/content/weapons";
import { hitEnemy, hurtPlayer } from "../src/game/simulation/combat";
import { spawnEnemy } from "../src/game/simulation/entities";
import { slipTime, weaponHaste } from "../src/game/simulation/gear";
import { STAT_PICKS, makeLevelUp, openChest, resolveChoice } from "../src/game/simulation/progression";
import { damageTaken, maxHpOf, recomputeStats } from "../src/game/simulation/stats";
import type { InputState, World } from "../src/game/simulation/types";
import { effectiveParams } from "../src/game/simulation/weapons";
import { createWorld, step } from "../src/game/simulation/world";
import { statNow } from "../src/i18n/content";

beforeEach(() => setTheme("cat"));
const still: InputState = { moveX: 0, moveZ: 0, dash: false };

const world = (...items: string[]): World => {
  const w = createWorld(3, [], "proto");
  w.phase = "playing";
  w.pending = null;
  w.items = items;
  recomputeStats(w);
  return w;
};
const run = (w: World, seconds: number, input: InputState = still, alone = true) => {
  for (let i = 0; i < seconds * 60; i++) {
    if (alone) w.enemies = [];
    w.spawnAcc = 0;
    step(w, input);
  }
};
const foe = (w: World, dx: number, id = "aunty") => {
  const e = spawnEnemy(w, id, w.player.x + dx, w.player.z);
  e.hp = e.maxHp = 1e6;
  e.speed = 0;
  return e;
};

describe("items change how you play, growth comes from level-ups", () => {
  it("no item gives growth, and every item does something", () => {
    const growth = new Set<StatKey>(STAT_PICKS.map((s) => s.stat));
    for (const it of ITEMS) {
      expect((it.flags?.length ?? 0) + Object.keys(it.gear ?? {}).length, it.id).toBeGreaterThan(0);
      for (const k of Object.keys(it.gear ?? {}) as StatKey[]) expect(growth.has(k), `${it.id}: ${k}`).toBe(false);
    }
  });

  it("every level-up offers growth, however many weapons there are to level", () => {
    const w = world();
    w.weapons = WEAPONS.slice(0, 4).map((x) => ({ id: x.id, level: 1, cooldownT: 0, extraT: 0 }));
    for (let i = 0; i < 200; i++) {
      const c = makeLevelUp(w);
      expect(c.kind === "levelup" && c.options.length === 3 && c.options.some((o) => o.kind === "stat")).toBe(true);
    }
  });

  it("a full bag turns one chest card into growth", () => {
    const w = world(...Array<string>(MAX_ITEMS).fill("spring_paws"));
    openChest(w, "");
    const c = w.pending;
    if (c?.kind !== "chest" || !c.stat) throw new Error("no growth card");
    expect(c.items).toHaveLength(2);
    resolveChoice(w, 2);
    expect(w.levelStats[c.stat.id as StatKey]).toBe(c.stat.v);
    expect(w.items).toHaveLength(MAX_ITEMS);
    w.items.pop();
    openChest(w, "");
    expect(w.pending).toMatchObject({ kind: "chest" });
    expect(w.pending).not.toHaveProperty("stat");
  });

  it("the Lucky Cat adds a card, up to five", () => {
    for (const [n, cards] of [[1, 4], [2, 5], [6, 5]] as const) {
      const w = world(...Array<string>(n).fill("ang_pao"));
      const c = makeLevelUp(w);
      expect(c.kind === "levelup" && c.options.length).toBe(cards);
      openChest(w, "");
      expect(w.pending?.kind === "chest" && w.pending.items.length).toBe(cards);
    }
  });
});

describe("growth has no limit", () => {
  it.each(STAT_PICKS.map((s) => s.stat))("300 picks of %s still count, and the game stays sane", (stat) => {
    const pick = STAT_PICKS.find((s) => s.stat === stat)!;
    const w = world();
    let last = JSON.stringify(statNow(stat, w.stats));
    for (let n = 50; n <= 300; n += 50) {
      w.levelStats[stat] = pick.v * n;
      recomputeStats(w);
      const now = JSON.stringify(statNow(stat, w.stats));
      if (stat !== "def") expect(now).not.toBe(last);
      last = now;
    }
    expect(damageTaken(w.stats)).toBeGreaterThan(0);
    w.weapons = WEAPONS.slice(0, 5).map((x) => ({ id: x.id, level: 8, cooldownT: 0, extraT: 0 }));
    for (const x of w.weapons) expect(effectiveParams(w, x, WEAPONS.find((d) => d.id === x.id)!).cooldown).toBeGreaterThanOrEqual(0.1);
    for (let i = 0; i < 20; i++) foe(w, 4 + i * 0.3);
    run(w, 3, { ...still, moveX: 1, dash: true }, false);
    for (const v of [w.player.x, w.player.z, w.player.hp]) expect(Number.isFinite(v)).toBe(true);
    expect(w.shots.length).toBeLessThan(1500);
  });
});

describe("item effects", () => {
  it("shield blocks one hit, ignores scratches, and grows back", () => {
    const w = world("nasi_lemak");
    const hp = w.player.hp;
    expect(hurtPlayer(w, 1)).toBe(true);
    w.player.invulnT = 0;
    const low = w.player.hp;
    expect(low).toBe(hp - 1);
    expect(hurtPlayer(w, 30)).toBe(false);
    w.player.invulnT = 0;
    expect(hurtPlayer(w, 10)).toBe(true);
    run(w, 20.1);
    expect(hurtPlayer(w, 30)).toBe(false);
  });

  it("zoomies start after 60 kills and end", () => {
    const w = world("milo_ice");
    for (let i = 0; i < 59; i++) hitEnemy(w, spawnEnemy(w, "basic", 9, 9), 1e6);
    expect(weaponHaste(w)).toBe(1);
    hitEnemy(w, spawnEnemy(w, "basic", 9, 9), 1e6);
    expect(weaponHaste(w)).toBe(1.5);
    run(w, 6.1);
    expect(weaponHaste(w)).toBe(1);
  });

  it("standing still speeds up weapons and heals; moving stops both", () => {
    const w = world("milo_hot", "sun_nap");
    w.player.hp = 20;
    run(w, 3);
    expect(weaponHaste(w)).toBeCloseTo(1.4);
    expect(w.player.hp).toBeGreaterThan(26);
    const hp = w.player.hp;
    run(w, 1, { ...still, moveX: 0.5 });
    expect(weaponHaste(w)).toBe(1);
    expect(w.player.hp - hp).toBeLessThan(1);
  });

  it("landing on a mob stomps it instead of hurting, and bounces", () => {
    const fall = (...items: string[]) => {
      const w = world(...items);
      const e = foe(w, 0);
      const hp = w.player.hp;
      Object.assign(w.player, { y: 2.5, py: 2.5, grounded: false });
      let up = false;
      for (let i = 0; i < 40 && !up; i++) (step(w, still), (up = w.player.vy > 3));
      return { hurt: w.player.hp < hp, stomped: e.hp < e.maxHp, up };
    };
    expect(fall("roti_canai")).toEqual({ hurt: false, stomped: true, up: true });
    expect(fall()).toEqual({ hurt: true, stomped: false, up: false });
  });

  it("dashing rams each mob once, and leaves you untouchable for a moment", () => {
    const w = world("teh_tarik", "sister_key");
    const e = foe(w, 1.6);
    step(w, { moveX: 1, moveZ: 0, dash: true });
    while (w.player.dashT > 0) step(w, { ...still, moveX: 1 });
    const lost = e.maxHp - e.hp;
    expect(lost).toBeGreaterThan(20);
    expect(lost).toBeLessThan(40);
    expect(hurtPlayer(w, 10)).toBe(false);
    run(w, 0.65);
    expect(hurtPlayer(w, 10)).toBe(true);
  });

  it("charm stops five mobs for two seconds, never the boss", () => {
    const w = world("ai_filter");
    const mobs = Array.from({ length: 7 }, (_, i) => foe(w, 2 + i * 0.4));
    const boss = foe(w, 1.8, "b_cucumber");
    w.gear.charmT = 0;
    step(w, still);
    expect(mobs.filter((e) => e.slowAmt === 1)).toHaveLength(5);
    expect(boss.slowAmt).toBe(0);
  });

  it("25 gems release a shockwave, and the count starts over", () => {
    const w = world("shopee_magnet");
    const gem = (x: number) => w.gems.push({ id: w.nextId++, x, y: 0, z: w.player.z, value: 0, magnetized: false, dead: false });
    for (let i = 0; i < 25; i++) gem(w.player.x);
    step(w, still);
    expect(w.shots.some((s) => s.weaponId === "gemNova")).toBe(true);
    gem(w.player.x + 20);
    expect(w.gems).toHaveLength(1);
  });

  it("the birds gather all XP on the screen, just outside reach, and no sooner than every 8 s", () => {
    for (const copies of [1, 10]) {
      const w = world(...Array<string>(copies).fill("tuition_book"));
      for (let i = 0; i < 60; i++) w.gems.push({ id: w.nextId++, x: -30 + i, y: 0, z: 25, value: 1, magnetized: false, dead: false });
      const xp = w.player.xp;
      w.gear.pullT = 0;
      run(w, 2);
      const { x, z } = w.player;
      expect(w.gems.length).toBe(60);
      for (const g of w.gems) {
        expect(g.magnetized).toBe(false);
        expect(Math.hypot(g.x - x, g.z - z)).toBeLessThan(4.5);
        expect(Math.hypot(g.x - x, g.z - z)).toBeGreaterThan(3);
      }
      expect(w.player.xp).toBe(xp);
      expect(w.gear.pullT).toBeGreaterThan(copies === 1 ? 12.5 : 5.5);
    }
  });

  it("stacked safety and stacked projectiles have brakes", () => {
    const safe = (n: number) => slipTime(n);
    expect([safe(0), safe(1), safe(10)].map((v) => Math.round(v * 10) / 10)).toEqual([0, 0.4, 1.3]);
    const dmg = (n: number) => {
      const w = world(...Array<string>(n).fill("double_sugar"));
      return effectiveParams(w, { id: "chalk", level: 1, cooldownT: 0, extraT: 0 }, WEAPONS.find((d) => d.id === "chalk")!);
    };
    expect(dmg(1).damage).toBe(dmg(0).damage);
    expect(dmg(10).damage).toBeCloseTo(dmg(1).damage * 0.97 ** 9);
    expect(dmg(10).damage * dmg(10).count).toBeGreaterThan(dmg(3).damage * dmg(3).count);
  });

  it("Liquid Cat shrinks the body, never to nothing, and only while held", () => {
    expect(world("liquid_cat").player.radius).toBeCloseTo(0.32);
    const w = world(...Array<string>(10).fill("liquid_cat"));
    expect(w.player.radius).toBeCloseTo(0.16);
    w.items = [];
    recomputeStats(w);
    expect(w.player.radius).toBeCloseTo(0.4);
  });

  it("puddles hurt the mob and the cat that made them", () => {
    const w = world("food_poison");
    run(w, 0.3, { ...still, moveX: 1 });
    const z = w.zones[0]!;
    const e = spawnEnemy(w, "aunty", z.x, z.z);
    e.speed = 0;
    w.player.invulnT = 5;
    for (let i = 0; i < 40; i++) step(w, still);
    expect(e.hp).toBeLessThan(e.maxHp);
    w.enemies = [];
    w.player.invulnT = 0;
    const hp = w.player.hp;
    Object.assign(w.player, { x: z.x, z: z.z });
    step(w, still);
    expect(w.player.hp).toBeLessThan(hp);
  });

  it("one more projectile reaches weapons that throw and shoot beams too", () => {
    for (const id of ["durian", "tehtarik", "chalk"]) {
      const shots = (...items: string[]) => {
        const w = world(...items);
        w.weapons = [{ id, level: 1, cooldownT: 0, extraT: 0 }];
        foe(w, 4);
        step(w, still);
        return w.shots.length + w.effects.filter((f) => f.kind === "beam").length;
      };
      expect(shots("double_sugar"), id).toBe(shots() + 1);
    }
  });

  it("every flag is used by exactly one item", () => {
    const flags = ITEMS.flatMap((i) => i.flags ?? []) as ItemFlag[];
    expect(new Set(flags).size).toBe(flags.length);
  });

  it("max HP starts at 100", () => expect(maxHpOf(world().stats)).toBe(100));
});
