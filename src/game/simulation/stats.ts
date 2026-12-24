import { ITEM_BY_ID } from "../content/items";
import type { GearKey, ItemFlag, Stats, StatKey } from "../content/types";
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
  atkHeal: 0,
  killHeal: 0,
  healPlus: 0,
  dashes: 0,
  fly: 0,
};

export const STAT_KEYS = Object.keys(BASE_STATS) as StatKey[];

/** Recomputes the player's final stats from base + level picks + items + timed buffs. */
export function recomputeStats(world: World): void {
  const s: Stats = { ...world.baseStats };
  for (const k of STAT_KEYS) s[k] += world.levelStats[k] ?? 0;
  for (const id of world.items) {
    const item = ITEM_BY_ID[id];
    if (!item) continue;
    for (const k of Object.keys(item.gear ?? {}) as GearKey[]) s[k] += item.gear?.[k] ?? 0;
  }
  for (const b of world.buffs) s[b.stat] += b.v;
  world.stats = s;
  world.player.hp = Math.min(world.player.hp, hpCap(world));
  world.player.radius = PLAYER_RADIUS * bodyScale(world);
}

/** How many items with this effect are held. Copies of an item stack, so effects grow with the count. */
export function flagCount(world: World, flag: ItemFlag): number {
  let n = 0;
  for (const id of world.items) if (ITEM_BY_ID[id]?.flags?.includes(flag)) n++;
  return n;
}

/** Blast size for n stacked copies: +15% per extra one, so ten do not cover the whole screen. */
export const stackRadius = (n: number) => 1 + 0.15 * (n - 1);

export const PLAYER_RADIUS = 0.4;
/** Body size: every Liquid Cat takes 20% off, down to 40%. */
export const bodyScale = (world: World): number => Math.max(0.4, 0.8 ** flagCount(world, "tiny"));
/** Healing stops here: max HP, or more with Canned Tuna. */
export const hpCap = (world: World): number => maxHpOf(world.stats) * (1 + 0.3 * flagCount(world, "overheal"));

/**
 * Growth never stops, but past `knee` (0.5 = +50%) it slows down. For the few
 * things that break the game when they get huge: running speed and attack area.
 */
export const soft = (bonus: number, knee: number): number => (bonus <= knee ? bonus : knee + knee * Math.log(1 + (bonus - knee) / knee));

// Derived values. Kept as small pure functions so the HUD can show them too.
const BASE_SPEED = 5.5;
export const damageMult = (s: Stats) => Math.max(0.2, s.str / 10);
export const moveSpeed = (s: Stats) => BASE_SPEED * Math.max(0.3, 1 + soft((s.agi - 10) * 0.03, 0.5));
export const cooldownMult = (s: Stats) => 100 / (100 + Math.max(-60, (s.dex - 10) * 4));
export const areaMult = (s: Stats) => Math.max(0.5, 1 + soft((s.int - 10) * 0.04, 0.8));
export const maxHpOf = (s: Stats) => Math.max(20, 70 + s.vit * 3);
export const regenOf = (s: Stats) => Math.max(0, 0.6 + s.regen);
export const critChance = (s: Stats) => Math.min(1, Math.max(0, s.luk * 0.01));
/** Crits deal double; luck beyond a 100% chance makes them hit harder still. */
export const critDamage = (s: Stats) => 2 + Math.max(0, s.luk * 0.01 - 1);
/** Share of a hit that gets through. Each point of defence is worth less than the last, so it never reaches zero. */
export const damageTaken = (s: Stats) => (s.def >= 0 ? 10 / (10 + s.def) : 1 - s.def * 0.1);
/** Upward speed of a jump under `gravity`; a plain jump clears a car or a mob. */
export const GRAVITY = 26;
export const jumpSpeed = (s: Stats) => Math.sqrt(2 * GRAVITY * 1.7 * Math.max(0.4, 1 + s.jumpH / 100));
export const dashTime = (s: Stats) => 0.2 * Math.max(0.5, 1 + s.dashLen / 100);
export const dashCooldown = (s: Stats) => Math.max(0.6, 2.4 * (1 + s.dashCd / 100));
export const maxDashes = (s: Stats) => 1 + Math.max(0, Math.floor(s.dashes));
