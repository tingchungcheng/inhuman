import * as THREE from "three";

/**
 * 2D animated weapon sprites (cat stage).
 *   src/assets/sprites/cat/<weaponId>.gif / .png   original pixel art (committed)
 *   src/assets/gif/<weaponId>.gif or .webp / .png   GIFs from Tenor (see CREDITS.md), override the above
 * The .png is a horizontal strip of square frames for the 3D game; the .gif or .webp is for the UI.
 */
const base = import.meta.glob("../../assets/sprites/cat/*.{gif,png}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const mine = import.meta.glob("../../assets/gif/*.{gif,webp,png}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

function index(files: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [path, url] of Object.entries(files)) {
    const name = path.split("/").pop() ?? "";
    out[name] = url;
  }
  return out;
}
const mobs = import.meta.glob("../../assets/mobs/*.{gif,png}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const MOBS = index(mobs);
/** Cat stage enemies drawn as GIF stickers instead of voxel models (src/assets/mobs/<enemyId>.png). */
export const mobStripUrl = (id: string): string | undefined => MOBS[`${id}.png`];
/** The same sticker as a GIF, for the UI. */
export const mobGif = (id: string): string | undefined => MOBS[`${id}.gif`];
const RED = index(import.meta.glob("../../assets/red/sprites/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>);
/** Stickers used inside the red powers (packed by scripts/red_sprites.py). */
export const redStripUrl = (id: string): string | undefined => RED[`${id}.png`];
const BASE = index(base);
const MINE = index(mine);
const find = (file: string): string | undefined => MINE[file] ?? BASE[file];

export const weaponGif = (id: string): string | undefined => MINE[`${id}.webp`] ?? find(`${id}.gif`);
export const weaponStripUrl = (id: string): string | undefined => find(`${id}.png`);

interface Anim {
  material: THREE.SpriteMaterial;
  frames: number;
  fps: number;
  /** GIF stickers are drawn a bit bigger than the pixel sprites. */
  scale: number;
  mirror?: THREE.Texture;
  mirrorMaterial?: THREE.SpriteMaterial;
}

/** Billboard sprites that play a strip animation. One material per weapon. */
export class AnimSpritePool {
  private anims = new Map<string, Anim | null>();
  private sprites: THREE.Sprite[] = [];
  private used = 0;
  /** Sprites with their own material so each can fade on its own. */
  private fx: THREE.Sprite[] = [];
  private fxUsed = 0;
  private loader = new THREE.TextureLoader();

  constructor(
    private parent: THREE.Object3D,
    private resolve: (id: string) => string | undefined = weaponStripUrl,
    private gifScale = (id: string): number => (MINE[`${id}.png`] ? 1.5 : 1),
  ) {}

  private anim(id: string): Anim | null {
    if (this.anims.has(id)) return this.anims.get(id)!;
    const url = this.resolve(id);
    if (!url) {
      this.anims.set(id, null);
      return null;
    }
    const material = new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.4, depthWrite: false });
    const a: Anim = { material, frames: 1, fps: 8, scale: this.gifScale(id) };
    this.loader.load(url, (tex) => {
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.colorSpace = THREE.SRGBColorSpace;
      const img = tex.image as { width: number; height: number };
      a.frames = Math.max(1, Math.round(img.width / img.height));
      tex.repeat.set(1 / a.frames, 1);
      tex.wrapS = THREE.RepeatWrapping;
      material.map = tex;
      material.needsUpdate = true;
    });
    this.anims.set(id, a);
    return a;
  }

  has(id: string): boolean {
    return this.anim(id) !== null;
  }

  begin(time: number): void {
    this.used = 0;
    this.fxUsed = 0;
    for (const a of this.anims.values()) {
      if (a?.material.map) a.material.map.offset.x = (Math.floor(time * a.fps) % a.frames) / a.frames;
    }
  }

  draw(id: string, x: number, y: number, z: number, size: number, flip = false): boolean {
    const a = this.anim(id);
    if (!a || !a.material.map) return false;
    let s = this.sprites[this.used];
    if (!s) {
      s = new THREE.Sprite(a.material);
      s.renderOrder = 6;
      this.parent.add(s);
      this.sprites.push(s);
    }
    this.used++;
    if (flip) {
      const map = this.mirrored(a);
      a.mirrorMaterial ??= new THREE.SpriteMaterial({ map, transparent: true, alphaTest: 0.4, depthWrite: false });
      s.material = a.mirrorMaterial;
    } else s.material = a.material;
    s.visible = true;
    s.position.set(x, y, z);
    s.scale.set(size * a.scale, size * a.scale, 1);
    return true;
  }

  /** Like draw, but semi-transparent (pop-ups and impact bursts). Drawn on top of the map. */
  drawFaded(id: string, x: number, y: number, z: number, size: number, opacity: number, warp: { rot?: number; sx?: number; sy?: number; flip?: boolean } = {}): boolean {
    const a = this.anim(id);
    if (!a || !a.material.map) return false;
    let s = this.fx[this.fxUsed];
    if (!s) {
      s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false }));
      s.renderOrder = 8;
      this.parent.add(s);
      this.fx.push(s);
    }
    this.fxUsed++;
    const m = s.material;
    const map = warp.flip ? this.mirrored(a) : a.material.map;
    if (m.map !== map) {
      m.map = map;
      m.needsUpdate = true;
    }
    m.opacity = Math.max(0, Math.min(1, opacity));
    m.rotation = warp.rot ?? 0;
    s.visible = true;
    s.position.set(x, y, z);
    s.scale.set(size * a.scale * (warp.sx ?? 1), size * a.scale * (warp.sy ?? 1), 1);
    return true;
  }

  /** The same frame, seen in a mirror. */
  private mirrored(a: Anim): THREE.Texture {
    const src = a.material.map!;
    if (!a.mirror) {
      a.mirror = src.clone();
      a.mirror.needsUpdate = true;
    }
    a.mirror.repeat.set(-1 / a.frames, 1);
    a.mirror.offset.x = src.offset.x + 1 / a.frames;
    return a.mirror;
  }

  end(): void {
    for (let i = this.used; i < this.sprites.length; i++) this.sprites[i]!.visible = false;
    for (let i = this.fxUsed; i < this.fx.length; i++) this.fx[i]!.visible = false;
  }

  dispose(): void {
    for (const s of this.fx) s.material.dispose();
    for (const a of this.anims.values()) {
      a?.material.map?.dispose();
      a?.mirror?.dispose();
      a?.mirrorMaterial?.dispose();
      a?.material.dispose();
    }
  }
}
