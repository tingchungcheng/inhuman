import { CAT_IDS } from "../game/meta";
import { CAT_BY_ID } from "./mainCats";

/** The rooms of the cat corner and the talent tree, with everything in them. */
const PICS = import.meta.glob<string>(["../assets/cozy/*.webp", "../assets/talents/*.webp"], { eager: true, query: "?url", import: "default" });
export const ROOM_PIC = Object.fromEntries(CAT_IDS.map((c) => [c, PICS[`../assets/cozy/room_${c}.webp`]!])) as Record<(typeof CAT_IDS)[number], string>;

const kept: HTMLImageElement[] = [];
let ready = false;
let job: Promise<void> | null = null;

/** Small pictures are part of the code and big ones are not, so without this a cat's eyes would show before the cat. */
export function loadCozyArt(): Promise<void> {
  return (job ??= Promise.all(
    [...Object.values(PICS), ...CAT_IDS.map((c) => CAT_BY_ID[c].portrait)].map((src) => {
      const img = new Image();
      img.src = src;
      kept.push(img);
      return img.decode().catch(() => undefined); // a missing picture must not lock the room
    }),
  ).then(() => void (ready = true)));
}
export const cozyArtReady = () => ready;
