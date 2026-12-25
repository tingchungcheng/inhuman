import { TAU } from "../core/math";
import { COPY_LOOK } from "../simulation/bosses/copies";
import type { Hazard } from "../simulation/hazards";
import type { BondId, Enemy, EnemyBullet, VisualEffect } from "../simulation/types";
import type { GlowBatch, Part, Pose } from "./characters";
import type { MeshPool } from "./meshPool";
import type { AnimSpritePool } from "./weaponSprites";
import type { Particles } from "./particles";
import * as THREE from "three";

/**
 * How the attacks of the bosses look: every shot, every mark on the ground and
 * every hit in the style of the one who made it. Nothing here changes the game.
 */
export interface FxKit {
  glow: GlowBatch;
  /** Boxes that take light and shadow. */
  solid: GlowBatch;
  flat: MeshPool;
  ring: MeshPool;
  plane: THREE.BufferGeometry;
  particles: Particles;
  /** The pictures of the weapons, for the copies of the player. */
  cats: AnimSpritePool;
  /** Seconds, for things that wobble and spin. */
  wall: number;
  groundY: (x: number, z: number, y?: number) => number;
}

/** The weapon a copy of the player uses here, if it is one. */
const weaponOf = (look: string | undefined): string | null => (look?.startsWith(COPY_LOOK) ? look.slice(COPY_LOOK.length) : null);

const FLAT = -Math.PI / 2;
const INK = ["#22d3ee", "#f472b6", "#facc15", "#2b2f45"];
const NOTES = ["#ffe066", "#ff9fd0", "#9be7ff", "#b8f28a"];
const hash = (n: number) => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

// ------------------------------------------------------------------ shots

/** One shot of a boss at (x, y, z). Returns false for a look it does not know. */
export function drawBossShot(k: FxKit, b: EnemyBullet, x: number, y: number, z: number): boolean {
  const t = k.wall;
  const r = b.radius / 0.3;
  const dir = Math.atan2(b.vx, b.vz);
  const box = (sx: number, sy: number, sz: number, c: string, ry = 0, rx = 0, rz = 0, up = 0) => k.solid.box(x, y + up, z, sx, sy, sz, c, ry, rx, rz);
  const weapon = weaponOf(b.look);
  if (weapon) {
    // red behind it, so nobody takes it for one of their own
    k.glow.box(x, y, z, 0.5, 0.5, 0.5, "#ff2d4a", t * 5 + b.id, t * 3, 0.6, 1);
    k.cats.draw(weapon, x, y + 0.1, z, 0.85);
    return true;
  }
  switch (b.look) {
    case "slice": {
      // a round slice, rolling on its edge
      const a = t * 9 + b.id;
      for (const turn of [0, Math.PI / 4]) box(0.12, 0.52, 0.52, "#2f8f3b", dir, a + turn);
      for (const turn of [0, Math.PI / 4]) box(0.14, 0.42, 0.42, "#c9f2b8", dir, a + turn);
      for (let i = 0; i < 4; i++) {
        const s = a + (i * TAU) / 4;
        k.solid.box(x + Math.sin(dir) * Math.cos(s) * 0.11, y + Math.sin(s) * 0.11, z + Math.cos(dir) * Math.cos(s) * 0.11, 0.16, 0.06, 0.06, "#f4ffe6", dir, 0);
      }
      return true;
    }
    case "syringe": {
      const ax = Math.sin(dir);
      const az = Math.cos(dir);
      const part = (d: number, w: number, l: number, c: string, glow = false) => (glow ? k.glow : k.solid).box(x + ax * d, y, z + az * d, w, w, l, c, dir);
      part(0, 0.42, 1, "#e8f4ff");
      part(0.12, 0.44, 0.5, "#62e2f5", true);
      part(0.56, 0.2, 0.16, "#94a3b8");
      part(0.95, 0.06, 0.7, "#f8fafc", true);
      part(-0.6, 0.12, 0.4, "#cbd5e1");
      part(-0.82, 0.4, 0.08, "#ff5a72");
      return true;
    }
    case "pill":
      box(0.24, 0.24, 0.26, "#ff5a72", dir + t * 5, t * 6);
      k.solid.box(x - Math.sin(dir) * 0.02, y, z, 0.22, 0.22, 0.46, "#ffffff", dir + t * 5, t * 6);
      return true;
    case "bubble": {
      const w = b.radius * 1.7 * (1 + Math.sin(t * 6 + b.id) * 0.06);
      k.glow.box(x, y, z, w, w, w, "#9fe7ff", t + b.id, t * 0.8, 0.5, 0.75);
      k.glow.box(x, y, z, w * 0.75, w * 0.75, w * 0.75, "#dff8ff", t + b.id + 0.8, t * 0.8, 0.5, 0.85);
      k.glow.box(x + w * 0.2, y + w * 0.42, z + w * 0.2, w * 0.2, w * 0.2, w * 0.2, "#ffffff", 0, 0, 0, 1.3);
      return true;
    }
    case "litter":
      for (let i = 0; i < 5; i++) {
        const a = i * 2.4 + b.id;
        k.solid.box(x + Math.cos(a) * 0.16, y + Math.sin(a * 1.7) * 0.12, z + Math.sin(a) * 0.16, 0.13, 0.1, 0.13, i % 2 ? "#e6d5b0" : "#b99a68", a + t * 6, t * 5);
      }
      if (b.id % 5 === 0) box(0.24, 0.16, 0.16, "#6b4423", t * 5, 0.4);
      return true;
    case "tooth":
      box(0.2, 0.2, 0.3, "#fffaf0", dir, 0, t * 9);
      k.solid.box(x + Math.sin(dir) * 0.24, y, z + Math.cos(dir) * 0.24, 0.11, 0.11, 0.3, "#ffffff", dir, 0, t * 9);
      k.glow.box(x - Math.sin(dir) * 0.26, y, z - Math.cos(dir) * 0.26, 0.12, 0.12, 0.16, "#ff8fa3", dir);
      return true;
    case "paper": {
      const flap = Math.sin(t * 10 + b.id) * 0.4;
      box(0.5, 0.03, 0.66, "#ffffff", dir, 0.9 + flap);
      for (let i = 0; i < 3; i++) k.solid.box(x, y + 0.025 + (i - 1) * 0.1, z, 0.34, 0.03, 0.05, "#64748b", dir, 0.9 + flap);
      return true;
    }
    case "note": {
      const c = NOTES[b.id % NOTES.length]!;
      box(0.5, 0.5, 0.05, c, dir + Math.sin(t * 7 + b.id) * 0.5, 0.2);
      box(0.3, 0.05, 0.08, "#3b2a1f", dir + Math.sin(t * 7 + b.id) * 0.5, 0.2, 0, 0.08);
      box(0.24, 0.05, 0.08, "#3b2a1f", dir + Math.sin(t * 7 + b.id) * 0.5, 0.2, 0, -0.06);
      return true;
    }
    case "coin": {
      const a = t * 8 + b.id;
      k.glow.box(x, y, z, 0.44 * r, 0.44 * r, 0.1, "#ffc531", a, 0, 0, 1.15);
      k.glow.box(x, y, z, 0.32 * r, 0.56 * r, 0.09, "#ffc531", a, 0, 0, 1.15);
      k.glow.box(x, y, z, 0.1, 0.3 * r, 0.13, "#fff3a0", a, 0, 0, 1.3);
      return true;
    }
    default:
      return false;
  }
}

// ------------------------------------------------------------------ marked ground

const MARK: Record<string, string> = {
  soil: "#9a6a3a", cucumber: "#5fd06a", dumbbell: "#ff5a3a", powder: "#fff0c9", clipper: "#ff7ac0", mudball: "#c98a4a", splash: "#5ad0ff",
  shock: "#ff5a3a", deadline: "#ff3b3b", kpi: "#ffc531", pie: "#ffb057", layoff: "#ff3b3b", parcel: "#ff5a3a", meeting: "#a78bfa", ink: "#f472b6", water: "#5ad0ff", mud: "#8a5a32",
  pet: "#ff2d2d", photo: "#fff3b0",
};

/** What falls, grows or waits on a marked spot. `u` runs from 0 to 1 until it strikes. */
function drawThreat(k: FxKit, h: Hazard, y: number, u: number): void {
  const { solid, glow, wall } = k;
  const fall = y + (1 - u) ** 1.4 * 12;
  const weapon = weaponOf(h.look);
  if (weapon) {
    // waits overhead, so that it does not hide the player, and drops at the end
    if (h.shape === "circle") k.cats.draw(weapon, h.x, y + 0.7 + 1.9 * (1 - Math.max(0, u - 0.75) * 4), h.z, 1);
    else k.cats.draw(weapon, h.x, y + 1.2, h.z, 1.3);
    return;
  }
  switch (h.look) {
    case "cucumber": {
      // a cucumber as long as the strip, coming down flat
      const [dx, dz] = [h.x2 - h.x, h.z2 - h.z];
      const len = Math.hypot(dx, dz);
      const ry = Math.atan2(dx, dz);
      const [cx, cz] = [h.x + dx / 2, h.z + dz / 2];
      const w = h.radius * 1.5;
      const at = Math.max(y + w / 2, fall + w / 2 - 1);
      const rx = (1 - u) * 0.35;
      solid.box(cx, at, cz, w, w * 0.8, len * 0.94, "#2f8f3b", ry, rx);
      solid.box(cx, at, cz, w * 0.8, w, len * 0.98, "#3fae49", ry, rx);
      for (let i = -3; i <= 3; i++) solid.box(cx + (dx / len) * i * len * 0.13, at + w * 0.5, cz + (dz / len) * i * len * 0.13, 0.12, 0.1, 0.12, "#c9f2b8", ry, rx);
      return;
    }
    case "dumbbell": {
      const a = wall * 5 + h.id;
      solid.box(h.x, fall + 0.4, h.z, 0.16, 0.16, 1.3, "#94a3b8", a, 0.4);
      for (const s of [-0.5, 0.5]) {
        solid.box(h.x + Math.sin(a) * s, fall + 0.4 - Math.sin(0.4) * s, h.z + Math.cos(a) * s, 0.72, 0.72, 0.3, "#1f2937", a, 0.4);
        solid.box(h.x + Math.sin(a) * s * 1.3, fall + 0.4 - Math.sin(0.4) * s * 1.3, h.z + Math.cos(a) * s * 1.3, 0.5, 0.5, 0.16, "#dc2626", a, 0.4);
      }
      return;
    }
    case "parcel":
      solid.box(h.x, fall + 0.7, h.z, 1.5, 1.2, 1.5, "#c8945a", 0.6 + (1 - u) * 2);
      solid.box(h.x, fall + 0.72, h.z, 0.3, 1.22, 1.54, "#e8d3a4", 0.6 + (1 - u) * 2);
      return;
    case "powder":
      solid.box(h.x, fall + 0.5, h.z, 0.8, 1, 0.8, "#1f2937", wall * 3, wall * 2);
      solid.box(h.x, fall + 0.5, h.z, 0.84, 0.4, 0.84, "#ffd23f", wall * 3, wall * 2);
      return;
    case "clipper": {
      // two silver jaws snapping shut along the strip
      const [dx, dz] = [h.x2 - h.x, h.z2 - h.z];
      const len = Math.hypot(dx, dz);
      const ry = Math.atan2(dx, dz);
      const open = (1 - u) * 1.8 + 0.1;
      for (const s of [-1, 1]) solid.box(h.x + dx / 2, y + 0.5 + s * open * 0.5 + 0.2, h.z + dz / 2, 0.5, 0.16, len, s > 0 ? "#e8eef6" : "#aab4c2", ry, s * (1 - u) * 0.12);
      return;
    }
    case "pet": {
      // the dot of the laser pointer, and the hand that comes down once it stands still
      glow.box(h.x, y + 0.16, h.z, 0.3, 0.1, 0.3, "#ff2d2d", wall * 6, 0, 0, 2);
      glow.box(h.x, y + 0.13, h.z, 0.55, 0.05, 0.55, "#ff8a8a", wall * 6, 0, 0, 0.8);
      const at = Math.max(y + 0.35, fall);
      const skin = "#e8b48c";
      solid.box(h.x, at, h.z, 1.5, 0.36, 1.3, skin, 0.7);
      const [c, s] = [Math.cos(0.7), Math.sin(0.7)];
      const part = (dx: number, dz: number, sx: number, sz: number, color: string, up = 0) => solid.box(h.x + dx * c + dz * s, at + up, h.z - dx * s + dz * c, sx, 0.3, sz, color, 0.7);
      for (let i = 0; i < 4; i++) part(-0.56 + i * 0.37, 1.05, 0.3, 0.9 - Math.abs(i - 1.5) * 0.12, skin, -0.04);
      part(-0.95, 0.2, 0.5, 0.34, skin);
      part(0, -0.95, 1.1, 0.7, "#6ec1e4", 0.05);
      return;
    }
    case "photo": {
      // the corners of a viewfinder around the strip
      const [dx, dz] = [h.x2 - h.x, h.z2 - h.z];
      const len = Math.hypot(dx, dz);
      const [ux, uz] = [dx / len, dz / len];
      const ry = Math.atan2(dx, dz);
      const w = h.radius * (1.25 - u * 0.25);
      for (const [a, side] of [[0, 1], [0, -1], [len, 1], [len, -1]] as const) {
        const inward = a ? -1 : 1;
        const [cx, cz] = [h.x + ux * a - uz * side * w, h.z + uz * a + ux * side * w];
        glow.box(cx + ux * inward * 0.5, y + 0.14, cz + uz * inward * 0.5, 0.16, 0.08, 1.1, "#ffffff", ry, 0, 0, 1.4);
        glow.box(cx + uz * side * 0.4, y + 0.14, cz - ux * side * 0.4, 0.9, 0.08, 0.16, "#ffffff", ry, 0, 0, 1.4);
      }
      if (Math.floor(wall * 6) % 2) glow.box(h.x + ux + -uz * w * 0.8, y + 0.16, h.z + uz + ux * w * 0.8, 0.28, 0.1, 0.28, "#ff3b3b", ry, 0, 0, 1.6);
      return;
    }
    case "mudball":
      solid.box(h.x, fall + 0.4, h.z, 0.8, 0.7, 0.8, "#6b4a2e", wall * 4, wall * 3);
      solid.box(h.x, fall + 0.4, h.z, 0.6, 0.9, 0.6, "#8a5a32", wall * 4 + 0.8, wall * 3);
      return;
    case "deadline": {
      // a clock on the ground with a hand that runs out
      const a = -u * TAU - Math.PI / 2;
      for (let i = 0; i < 12; i++) {
        const c = (i / 12) * TAU;
        glow.box(h.x + Math.cos(c) * h.radius * 0.88, y + 0.1, h.z + Math.sin(c) * h.radius * 0.88, 0.12, 0.04, i % 3 ? 0.16 : 0.32, "#ffffff", -c + Math.PI / 2, 0, 0, 1.1);
      }
      const hand = (angle: number, l: number, w: number, c: string) => glow.box(h.x + (Math.cos(angle) * l) / 2, y + 0.13, h.z + (Math.sin(angle) * l) / 2, w, 0.05, l, c, Math.PI / 2 - angle, 0, 0, 1.2);
      hand(a, h.radius * 0.8, 0.12, "#ff3b3b");
      hand(-Math.PI / 2, h.radius * 0.5, 0.16, "#ffffff");
      return;
    }
    case "pie": {
      const c = "#f2c078";
      for (const turn of [0, Math.PI / 4]) {
        solid.box(h.x, fall + 0.4, h.z, h.radius * 1.5, 0.4, h.radius * 1.5, c, turn + wall);
        solid.box(h.x, fall + 0.62, h.z, h.radius * 1.15, 0.12, h.radius * 1.15, "#e09a4a", turn + wall);
      }
      for (let i = 0; i < 7; i++) solid.box(h.x + Math.cos(i * 2.4) * h.radius * 0.45, fall + 0.7, h.z + Math.sin(i * 2.4) * h.radius * 0.45, 0.14, 0.05, 0.14, "#fff7e0");
      return;
    }
    case "layoff": {
      // the letter over their head
      const up = y + 2.4 + Math.sin(wall * 8 + h.id) * 0.1;
      solid.box(h.x, up, h.z, 0.8, 0.55, 0.06, "#ffffff", 0.7, -0.4);
      solid.box(h.x, up + 0.05, h.z, 0.5, 0.1, 0.1, "#ff3b3b", 0.7, -0.4);
      return;
    }
    case "soil":
      if (Math.random() < 0.5) k.particles.dust(h.x, h.z, 1, h.radius * 0.7, "#6b4a2e", y);
      for (let i = 0; i < 6; i++) solid.box(h.x + Math.cos(i * 1.05) * h.radius * 0.6, y + 0.1 + u * 0.15 + hash(i + Math.floor(wall * 20)) * 0.08, h.z + Math.sin(i * 1.05) * h.radius * 0.6, 0.34, 0.24, 0.34, i % 2 ? "#6b4a2e" : "#8a5a32", i);
      return;
    case "splash":
      return;
    default:
      return;
  }
}

/** What stays on the ground after the strike. */
function drawStay(k: FxKit, h: Hazard, y: number, fade: number): void {
  const spot = (color: string, r: number, alpha: number, dx = 0, dz = 0, lift = 0.07) => {
    const m = k.flat.draw(color, alpha * fade);
    m.scale.setScalar(r);
    m.rotation.x = FLAT;
    m.position.set(h.x + dx, y + lift, h.z + dz);
  };
  const weapon = weaponOf(h.look);
  if (weapon) {
    spot("#ff3b3b", h.radius, 0.35);
    k.cats.draw(weapon, h.x, y + 2.4, h.z, 0.8);
    return;
  }
  switch (h.look) {
    case "mud":
    case "mudball":
      spot("#5a3d26", h.radius, 0.9);
      spot("#7a5434", h.radius * 0.6, 0.7, hash(h.id) * 0.4 - 0.2, hash(h.id + 1) * 0.4 - 0.2, 0.08);
      return;
    case "ink": {
      const c = INK[h.n % INK.length]!;
      spot(c, h.radius, 0.85);
      for (let i = 0; i < 5; i++) spot(c, 0.2 + hash(h.id + i) * 0.25, 0.85, Math.cos(i * 1.3 + h.id) * h.radius * 1.12, Math.sin(i * 1.3 + h.id) * h.radius * 1.12);
      spot("#ffffff", h.radius * 0.2, 0.4, -h.radius * 0.35, -h.radius * 0.35, 0.08);
      return;
    }
    case "powder":
      spot("#fff0c9", h.radius, 0.55);
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7 + k.wall * 0.5;
        const s = (0.5 + hash(h.id + i) * 0.45) * fade;
        k.solid.box(h.x + Math.cos(a) * h.radius * 0.65 * hash(i + 3), y + 0.35 + Math.sin(k.wall * 2 + i) * 0.15, h.z + Math.sin(a) * h.radius * 0.7 * hash(i + 7), s, s, s, i % 2 ? "#fff6e0" : "#f0dcb0", a, a * 0.5);
      }
      return;
    default:
      spot(MARK[h.look] ?? "#ff3b3b", h.radius, 0.35);
  }
}

function drawWave(k: FxKit, h: Hazard): void {
  const r = Math.max(0.2, h.radius);
  const n = Math.min(64, Math.ceil(r * 7));
  const left = h.speed > 0 ? Math.min(1, (h.reach - h.radius) / 2) : 1;
  const waiting = h.delay > 0;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (h.look === "meeting" ? 0 : h.id);
    if (h.gap) {
      const off = Math.atan2(Math.sin(a - h.gap.angle), Math.cos(a - h.gap.angle));
      if (Math.abs(off) < h.gap.half) continue;
    }
    const [x, z] = [h.x + Math.cos(a) * r, h.z + Math.sin(a) * r];
    const y = k.groundY(x, z);
    const ry = Math.PI / 2 - a;
    const seg = (TAU * r) / n + 0.04;
    const bump = 0.8 + hash(i + h.id) * 0.4;
    switch (h.look) {
      case "water":
        k.glow.box(x, y + 0.28 * left, z, seg, 0.55 * bump * left, 0.34, i % 3 ? "#4ab4ee" : "#9fe7ff", ry, -0.3, 0, 0.9);
        k.glow.box(x, y + 0.6 * bump * left, z, seg * 0.8, 0.12, 0.2, "#ffffff", ry, 0, 0, 1);
        break;
      case "mud":
        k.solid.box(x, y + 0.22 * left, z, seg, 0.5 * bump * left, 0.42, i % 3 ? "#6b4a2e" : "#8a5a32", ry, -0.3 + bump * 0.2);
        break;
      case "meeting":
        // office chairs closing in
        if (waiting && Math.floor(k.wall * 10) % 2) break;
        if (i % 3 === 0) {
          k.solid.box(x, y + 0.42, z, 0.5, 0.12, 0.5, "#5b6b8c", ry);
          k.solid.box(x + Math.cos(a) * 0.22, y + 0.8, z + Math.sin(a) * 0.22, 0.5, 0.65, 0.1, "#46546f", ry);
          k.solid.box(x, y + 0.2, z, 0.1, 0.36, 0.1, "#1f2937", ry);
        }
        k.glow.box(x, y + 0.08, z, seg, 0.06, 0.12, "#a78bfa", ry, 0, 0, 1.1);
        break;
      default:
        k.glow.box(x, y + 0.16 * left, z, seg, 0.34 * bump * left, 0.2, i % 2 ? "#ffb02e" : "#ff5a3a", ry, -0.3, 0, 1.1);
        k.glow.box(x - Math.cos(a) * 0.3, y + 0.08, z - Math.sin(a) * 0.3, seg, 0.08, 0.3, "#fff0c9", ry, 0, 0, 0.8 * left);
    }
  }
}

export function drawHazard(k: FxKit, h: Hazard): void {
  if (h.shape === "wave") {
    drawWave(k, h);
    return;
  }
  const mid = h.shape === "line" ? { x: (h.x + h.x2) / 2, z: (h.z + h.z2) / 2 } : h;
  const y = k.groundY(mid.x, mid.z);
  if (h.delay <= 0) {
    drawStay(k, h, y, Math.min(1, h.hold / 0.6));
    return;
  }
  const u = 1 - h.delay / (h.wait || 1);
  const color = MARK[h.look] ?? "#ff3b3b";
  // the last moment before it strikes flashes
  const alarm = h.delay < 0.22 ? 0.35 : 0;
  if (h.shape === "line") {
    const [dx, dz] = [h.x2 - h.x, h.z2 - h.z];
    const len = Math.hypot(dx, dz);
    for (const [w, alpha] of [[1, 0.24 + alarm], [u, 0.32]] as const) {
      const m = k.flat.draw(color, alpha, k.plane);
      m.rotation.x = FLAT;
      m.rotation.z = -Math.atan2(dz, dx);
      m.scale.set(len, h.radius * 2 * w, 1);
      m.position.set(mid.x, y + 0.06, mid.z);
    }
  } else {
    const fill = k.flat.draw(color, 0.3 + alarm);
    fill.scale.setScalar(h.radius * Math.max(0.12, u));
    fill.rotation.x = FLAT;
    fill.position.set(h.x, y + 0.07, h.z);
    const ring = k.ring.draw(color, 0.9);
    ring.scale.setScalar(h.radius);
    ring.rotation.x = FLAT;
    ring.position.set(h.x, y + 0.08, h.z);
  }
  drawThreat(k, h, y, u);
}

// ------------------------------------------------------------------ hits

/** A strike, the moment it lands (`fresh`) and the half second after. `t` runs from 0 to 1. */
export function drawBurst(k: FxKit, fx: VisualEffect, t: number, fresh: boolean, scale = 1): void {
  const p = k.particles;
  const line = fx.x2 !== fx.x || fx.z2 !== fx.z;
  const spots = line ? [0.1, 0.3, 0.5, 0.7, 0.9].map((u) => ({ x: fx.x + (fx.x2 - fx.x) * u, z: fx.z + (fx.z2 - fx.z) * u })) : [{ x: fx.x, z: fx.z }];
  const y = fx.y ?? k.groundY(spots[0]!.x, spots[0]!.z);
  const out = 1 - t;
  const chunks = (colors: string[], size = 1, n = 12) => spots.forEach((s) => p.shatter(s.x, y, s.z, colors, size * scale, hash(s.x), hash(s.z) - 0.5, line ? Math.ceil(n / 3) : n));
  const weapon = weaponOf(fx.text);
  if (weapon) {
    // a line: the weapon runs along it
    const u = line ? t : 0;
    k.cats.drawFaded(weapon, fx.x + (fx.x2 - fx.x) * u, y + 0.9, fx.z + (fx.z2 - fx.z) * u, 1.2 + t * 0.4, out);
    if (fresh) spots.forEach((s) => p.sparks(s.x, y + 0.4, s.z, 0, 1, "#ff5a5a", 6, 5));
    return;
  }
  switch (fx.text) {
    case "cucumber":
      if (fresh) chunks(["#3fae49", "#c9f2b8", "#86d977"], 1.2, 26);
      break;
    case "parcel":
      if (fresh) {
        chunks(["#c8945a", "#a87542", "#e8d3a4"], 1.2, 22);
        p.dust(fx.x, fx.z, 8, fx.radius, "#cdbfa8", y);
      }
      break;
    case "soil":
      if (fresh) chunks(["#6b4a2e", "#8a5a32", "#4c8a3c"], 1.1, 16);
      break;
    case "dumbbell":
      if (fresh) {
        p.explosion(fx.x, fx.z, fx.radius, "#ffb02e", y);
        p.dust(fx.x, fx.z, 8, fx.radius, "#cdbfa8", y);
      }
      if (t < 0.6) k.solid.box(fx.x, y + 0.3, fx.z, 0.7, 0.7, 1.2, "#1f2937", fx.id, 0.2);
      break;
    case "pet":
      if (fresh) {
        p.dust(fx.x, fx.z, 14, fx.radius, "#ffd9c0", y);
        chunks(["#ff9ab8", "#ffd1dc"], 0.7, 10);
      }
      break;
    case "photo": {
      // the flash
      const [dx, dz] = [fx.x2 - fx.x, fx.z2 - fx.z];
      k.glow.box(fx.x + dx / 2, y + 0.6, fx.z + dz / 2, fx.radius * 2, 1.2 * out, Math.hypot(dx, dz), "#ffffff", Math.atan2(dx, dz), 0, 0, 1.6 * out);
      if (fresh) spots.forEach((s) => p.sparks(s.x, y + 0.5, s.z, 0, 1, "#ffffff", 5, 8));
      break;
    }
    case "powder":
      if (fresh) p.dust(fx.x, fx.z, 26, fx.radius, "#fff6e0", y);
      break;
    case "clipper":
      if (fresh) spots.forEach((s) => p.sparks(s.x, y + 0.5, s.z, 0, 1, "#ffffff", 6, 7));
      break;
    case "splash":
      if (fresh) chunks(["#5ad0ff", "#9fe7ff", "#ffffff"], 1.3, 34);
      break;
    case "mud":
      break;
    case "mudball":
      if (fresh) chunks(["#6b4a2e", "#8a5a32"], 0.8, 12);
      break;
    case "ink":
      if (fresh) chunks([INK[fx.angle % INK.length]!, "#ffffff"], 0.8, 14);
      break;
    case "deadline":
      if (fresh) {
        p.explosion(fx.x, fx.z, fx.radius, "#ff3b3b", y);
        chunks(["#ffffff", "#ff3b3b", "#1d1530"], 0.8, 14);
      }
      break;
    case "kpi": {
      // a bar of the chart shoots out of the floor, each taller than the last
      const h = (1.2 + fx.angle * 0.45) * Math.min(1, t * 6) * Math.min(1, out * 3);
      const c = ["#4ade80", "#a3e635", "#facc15", "#fb923c", "#f87171", "#ef4444"][fx.angle % 6]!;
      k.solid.box(fx.x, y + h / 2, fx.z, 1.15, h, 1.15, c, 0.7);
      k.glow.box(fx.x, y + h, fx.z, 1.2, 0.1, 1.2, "#ffffff", 0.7, 0, 0, 1);
      if (fresh) p.dust(fx.x, fx.z, 5, 1, "#e8dfcf", y);
      break;
    }
    case "pie":
      if (fresh) {
        chunks(["#f2c078", "#e09a4a", "#fff7e0"], 1.3, 30);
        p.dust(fx.x, fx.z, 12, fx.radius, "#f2c078", y);
      }
      break;
    case "layoff":
      if (fresh) {
        p.explosion(fx.x, fx.z, fx.radius, "#ff3b3b", y);
        chunks(["#ffffff", "#e8eef6"], 0.8, 14);
      }
      break;
    case "paper":
      if (fresh) chunks(["#ffffff", "#e8eef6", "#94a3b8"], 0.9, 16);
      break;
    case "punch":
    case "miss":
    case "boing": {
      const good = fx.text !== "miss";
      const c = good ? "#ffe14d" : "#94a3b8";
      const r = fx.radius * (0.4 + t * 1.2);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + 0.2;
        const l = (i % 2 ? 0.9 : 0.5) * out;
        // rays standing up, facing the camera
        k.glow.box(fx.x + Math.cos(a) * r * 0.77, y + Math.sin(a) * r, fx.z - Math.cos(a) * r * 0.64, 0.1, l, 0.1, i % 3 ? c : "#ffffff", 0.7, 0, a - Math.PI / 2, 1.3);
      }
      if (fresh) for (let i = 0; i < 6; i++) p.sparks(fx.x, y, fx.z, Math.cos(i), Math.sin(i), c, 3, good ? 9 : 4);
      break;
    }
    default:
      if (fresh) p.dust(fx.x, fx.z, 12, fx.radius, "#cdbfa8", y);
  }
  if (!line && fx.text !== "punch" && fx.text !== "miss") {
    const ring = k.ring.draw(MARK[fx.text] ?? "#ffffff", 0.9 * out);
    ring.scale.setScalar(fx.radius * (0.8 + t * 0.7));
    ring.rotation.x = FLAT;
    ring.position.set(fx.x, y + 0.1, fx.z);
  }
}

// ------------------------------------------------------------------ the bosses themselves

/** Arms and legs for what a boss is doing. */
export function poseBoss(pose: Pose, e: Enemy, wall: number): void {
  const ai = e.ai;
  if (!ai) return;
  const quake = Math.sin(wall * 60) * 0.06;
  switch (ai.pose) {
    case "raise":
      pose.armL = pose.armR = -2.7;
      pose.lean = -0.12;
      pose.head = -0.2;
      break;
    case "slam":
      pose.armL = pose.armR = -0.7;
      pose.lean = 0.45;
      break;
    case "squat":
      pose.armL = pose.armR = -1.5;
      pose.legL = pose.legR = -0.9;
      pose.bob = -0.24;
      pose.lean = 0.3;
      break;
    case "throw": {
      const u = (wall * 3) % 1;
      pose.armR = -2.6 + u * 2.4;
      pose.armL = -0.5;
      pose.twist = -0.3 + u * 0.6;
      break;
    }
    case "aim":
      pose.armR = -1.55;
      pose.lean = 0.3;
      pose.roll = quake;
      break;
    case "charge":
      pose.lean = 0.55;
      pose.armL = 0.9;
      pose.armR = 0.9;
      break;
    case "hug":
      pose.armL = -1.5 + Math.sin(wall * 9) * 0.15;
      pose.armR = -1.5 - Math.sin(wall * 9) * 0.15;
      pose.armRRoll = -0.5;
      pose.lean = 0.15;
      break;
    case "stun":
      pose.lean = 0.35;
      pose.head = 0.4 + Math.sin(wall * 4) * 0.12;
      pose.roll = Math.sin(wall * 3.2) * 0.16;
      pose.armL = pose.armR = 0.25;
      break;
    case "sneak":
      pose.bob = Math.abs(Math.sin(wall * 11)) * 0.09;
      pose.roll = Math.sin(wall * 11) * 0.12;
      pose.armL = pose.armR = -1.2;
      break;
    case "freeze":
      // nothing to see here, just a vegetable
      Object.assign(pose, { armL: 0, armR: 0, legL: 0, legR: 0, bob: 0, lean: 0, roll: 0 });
      break;
    case "shake":
      pose.roll = quake * 1.6;
      pose.bob = Math.abs(quake) * 0.4;
      break;
    default:
      break;
  }
  if (ai.lift > 0.1) {
    pose.legL = 0.5;
    pose.legR = -0.4;
  }
  if (ai.roll) pose.spin = ai.roll;
}

/** Stars, steam, sparks and exhaust around a boss. `top` = height of its head above the feet. */
export function dressBoss(k: FxKit, e: Enemy, x: number, y: number, z: number, top: number, facing: number): void {
  const ai = e.ai;
  if (!ai) return;
  const { wall, glow, particles } = k;
  if (ai.stun > 0) {
    for (let i = 0; i < 5; i++) {
      const a = wall * 4 + (i / 5) * TAU;
      const [sx, sz] = [x + Math.cos(a) * 0.9, z + Math.sin(a) * 0.9];
      for (const r of [0, Math.PI / 4]) glow.box(sx, y + top + 0.35, sz, 0.26, 0.26, 0.1, "#ffe14d", 0.7, 0, r + wall * 3, 1.2);
    }
    if (e.def.id === "b_printer" && Math.random() < 0.6) particles.dust(x, z, 2, 0.8, "#4b5563", y + 1);
  }
  const [fx, fz] = [Math.cos(facing), Math.sin(facing)];
  if (e.form === "car") {
    // two beams from the headlights, smoke from the exhaust, black marks from the tyres
    for (const s of [-0.62, 0.62]) {
      const [hx, hz] = [x + fx * 1.5 - fz * s, z + fz * 1.5 + fx * s];
      glow.box(hx + fx * 0.1, y + 1.02, hz + fz * 0.1, 0.34, 0.26, 0.12, "#fff6c9", Math.PI / 2 - facing, 0, 0, 1.6);
      const m = k.flat.draw("#fff0a0", 0.2, k.plane);
      m.rotation.x = FLAT;
      m.rotation.z = -facing + (s > 0 ? -0.06 : 0.06);
      m.scale.set(5.5, 1.1, 1);
      m.position.set(hx + fx * 3, y + 0.09, hz + fz * 3);
    }
    if (ai.speed > 5) {
      for (const s of [-0.75, 0.75]) particles.decal(x - fx - fz * s, z - fz + fx * s, 0.14, "#1b1b1f", 3.5, y);
      particles.dust(x - fx * 1.8, z - fz * 1.8, 1, 0.5, "#d8ccb6", y);
    }
    if (Math.random() < 0.5) particles.dust(x - fx * 2.1, z - fz * 2.1, 1, 0.2, "#7c8594", y + 0.2);
    // flames out of the pipes at full speed
    if (ai.speed > 11) for (const s of [-0.4, 0.4]) glow.box(x - fx * 2.3 - fz * s, y + 0.5, z - fz * 2.3 + fx * s, 0.24, 0.24, 0.5 + Math.random() * 0.8, Math.random() < 0.5 ? "#ff7a1a" : "#ffe14d", Math.PI / 2 - facing, 0, 0, 1.4);
  }
  if (ai.move === "vacuum") {
    // the machine in front, its hose, and all that flies into it
    const [vx, vz] = [x + fx * 1.5, z + fz * 1.5];
    const ry = Math.PI / 2 - facing;
    k.solid.box(vx, y + 0.5, vz, 0.95, 0.75, 1.25, "#d63a3a", ry);
    k.solid.box(vx, y + 0.95, vz, 0.7, 0.22, 0.9, "#3a3f4b", ry);
    for (const s of [-0.5, 0.5]) k.solid.box(vx - fz * s, y + 0.24, vz + fx * s, 0.16, 0.46, 0.46, "#1b1b1f", ry);
    k.solid.box(vx + fx, y + 0.3, vz + fz, 1.5, 0.3, 0.5, "#3a3f4b", ry);
    if (ai.t > 0.8) {
      for (let i = 0; i < 16; i++) {
        const u = (hash(i) + wall * 1.3) % 1;
        const far = (1 - u) * 8 + 0.8;
        const a = facing + (hash(i + 40) - 0.5) * 0.9;
        glow.box(vx + Math.cos(a) * far, y + 0.3 + hash(i + 9) * 1.1 * (1 - u), vz + Math.sin(a) * far, 0.06, 0.06, 0.7, i % 3 ? "#ffffff" : "#bfe8ff", Math.PI / 2 - a, 0, 0, 0.9);
      }
    }
  }
  if (ai.move === "laser") glow.box(x + fx * 1.1, y + top * 0.55, z + fz * 1.1, 0.12, 0.12, 0.5, "#ff2d2d", Math.PI / 2 - facing, 0.2, 0, 1.8);
  if (ai.move === "photo") {
    k.solid.box(x + fx * 0.9, y + top * 0.72, z + fz * 0.9, 0.95, 0.6, 0.1, "#1b1b1f", Math.PI / 2 - facing);
    glow.box(x + fx * 0.97, y + top * 0.72 + 0.12, z + fz * 0.97, 0.16, 0.16, 0.08, "#ffffff", Math.PI / 2 - facing, 0, 0, 1.5);
  }
  if (e.def.id === "b_boar" && ai.pose === "aim") particles.dust(x - fx, z - fz, 2, 0.6, "#8a5a32", y);
  if (e.def.id === "b_shiba" && ai.pose === "raise") for (let i = 0; i < 2; i++) glow.box(x + (hash(i + Math.floor(wall * 12)) - 0.5) * 2, y + 0.6 + hash(i * 3 + Math.floor(wall * 9)) * 2, z, 0.07, 0.5, 0.07, "#ffb02e", 0, 0, 0, 1.2);
  if (e.def.id === "b_ceo" && ai.fury > 0) {
    // steam out of the ears, more with every no
    if (Math.random() < 0.15 * ai.fury) particles.dust(x, z, 1, 0.3, "#ff8f8f", y + top - 0.4);
  }
}

/** The vet's cone, on the head of whoever wears it. */
export const CONE_PARTS: Part[] = [[0.31, 0.02, "#5ab4e8"], [0.38, 0.12, "#e8f6ff"], [0.45, 0.22, "#cfeaf8"], [0.52, 0.32, "#e8f6ff"], [0.59, 0.41, "#5ab4e8"]].flatMap(([r, y, c]) =>
  // square rings, each a bit wider: a cone in steps
  [1, -1].flatMap((d): Part[] => [
    { role: "head", s: [0.07, 0.11, (r as number) * 2 + 0.07], p: [(r as number) * d, y as number, 0], c: c as string },
    { role: "head", s: [(r as number) * 2 - 0.07, 0.11, 0.07], p: [0, y as number, (r as number) * d], c: c as string },
  ]),
);

/** The blanket of a purrito, from the neck to the toes, with a fold and tape. */
const WRAP_PARTS: Part[] = [
  { role: "body", s: [0.96, 0.74, 0.6], p: [0, 0.14, 0], c: "#e8a0b4" },
  { role: "body", s: [0.8, 0.46, 0.54], p: [0, -0.32, 0], c: "#d98aa2" },
  { role: "body", s: [0.99, 0.1, 0.63], p: [0, 0.46, 0], c: "#fff0f4" },
  { role: "body", s: [0.99, 0.09, 0.63], p: [0, 0.06, 0], c: "#ffffff" },
  { role: "body", s: [0.83, 0.09, 0.57], p: [0, -0.3, 0], c: "#ffffff" },
];

/** Everything the vet has put on somebody. */
export const bondParts = (bonds: readonly BondId[]): Part[] | undefined => {
  const parts = [...(bonds.includes("cone") ? CONE_PARTS : []), ...(bonds.includes("wrap") ? WRAP_PARTS : [])];
  return parts.length ? parts : undefined;
};

/** Stars and a spiral over a head full of anaesthetic. */
export function drawNumb(k: FxKit, x: number, y: number, z: number): void {
  for (let i = 0; i < 4; i++) {
    const a = k.wall * 3.2 + (i / 4) * TAU;
    const [sx, sz] = [x + Math.cos(a) * 0.5, z + Math.sin(a) * 0.5];
    for (const r of [0, Math.PI / 4]) k.glow.box(sx, y, sz, 0.15, 0.15, 0.06, i % 2 ? "#c79bff" : "#7dd3fc", 0.7, 0, r + k.wall * 2, 1.2);
  }
}

/** The syringe of the second phase: `u` runs from 0 (far) to 1 (in). (dx, dz) points away from the patient. */
export function drawNeedle(k: FxKit, x: number, y: number, z: number, dx: number, dz: number, u: number): void {
  const ry = Math.atan2(dx, dz);
  const off = 0.75 + (1 - u) * 5;
  const box = (at: number, sx: number, sz: number, c: string) => k.solid.box(x + dx * (off + at), y, z + dz * (off + at), sx, sx, sz, c, ry);
  box(0, 0.05, 0.7, "#cbd5e1");
  box(0.45, 0.2, 0.16, "#ffffff");
  box(0.95, 0.4, 0.9, "#c9ecff");
  box(0.85, 0.42, 0.5, "#a06be8");
  box(1.5, 0.14, 0.5, "#e8eef6");
  box(1.8, 0.46, 0.1, "#ff5a5a");
}
