import { ITEM_BY_ID } from "../content/items";
import type { ItemFlag, Stats, StatKey } from "../content/types";
import type { World } from "./types";

export const BASE_STATS: Stats = {
  str: 10,
  agi: 10,
  dex: 10,
  int: 10,
  vit: 10,
  luk: 5,
  def: 0,
  magnet: 3,
  amount: 0,
  xpGain: 0,
  dashCd: 0,
  dashLen: 0,
  jumps: 0,
  jumpH: 0,
  regen: 0,
};

export const STAT_KEYS = Object.keys(BASE_STATS) as StatKey[];

/** Recomputes the player's final stats from base + level picks + items + timed buffs. */
export function recomputeStats(world: World): void {
  const s: Stats = { ...world.baseStats };
  for (const k of STAT_KEYS) s[k] += world.levelStats[k] ?? 0;
  for (const id of world.items) {
    const item = ITEM_BY_ID[id];
    if (!item) continue;
    for (const k of Object.keys(item.stats) as StatKey[]) s[k] += item.stats[k] ?? 0;
  }
  for (const b of world.buffs) s[b.stat] += b.v;
  world.stats = s;
  const maxHp = maxHpOf(s);
  if (world.player.hp > maxHp) world.player.hp = maxHp;
}

/** How many items with this effect are held. Copies of an item stack, so effects grow with the count. */
export function flagCount(world: World, flag: ItemFlag): number {
  let n = 0;
  for (const id of world.items) if (ITEM_BY_ID[id]?.flags?.includes(flag)) n++;
  return n;
}

/** Blast size for n stacked copies: +15% per extra one, so ten do not cover the whole screen. */
export const stackRadius = (n: number) => 1 + 0.15 * (n - 1);

// Derived values. Kept as small pure functions so the HUD can show them too.
export const damageMult = (s: Stats) => Math.max(0.2, s.str / 10);
export const moveSpeed = (s: Stats) => Math.max(1.5, 3.8 + s.agi * 0.17);
export const cooldownMult = (s: Stats) => 100 / (100 + Math.max(-60, (s.dex - 10) * 4));
export const areaMult = (s: Stats) => Math.max(0.5, 1 + (s.int - 10) * 0.04);
export const maxHpOf = (s: Stats) => Math.max(20, 80 + s.vit * 2);
export const regenOf = (s: Stats) => Math.max(0, 0.6 + (s.vit - 10) * 0.08 + s.regen);
export const critChance = (s: Stats) => Math.min(0.75, Math.max(0, s.luk * 0.01));
/** Upward speed of a jump under `gravity`; a plain jump clears a car or a mob. */
export const GRAVITY = 26;
export const jumpSpeed = (s: Stats) => Math.sqrt(2 * GRAVITY * 1.7 * Math.max(0.4, 1 + s.jumpH / 100));
export const dashTime = (s: Stats) => 0.2 * Math.max(0.5, 1 + s.dashLen / 100);
export const dashCooldown = (s: Stats) => Math.max(0.6, 2.4 * (1 + s.dashCd / 100));
