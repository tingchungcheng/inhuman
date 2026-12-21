import eventsSource from "../../../content/events.txt?raw";
import { parseEvents } from "./eventParser";
import { ITEMS } from "./items";
import { ENEMIES } from "./enemies";
import type { EventDef } from "./types";

const result = parseEvents(eventsSource, {
  itemIds: new Set(ITEMS.map((i) => i.id)),
  enemyIds: new Set(ENEMIES.map((e) => e.id)),
});

for (const e of result.errors) console.warn(`[events.txt] ${e}`);

export const EVENTS: EventDef[] = result.events;
export const EVENT_ERRORS: string[] = result.errors;
