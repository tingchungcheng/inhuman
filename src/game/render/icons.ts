/**
 * The game's own small pictures; the game shows no emoji (tests/icons.test.ts).
 * Each exists twice, drawn by scripts/icons.py: pixel art for Pixel 2.5D and a
 * smooth one for Full 3D. In React use <Ico n="coin" />; inside any game text,
 * signs in the world included, write {coin}.
 */
export type Look = "pixel" | "hd";

const files = import.meta.glob("../../assets/icons/{hd,pixel}/*", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const URLS: Record<Look, Record<string, string>> = { pixel: {}, hd: {} };
for (const [path, url] of Object.entries(files)) {
  const [dir, file] = path.split("/").slice(-2) as [Look, string];
  URLS[dir][file.replace(/\.\w+$/, "")] = url;
}

export const iconUrl = (name: string, look: Look): string | undefined => URLS[look][name];

// ---------------------------------------------------------------- current look

let look: Look = "pixel";
const listeners = new Set<() => void>();
export const getLook = () => look;
export const lookFor = (renderMode: "pixel" | "3d"): Look => (renderMode === "pixel" ? "pixel" : "hd");

/** Follows the render mode setting. */
export function setLook(next: Look): void {
  if (next === look) return;
  look = next;
  for (const fn of listeners) fn();
}

export function onLook(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// ---------------------------------------------------------------- pictures inside text

/** {coin}, or {hat:banana} for a character decoration. */
const TOKEN = /\{([a-z0-9_]+(?::[a-z0-9_]+)?)\}/;

/** "Lv 3 {coin}+20" → ["Lv 3 ", { icon: "coin" }, "+20"] */
export function splitIcons(text: string): (string | { icon: string })[] {
  return text
    .split(TOKEN)
    .map((s, i) => (i % 2 ? { icon: s } : s))
    .filter((s) => s !== "");
}

/** The same text without pictures, for tooltips and screen readers. */
export const plainText = (text: string): string =>
  splitIcons(text)
    .filter((s) => typeof s === "string")
    .join("")
    .replace(/ {2,}/g, " ")
    .trim();

// ---------------------------------------------------------------- pictures on a canvas

const images = new Map<string, HTMLImageElement>();

/** Picture for a canvas. `onReady` runs once if it still had to load. */
export function iconImage(name: string, onReady?: () => void): HTMLImageElement | null {
  const url = iconUrl(name, look);
  if (!url) return null;
  let img = images.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    images.set(url, img);
  }
  if (img.complete && img.naturalWidth) return img;
  if (onReady) img.addEventListener("load", onReady, { once: true });
  return null;
}

/** Draws a picture centred on (x, y); nothing until it has loaded. */
export function drawIcon(g: CanvasRenderingContext2D, name: string, x: number, y: number, size: number, onReady?: () => void): void {
  const img = iconImage(name, onReady);
  if (!img) return;
  g.imageSmoothingEnabled = look !== "pixel";
  g.drawImage(img, x - size / 2, y - size / 2, size, size);
  g.imageSmoothingEnabled = true;
}
