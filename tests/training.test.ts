import { describe, expect, it } from "vitest";
import { MAX_WEAPONS, MAX_WEAPON_LEVEL, WEAPONS, MAIN_WEAPONS } from "../src/game/content/weapons";
import { ITEMS, MAX_ITEMS } from "../src/game/content/items";
import { REDS } from "../src/game/content/rarity";
import { EMPTY_LOADOUT, cleanLoadout, countGear, place, randomLoadout, remove, setLevel, type Loadout } from "../src/game/simulation/loadout";
import { DEFAULT_TRAINING, applyLoadout, setTrainingOptions, startTraining, summonBoss, trainingWorld, type Foe } from "../src/game/simulation/training";
import { BOSSES } from "../src/game/content/stages";
import { hurtPlayer } from "../src/game/simulation/combat";
import { createWorld, step } from "../src/game/simulation/world";

const idle = { moveX: 0, moveZ: 0, dash: false } as never;
const plain = WEAPONS.map((w) => w.id).filter((id) => !MAIN_WEAPONS.includes(id));
const build = (...ids: string[]): Loadout => ids.reduce((l, id) => place(l, "weapon", id).loadout, EMPTY_LOADOUT);
const arena = (l: Loadout, foe: Foe = "dummy", extra = {}) => {
  const w = createWorld(1, [], "proto");
  startTraining(w, l, { ...DEFAULT_TRAINING, foe, ...extra });
  return w;
};
const run = (w: ReturnType<typeof arena>, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) step(w, idle);
};

describe("loadout rules", () => {
  it("fills free slots, refuses a sixth weapon, and replaces when dropped on a slot", () => {
    const full = setLevel(build(...plain.slice(0, MAX_WEAPONS)), plain[2]!, 5);
    expect(place(full, "weapon", plain[5]!)).toEqual({ loadout: full, note: "full" });
    const swapped = place(full, "weapon", plain[5]!, 2).loadout;
    expect(swapped.weapons[2]).toEqual({ id: plain[5], level: 5 });
    expect(swapped.weapons).toHaveLength(MAX_WEAPONS);
  });

  it("dragging between slots swaps them", () => {
    const l = place(build(plain[0]!, plain[1]!, plain[2]!), "weapon", plain[0]!, 2).loadout;
    expect(l.weapons.map((w) => w.id)).toEqual([plain[2], plain[1], plain[0]]);
  });

  it("allows one main cat: a second one takes its place", () => {
    const [a, b] = MAIN_WEAPONS as [string, string];
    const r = place(build(plain[0]!, a), "weapon", b);
    expect(r.note).toBe("mainSwapped");
    expect(r.loadout.weapons.map((w) => w.id)).toEqual([plain[0], b]);
    const onSlot = place(build(plain[0]!, a), "weapon", b, 0).loadout;
    expect(onSlot.weapons.map((w) => w.id)).toEqual([b]);
  });

  it("caps items, and removes gear", () => {
    let l = EMPTY_LOADOUT;
    for (const it of ITEMS) l = place(l, "item", it.id).loadout;
    expect(l.items).toHaveLength(MAX_ITEMS);
    expect(remove(l, "item", l.items[0]!).items).toHaveLength(MAX_ITEMS - 1);
  });

  it("stacks items: each copy takes a slot, moves alone and leaves alone", () => {
    let l = EMPTY_LOADOUT;
    for (let i = 0; i < 3; i++) l = place(l, "item", "teh_tarik").loadout;
    l = place(l, "item", "milo_ice").loadout;
    expect(l.items).toEqual(["teh_tarik", "teh_tarik", "teh_tarik", "milo_ice"]);
    expect(countGear(l, "item", "teh_tarik")).toBe(3);
    // dragging the second copy moves that one; dragging from the list replaces
    expect(place(l, "item", "teh_tarik", 3, 1).loadout.items).toEqual(["teh_tarik", "milo_ice", "teh_tarik", "teh_tarik"]);
    expect(place(l, "item", "teh_tarik", 3).loadout.items).toEqual(Array(4).fill("teh_tarik"));
    expect(remove(l, "item", "teh_tarik", 1).items).toEqual(["teh_tarik", "teh_tarik", "milo_ice"]);
    expect(cleanLoadout(JSON.parse(JSON.stringify(l)))).toEqual(l);
    for (let i = 0; i < 20; i++) l = place(l, "item", "teh_tarik").loadout;
    expect(l.items).toHaveLength(MAX_ITEMS);
    expect(place(l, "item", "teh_tarik").note).toBe("full");
  });

  it("random and saved builds always follow the rules", () => {
    for (let i = 0; i < 50; i++) {
      const l = randomLoadout();
      expect(cleanLoadout(JSON.parse(JSON.stringify(l)))).toEqual(l);
      expect(l.weapons.filter((w) => MAIN_WEAPONS.includes(w.id)).length).toBeLessThanOrEqual(1);
    }
    expect(cleanLoadout({ weapons: [{ id: "gone", level: 3 }, { id: plain[0], level: 99 }], items: ["gone"], red: "gone" })).toEqual({ weapons: [{ id: plain[0], level: MAX_WEAPON_LEVEL }], items: [], red: null });
    expect(cleanLoadout(null)).toEqual(EMPTY_LOADOUT);
  });
});

describe("training ground", () => {
  it.each(["dummy", "crowd", "elite", "boss"] as Foe[])("runs against %s without ending, level-ups or loot", (foe) => {
    const w = arena({ ...randomLoadout(() => 0.4), red: "catgod" }, foe);
    let met = 0; // a strong build can kill an elite between two looks
    for (let i = 0; i < 25; i++) {
      run(w, 1);
      met += w.enemies.length;
    }
    if (w.phase === "scene") run(w, 6); // the vet is busy with the patient
    expect(w.phase).toBe("playing");
    expect(w.pending).toBeNull();
    expect(met).toBeGreaterThan(0);
    expect(w.gems.length + w.pickups.length).toBe(0);
    expect(w.training!.best).toBeGreaterThan(0);
  });

  it("killing the boss does not end it: another one comes", () => {
    const w = arena(build(plain[0]!), "boss");
    run(w, 1);
    w.enemies.forEach((e) => (e.hp = 0.001));
    run(w, 8);
    expect(w.phase).toBe("playing");
    expect(w.enemies.some((e) => e.boss)).toBe(true);
  });

  it("dummies stay put and never die", () => {
    const w = arena({ ...build("boleh"), items: ["sambal_jar"] });
    run(w, 1);
    const at = w.enemies.map((e) => [e.id, e.aimX, e.aimZ]);
    run(w, 10);
    expect(w.enemies.map((e) => [e.id, e.aimX, e.aimZ])).toEqual(at);
    for (const e of w.enemies) expect(Math.hypot(e.x - e.aimX, e.z - e.aimZ)).toBeLessThan(0.5);
  });

  it("changes gear mid-fight: removed orbiters vanish, item stats and reds follow", () => {
    const w = arena({ ...build("belt"), items: ["spring_paws"], red: "shiba" });
    run(w, 1);
    expect(w.shots.some((s) => s.weaponId === "belt")).toBe(true);
    expect(w.stats.jumps).toBe(1);
    applyLoadout(w, { ...build("rotan"), red: "catgod" });
    expect(w.shots.some((s) => s.weaponId === "belt")).toBe(false);
    expect(w.stats.jumps).toBe(0);
    expect(w.red?.id).toBe("catgod");
  });

  it("invincible blocks damage; without it you get back up, and Nine Lives comes first", () => {
    const w = arena({ ...EMPTY_LOADOUT, red: "ninelives" });
    const hp = w.player.hp;
    expect(hurtPlayer(w, 9999)).toBe(false);
    expect(w.player.hp).toBe(hp);
    setTrainingOptions(w, { ...DEFAULT_TRAINING, invincible: false });
    hurtPlayer(w, 9999);
    expect(w.screenFx.some((f) => f.redId === "ninelives")).toBe(true);
    w.player.invulnT = 0;
    hurtPlayer(w, 9999);
    expect(w.phase).toBe("playing");
    expect(w.player.hp).toBeGreaterThan(0);
  });

  it("fast red cooldown is a switch", () => {
    for (const r of REDS) {
      const slow = arena({ ...EMPTY_LOADOUT, red: r.id }, "dummy", { fastRed: false });
      const fast = arena({ ...EMPTY_LOADOUT, red: r.id });
      slow.red!.cd = fast.red!.cd = r.cooldown;
      step(slow, idle);
      step(fast, idle);
      expect(slow.red!.cd).toBeGreaterThan(10);
      expect(fast.red!.cd).toBeLessThanOrEqual(3);
    }
  });
});

describe("training maps and bosses", () => {
  it.each(["yard", 1, 2, 4] as const)("map %s: no events or waves, and every boss can be called", (map) => {
    const w = trainingWorld(3, map);
    startTraining(w, build(plain[0]!), { ...DEFAULT_TRAINING, map, foe: "boss" });
    expect(w.stage).toBeNull();
    expect(w.mapEvents).toEqual([]);
    expect(BOSSES).toHaveLength(9);
    for (const boss of BOSSES) {
      setTrainingOptions(w, { ...DEFAULT_TRAINING, map, foe: "boss", boss });
      expect(summonBoss(w)?.def.id).toBe(boss);
      run(w, 1);
      expect(w.enemies.filter((e) => e.boss).map((e) => e.def.id)).toEqual([boss]);
      expect(w.phase).toBe("playing");
    }
  });
});
