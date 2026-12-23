import klSource from "../../../content/events.txt?raw";
import catSource from "../../../content/events_cat.txt?raw";
import { parseEvents } from "./eventParser";
import { ITEMS } from "./items";
import { ENEMIES } from "./enemies";
import { CAT_ENEMY_ALIAS, CAT_ITEM_ALIAS } from "./catSkin";
import type { Theme } from "./theme";
import type { EventDef } from "./types";

const ids = { itemIds: new Set(ITEMS.map((i) => i.id)), enemyIds: new Set(ENEMIES.map((e) => e.id)) };
const kl = parseEvents(klSource, ids);
const cat = parseEvents(catSource, { ...ids, itemAlias: CAT_ITEM_ALIAS, enemyAlias: CAT_ENEMY_ALIAS });

for (const e of kl.errors) console.warn(`[events.txt] ${e}`);
for (const e of cat.errors) console.warn(`[events_cat.txt] ${e}`);

export const EVENTS_BY_THEME: Record<Theme, EventDef[]> = { cat: cat.events, kl: kl.events };
export const EVENT_ERRORS_BY_THEME: Record<Theme, string[]> = { cat: cat.errors, kl: kl.errors };
/** KL events (kept for old callers). */
export const EVENTS: EventDef[] = kl.events;
export const EVENT_ERRORS: string[] = kl.errors;
