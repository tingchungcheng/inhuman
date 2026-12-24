import * as THREE from "three";
import { buildAvatar, defaultProfile, type Profile } from "../game/render/avatar";
import { type Model, type Role } from "../game/render/characters";
import { iconUrl, type Look } from "../game/render/icons";
import { subject } from "./enemyPortrait";
import { photograph } from "./photo";

/** What the picture shows: only the head, only the clothes, or everything. */
type Crop = "head" | "clothes" | "full";
type Wear = Pick<Profile, "species" | "color" | "hat" | "eyes" | "outfit" | "extra">;

/** Nearly from the front, so the face shows. */
const VIEW = new THREE.Vector3(0.4, 0.22, 1).normalize();
const INK = "#1d1530";
/** Picture size per look: pixel pictures are shown at 1x or 2x of this. */
const SIZE: Record<Look, number> = { pixel: 30, hd: 180 };
const CROPS: Record<Crop, (r: Role) => boolean> = {
  head: (r) => r === "head",
  clothes: (r) => r !== "head",
  full: () => true,
};
/** Things in the hand or around the body need more than the head. */
const EXTRA_CROP: Record<string, Crop> = { bobba: "full", slipper: "full", aura: "full", chain: "full" };
/** Worn on the back, so photographed from behind. */
const FROM_BEHIND = new Set(["cape", "rider"]);

const shots = new Map<string, string>();

/** Dark sticker outline like the drawn icons have. */
export function outlined(photo: HTMLCanvasElement, look: Look): HTMLCanvasElement {
  const n = photo.width;
  const edge = look === "pixel" ? 1 : 7;
  const make = () => {
    const c = document.createElement("canvas");
    c.width = c.height = n;
    return c.getContext("2d")!;
  };
  const shade = make();
  shade.drawImage(photo, 0, 0);
  shade.globalCompositeOperation = "source-in";
  shade.fillStyle = INK;
  shade.fillRect(0, 0, n, n);
  const out = make();
  const steps = look === "pixel" ? 4 : 24;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    out.drawImage(shade.canvas, Math.cos(a) * edge, Math.sin(a) * edge);
  }
  out.drawImage(photo, 0, 0);
  return out.canvas;
}

function photo(wear: Wear, crop: Crop, look: Look, behind = false): string | undefined {
  const key = [look, crop, wear.species, wear.color, wear.hat, wear.eyes, wear.outfit, wear.extra].join("|");
  const hit = shots.get(key);
  if (hit) return hit;
  const all = buildAvatar({ ...defaultProfile(), ...wear });
  const model: Model = { ...all, parts: all.parts.filter((p) => CROPS[crop](p.role)) };
  const style = { size: SIZE[look], smooth: look === "hd", view: VIEW, margin: 0.1, finish: (c: HTMLCanvasElement) => outlined(c, look).toDataURL() };
  const url = photograph([subject(key, model, behind ? Math.PI : 0)], style).get(key);
  if (url) shots.set(key, url);
  return url;
}

const PLAIN: Wear = { species: "cat", color: 0, hat: "none", eyes: "normal", outfit: "none", extra: "none" };

/** Head of a character with everything it wears on it. */
export const headPhoto = (p: Wear, look: Look) => photo({ ...p, outfit: "none", extra: EXTRA_CROP[p.extra] ? "none" : p.extra }, "head", look);

/** Picture of a decoration, "slot:id", photographed on a plain cat. */
export function decoPhoto(id: string, look: Look): string | undefined {
  const [slot = "", key = ""] = id.split(":");
  if (key === "none") return iconUrl("none", look);
  if (slot === "species") return photo({ ...PLAIN, species: key as Wear["species"] }, "head", look);
  const crop = slot === "outfit" ? "clothes" : slot === "extra" ? (EXTRA_CROP[key] ?? "head") : "head";
  return photo({ ...PLAIN, [slot]: key }, crop, look, slot === "outfit" && FROM_BEHIND.has(key));
}
