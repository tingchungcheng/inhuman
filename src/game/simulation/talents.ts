import { CHEST_ITEMS } from "../content/items";
import { REDS, itemRarity } from "../content/rarity";
import { TALENT, TALENTS, type TalentId, type Talents } from "../content/talents";
import { tr } from "../../i18n/lang";
import { addEffect, toast } from "./entities";
import { healPercent } from "./heal";
import { chestChoices, openChoice, redName } from "./progression";
import { giveRed } from "./red";
import { maxDashes, maxHpOf, recomputeStats } from "./stats";
import type { World } from "./types";

export const rankOf = (world: { talents?: Talents }, id: TalentId): number => world.talents?.[id] ?? 0;

/** What a new level brings: called for the first one, and for each one behind a portal. */
export function readyTalents(world: World): void {
  world.gear.guard = rankOf(world, "guard") ? TALENT.guard : 0;
  world.rerolls = rankOf(world, "reroll") ? TALENT.reroll : 0;
}

/** Gives a run that is about to begin the talents bought for it. They stay the same until it ends. */
export function applyTalents(world: World, talents: Talents): void {
  world.talents = { ...talents };
  for (const t of TALENTS) if (t.stat) world.baseStats[t.stat.stat] += t.stat.v * rankOf(world, t.id);
  world.baseStats.dashes += rankOf(world, "dash");
  recomputeStats(world);
  world.player.hp = maxHpOf(world.stats);
  world.player.dashes = maxDashes(world.stats);
  readyTalents(world);
  if (rankOf(world, "gift")) {
    const purple = CHEST_ITEMS.filter((id) => itemRarity(id) === "purple");
    openChoice(world, { kind: "chest", title: tr("见面礼", "Welcome gift"), items: world.rng.sample(purple, chestChoices(world)) });
  }
  if (rankOf(world, "ult") && !world.red) {
    const { id } = world.rng.pick(REDS);
    giveRed(world, id);
    toast(world, tr(`{crown} 开局大招：${redName(id)}`, `{crown} Starting Ult: ${redName(id)}`), "#ff3b3b");
  }
}

/** The boss is here: a bite before the fight. */
export function snackBeforeBoss(world: World): void {
  if (!rankOf(world, "snack")) return;
  healPercent(world, TALENT.snack);
}

/** One More Dance: called when the player would die. True if saved, once per run. */
export function tryOneMore(world: World): boolean {
  if (!rankOf(world, "life") || world.lifeUsed || world.training || world.tutorial) return false;
  world.lifeUsed = true;
  const p = world.player;
  p.hp = maxHpOf(world.stats) * TALENT.life;
  p.invulnT = 3;
  for (const e of world.enemies) {
    const d = Math.hypot(e.x - p.x, e.z - p.z) || 1;
    if (e.dead || e.boss || d > 6) continue;
    e.kbX += ((e.x - p.x) / d) * 30;
    e.kbZ += ((e.z - p.z) / d) * 30;
  }
  addEffect(world, "ring", p.x, p.z, 0.9, { y: p.y, radius: 6, color: "#ffd23f" });
  world.screenShake = 1;
  toast(world, tr("{heart} 还能再跳一支舞！", "{heart} One more dance!"), "#ffd23f");
  return true;
}

/** Not Done Yet: an elite or boss is down. */
export function talentsOnKill(world: World, big: boolean): void {
  const r = world.red;
  if (!big || !r || r.cd <= 0 || !rankOf(world, "refresh")) return;
  r.cd = 0;
  const p = world.player;
  addEffect(world, "text", p.x, p.z, 1, { y: p.y + 0.5, text: tr("大招好了！", "Ult ready!"), color: "#ff6b6b", big: true });
}
