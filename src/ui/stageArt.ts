import type { StageId } from "../game/content/stages";
import { tr } from "../i18n/lang";

/** In-game screenshots, src/assets/stages/<id>.webp. */
const PICTURES = import.meta.glob<string>("../assets/stages/*.webp", { eager: true, import: "default", query: "?url" });

export const stagePicture = (id: StageId): string | undefined => PICTURES[`../assets/stages/${id}.webp`];
export const comingSoon = () => tr("敬请期待", "Coming soon");
