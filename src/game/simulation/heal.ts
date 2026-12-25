import { getTheme } from "../content/theme";
import { SNACKS } from "../content/stages";
import { byLevel } from "./limits";
import { tr } from "../../i18n/lang";
import { addEffect, toast } from "./entities";
import { flagCount, hpCap, maxHpOf, regenOf } from "./stats";
import type { World } from "./types";

/** HP restored by a snack dropped on the ground. */
export const SNACK_HEAL = 0.25;
const SNACK_CHANCE = 0.008;
const CALM_AFTER = 5;
const AID_BELOW = 0.3;
const AID_COOLDOWN = 60;

/** Hits and kills heal at most this often each, so a crowd is not endless HP. */
export const HEALS_PER_SECOND = 2;

/** Restores HP up to the cap and floats the amount above the player. For trickles; anything that heals in one go uses healOnce. */
export function healPlayer(world: World, amount: number): number {
  const p = world.player;
  const got = Math.min(hpCap(world) - p.hp, amount);
  if (got <= 0 || p.hp <= 0) return 0;
  p.hp += got;
  // trickles (a bit per kill, a bit per second) add up into one number
  p.healAcc += got;
  if (p.healAcc >= 3) {
    addEffect(world, "heal", p.x, p.z, 0.9, { y: p.y, text: `+${Math.round(p.healAcc)}`, color: "#7CFC9A", big: p.healAcc >= 15 });
    p.healAcc = 0;
  }
  return got;
}

/** One heal: a snack, a kill, a weapon... The "more per heal" stat adds to each of these. */
export const healOnce = (world: World, amount: number): number => healPlayer(world, amount + world.stats.healPlus);
export const healPercent = (world: World, share: number): number => healOnce(world, maxHpOf(world.stats) * share);

export function healOnHit(world: World): void {
  if (world.stats.atkHeal <= 0 || world.gear.atkHealT > 0) return;
  world.gear.atkHealT = 1 / HEALS_PER_SECOND;
  healOnce(world, world.stats.atkHeal);
}
export function healOnKill(world: World): void {
  if (world.stats.killHeal <= 0 || world.gear.killHealT > 0) return;
  world.gear.killHealT = 1 / HEALS_PER_SECOND;
  healOnce(world, world.stats.killHeal);
}

/** Healing over time: base regeneration, plus Lick It Better while nothing hits you. */
export function updateHealing(world: World, dt: number): void {
  const p = world.player;
  p.calmT += dt;
  p.aidCdT = Math.max(0, p.aidCdT - dt);
  const max = maxHpOf(world.stats);
  p.hp = Math.max(p.hp, Math.min(hpCap(world), p.hp + regenOf(world.stats) * dt)); // no number for this one: it never stops
  const calm = p.calmT > CALM_AFTER ? flagCount(world, "calmHeal") : 0;
  if (calm > 0) healPlayer(world, max * 0.02 * calm * dt);
}

/** Called after the player was hit and survived. */
export function firstAid(world: World): void {
  const p = world.player;
  const n = flagCount(world, "firstAid");
  if (n === 0 || p.aidCdT > 0 || p.hp >= maxHpOf(world.stats) * AID_BELOW) return;
  p.aidCdT = AID_COOLDOWN * 0.8 ** (n - 1); // extra copies recharge faster
  healPercent(world, 0.4);
  addEffect(world, "ring", p.x, p.z, 0.8, { radius: 2.2, color: "#7CFC9A", y: p.y });
  toast(world, tr("急救箱：回复 40% 生命", "First aid: 40% HP restored"), "#7CFC00");
}

/** How likely a normal enemy drops a snack. Doubled when the player is in trouble. */
export function snackChance(world: World): number {
  const low = world.player.hp < maxHpOf(world.stats) * 0.4 ? 2 : 1;
  return SNACK_CHANCE * low * (byLevel(world, SNACKS) ?? 1) * (1 + flagCount(world, "snackDrops"));
}

export const snackName = (): string => (getTheme() === "cat" ? tr("小鱼干", "Dried fish") : tr("鸡饭", "Chicken rice"));
