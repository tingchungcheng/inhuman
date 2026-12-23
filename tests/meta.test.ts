import { describe, expect, it } from "vitest";
import { EVENTS_BY_THEME, EVENT_ERRORS_BY_THEME } from "../src/game/content/events";
import { applyRun, buy, isUnlocked, lockOf, MAX_LEVEL, newMeta, runPerks, stageOf, xpToNextLevel } from "../src/game/meta";
import { createWorld } from "../src/game/simulation/world";
import { applyEffects, makeLevelUp } from "../src/game/simulation/progression";
import { MAIN_WEAPONS } from "../src/game/content/weapons";
import { EXTRAS, EYES, HATS, OUTFITS } from "../src/game/render/avatar";

const run = (kills: number, extra: Partial<Parameters<typeof applyRun>[1]> = {}) => ({ kills, time: 300, victory: false, eventCoins: 0, affection: {}, ...extra });

describe("meta progression", () => {
  it("kills become XP and levels pay coins", () => {
    const { meta, result } = applyRun(newMeta(), run(200));
    expect(result.xpGained).toBe(200);
    expect(meta.level).toBeGreaterThan(1);
    expect(result.levelUps.length).toBe(meta.level - 1);
    const levelCoins = result.levelUps.reduce((a, l) => a + l.coins, 0);
    expect(meta.coins).toBe(result.coinsFromRun + levelCoins);
  });

  it("caps the level at 99", () => {
    const { meta } = applyRun(newMeta(), run(10_000_000));
    expect(meta.level).toBe(MAX_LEVEL);
    expect(meta.xp).toBe(0);
    expect(xpToNextLevel(1)).toBeGreaterThan(0);
  });

  it("affection stages pay rewards once and unlock decorations", () => {
    const a = applyRun(newMeta(), run(0, { affection: { banana: 9 } }));
    expect(stageOf(a.meta.affection.banana)).toBe(2);
    expect(a.result.stageRewards.map((r) => r.stage)).toEqual([1, 2]);
    expect(a.result.unlocked).toContain("hat:banana");
    expect(isUnlocked(a.meta, "hat:banana")).toBe(true);
    // losing affection then regaining it does not pay again
    const b = applyRun(a.meta, run(0, { affection: { banana: -9 } }));
    expect(b.meta.affection.banana).toBe(0);
    expect(isUnlocked(b.meta, "hat:banana")).toBe(true);
    const c = applyRun(b.meta, run(0, { affection: { banana: 9 } }));
    expect(c.result.stageRewards).toEqual([]);
  });

  it("stage 3 gives a run perk", () => {
    const { meta } = applyRun(newMeta(), run(0, { affection: { sigma: 15 } }));
    expect(runPerks(meta).str).toBe(2);
  });

  it("coins buy shop decorations", () => {
    const m = { ...newMeta(), coins: 500 };
    expect(isUnlocked(m, "hat:halo")).toBe(false);
    const after = buy(m, "hat:halo")!;
    expect(after.coins).toBe(380);
    expect(isUnlocked(after, "hat:halo")).toBe(true);
    expect(buy(newMeta(), "hat:halo")).toBeNull();
  });

  it("every locked decoration exists in the creator lists", () => {
    const ids = new Set([...HATS.map((c) => `hat:${c.id}`), ...EYES.map((c) => `eyes:${c.id}`), ...OUTFITS.map((c) => `outfit:${c.id}`), ...EXTRAS.map((c) => `extra:${c.id}`)]);
    for (const id of ids) lockOf(id);
    for (const id of ["hat:banana", "eyes:anime", "hat:godcrown", "outfit:jacket", "extra:paw", "hat:halo"]) expect(ids.has(id), id).toBe(true);
  });
});

describe("story scenes", () => {
  it("cat events with 立绘 parse into scenes with English", () => {
    expect(EVENT_ERRORS_BY_THEME.cat).toEqual([]);
    const scenes = EVENTS_BY_THEME.cat.filter((e) => e.scene);
    expect(scenes.length).toBeGreaterThanOrEqual(8);
    for (const e of scenes) {
      expect(e.scene!.lines.length, e.id).toBeGreaterThan(0);
      for (const l of e.scene!.lines) expect(l.textEn, `${e.id}: ${l.text}`).toBeTruthy();
      expect(e.options.some((o) => o.effects.some((f) => f.t === "affection")), e.id).toBe(true);
    }
  });

  it("affection and coin effects collect in the run rewards", () => {
    const w = createWorld(1, EVENTS_BY_THEME.cat, "city");
    applyEffects(w, [{ t: "affection", cat: "happy", v: 3 }, { t: "coins", v: 40 }, { t: "reply", speaker: "happy", text: "hi" }]);
    expect(w.rewards).toEqual({ coins: 40, affection: { happy: 3 } });
  });
});

describe("main-cat weapons", () => {
  it("only one main-cat weapon per run", () => {
    const w = createWorld(7, EVENTS_BY_THEME.cat, "city");
    w.weapons = [{ id: "boleh", level: 1, cooldownT: 0, extraT: 0 }];
    for (let i = 0; i < 200; i++) {
      const c = makeLevelUp(w);
      if (c.kind !== "levelup") continue;
      for (const o of c.options) if (o.kind === "newWeapon") expect(MAIN_WEAPONS.includes(o.id), o.id).toBe(false);
    }
  });
});
