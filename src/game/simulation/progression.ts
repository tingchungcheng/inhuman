import { CHEST_ITEMS, ITEM_BY_ID } from "../content/items";
import { EXTRA_LEVEL_POWER, MAIN_WEAPONS, MAX_WEAPON_LEVEL, STARTER_WEAPONS, WEAPONS, WEAPON_BY_ID } from "../content/weapons";

const MAIN_CAT_NAME: Record<string, string> = { happy: "Happy Cat", banana: "Banana Cat", handshake: "Handshake Cat", sigma: "Sigma Cat" };
import type { Effect, StatKey } from "../content/types";
import { TALENT } from "../content/talents";
import { gearOnGem } from "./gear";
import { bagSize, byLevel, rarityShares, weaponCap, weaponSlots } from "./limits";
import { ITEM_SHARE, SUPPLY } from "../content/stages";
import { flagCount, maxHpOf, recomputeStats } from "./stats";
import { HEALS_PER_SECOND, SNACK_HEAL, healOnce, healPercent, snackName } from "./heal";
import { toast } from "./entities";
import { spawnElite, spawnSwarm } from "./director";
import type { PendingChoice, UpgradeOption, World } from "./types";
import { HEALING, REDS, RED_BY_ID, STAT_TIERS, itemRarity, pickWeight, weaponRarity, type Rarity } from "../content/rarity";
import { giveRed } from "./red";
import { styleXpMult } from "./style";
import { tr } from "../../i18n/lang";
import { itemName, statEffectText, weaponAwaken, weaponDesc, weaponName } from "../../i18n/content";

export function xpToNext(level: number): number {
  return Math.floor(4 + level * 4.5 + level * level * 0.3);
}

export function openChoice(world: World, choice: PendingChoice): void {
  if (world.pending) {
    world.queue.push(choice);
    return;
  }
  world.pending = choice;
  if (world.phase === "playing") world.phase = "choice";
}

function nextChoice(world: World): void {
  if (!world.pending) world.pending = world.queue.shift() ?? null;
  if (!world.pending && world.pendingLevelUps > 0) {
    world.pendingLevelUps--;
    world.pending = makeLevelUp(world);
  }
  if (world.phase === "choice" && !world.pending) world.phase = "playing";
}

/** Drops the first-weapon choice of a new world and opens whatever is owed instead. */
export function skipStartChoice(world: World): void {
  world.pending = null;
  world.phase = "choice";
  nextChoice(world);
}

// ---------------------------------------------------------------- level-up

/** Weights that give every tier its share here, however many things it has. Within a tier, healing gets less. */
function byShare(world: World, ids: readonly string[], rarityOf: (id: string) => Rarity): number[] {
  const share = rarityShares(world);
  const total: Partial<Record<Rarity, number>> = {};
  for (const id of ids) total[rarityOf(id)] = (total[rarityOf(id)] ?? 0) + pickWeight(id);
  return ids.map((id) => (share[rarityOf(id)] * pickWeight(id)) / total[rarityOf(id)]!);
}

/** Growth from level-ups; every one can be taken again and again. */
export const STAT_PICKS: { stat: StatKey; v: number }[] = [
  { stat: "str", v: 2 },
  { stat: "dex", v: 4 },
  { stat: "int", v: 3 },
  { stat: "luk", v: 5 },
  { stat: "agi", v: 3 },
  { stat: "vit", v: 5 },
  { stat: "def", v: 1 },
  { stat: "regen", v: 0.6 },
  { stat: "atkHeal", v: 0.5 },
  { stat: "killHeal", v: 0.8 },
  { stat: "healPlus", v: 1 },
  { stat: "magnet", v: 1 },
  { stat: "xpGain", v: 10 },
];

/** Something that heals often enough for "more per heal" to be worth a card. */
const healsOften = (world: World): boolean => world.stats.atkHeal > 0 || world.stats.killHeal > 0 || world.weapons.some((w) => w.id === "nurse");

/** The growth cards that can come up now. */
const statPicks = (world: World) => STAT_PICKS.filter((s) => s.stat !== "healPlus" || healsOften(world));

/** One of these, healing less often than the rest. */
const pickOne = <T,>(world: World, list: readonly T[], idOf: (x: T) => string): T =>
  world.rng.weighted(list.map((x) => ({ item: x, weight: pickWeight(idOf(x)) })));

/** This level-up's growth cards. Healing has no blue ones: when it rolls blue, it is not there. */
function statCards(world: World): UpgradeOption[] {
  return statPicks(world).flatMap((s): UpgradeOption[] => {
    const tier = STAT_TIERS[world.rng.weighted(STAT_TIERS.map((t, i) => ({ item: i, weight: rarityShares(world)[t.rarity] })))]!;
    if (tier.rarity === "blue" && HEALING.has(s.stat)) return [];
    const v = s.v % 1 ? Math.round(s.v * tier.mult * 10) / 10 : Math.max(1, Math.round(s.v * tier.mult));
    return [{ kind: "stat", id: s.stat, title: statEffectText(s.stat, v), desc: statDesc(s.stat), rarity: tier.rarity, v }];
  });
}

/** How much new weapons weigh in a level-up, all together; an upgrade weighs 3. */
const NEW_WEAPONS = 7;
const MAX_CHOICES = 5;
/** Cards in a level-up or a chest. */
const choices = (world: World): number => Math.min(MAX_CHOICES, 3 + flagCount(world, "moreChoice"));
export const chestChoices = (world: World): number => Math.min(MAX_CHOICES, choices(world) + (world.talents.chest ?? 0));

export function makeStartChoice(world: World, from = STARTER_WEAPONS): PendingChoice {
  const picks = world.rng.sample(from, 3);
  return {
    kind: "levelup",
    title: tr("选择你的第一把武器", "Choose your first weapon"),
    options: picks.map((w) => ({ kind: "newWeapon", id: w.id, title: weaponName(w), desc: weaponDesc(w), level: 1 })),
  };
}

export function makeLevelUp(world: World): PendingChoice {
  const pool: { item: UpgradeOption; weight: number }[] = [];
  for (const w of world.weapons) {
    const def = WEAPON_BY_ID[w.id];
    if (!def || w.level >= weaponCap(world)) continue;
    const next = w.level + 1;
    pool.push({
      item: {
        kind: "upgradeWeapon",
        id: w.id,
        title: `${weaponName(def)} Lv${next}`,
        desc: describeLevel(def.id, next),
        level: next,
        rarity: weaponRarity(w.id),
      },
      weight: 3,
    });
  }
  if (world.weapons.length < weaponSlots(world)) {
    const hasMain = world.weapons.some((w) => MAIN_WEAPONS.includes(w.id));
    // one main-cat weapon per run
    const fresh = WEAPONS.filter((def) => !world.weapons.some((w) => w.id === def.id) && !(hasMain && MAIN_WEAPONS.includes(def.id)));
    const weights = byShare(world, fresh.map((def) => def.id), weaponRarity);
    for (const [i, def] of fresh.entries()) {
      if (!weights[i]) continue;
      pool.push({
        item: { kind: "newWeapon", id: def.id, title: tr(`新武器：${weaponName(def)}`, `New weapon: ${weaponName(def)}`), desc: weaponDesc(def), level: 1, rarity: weaponRarity(def.id) },
        weight: NEW_WEAPONS * weights[i]!,
      });
    }
  }
  const stats = statCards(world);
  for (const item of stats) pool.push({ item, weight: 0.35 * pickWeight(item.id) });

  const count = choices(world);
  const options: UpgradeOption[] = [];
  while (options.length < count && pool.length > 0) {
    const pick = world.rng.weighted(pool.map((p, i) => ({ item: i, weight: p.weight })));
    const entry = pool.splice(pick, 1)[0];
    if (entry) options.push(entry.item);
  }
  // growth is always on offer
  if (!options.some((o) => o.kind === "stat")) options[options.length - 1] = pickOne(world, stats, (s) => s.id);
  return { kind: "levelup", title: tr(`升级！Lv ${world.player.level}`, `Level up! Lv ${world.player.level}`), options };
}

/** Let's Renegotiate: other cards for the level-up on screen. */
export function rerollCards(world: World): boolean {
  if (world.rerolls <= 0 || world.pending?.kind !== "levelup") return false;
  world.rerolls--;
  world.pending = world.weapons.length === 0 ? makeStartChoice(world) : makeLevelUp(world);
  return true;
}

export const redName = (id: string) => {
  const r = RED_BY_ID[id];
  return r ? tr(r.name[0], r.name[1]) : id;
};
export const redDesc = (id: string) => {
  const r = RED_BY_ID[id];
  return r ? tr(r.desc[0], r.desc[1]) : "";
};

/** What reaching this level gives: better numbers, awakening, or plain power past it. */
export function describeLevel(id: string, level: number): string {
  const def = WEAPON_BY_ID[id];
  if (!def || level < MAX_WEAPON_LEVEL) return describeLevelUp(id);
  if (level === MAX_WEAPON_LEVEL) return weaponAwaken(def);
  const pct = Math.round(EXTRA_LEVEL_POWER * 100);
  return def.archetype === "heal" ? tr(`每次回血 +${pct}%`, `Healing +${pct}%`) : tr(`伤害 +${pct}%`, `Damage +${pct}%`);
}

export function describeLevelUp(id: string): string {
  const def = WEAPON_BY_ID[id];
  if (!def) return "";
  const names: Record<string, string> = {
    damage: tr("伤害", "Damage"),
    cooldown: tr("冷却", "Cooldown"),
    count: tr("数量", "Count"),
    area: tr("范围", "Area"),
    duration: tr("持续", "Duration"),
    speed: tr("速度", "Speed"),
    slow: tr("减速", "Slow"),
    heal: tr("每次回血", "Healing"),
  };
  return Object.entries(def.perLevel)
    .map(([k, v]) => `${names[k] ?? k} ${v !== undefined && v > 0 ? "+" : ""}${Number(v).toFixed(2).replace(/\.?0+$/, "")}${k === "heal" ? "%" : ""}`)
    .join(tr("，", ", "));
}

export function statDesc(stat: StatKey): string {
  const d: Partial<Record<StatKey, string>> = {
    str: tr("所有武器伤害提升", "All weapons deal more damage"),
    agi: tr("移动更快", "Move faster"),
    dex: tr("武器冷却更短", "Weapons fire more often"),
    int: tr("攻击范围更大", "Attacks cover a bigger area"),
    vit: tr("可以多挨几下", "Survive a few more hits"),
    luk: tr("暴击伤害是两倍；超过 100% 后，暴击更痛", "Crits deal double damage. Past 100%, they hit even harder"),
    def: tr("每次受伤减少", "Take less damage per hit"),
    regen: tr("一直慢慢回血", "Slowly heals you all the time"),
    atkHeal: tr(`每秒最多回 ${HEALS_PER_SECOND} 次`, `Up to ${HEALS_PER_SECOND} times a second`),
    killHeal: tr(`每秒最多回 ${HEALS_PER_SECOND} 次`, `Up to ${HEALS_PER_SECOND} times a second`),
    healPlus: tr("攻击、击杀、点心、急救每次都多回", "Hits, kills, snacks and first aid all heal you a bit more"),
    magnet: tr("更远就能捡到经验", "Pick up XP from further away"),
    xpGain: tr("升级更快", "Level up faster"),
  };
  return d[stat] ?? "";
}

function applyUpgrade(world: World, opt: UpgradeOption): void {
  switch (opt.kind) {
    case "newWeapon":
      const mainClash = MAIN_WEAPONS.includes(opt.id) && world.weapons.some((w) => MAIN_WEAPONS.includes(w.id));
      if (world.weapons.length < weaponSlots(world) && !mainClash && !world.weapons.some((w) => w.id === opt.id)) {
        const level = world.weapons.length === 0 && world.talents.head ? TALENT.head : 1;
        world.weapons.push({ id: opt.id, level, cooldownT: 0.3, extraT: 0 });
      }
      break;
    case "upgradeWeapon": {
      const w = world.weapons.find((x) => x.id === opt.id);
      if (!w || w.level >= weaponCap(world)) break;
      w.level++;
      if (world.talents.leap && w.level < weaponCap(world) && world.rng.chance(TALENT.leap)) {
        w.level++;
        const def = WEAPON_BY_ID[w.id];
        toast(world, tr(`{star} 买一送一：${def ? weaponName(def) : w.id} Lv${w.level}`, `{star} Buy One, Get One Free: ${def ? weaponName(def) : w.id} Lv${w.level}`), "#ffd23f");
      }
      break;
    }
    case "stat": {
      const pick = STAT_PICKS.find((s) => s.stat === opt.id);
      if (pick) {
        world.levelStats[pick.stat] = (world.levelStats[pick.stat] ?? 0) + (opt.v ?? pick.v);
        recomputeStats(world);
      }
      break;
    }
  }
}

// ---------------------------------------------------------------- XP & pickups

export function addXp(world: World, amount: number): void {
  const p = world.player;
  p.xp += amount * (1 + world.stats.xpGain / 100);
  while (p.xp >= xpToNext(p.level)) {
    p.xp -= xpToNext(p.level);
    p.level++;
    world.pendingLevelUps++;
  }
  if (world.pendingLevelUps > 0 && !world.pending && world.phase === "playing") {
    world.pendingLevelUps--;
    openChoice(world, makeLevelUp(world));
  }
}

/** Units per second for gems called to the screen. */
const GATHER_SPEED = 32;

export function updatePickups(world: World, dt: number): void {
  const p = world.player;
  const mag = world.stats.magnet;
  for (const g of world.gems) {
    if (g.dead) continue;
    const dx = p.x - g.x;
    const dz = p.z - g.z;
    const d = Math.hypot(dx, dz);
    if (d < mag && !g.to) g.magnetized = true;
    if (g.to && !g.magnetized) {
      const left = Math.hypot(g.to.x - g.x, g.to.z - g.z);
      const k = Math.min(1, (GATHER_SPEED * dt) / (left || 1));
      g.x += (g.to.x - g.x) * k;
      g.y += (g.to.y - g.y) * k;
      g.z += (g.to.z - g.z) * k;
      if (k >= 1) delete g.to;
    }
    if (g.magnetized) {
      g.y += (p.y - g.y) * Math.min(1, dt * 10);
      const sp = 16 * dt;
      g.x += (dx / (d || 1)) * Math.min(sp, d);
      g.z += (dz / (d || 1)) * Math.min(sp, d);
    }
    if (d < 0.6 && !g.to) {
      g.dead = true;
      gearOnGem(world);
      addXp(world, g.value * styleXpMult(world));
    }
  }
  world.gems = world.gems.filter((g) => !g.dead);
  if (world.gems.length > 320) {
    // Merge the oldest gems into one so the world stays light.
    const old = world.gems.splice(0, 80);
    const total = old.reduce((s, g) => s + g.value, 0);
    const first = old[0];
    if (first) world.gems.push({ ...first, value: total, magnetized: false });
  }

  for (const k of world.pickups) {
    if (k.dead) continue;
    if (Math.hypot(p.x - k.x, p.z - k.z) > 0.9) continue;
    k.dead = true;
    if (k.kind === "heal") {
      healPercent(world, SNACK_HEAL);
      toast(world, tr(`${snackName()}：回复 ${SNACK_HEAL * 100}% 生命`, `${snackName()}: ${SNACK_HEAL * 100}% HP restored`), "#7CFC00");
    } else if (k.kind === "magnet") {
      for (const g of world.gems) g.magnetized = true;
      toast(world, tr("磁铁：吸走全部经验", "Magnet: all XP pulled in"), "#7fd1ff");
    } else if (k.kind === "red") {
      takeRed(world);
    } else if (k.kind === "supply") {
      giveSupply(world);
    } else {
      openChest(world, tr("宝箱", "Treasure chest"));
    }
  }
  world.pickups = world.pickups.filter((k) => !k.dead);
}

// ---------------------------------------------------------------- items

/** Is it this chest's turn to hold an item? Early in a run most are supplies. */
export function earnsItem(world: World): boolean {
  world.itemShare += byLevel(world, ITEM_SHARE) ?? 1;
  if (world.itemShare < 1) return false;
  world.itemShare -= 1;
  return true;
}

/** Healing for the hurt, a short boost for the rest. */
export function giveSupply(world: World): void {
  if (world.player.hp < maxHpOf(world.stats) * SUPPLY.below) {
    healPercent(world, SUPPLY.heal);
    toast(world, tr(`补给：回复 ${SUPPLY.heal * 100}% 生命`, `Supplies: ${SUPPLY.heal * 100}% HP restored`), "#7CFC00");
  } else {
    applyEffects(world, [{ t: "buff", ...world.rng.pick(SUPPLY.boosts), dur: SUPPLY.seconds }]);
  }
}

/** What an event or a mission pays. */
export function giveReward(world: World, title: string): void {
  if (earnsItem(world)) openChest(world, title);
  else giveSupply(world);
}

/** The red power a big stage's boss left: a random one the player does not have yet. */
function takeRed(world: World): void {
  if (world.tutorial) {
    world.red = null;
    giveRed(world, "catgod");
    return;
  }
  const { id } = world.rng.pick(REDS.filter((r) => r.id !== world.red?.id));
  openChoice(world, { kind: "red", id, title: tr("Boss 掉落了红武！", "The boss dropped an ultimate!") });
}

export function openChest(world: World, title: string): void {
  const pool = [...CHEST_ITEMS]; // items stack, so ones already held can come up again
  const items: string[] = [];
  // a full bag has little use for items: one card becomes growth
  const full = world.items.length >= bagSize(world);
  const count = chestChoices(world) - (full ? 1 : 0);
  while (items.length < count && pool.length > 0) {
    const weights = byShare(world, pool, itemRarity);
    const i = world.rng.weighted(pool.map((_, k) => ({ item: k, weight: weights[k]! })));
    items.push(pool.splice(i, 1)[0]!);
  }
  if (!full) return openChoice(world, { kind: "chest", title, items });
  const best = STAT_TIERS.at(-1)!;
  const { stat: id, v } = pickOne(world, statPicks(world), (s) => s.stat);
  const big = Math.round(v * best.mult * 10) / 10;
  openChoice(world, { kind: "chest", title, items, stat: { kind: "stat", id, title: statEffectText(id, big), desc: statDesc(id), rarity: best.rarity, v: big } });
}

export function addItem(world: World, id: string): void {
  if (!ITEM_BY_ID[id]) return;
  if (world.items.length >= bagSize(world)) {
    openChoice(world, { kind: "swap", title: tr("道具满了！要丢掉哪一个？", "Bag full! Which item goes?"), newItem: id });
    return;
  }
  world.items.push(id);
  recomputeStats(world);
  const n = world.items.filter((x) => x === id).length;
  const times = n > 1 ? ` ×${n}` : "";
  toast(world, tr(`获得道具「${itemName(ITEM_BY_ID[id])}」${times}`, `Got item: ${itemName(ITEM_BY_ID[id])}${times}`), "#ffd23f");
}

// ---------------------------------------------------------------- events

export function applyEffects(world: World, effects: readonly Effect[]): void {
  const p = world.player;
  for (const ef of effects) {
    switch (ef.t) {
      case "heal":
        if (ef.pct) healPercent(world, ef.v / 100);
        else healOnce(world, ef.v);
        break;
      case "damage":
        p.hp = Math.max(1, p.hp - ef.v);
        p.hurtFlashT = 0.3;
        break;
      case "xp":
        addXp(world, ef.v);
        break;
      case "item":
        addItem(world, ef.id);
        break;
      case "chest":
        giveReward(world, tr("宝箱", "Treasure chest"));
        break;
      case "elite": {
        const { label: zh, labelEn: en = zh } = ef;
        const e = spawnElite(world, ef.enemy, zh ? () => tr(`精英·${zh}`, `Elite ${en}`) : undefined);
        if (e) toast(world, tr(`「${e.label()}」来找你了！`, `${e.label()} is coming for you!`), "#ff4fa3");
        break;
      }
      case "swarm":
        spawnSwarm(world, ef.enemy, ef.count);
        break;
      case "buff":
        world.buffs.push({ stat: ef.stat, v: ef.v, t: ef.dur });
        recomputeStats(world);
        toast(world, `${statEffectText(ef.stat, ef.v)}${tr(`（${ef.dur} 秒）`, ` (${ef.dur}s)`)}`, ef.v > 0 ? "#7CFC00" : "#ff9f43");
        break;
      case "message":
        toast(world, tr(ef.text, ef.textEn ?? ef.text), "#ffffff");
        break;
      case "random": {
        const alt = world.rng.pick(ef.options);
        applyEffects(world, alt);
        break;
      }
      case "affection":
        world.rewards.affection[ef.cat] = (world.rewards.affection[ef.cat] ?? 0) + ef.v;
        {
          const n = MAIN_CAT_NAME[ef.cat] ?? ef.cat;
          const sign = ef.v > 0 ? `+${ef.v}` : `${ef.v}`;
          toast(world, tr(`${ef.v > 0 ? "{paw}" : "{angry}"} ${n} 亲密度 ${sign}`, `${ef.v > 0 ? "{paw}" : "{angry}"} ${n} bond ${sign}`), ef.v > 0 ? "#ffb36b" : "#9aa3ad");
        }
        break;
      case "coins":
        world.rewards.coins += ef.v;
        toast(world, tr(`{coin} 金币 ${ef.v > 0 ? "+" : ""}${ef.v}`, `{coin} Coins ${ef.v > 0 ? "+" : ""}${ef.v}`), "#ffd23f");
        break;
      case "reply":
        break; // shown by the story scene UI
    }
  }
}

export function updateBuffs(world: World, dt: number): void {
  if (world.buffs.length === 0) return;
  let changed = false;
  for (const b of world.buffs) {
    b.t -= dt;
    if (b.t <= 0) changed = true;
  }
  if (changed) {
    world.buffs = world.buffs.filter((b) => b.t > 0);
    recomputeStats(world);
  }
}

// ---------------------------------------------------------------- resolve

/**
 * Applies the player's pick for the current choice.
 * For chests, swaps and red powers, -1 means "skip".
 */
export function resolveChoice(world: World, index: number): void {
  const c = world.pending;
  if (!c) return;
  world.pending = null;
  switch (c.kind) {
    case "levelup": {
      const opt = c.options[index];
      if (opt) applyUpgrade(world, opt);
      break;
    }
    case "event": {
      const ev = world.mapEvents.find((e) => e.id === c.eventId);
      const opt = ev?.def.options[index];
      if (opt) applyEffects(world, opt.effects);
      break;
    }
    case "chest": {
      const id = c.items[index];
      if (id) addItem(world, id);
      else if (c.stat && index === c.items.length) applyUpgrade(world, c.stat);
      break;
    }
    case "red":
      if (index === 0) {
        world.red = null;
        giveRed(world, c.id);
      }
      break;
    case "swap": {
      const drop = world.items[index];
      if (index >= 0 && drop) {
        world.items.splice(index, 1);
        world.items.push(c.newItem);
        recomputeStats(world);
        {
          const a = ITEM_BY_ID[drop];
          const b = ITEM_BY_ID[c.newItem];
          const an = a ? itemName(a) : drop;
          const bn = b ? itemName(b) : c.newItem;
          toast(world, tr(`丢掉「${an}」，换上「${bn}」`, `Dropped ${an}, took ${bn}`), "#ffd23f");
        }
      }
      break;
    }
  }
  nextChoice(world);
}
