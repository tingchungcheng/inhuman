import { describe, expect, it, vi } from "vitest";
import { EVENTS_BY_THEME } from "../src/game/content/events";
import { TALENT, TALENTS, TALENT_BY_ID, TREE_LEVEL, talentsOf, type Talents } from "../src/game/content/talents";
import { CAT_IDS, applyRun, buyTalent, loadMeta, newMeta, resetTalents, talentCoins, talentState, type Meta } from "../src/game/meta";
import { packUp, startStage, unpack } from "../src/game/simulation/campaign";
import { hurtPlayer, killEnemy } from "../src/game/simulation/combat";
import { spawnEnemy } from "../src/game/simulation/entities";
import { bagSize, rarityShares, redCooldown, weaponSlots } from "../src/game/simulation/limits";
import { makeLevelUp, openChest, rerollCards, resolveChoice } from "../src/game/simulation/progression";
import { itemRarity } from "../src/game/content/rarity";
import { maxDashes, maxHpOf } from "../src/game/simulation/stats";
import { applyTalents, snackBeforeBoss } from "../src/game/simulation/talents";
import { readdirSync } from "node:fs";
import { talentText } from "../src/ui/TalentScreen";

const rich = (over: Partial<Meta> = {}): Meta => ({ ...newMeta(), level: TREE_LEVEL, coins: 100_000, bestStage: { happy: 5, banana: 5, handshake: 5, sigma: 5 }, ...over });
/** 1-1 with these talents, first weapon taken and every window closed. */
const run = (talents: Talents, seed = 3) => {
  const w = startStage(seed, EVENTS_BY_THEME.cat, { stage: 1, level: 1 });
  applyTalents(w, talents);
  return w;
};
const started = (talents: Talents, seed = 3) => {
  const w = run(talents, seed);
  while (w.pending) resolveChoice(w, 0);
  return w;
};

describe("the tree", () => {
  it("has one tree of the same shape per cat, with pictures and texts", () => {
    const icons = readdirSync("src/assets/icons").map((f) => f.split(".")[0]);
    for (const c of CAT_IDS) expect(talentsOf(c).map((t) => `${t.row}${t.side}`).sort()).toEqual(["0middle", "1left", "1right", "2left", "2right", "3middle"]);
    for (const t of TALENTS) {
      expect(icons, t.id).toContain(t.icon);
      expect(t.costs.length > 1, t.id).toBe(t.kind === "number");
      expect(!!t.stat !== !!t.text, t.id).toBe(true);
      for (const n of t.needs) expect(TALENT_BY_ID[n].cat, t.id).toBe(t.cat);
      expect(talentText(t, 1), t.id).toBeTruthy();
    }
  });

  it("is bought from the bottom up, and coins are spent once", () => {
    const m = rich();
    expect(talentState(m, "fur")).toEqual({ kind: "needs", ids: ["belly"] });
    expect(buyTalent(m, "fur")).toBeNull();
    const a = buyTalent(buyTalent(m, "belly")!, "belly")!;
    expect(a.talents).toEqual({ belly: 2 });
    expect(m.coins - a.coins).toBe(TALENT_BY_ID.belly.costs[0]! + TALENT_BY_ID.belly.costs[1]!);
    expect(buyTalent(a, "fur")).not.toBeNull();
    expect(buyTalent({ ...a, coins: 1 }, "fur")).toBeNull();
  });

  it("the capstone needs one of its two talents and a cat that trusts the player", () => {
    const m = rich({ talents: { belly: 1, guard: 1, snack: 1 } });
    expect(talentState(m, "life").kind).toBe("price");
    expect(talentState({ ...m, bestStage: { ...m.bestStage, happy: 1 } }, "life")).toEqual({ kind: "bond", stage: 2 });
  });

  it("can be filled completely, and a reset gives every coin back", () => {
    let m = rich();
    for (const t of [...TALENTS].sort((a, b) => a.row - b.row)) for (const _ of t.costs) m = buyTalent(m, t.id)!;
    for (const t of TALENTS) expect(talentState(m, t.id).kind).toBe("max");
    expect(talentCoins(m)).toBe(100_000 - m.coins);
    expect(resetTalents(m)).toEqual(rich());
  });

  it("saves from before the tree load, and broken ranks are cut", () => {
    const { talents: _, ...old } = newMeta();
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(old) });
    expect(loadMeta().talents).toEqual({});
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ ...old, level: TREE_LEVEL, talents: { belly: 99, gone: 2, fur: "x" } }) });
    expect(loadMeta().talents).toEqual({ belly: 5 });
    vi.unstubAllGlobals();
  });

  it("opens at its level; talents learnt earlier are paid back once", () => {
    expect(buyTalent(rich({ level: TREE_LEVEL - 1 }), "belly")).toBeNull();
    expect(buyTalent(rich(), "belly")).not.toBeNull();
    const early = { ...rich({ level: 7 }), coins: 5, talents: { belly: 2 } };
    let save = JSON.stringify(early);
    vi.stubGlobal("localStorage", { getItem: () => save });
    const back = loadMeta();
    expect([back.coins, back.talents]).toEqual([5 + talentCoins(early), {}]);
    save = JSON.stringify(back);
    expect(loadMeta()).toEqual(back);
    vi.unstubAllGlobals();
  });
});

describe("talents in a run", () => {
  it("no talents change nothing", () => {
    const [a, b] = [run({}), startStage(3, EVENTS_BY_THEME.cat, { stage: 1, level: 1 })];
    expect(a.stats).toEqual(b.stats);
    expect(a.queue).toEqual(b.queue);
    expect([a.rerolls, a.gear.guard, a.red]).toEqual([0, 0, null]);
  });

  it("numbers are in the stats the run starts with", () => {
    const [a, b] = [run({}), run({ belly: 2, claws: 3, dash: 1 })];
    expect(maxHpOf(b.stats) - maxHpOf(a.stats)).toBe(30);
    expect(b.player.hp).toBe(maxHpOf(b.stats));
    expect(b.stats.str - a.stats.str).toBe(3);
    expect(maxDashes(b.stats)).toBe(maxDashes(a.stats) + 1);
  });

  it("Canned Protection blocks three hits, again on the next level", () => {
    const w = started({ guard: 1 });
    const hit = () => { w.player.invulnT = 0; hurtPlayer(w, 10); };
    const full = w.player.hp;
    for (let i = 0; i < TALENT.guard; i++) hit();
    expect(w.player.hp).toBe(full);
    hit();
    expect(w.player.hp).toBeLessThan(full);
    expect(unpack(packUp(w, 5), EVENTS_BY_THEME.cat).gear.guard).toBe(TALENT.guard);
  });

  it("One More Dance saves once per run, portals included", () => {
    const die = (x: ReturnType<typeof started>) => { x.phase = "playing"; x.player.invulnT = 0; hurtPlayer(x, 9999); };
    const w = started({ life: 1 });
    die(w);
    expect(w.phase).toBe("playing");
    expect(w.player.hp).toBeCloseTo(maxHpOf(w.stats) * TALENT.life);
    const next = unpack(packUp(w, 5), EVENTS_BY_THEME.cat);
    die(next);
    expect(next.phase).toBe("gameover");
  });

  it("a boss arriving heals, and the portal heals more", () => {
    const w = started({ snack: 1, rest: 2 });
    w.player.hp = 10;
    snackBeforeBoss(w);
    expect(w.player.hp).toBeCloseTo(10 + maxHpOf(w.stats) * TALENT.snack);
    w.player.hp = 1;
    expect(unpack(packUp(w, 5), EVENTS_BY_THEME.cat).player.hp).toBeCloseTo(1 + maxHpOf(w.stats) * 0.7);
  });

  it("first weapon, weapon slot and double upgrades", () => {
    const w = started({ head: 1, slot: 1 });
    expect(w.weapons[0]!.level).toBe(TALENT.head);
    expect(weaponSlots(w)).toBe(4);
    expect(weaponSlots({ stage: { stage: 4, level: 3 }, training: null, talents: { slot: 1 } })).toBe(5);
    const l = started({ leap: 1 });
    let two = 0;
    for (let i = 0; i < 400; i++) {
      l.weapons[0]!.level = 1;
      l.pending = { kind: "levelup", title: "", options: [{ kind: "upgradeWeapon", id: l.weapons[0]!.id, title: "", desc: "" }] };
      resolveChoice(l, 0);
      if (l.weapons[0]!.level === 3) two++;
    }
    expect(two / 400).toBeGreaterThan(0.17);
    expect(two / 400).toBeLessThan(0.33);
  });

  it("cards can be dealt again twice per level", () => {
    const w = started({ reroll: 1 });
    w.pending = makeLevelUp(w);
    const first = w.pending;
    expect(rerollCards(w)).toBe(true);
    expect(w.pending).not.toBe(first);
    expect(rerollCards(w)).toBe(true);
    expect(rerollCards(w)).toBe(false);
    expect(unpack(packUp(w, 5), EVENTS_BY_THEME.cat).rerolls).toBe(TALENT.reroll);
  });

  it("the welcome gift is a purple item, chests offer one more", () => {
    const w = run({ gift: 1, chest: 1 });
    resolveChoice(w, 0);
    expect(w.pending?.kind).toBe("chest");
    if (w.pending?.kind === "chest") expect(w.pending.items.map(itemRarity)).toEqual(Array(4).fill("purple"));
    resolveChoice(w, 0);
    expect(w.items).toHaveLength(1);
    expect(bagSize(w)).toBeGreaterThan(1);
    openChest(w, "x");
    if (w.pending?.kind === "chest") expect(w.pending.items).toHaveLength(4);
  });

  it("purple comes up more often, the shares still add up", () => {
    const at = { stage: { stage: 1, level: 1 }, training: null } as const;
    const [a, b] = [rarityShares(at), rarityShares({ ...at, talents: { shine: 3 } })];
    expect(b.purple - a.purple).toBeCloseTo(0.15);
    expect(b.blue + b.purple + b.gold + b.red).toBeCloseTo(1);
  });

  it("an Ult from the start, recharging faster and at once after an elite", () => {
    const w = started({ ult: 1, recharge: 2, refresh: 1 });
    const { id } = w.red!;
    expect(redCooldown(w, id)).toBeCloseTo(redCooldown(started({}), id) * 0.84);
    w.red!.cd = 20;
    const mob = spawnEnemy(w, "basic", 5, 5);
    killEnemy(w, mob);
    expect(w.red!.cd).toBe(20);
    const elite = spawnEnemy(w, "basic", 5, 5);
    elite.elite = true;
    killEnemy(w, elite);
    expect(w.red!.cd).toBe(0);
  });

  it("more coins for kills and time, paid once also in parts", () => {
    const sum = (kills: number, time: number) => ({ kills, time, victory: false, eventCoins: 0, affection: {}, thrift: 5 });
    const plain = applyRun(newMeta(), { ...sum(403, 610), thrift: 0 }).result.coinsFromRun;
    const whole = applyRun(newMeta(), sum(403, 610));
    expect(whole.result.coinsFromRun).toBe(Math.floor(plain * 1.5));
    const a = applyRun(newMeta(), sum(177, 305), null, false);
    const b = applyRun(a.meta, sum(403, 610), { sum: sum(177, 305), result: a.result });
    expect(b.meta.coins).toBe(whole.meta.coins);
  });
});
