import { describe, expect, it, vi } from "vitest";
import { EVENTS_BY_THEME, EVENT_ERRORS_BY_THEME } from "../src/game/content/events";
import { PROMO, applyRun, buy, claim, loadMeta, waitingCats, waitingStages, isUnlocked, lockOf, MAX_LEVEL, newMeta, runPerks, stageOf, xpToNextLevel } from "../src/game/meta";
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

  it("affection stage rewards wait until the player claims them, once", () => {
    const a = applyRun(newMeta(), run(0, { affection: { banana: 9 } }));
    expect(stageOf(a.meta.affection.banana)).toBe(2);
    expect(a.result.stageRewards.map((r) => r.stage)).toEqual([1, 2]);
    expect(a.meta.coins).toBe(a.result.coinsFromRun);
    expect(isUnlocked(a.meta, "hat:banana")).toBe(false);
    expect(waitingCats(a.meta)).toEqual(["banana"]);
    const c1 = claim(a.meta, "banana", 1)!;
    expect(c1.coins).toBe(a.meta.coins + 100);
    expect(claim(c1, "banana", 1)).toBeNull();
    expect(claim(c1, "banana", 3)).toBeNull();
    const c2 = claim(c1, "banana", 2)!;
    expect(isUnlocked(c2, "hat:banana")).toBe(true);
    expect(waitingCats(c2)).toEqual([]);
    // losing affection then regaining it does not pay again
    const b = applyRun(c2, run(0, { affection: { banana: -9 } }));
    expect(b.meta.affection.banana).toBe(0);
    expect(isUnlocked(b.meta, "hat:banana")).toBe(true);
    const c = applyRun(b.meta, run(0, { affection: { banana: 9 } }));
    expect(c.result.stageRewards).toEqual([]);
    expect(waitingCats(c.meta)).toEqual([]);
  });

  it("a stage lost before claiming can still be claimed", () => {
    const up = applyRun(newMeta(), run(0, { affection: { happy: 4 } })).meta;
    const down = applyRun(up, run(0, { affection: { happy: -4 } })).meta;
    expect(waitingStages(down, "happy")).toEqual([1]);
  });

  it("stage 5 pays its coins on claiming", () => {
    const { meta } = applyRun(newMeta(), run(0, { affection: { happy: 40 } }));
    expect(claim(meta, "happy", 5)!.coins).toBe(meta.coins + 500);
  });

  it("old saves count their rewards as received; new ones keep what is waiting", () => {
    const store = (m: object) => vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(m) });
    const { claimed: _, ...old } = { ...newMeta(), affection: { ...newMeta().affection, sigma: 15 }, bestStage: { ...newMeta().bestStage, sigma: 3 } };
    store(old);
    expect(loadMeta().claimed.sigma).toEqual([1, 2, 3]);
    expect(waitingCats(loadMeta())).toEqual([]);
    store({ ...old, claimed: { ...newMeta().claimed, sigma: [1] } });
    expect(waitingStages(loadMeta(), "sigma")).toEqual([2, 3]);
    vi.unstubAllGlobals();
  });

  it("stage 3 gives a run perk once claimed", () => {
    const { meta } = applyRun(newMeta(), run(0, { affection: { sigma: 15 } }));
    expect(runPerks(meta).str).toBeUndefined();
    expect(runPerks(claim(meta, "sigma", 3)!).str).toBe(2);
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
      expect(e.quiz, e.id).toBeDefined();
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

  it("pays a run in parts without paying anything twice", () => {
    const parts = [run(203, { affection: { banana: 4 }, eventCoins: 10 }), run(417, { time: 700, affection: { banana: 9 }, eventCoins: 25 }), run(650, { time: 1100, victory: true, affection: { banana: 9 }, eventCoins: 25 })];
    const whole = applyRun(newMeta(), parts[2]!);
    let meta = newMeta();
    let banked: Parameters<typeof applyRun>[2] = null;
    parts.forEach((sum, i) => {
      const r = applyRun(meta, sum, banked, i === 2);
      meta = r.meta;
      banked = { sum, result: r.result };
    });
    expect(meta).toEqual(whole.meta);
    expect(banked!.result).toEqual(whole.result);
  });
});

describe("selling out to the big boss", () => {
  const fond = () => applyRun(newMeta(), run(0, { affection: { banana: 9 } })).meta;

  it("pays the coins, but a cat that trusted the player likes them less", () => {
    const m = fond();
    const { meta, result } = applyRun(m, run(50, { eventCoins: 500, soldOut: { promo: false } }), null, true, () => 0);
    expect(result.soldOut).toEqual({ cat: "banana" });
    expect(meta.affection.banana).toBe(4);
    expect(result.coinsFromEvents).toBe(500);
    expect(result.unlocked.filter((id) => PROMO.includes(id))).toEqual([]);
  });

  it("the lost affection can come back, its claimed reward cannot be claimed again", () => {
    const got = claim(claim(fond(), "banana", 1)!, "banana", 2)!;
    const low = applyRun(got, run(0, { soldOut: { promo: false } }), null, true, () => 0).meta;
    expect(stageOf(low.affection.banana)).toBeLessThan(2);
    expect(isUnlocked(low, "hat:banana")).toBe(true);
    const up = applyRun(low, run(0, { affection: { banana: 9 } }));
    expect(up.result.stageRewards).toEqual([]);
    expect(waitingCats(up.meta)).toEqual([]);
    expect(claim(up.meta, "banana", 2)).toBeNull();
  });

  it("each promotion gives a missing piece of the supervisor outfit, then coins", () => {
    let m = newMeta();
    for (const id of PROMO) {
      expect(isUnlocked(m, id)).toBe(false);
      expect(buy(m, id)).toBeNull();
    }
    for (let i = 0; i < PROMO.length; i++) m = applyRun(m, run(0, { soldOut: { promo: true } })).meta;
    expect(PROMO.every((id) => isUnlocked(m, id))).toBe(true);
    const again = applyRun(m, run(0, { soldOut: { promo: true } })).result;
    expect(again.unlocked).toEqual([]);
    expect(again.coinsFromEvents).toBeGreaterThan(0);
  });
});
