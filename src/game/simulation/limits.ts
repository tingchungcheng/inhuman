import { RARITY_BY_LEVEL, RARITY_SHARES, RED_BY_ID, type Shares } from "../content/rarity";
import { BAG_PER_STAGE, CAMPAIGN, RED_GROWTH, WEAPON_LEVELS_PER_STAGE, WEAPON_SLOTS, orderOf } from "../content/stages";
import { MAX_ITEMS } from "../content/items";
import { MAX_WEAPONS, MAX_WEAPON_LEVEL } from "../content/weapons";
import type { World } from "./types";

/** How many big stages of this run came before this one. */
function stagesBefore(world: Pick<World, "stage" | "training">): number {
  if (!world.stage || world.training) return 0;
  const here = world.stage.stage;
  return new Set(CAMPAIGN.slice(0, orderOf(world.stage)).map((r) => r.stage).filter((s) => s !== here)).size;
}

/** Item slots: they grow with every big stage, so a long run keeps finding room. */
export const bagSize = (world: Pick<World, "stage" | "training">): number => MAX_ITEMS + BAG_PER_STAGE * stagesBefore(world);
/** Highest weapon level: awakened at 8, then more damage per level, further with every big stage. */
export const weaponCap = (world: Pick<World, "stage" | "training">): number => MAX_WEAPON_LEVEL + WEAPON_LEVELS_PER_STAGE * stagesBefore(world);

type Place = Pick<World, "stage" | "training">;
/** The entry of a list that goes level by level through the run; null outside of the campaign. */
export const byLevel = <T,>(world: Place, list: readonly T[]): T | null =>
  world.stage && !world.training ? list[Math.min(orderOf(world.stage), list.length - 1)]! : null;

/** How many weapons can be held here. */
export const weaponSlots = (world: Place): number => byLevel(world, WEAPON_SLOTS) ?? MAX_WEAPONS;
/** How often each rarity comes up here. */
export const rarityShares = (world: Place): Shares => byLevel(world, RARITY_BY_LEVEL) ?? RARITY_SHARES;

/** Big stages since the first red power could be won. */
const redStages = (world: Place): number => Math.max(0, stagesBefore(world) - 1);
/** Damage of red powers, on top of the player's level. */
export const redPower = (world: Place): number => 1 + RED_GROWTH.damage * redStages(world);
export const redCooldown = (world: Place, id: string): number => (RED_BY_ID[id]?.cooldown ?? 1) * Math.max(0.5, 1 - RED_GROWTH.cooldown * redStages(world));
