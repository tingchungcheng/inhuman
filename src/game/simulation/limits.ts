import { BAG_PER_STAGE, CAMPAIGN, WEAPON_LEVELS_PER_STAGE, orderOf } from "../content/stages";
import { MAX_ITEMS } from "../content/items";
import { MAX_WEAPON_LEVEL } from "../content/weapons";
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
