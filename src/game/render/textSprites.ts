import * as THREE from "three";
import { drawIcon, getLook, splitIcons } from "./icons";

/**
 * Text placeholders: every enemy, bullet and sign is drawn from cached canvas
 * textures. Swapping these for real art later only touches the renderer.
 */

export const FONT_STACK =
  '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", "WenQuanYi Zen Hei", "Hiragino Sans GB", sans-serif';

export interface TextStyle {
  color: string;
  outline?: string;
  bg?: string; // pill background
  border?: string;
  size?: number; // font px on the canvas
  bold?: boolean;
}

export interface TextMaterial {
  material: THREE.SpriteMaterial;
  aspect: number; // width / height
}

const cache = new Map<string, TextMaterial>();

export function textMaterial(text: string, style: TextStyle): TextMaterial {
  const parts = splitIcons(text);
  const pics = parts.some((p) => typeof p !== "string");
  const key = `${pics ? getLook() : ""}|${text}|${style.color}|${style.outline ?? ""}|${style.bg ?? ""}|${style.border ?? ""}|${style.size ?? 64}|${style.bold ?? true}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = style.size ?? 64;
  const font = `${style.bold === false ? "" : "bold "}${size}px ${FONT_STACK}`;
  const measure = document.createElement("canvas").getContext("2d");
  if (!measure) throw new Error("2D canvas unavailable");
  measure.font = font;
  const pic = Math.max(20, Math.round((size * 1.2) / 20) * 20); // whole steps of the 20-pixel art
  const widths = parts.map((p) => (typeof p === "string" ? measure.measureText(p).width : pic));
  const textW = Math.max(size * 0.6, widths.reduce((a, b) => a + b, 0));
  const padX = style.bg ? size * 0.45 : size * 0.18;
  const padY = style.bg ? size * 0.28 : size * 0.18;
  const w = Math.ceil(textW + padX * 2);
  const h = Math.ceil(Math.max(size * 1.15, pics ? pic : 0) + padY * 2);

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  ctx.font = font;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  if (style.bg) {
    const r = Math.min(h / 2, size * 0.5);
    ctx.fillStyle = style.bg;
    ctx.beginPath();
    ctx.roundRect(2, 2, w - 4, h - 4, r);
    ctx.fill();
    if (style.border) {
      ctx.lineWidth = Math.max(3, size * 0.08);
      ctx.strokeStyle = style.border;
      ctx.stroke();
    }
  }
  let x = (w - widths.reduce((a, b) => a + b, 0)) / 2;
  const y = h / 2 + size * 0.04;
  const at = widths.map((pw) => (x += pw) - pw);
  if (style.outline) {
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(4, size * 0.16);
    ctx.strokeStyle = style.outline;
    parts.forEach((p, i) => typeof p === "string" && ctx.strokeText(p, at[i]!, y));
  }
  ctx.fillStyle = style.color;
  parts.forEach((p, i) => typeof p === "string" && ctx.fillText(p, at[i]!, y));

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  parts.forEach((p, i) => {
    if (typeof p === "string") return;
    const draw = () => {
      drawIcon(ctx, p.icon, Math.round(at[i]!) + pic / 2, Math.round(h / 2), pic, draw);
      tex.needsUpdate = true;
    };
    draw();
  });
  tex.anisotropy = 1;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  const material = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const entry = { material, aspect: w / h };
  cache.set(key, entry);

  // Damage numbers etc. can create many entries; keep the cache bounded.
  if (cache.size > 900) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) {
      const old = cache.get(oldest);
      old?.material.map?.dispose();
      old?.material.dispose();
      cache.delete(oldest);
    }
  }
  return entry;
}

/** Pool of sprites reused every frame. */
export class SpritePool {
  private sprites: THREE.Sprite[] = [];
  private used = 0;

  constructor(private readonly parent: THREE.Object3D, private readonly renderOrder = 10) {}

  begin(): void {
    this.used = 0;
  }

  draw(tm: TextMaterial, x: number, y: number, z: number, height: number): THREE.Sprite {
    let s = this.sprites[this.used];
    if (!s) {
      s = new THREE.Sprite(tm.material);
      s.renderOrder = this.renderOrder;
      this.parent.add(s);
      this.sprites.push(s);
    }
    this.used++;
    s.material = tm.material;
    s.visible = true;
    s.position.set(x, y, z);
    s.scale.set(height * tm.aspect, height, 1);
    return s;
  }

  end(): void {
    for (let i = this.used; i < this.sprites.length; i++) {
      const s = this.sprites[i];
      if (s) s.visible = false;
    }
  }
}
