import * as THREE from "three";

/**
 * 2D animated weapon sprites (cat stage).
 *   src/assets/sprites/cat/<weaponId>.gif / .png   original pixel art (committed)
 *   src/assets/gif/<weaponId>.gif / .png            GIFs from Tenor (see CREDITS.md), override the above
 * The .png is a horizontal strip of square frames for the 3D game; the .gif is for the UI.
 */
const base = import.meta.glob("../../assets/sprites/cat/*.{gif,png}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const mine = import.meta.glob("../../assets/gif/*.{gif,png}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

function index(files: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [path, url] of Object.entries(files)) {
    const name = path.split("/").pop() ?? "";
    out[name] = url;
  }
  return out;
}
const mobs = import.meta.glob("../../assets/mobs/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const MOBS = index(mobs);
/** Cat stage enemies drawn as GIF stickers instead of voxel models (src/assets/mobs/<enemyId>.png). */
export const mobStripUrl = (id: string): string | undefined => MOBS[`${id}.png`];
const BASE = index(base);
const MINE = index(mine);
const find = (file: string): string | undefined => MINE[file] ?? BASE[file];

export const weaponGif = (id: string): string | undefined => find(`${id}.gif`);
export const weaponStripUrl = (id: string): string | undefined => find(`${id}.png`);

interface Anim {
  material: THREE.SpriteMaterial;
  frames: number;
  fps: number;
  /** GIF stickers are drawn a bit bigger than the pixel sprites. */
  scale: number;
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

  draw(id: string, x: number, y: number, z: number, size: number, rot = 0): boolean {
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
    s.material = a.material;
    a.material.rotation = 0;
    s.visible = true;
    s.position.set(x, y, z);
    s.scale.set(size * a.scale, size * a.scale, 1);
    void rot;
    return true;
  }

  /** Like draw, but semi-transparent (pop-ups and impact bursts). Drawn on top of the map. */
  drawFaded(id: string, x: number, y: number, z: number, size: number, opacity: number): boolean {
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
    if (m.map !== a.material.map) {
      m.map = a.material.map;
      m.needsUpdate = true;
    }
    m.opacity = Math.max(0, Math.min(1, opacity));
    s.visible = true;
    s.position.set(x, y, z);
    s.scale.set(size * a.scale, size * a.scale, 1);
    return true;
  }

  end(): void {
    for (let i = this.used; i < this.sprites.length; i++) this.sprites[i]!.visible = false;
    for (let i = this.fxUsed; i < this.fx.length; i++) this.fx[i]!.visible = false;
  }

  dispose(): void {
    for (const s of this.fx) s.material.dispose();
    for (const a of this.anims.values()) {
      a?.material.map?.dispose();
      a?.material.dispose();
    }
  }
}
