import { ITEM_BY_ID } from "./content/items";
import { RED_BY_ID } from "./content/rarity";
import { parseStageRef } from "./content/stages";
import { WEAPON_BY_ID } from "./content/weapons";
import type { Banked } from "./meta";
import type { Carry } from "./simulation/campaign";

/** The run in progress, written every time a portal is taken. */
export interface RunSave {
  carry: Carry;
  banked: Banked;
}

const RUN_KEY = "inhuman.run.v1";

export function saveRun(s: RunSave): void {
  try {
    localStorage.setItem(RUN_KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable: the run only lives as long as the page */
  }
}

/** Null when there is no run to go on with, or its level no longer exists. */
export function loadRun(): RunSave | null {
  try {
    const s = JSON.parse(localStorage.getItem(RUN_KEY) ?? "null") as RunSave | null;
    if (!s?.banked || !parseStageRef(s.carry?.to ?? null)) return null;
    // an update may have taken things out of the game
    const weapons = s.carry.weapons.filter((w) => WEAPON_BY_ID[w.id]);
    const items = s.carry.items.filter((id) => ITEM_BY_ID[id]);
    const queue = s.carry.queue.filter((c) => (c.kind === "chest" ? c.items.every((id) => ITEM_BY_ID[id]) : c.kind === "swap" ? !!ITEM_BY_ID[c.newItem] : c.kind === "red" && !!RED_BY_ID[c.id]));
    return { ...s, carry: { ...s.carry, weapons, items, queue } };
  } catch {
    return null;
  }
}

export function clearRun(): void {
  try {
    localStorage.removeItem(RUN_KEY);
  } catch {
    /* nothing was saved */
  }
}
