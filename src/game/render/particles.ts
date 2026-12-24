import * as THREE from "three";
import type { GlowBatch } from "./characters";

/**
 * Presentation-only particle physics: sparks, voxel debris that bounces and
 * settles, dust puffs and ground marks. Never touches the simulation and uses
 * Math.random on purpose (it must not consume the game's seeded RNG).
 */

type Kind = "spark" | "chunk" | "dust" | "decal" | "ember";

interface Particle {
  kind: Kind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  spin: number;
  size: number;
  life: number;
  maxLife: number;
  color: THREE.Color;
  rest: boolean;
}

const MAX = 2600;
const GRAVITY = 22;

export class Particles {
  private list: Particle[] = [];
  private tmp = new THREE.Color();

  constructor(/** Floor under a point; y picks the level (on top of a car, or beside it). */
    private groundAt: (x: number, z: number, y?: number) => number) {}

  clear(): void {
    this.list.length = 0;
  }

  private add(p: Omit<Particle, "rest" | "rx" | "ry" | "rz"> & Partial<Pick<Particle, "rx" | "ry" | "rz">>): void {
    if (this.list.length >= MAX) {
      // drop the oldest resting debris first
      const i = this.list.findIndex((q) => q.rest || q.kind === "decal");
      this.list.splice(i >= 0 ? i : 0, 1);
    }
    this.list.push({ rx: 0, ry: Math.random() * 6.28, rz: 0, rest: false, ...p });
  }

  /** Hit sparks flying away from the attacker. */
  sparks(x: number, y: number, z: number, dirX: number, dirZ: number, color: string, n = 6, speed = 7): void {
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const a = Math.atan2(dirZ, dirX) + (Math.random() - 0.5) * 1.6;
      const s = speed * (0.5 + Math.random());
      this.add({
        kind: "spark", x, y, z,
        vx: Math.cos(a) * s, vy: 2 + Math.random() * 5, vz: Math.sin(a) * s,
        spin: 0, size: 0.06 + Math.random() * 0.05, life: 0.25 + Math.random() * 0.2, maxLife: 0.45,
        color: Math.random() < 0.5 ? c : new THREE.Color("#fff6d0"),
      });
    }
  }

  /** A voxel body breaking apart: chunks in the model's own colours. */
  shatter(x: number, y: number, z: number, colors: string[], scale: number, awayX: number, awayZ: number, n = 14): void {
    for (let i = 0; i < n; i++) {
      const a = Math.atan2(awayZ, awayX) + (Math.random() - 0.5) * 2.4;
      const s = (2 + Math.random() * 5) * Math.min(1.6, scale);
      const col = new THREE.Color(colors[Math.floor(Math.random() * colors.length)] ?? "#888");
      this.add({
        kind: "chunk", x: x + (Math.random() - 0.5) * 0.3 * scale, y: y + Math.random() * 1.1 * scale, z: z + (Math.random() - 0.5) * 0.3 * scale,
        vx: Math.cos(a) * s, vy: 4 + Math.random() * 6, vz: Math.sin(a) * s,
        spin: (Math.random() - 0.5) * 18, size: (0.09 + Math.random() * 0.13) * scale, life: 2.6 + Math.random() * 1.5, maxLife: 4,
        color: col,
      });
    }
    this.dust(x, z, 6, 0.9 * scale, "#cdbfa8", y);
  }

  dust(x: number, z: number, n = 3, spread = 0.4, color = "#d8ccb6", y?: number): void {
    const g = this.groundAt(x, z, y);
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      this.add({
        kind: "dust", x: x + Math.cos(a) * spread * Math.random(), y: g + 0.08, z: z + Math.sin(a) * spread * Math.random(),
        vx: Math.cos(a) * (0.6 + Math.random()), vy: 0.6 + Math.random() * 0.8, vz: Math.sin(a) * (0.6 + Math.random()),
        spin: (Math.random() - 0.5) * 2, size: 0.18 + Math.random() * 0.16, life: 0.5 + Math.random() * 0.35, maxLife: 0.85, color: c,
      });
    }
  }

  /** Flat mark left on the ground (splat, scorch). */
  decal(x: number, z: number, radius: number, color: string, life = 9, y?: number): void {
    const g = this.groundAt(x, z, y);
    const c = new THREE.Color(color);
    const n = 4 + Math.floor(radius * 6);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * radius;
      this.add({
        kind: "decal", x: x + Math.cos(a) * r, y: g + 0.012 + Math.random() * 0.004, z: z + Math.sin(a) * r,
        vx: 0, vy: 0, vz: 0, spin: 0, size: 0.12 + Math.random() * 0.22, life, maxLife: life, color: c.clone().multiplyScalar(0.8 + Math.random() * 0.3),
      });
    }
  }

  explosion(x: number, z: number, radius: number, color: string, y?: number): void {
    const g = y ?? this.groundAt(x, z);
    const c = new THREE.Color(color);
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 3 + Math.random() * 7;
      this.add({
        kind: "ember", x, y: g + 0.3, z,
        vx: Math.cos(a) * s, vy: 3 + Math.random() * 7, vz: Math.sin(a) * s,
        spin: 0, size: 0.08 + Math.random() * 0.08, life: 0.4 + Math.random() * 0.4, maxLife: 0.8,
        color: Math.random() < 0.5 ? c : new THREE.Color("#ffd27a"),
      });
    }
    if (g - this.groundAt(x, z, g) > 0.5) return; // burst in the air: nothing to scorch
    this.dust(x, z, 8, radius * 0.7, "#6b6460", y);
    this.decal(x, z, radius * 0.6, "#2b2622", 6, y);
  }

  update(dt: number): void {
    const out: Particle[] = [];
    for (const p of this.list) {
      p.life -= dt;
      if (p.life <= 0) continue;
      switch (p.kind) {
        case "spark":
        case "ember":
          p.vy -= GRAVITY * 0.6 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.vx *= 0.92;
          p.vz *= 0.92;
          break;
        case "chunk": {
          if (p.rest) break;
          p.vy -= GRAVITY * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.rx += p.spin * dt;
          p.rz += p.spin * 0.7 * dt;
          const g = this.groundAt(p.x, p.z, p.y) + p.size / 2;
          if (p.y < g) {
            p.y = g;
            if (Math.abs(p.vy) < 1.6) {
              p.rest = true;
              p.rx = Math.round(p.rx / (Math.PI / 2)) * (Math.PI / 2);
              p.rz = Math.round(p.rz / (Math.PI / 2)) * (Math.PI / 2);
            } else {
              p.vy = -p.vy * 0.38; // bounce
              p.vx *= 0.6;
              p.vz *= 0.6;
              p.spin *= 0.5;
            }
          }
          break;
        }
        case "dust":
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.vx *= 0.9;
          p.vz *= 0.9;
          p.vy *= 0.94;
          p.ry += p.spin * dt;
          break;
        case "decal":
          break;
      }
      out.push(p);
    }
    this.list = out;
  }

  /** Lit things (debris, dust, decals) into `lit`; glowing sparks into `glow`. */
  draw(lit: GlowBatch, glow: GlowBatch): void {
    for (const p of this.list) {
      const k = p.life / p.maxLife;
      switch (p.kind) {
        case "spark":
        case "ember": {
          const sp = Math.hypot(p.vx, p.vy, p.vz);
          const len = Math.max(p.size, Math.min(0.5, sp * 0.03));
          glow.box(p.x, p.y, p.z, p.size, p.size, len, p.color, Math.atan2(p.vx, p.vz), -Math.atan2(p.vy, Math.hypot(p.vx, p.vz)), 0, 1.6 * Math.min(1, k * 2));
          break;
        }
        case "chunk": {
          const s = p.size * Math.min(1, p.life / 0.5);
          lit.box(p.x, p.y, p.z, s, s, s, p.color, p.ry, p.rx, p.rz);
          break;
        }
        case "dust": {
          const s = p.size * (1.6 - k * 0.8) * Math.min(1, k * 3);
          this.tmp.copy(p.color);
          lit.box(p.x, p.y, p.z, s, s, s, this.tmp, p.ry, 0.4, 0.3);
          break;
        }
        case "decal": {
          const s = p.size * Math.min(1, p.life / 1.5);
          lit.box(p.x, p.y, p.z, s, 0.01, s, p.color, p.ry);
          break;
        }
      }
    }
  }
}
