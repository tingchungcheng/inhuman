import * as THREE from "three";

/**
 * Living things as flat pixel pictures for Pixel 2.5D.
 * src/assets/events/<id>.png is a strip of square cells, feet at the bottom centre
 * (drawn by scripts/event_sprites.py). In Full 3D the same creature is its block model.
 */
const FILES = import.meta.glob<string>("../../assets/events/*.png", { eager: true, query: "?url", import: "default" });
const ART = new Map(Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/|\.png$/g, ""), url]));
const FPS = 6;

const sheets = new Map<string, { material: THREE.SpriteMaterial; frames: number }>();

export const hasFlatArt = (id: string): boolean => ART.has(id);

/** A picture that always faces the camera, `size` units wide, standing on its position. Shared per id: do not dispose the material. */
export function flatSprite(id: string, size: number): THREE.Sprite {
  let sheet = sheets.get(id);
  if (!sheet) {
    const material = new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.4 });
    const made = { material, frames: 1 };
    sheet = made;
    sheets.set(id, made);
    new THREE.TextureLoader().load(ART.get(id)!, (tex) => {
      tex.magFilter = tex.minFilter = THREE.NearestFilter;
      tex.colorSpace = THREE.SRGBColorSpace;
      const img = tex.image as { width: number; height: number };
      made.frames = Math.max(1, Math.round(img.width / img.height));
      tex.repeat.set(1 / made.frames, 1);
      tex.wrapS = THREE.RepeatWrapping;
      material.map = tex;
      material.visible = true;
      material.needsUpdate = true;
    });
    material.visible = false; // no white square while it loads
  }
  const s = new THREE.Sprite(sheet.material);
  s.center.set(0.5, 0);
  s.scale.set(size, size, 1);
  return s;
}

/** Plays every flat picture; call once a frame. */
export function playFlatArt(time: number): void {
  for (const { material, frames } of sheets.values()) if (material.map) material.map.offset.x = (Math.floor(time * FPS) % frames) / frames;
}
