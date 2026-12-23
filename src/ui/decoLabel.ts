import { EXTRAS, EYES, HATS, OUTFITS, type Choice } from "../game/render/avatar";
import { getLang } from "../i18n/lang";

const SLOTS: Record<string, Choice[]> = { hat: HATS, eyes: EYES, outfit: OUTFITS, extra: EXTRAS };

/** "hat:banana" → "🍌 香蕉皮头套". */
export function decoLabel(id: string): string {
  const [slot = "", key = ""] = id.split(":");
  const c = SLOTS[slot]?.find((x) => x.id === key);
  if (!c) return id;
  return `${c.icon} ${getLang() === "en" ? c.en : c.zh}`;
}
