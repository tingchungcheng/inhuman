import { CHEST_ITEMS, ITEM_BY_ID, MAX_ITEMS } from "../content/items";
import { MAX_WEAPONS, MAX_WEAPON_LEVEL, WEAPONS, WEAPON_BY_ID } from "../content/weapons";
import { STAT_LABELS, type Effect, type StatKey } from "../content/types";
import { maxHpOf, recomputeStats } from "./stats";
import { toast } from "./entities";
import { spawnElite, spawnSwarm } from "./director";
import type { PendingChoice, UpgradeOption, World } from "./types";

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

// ---------------------------------------------------------------- level-up

const STAT_PICKS: { stat: StatKey; v: number }[] = [
  { stat: "str", v: 2 },
  { stat: "agi", v: 2 },
  { stat: "dex", v: 2 },
  { stat: "int", v: 2 },
  { stat: "vit", v: 3 },
  { stat: "luk", v: 3 },
  { stat: "def", v: 1 },
];

export function makeStartChoice(world: World): PendingChoice {
  const picks = world.rng.sample(WEAPONS, 3);
  return {
    kind: "levelup",
    title: "选择你的第一把武器",
    options: picks.map((w) => ({ kind: "newWeapon", id: w.id, title: w.name, desc: w.desc, level: 1 })),
  };
}

export function makeLevelUp(world: World): PendingChoice {
  const pool: { item: UpgradeOption; weight: number }[] = [];
  for (const w of world.weapons) {
    const def = WEAPON_BY_ID[w.id];
    if (!def || w.level >= MAX_WEAPON_LEVEL) continue;
    const next = w.level + 1;
    pool.push({
      item: {
        kind: "upgradeWeapon",
        id: w.id,
        title: `${def.name} Lv${next}`,
        desc: next >= MAX_WEAPON_LEVEL ? def.awakenDesc : describeLevelUp(w.id),
        level: next,
      },
      weight: 3,
    });
  }
  if (world.weapons.length < MAX_WEAPONS) {
    for (const def of WEAPONS) {
      if (world.weapons.some((w) => w.id === def.id)) continue;
      pool.push({
        item: { kind: "newWeapon", id: def.id, title: `新武器：${def.name}`, desc: def.desc, level: 1 },
        weight: 0.5,
      });
    }
  }
  for (const s of STAT_PICKS) {
    pool.push({
      item: { kind: "stat", id: s.stat, title: `${STAT_LABELS[s.stat]} +${s.v}`, desc: statDesc(s.stat) },
      weight: 0.35,
    });
  }

  const options: UpgradeOption[] = [];
  while (options.length < 3 && pool.length > 0) {
    const pick = world.rng.weighted(pool.map((p, i) => ({ item: i, weight: p.weight })));
    const entry = pool.splice(pick, 1)[0];
    if (entry) options.push(entry.item);
  }
  if (options.length < 3) {
    options.push({ kind: "heal", id: "heal", title: "吃一碗鸡饭", desc: "回复 50% 生命" });
  }
  return { kind: "levelup", title: `升级！Lv ${world.player.level}`, options };
}

function describeLevelUp(id: string): string {
  const def = WEAPON_BY_ID[id];
  if (!def) return "";
  const names: Record<string, string> = {
    damage: "伤害",
    cooldown: "冷却",
    count: "数量",
    area: "范围",
    duration: "持续",
    speed: "速度",
    slow: "减速",
  };
  return Object.entries(def.perLevel)
    .map(([k, v]) => `${names[k] ?? k} ${v !== undefined && v > 0 ? "+" : ""}${Number(v).toFixed(2).replace(/\.?0+$/, "")}`)
    .join("，");
}

function statDesc(stat: StatKey): string {
  const d: Partial<Record<StatKey, string>> = {
    str: "所有武器伤害提升",
    agi: "移动更快",
    dex: "武器冷却更短",
    int: "攻击范围更大",
    vit: "最大生命和回血",
    luk: "暴击率提升",
    def: "每次受伤减少",
  };
  return d[stat] ?? "";
}

function applyUpgrade(world: World, opt: UpgradeOption): void {
  switch (opt.kind) {
    case "newWeapon":
      if (world.weapons.length < MAX_WEAPONS && !world.weapons.some((w) => w.id === opt.id)) {
        world.weapons.push({ id: opt.id, level: 1, cooldownT: 0.3, extraT: 0 });
      }
      break;
    case "upgradeWeapon": {
      const w = world.weapons.find((x) => x.id === opt.id);
      if (w && w.level < MAX_WEAPON_LEVEL) w.level++;
      break;
    }
    case "stat": {
      const pick = STAT_PICKS.find((s) => s.stat === opt.id);
      if (pick) {
        world.levelStats[pick.stat] = (world.levelStats[pick.stat] ?? 0) + pick.v;
        recomputeStats(world);
      }
      break;
    }
    case "heal":
      world.player.hp = Math.min(maxHpOf(world.stats), world.player.hp + maxHpOf(world.stats) * 0.5);
      break;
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

export function updatePickups(world: World, dt: number): void {
  const p = world.player;
  const mag = world.stats.magnet;
  for (const g of world.gems) {
    if (g.dead) continue;
    const dx = p.x - g.x;
    const dz = p.z - g.z;
    const d = Math.hypot(dx, dz);
    if (d < mag) g.magnetized = true;
    if (g.magnetized) {
      const sp = 16 * dt;
      g.x += (dx / (d || 1)) * Math.min(sp, d);
      g.z += (dz / (d || 1)) * Math.min(sp, d);
    }
    if (d < 0.6) {
      g.dead = true;
      addXp(world, g.value);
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
      p.hp = Math.min(maxHpOf(world.stats), p.hp + 30);
      toast(world, "鸡饭 +30 HP", "#7CFC00");
    } else if (k.kind === "magnet") {
      for (const g of world.gems) g.magnetized = true;
      toast(world, "磁铁：吸走全部经验", "#7fd1ff");
    } else {
      openChest(world, "宝箱");
    }
  }
  world.pickups = world.pickups.filter((k) => !k.dead);
}

// ---------------------------------------------------------------- items

export function openChest(world: World, title: string): void {
  const pool = CHEST_ITEMS.filter((id) => !world.items.includes(id));
  const items = world.rng.sample(pool, 3);
  if (items.length === 0) {
    world.player.hp = maxHpOf(world.stats);
    toast(world, "宝箱空了……回满血", "#7CFC00");
    return;
  }
  openChoice(world, { kind: "chest", title, items });
}

export function addItem(world: World, id: string): void {
  if (!ITEM_BY_ID[id]) return;
  if (world.items.includes(id)) {
    toast(world, `已经有「${ITEM_BY_ID[id].name}」了`, "#cccccc");
    return;
  }
  if (world.items.length >= MAX_ITEMS) {
    openChoice(world, { kind: "swap", title: "道具满了！要丢掉哪一个？", newItem: id });
    return;
  }
  world.items.push(id);
  recomputeStats(world);
  toast(world, `获得道具「${ITEM_BY_ID[id].name}」`, "#ffd23f");
}

// ---------------------------------------------------------------- events

export function applyEffects(world: World, effects: readonly Effect[]): void {
  const p = world.player;
  for (const ef of effects) {
    switch (ef.t) {
      case "heal":
        p.hp = Math.min(maxHpOf(world.stats), p.hp + ef.v);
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
        openChest(world, "宝箱");
        break;
      case "elite": {
        const e = spawnElite(world, ef.enemy, ef.label ? `精英·${ef.label}` : undefined);
        if (e) toast(world, `「${e.label}」来找你了！`, "#ff4fa3");
        break;
      }
      case "swarm":
        spawnSwarm(world, ef.enemy, ef.count);
        break;
      case "buff":
        world.buffs.push({ stat: ef.stat, v: ef.v, t: ef.dur });
        recomputeStats(world);
        toast(world, `${STAT_LABELS[ef.stat]} ${ef.v > 0 ? "+" : ""}${ef.v}（${ef.dur} 秒）`, ef.v > 0 ? "#7CFC00" : "#ff9f43");
        break;
      case "message":
        toast(world, ef.text, "#ffffff");
        break;
      case "random": {
        const alt = world.rng.pick(ef.options);
        applyEffects(world, alt);
        break;
      }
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
 * For chests and swaps, -1 means "skip".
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
      break;
    }
    case "swap": {
      const drop = world.items[index];
      if (index >= 0 && drop) {
        world.items.splice(index, 1);
        world.items.push(c.newItem);
        recomputeStats(world);
        toast(world, `丢掉「${ITEM_BY_ID[drop]?.name ?? drop}」，换上「${ITEM_BY_ID[c.newItem]?.name ?? c.newItem}」`, "#ffd23f");
      }
      break;
    }
  }
  nextChoice(world);
}
