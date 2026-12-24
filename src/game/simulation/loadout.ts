import { ITEMS, ITEM_BY_ID, MAX_ITEMS } from "../content/items";
import { REDS, RED_BY_ID } from "../content/rarity";
import { MAIN_WEAPONS, MAX_WEAPONS, MAX_WEAPON_LEVEL, WEAPONS, WEAPON_BY_ID } from "../content/weapons";

/** A build put together by hand in the training ground. Follows the same limits as a real run. */
export interface Loadout {
  weapons: { id: string; level: number }[];
  items: string[];
  red: string | null;
}
export type GearKind = "weapon" | "item" | "red";
/** Why a change did something other than the obvious: slots full, or the other main cat had to leave. */
export type PlaceNote = "full" | "mainSwapped" | null;
export interface PlaceResult {
  loadout: Loadout;
  note: PlaceNote;
}

export const DEFAULT_LOADOUT: Loadout = { weapons: [{ id: "boleh", level: 1 }], items: [], red: null };
export const EMPTY_LOADOUT: Loadout = { weapons: [], items: [], red: null };

const isMain = (id: string) => MAIN_WEAPONS.includes(id);

/** How many of this are equipped. Only items stack; each copy takes a slot. */
export function countGear(l: Loadout, kind: GearKind, id: string): number {
  if (kind === "item") return l.items.filter((x) => x === id).length;
  return (kind === "weapon" ? l.weapons.some((w) => w.id === id) : l.red === id) ? 1 : 0;
}

/** Swap two positions of a gap-free list; a target past the end means the last place. */
function move<T>(list: readonly T[], from: number, to: number): T[] {
  const out = [...list];
  const t = Math.min(to, out.length - 1);
  [out[from], out[t]] = [out[t]!, out[from]!];
  return out;
}

function placeWeapon(l: Loadout, id: string, slot?: number): PlaceResult {
  const from = l.weapons.findIndex((w) => w.id === id);
  if (from >= 0) return { loadout: slot === undefined ? l : { ...l, weapons: move(l.weapons, from, slot) }, note: null };
  const weapons = [...l.weapons];
  const rival = isMain(id) ? weapons.findIndex((w) => isMain(w.id)) : -1;
  let at = slot !== undefined && slot < weapons.length ? slot : rival;
  if (at < 0) {
    if (weapons.length >= MAX_WEAPONS) return { loadout: l, note: "full" };
    at = weapons.length;
  }
  // a replacement keeps the level of what it replaces, so builds stay comparable
  weapons[at] = { id, level: weapons[at]?.level ?? 1 };
  if (rival >= 0 && rival !== at) weapons.splice(rival, 1);
  return { loadout: { ...l, weapons }, note: rival >= 0 ? "mainSwapped" : null };
}

function placeItem(l: Loadout, id: string, slot?: number, from?: number): PlaceResult {
  if (from !== undefined && l.items[from] === id) return { loadout: slot === undefined ? l : { ...l, items: move(l.items, from, slot) }, note: null };
  const items = [...l.items];
  if (slot !== undefined && slot < items.length) items[slot] = id;
  else if (items.length < MAX_ITEMS) items.push(id);
  else return { loadout: l, note: "full" };
  return { loadout: { ...l, items }, note: null };
}

/**
 * Put gear into a slot (replacing what is there), or into the first free one when no slot is given.
 * `from` is the item slot it was dragged out of; without it an item is a new copy.
 */
export function place(l: Loadout, kind: GearKind, id: string, slot?: number, from?: number): PlaceResult {
  if (kind === "weapon") return placeWeapon(l, id, slot);
  if (kind === "item") return placeItem(l, id, slot, from);
  return { loadout: { ...l, red: id }, note: null };
}

/** Take gear off. For items, `at` says which slot, so the other copies stay. */
export function remove(l: Loadout, kind: GearKind, id: string, at = l.items.indexOf(id)): Loadout {
  if (kind === "weapon") return { ...l, weapons: l.weapons.filter((w) => w.id !== id) };
  if (kind === "item") return { ...l, items: l.items.filter((x, i) => !(i === at && x === id)) };
  return l.red === id ? { ...l, red: null } : l;
}

export function setLevel(l: Loadout, id: string, level: number): Loadout {
  const lv = Math.max(1, Math.min(MAX_WEAPON_LEVEL, level));
  return { ...l, weapons: l.weapons.map((w) => (w.id === id ? { id, level: lv } : w)) };
}

export function randomLoadout(rand: () => number = Math.random): Loadout {
  const shuffled = <T,>(a: readonly T[]) => a.map((v) => ({ v, k: rand() })).sort((x, y) => x.k - y.k).map((x) => x.v);
  let l = EMPTY_LOADOUT;
  for (const w of shuffled(WEAPONS)) {
    if (l.weapons.length >= MAX_WEAPONS) break;
    if (isMain(w.id) && l.weapons.some((x) => isMain(x.id))) continue;
    l = place(l, "weapon", w.id).loadout;
  }
  l = { ...l, weapons: l.weapons.map((w) => ({ ...w, level: MAX_WEAPON_LEVEL })) };
  return { ...l, items: shuffled(ITEMS).slice(0, 5).map((i) => i.id), red: shuffled(REDS)[0]?.id ?? null };
}

/** Rebuild a saved loadout through the rules, dropping anything the game no longer has. */
export function cleanLoadout(raw: unknown): Loadout {
  const r = (raw ?? {}) as Partial<Loadout>;
  let l = EMPTY_LOADOUT;
  for (const w of Array.isArray(r.weapons) ? r.weapons : []) {
    if (!w || !WEAPON_BY_ID[w.id]) continue;
    l = setLevel(place(l, "weapon", w.id).loadout, w.id, Math.round(Number(w.level)) || 1);
  }
  for (const id of Array.isArray(r.items) ? r.items : []) if (ITEM_BY_ID[id]) l = place(l, "item", id).loadout;
  if (r.red && RED_BY_ID[r.red]) l = { ...l, red: r.red };
  return l;
}
