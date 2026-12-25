import * as THREE from "three";
import { TAU } from "../core/math";
import { GOD_LAND, GOD_OUT, GOD_SKY, GOD_TOTAL, godHeight } from "../descent";
import type { RedState } from "../simulation/types";
import type { FxKit } from "./bossFx";
import { P, catFolk } from "./catModels";
import { restPose, type CharacterBatch } from "./characters";

/** The Cat God: how it looks, how it is filmed (game/descent.ts), and its paws in the fight. */

const FUR = "#fff3dc";
const GOLD = "#ffc531";
const RED = "#d8262f";
const INK = "#241a33";
const SCALE = 4.4;
const TALL = 1.75 * SCALE;
const FLAT = -Math.PI / 2;

const MODEL = catFolk({
  fur: FUR, belly: "#ffffff", ear: "#ffb3c1", eye: "#ffb300", wide: 1.1,
  extras: [
    // cape, collar and bell
    P("body", [0.62, 0.8, 0.05], [0, -0.02, -0.24], RED),
    P("body", [0.7, 0.16, 0.05], [0, -0.42, -0.27], "#a3141f"),
    P("body", [0.52, 0.09, 0.42], [0, 0.45, 0], RED),
    P("body", [0.13, 0.13, 0.08], [0, 0.38, 0.23], GOLD),
    P("body", [0.09, 0.03, 0.09], [0, 0.35, 0.24], INK),
    // brow: it is not amused
    P("head", [0.15, 0.04, 0.02], [0.11, 0.33, 0.225], INK),
    P("head", [0.15, 0.04, 0.02], [-0.11, 0.33, 0.225], INK),
    P("head", [0.08, 0.14, 0.02], [0, 0.44, 0.21], GOLD),
  ],
});

const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => v * v * (3 - 2 * v);

export interface GodCam {
  subject: THREE.Vector3;
  view: number;
  pitch: number;
  roll: number;
  turn: number;
  k: number;
  shake: number;
}

/** Where the camera is at second `t`. `spot` is where the cat lands, `you` the player's chest. */
export function godCam(t: number, spot: THREE.Vector3, you: THREE.Vector3, aspect: number): GodCam {
  const k = clamp(t / 0.3) * (1 - smooth(clamp((t - (GOD_TOTAL - GOD_OUT)) / GOD_OUT)));
  const narrow = Math.max(1, 0.8 / aspect);
  if (t < GOD_SKY) return { subject: you.clone().setY(you.y + 0.35 + t * 0.5), view: (4.6 - t * 0.7) * narrow, pitch: 0.16, roll: 0, turn: -0.12, k, shake: t * 0.05 };
  if (t < GOD_LAND) {
    // it stays in the middle of the picture; the world rushes past
    const u = (t - GOD_SKY) / (GOD_LAND - GOD_SKY);
    return { subject: new THREE.Vector3(spot.x, spot.y + godHeight(t) + TALL * (0.5 + 0.12 * (1 - u)), spot.z), view: TALL * (1.45 + u * 0.6) * narrow, pitch: 0.12, roll: 0.05 * (1 - u), turn: 0.1, k, shake: 0.06 + u * 0.1 };
  }
  const since = t - GOD_LAND;
  const push = Math.exp(-since * 6);
  return {
    subject: new THREE.Vector3(spot.x, spot.y + TALL * (0.52 + 0.06 * clamp(since / 2)), spot.z),
    view: TALL * (2.15 - 0.35 * smooth(clamp(since / 2.2)) - 0.35 * push) * narrow,
    pitch: 0.17, roll: 0, turn: 0.1 - since * 0.05, k, shake: 0.9 * Math.exp(-since * 3.5),
  };
}

export function drawGodFilm(k: FxKit, chars: CharacterBatch, t: number, spot: THREE.Vector3, you: THREE.Vector3, facing: number, fresh: boolean): void {
  const { glow, solid, wall, particles } = k;
  const since = t - GOD_LAND;
  if (t < GOD_SKY + 0.1) {
    // something big above: its shadow grows, and small stones lift off the ground
    disc(k, spot.x, spot.y + 0.1, spot.z, 3.4 * smooth(clamp(t / GOD_SKY)), "#0b0712", 0.55);
    for (let i = 0; i < 26; i++) {
      const a = hash(i) * TAU;
      const r = 0.7 + hash(i + 50) * 3.2;
      const up = ((hash(i + 9) + t * (0.5 + hash(i + 70) * 0.6)) % 1) * 2.6;
      const s = 0.07 + hash(i + 31) * 0.1;
      solid.box(you.x + Math.cos(a) * r, spot.y + up, you.z + Math.sin(a) * r, s, s, s, i % 4 ? "#8f8798" : GOLD, wall + i, wall * 0.7 + i);
    }
    if (t < GOD_SKY) return;
  }
  if (since < 0) {
    const y = spot.y + godHeight(t);
    // clouds it goes through, and air rushing up
    for (let i = 0; i < 16; i++) {
      const cy = spot.y + 6 + hash(i + 3) * 40;
      const a = facing + Math.PI + (hash(i + 20) - 0.5) * 2.6; // never in front of it
      const r = 4 + hash(i + 90) * 7;
      for (let j = 0; j < 3; j++) solid.box(spot.x + Math.cos(a) * r + (j - 1) * 1.7, cy + (j % 2) * 0.4, spot.z + Math.sin(a) * r, 2.6, 0.8 + (j % 2) * 0.5, 1.5, "#ffffff", 0.3);
    }
    for (let i = 0; i < 46; i++) {
      const a = hash(i) * TAU;
      const r = 2 + hash(i + 40) * 5;
      const sy = y + ((hash(i + 80) + wall * (2 + hash(i + 7))) % 1) * 20 - 6;
      glow.box(spot.x + Math.cos(a) * r, sy, spot.z + Math.sin(a) * r, 0.06, 2.2 + hash(i + 60) * 2.6, 0.06, i % 3 ? "#ffffff" : GOLD, 0, 0, 0, 1.2);
    }
  } else {
    if (fresh) {
      particles.explosion(spot.x, spot.z, 6, GOLD, spot.y);
      particles.dust(spot.x, spot.z, 60, 5, "#e8dfcf", spot.y);
      particles.shatter(spot.x, spot.y, spot.z, ["#8f8798", "#6b6478", "#c9c2d2"], 1.7, 0, 0, 44);
    }
    // rings and cracks run out from its feet
    for (const [speed, c] of [[16, "#ffffff"], [11, GOLD]] as const) {
      const a = 1 - since / 0.8;
      if (a <= 0) continue;
      const m = k.ring.draw(c, a);
      m.rotation.x = FLAT;
      m.scale.setScalar(1 + since * speed);
      m.position.set(spot.x, spot.y + 0.14, spot.z);
    }
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU + hash(i) * 0.4;
      let [x, z] = [spot.x, spot.z];
      for (let j = 0; j < 4; j++) {
        const b = a + (hash(i * 5 + j) - 0.5) * 1.1;
        const len = (0.8 + hash(i + j * 7) * 0.9) * clamp(since * 12 - j);
        glow.box(x + Math.cos(b) * len * 0.5, spot.y + 0.1, z + Math.sin(b) * len * 0.5, len, 0.05, 0.2 - j * 0.04, j ? "#2a1c10" : "#ff9f1a", -b);
        x += Math.cos(b) * len;
        z += Math.sin(b) * len;
      }
    }
    for (let i = 0; i < 22; i++) {
      const up = (hash(i) + wall * 0.25) % 1;
      const a = hash(i + 30) * TAU;
      glow.box(spot.x + Math.cos(a) * (1.5 + hash(i + 8) * 3), spot.y + up * TALL * 1.2, spot.z + Math.sin(a) * (1.5 + hash(i + 8) * 3), 0.1, 0.1, 0.1, GOLD, wall + i, wall, 0, 1.6 * (1 - up));
    }
  }
  drawGod(k, chars, t, spot, facing);
}

function drawGod(k: FxKit, chars: CharacterBatch, t: number, spot: THREE.Vector3, facing: number): void {
  const since = t - GOD_LAND;
  const pose = restPose();
  const y = spot.y + godHeight(t);
  // upright like a post on the way down, one dip on the ground, then it raises a paw
  const dip = since > 0 ? Math.exp(-since * 5) : 0;
  pose.lean = dip * 0.45;
  pose.legL = dip * 0.5;
  pose.legR = -dip * 0.5;
  const raise = smooth(clamp((since - 1.35) / 0.45));
  pose.armR = -2.9 * raise;
  pose.armL = 0.1 + dip * 0.6;
  pose.head = since < 0 ? 0.1 : dip * 0.5 - 0.02;
  // a dark shape against the sky until it has landed
  const dark = since < 0 ? 0.8 : 0.8 * (1 - clamp(since / 0.5));
  chars.draw(MODEL, pose, spot.x, y - dip * 0.5, spot.z, facing, SCALE, 0, INK, dark);
  const [fx, fz] = [Math.cos(facing), Math.sin(facing)];
  const top = y + TALL * 0.97 - dip * 1.2;
  // halo
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU + k.wall * 0.8;
    k.glow.box(spot.x + Math.cos(a) * 1.35, top + 1, spot.z + Math.sin(a) * 1.35, 0.2, 0.16, 0.48, GOLD, -a, 0, 0, 1.7);
  }
  // eyes that light up
  const on = since < 0 ? 1 : Math.exp(-since * 0.9) + 0.25;
  for (const s of [-0.1, 0.1]) {
    const [ex, ez] = [spot.x + fx * 0.24 * SCALE - fz * s * SCALE, spot.z + fz * 0.24 * SCALE + fx * s * SCALE];
    if (dip < 0.35) k.glow.box(ex, y + 1.17 * SCALE, ez, 0.42, 0.13 + on * 0.1, 0.1, "#ffd23f", Math.PI / 2 - facing, 0, 0, 1 + on);
  }
}

function disc(k: FxKit, x: number, y: number, z: number, r: number, color: string, alpha: number): void {
  const m = k.flat.draw(color, alpha);
  m.rotation.x = FLAT;
  m.scale.setScalar(Math.max(0.01, r));
  m.position.set(x, y, z);
}

/** A paw print on the ground, toes away from the camera. */
function print(k: FxKit, x: number, y: number, z: number, r: number, yaw: number, color: string, alpha: number): void {
  const [rx, rz, ux, uz] = [Math.cos(yaw), -Math.sin(yaw), -Math.sin(yaw), -Math.cos(yaw)];
  const spot = (side: number, up: number, size: number) => disc(k, x + (rx * side + ux * up) * r, y, z + (rz * side + uz * up) * r, size * r, color, alpha);
  spot(0, -0.25, 0.55);
  for (const [side, up, size] of [[-0.72, 0.2, 0.23], [-0.28, 0.62, 0.26], [0.28, 0.62, 0.26], [0.72, 0.2, 0.23]] as const) spot(side, up, size);
}

const PAW_TOP = 15;
/** Share of a beat in which the paw comes down, and in which it goes back up. */
const DOWN = 0.32;
const UP_FROM = 0.3;
const UP_TO = 0.62;

/** In the fight: the paws come straight down, one after the other, and go back up. */
export function drawPaws(k: FxKit, s: NonNullable<RedState["stomp"]>, yaw: number, radius: (last: boolean) => number): void {
  const t = clamp(s.t);
  const big = (last: boolean) => (last ? 1.7 : 1);
  // the one that just hit: stays a moment, then goes straight up again
  if (!s.first && t < UP_TO) {
    const last = s.left <= 0;
    const up = smooth(clamp((t - UP_FROM) / (UP_TO - UP_FROM)));
    const squash = 1 - 0.3 * Math.sin(clamp(t / 0.22) * Math.PI);
    const y = k.groundY(s.fromX, s.fromZ);
    print(k, s.fromX, y + 0.1, s.fromZ, radius(last) * 0.55, yaw, "#ffb000", 0.75 * (1 - t / UP_TO));
    paw(k, s.fromX, y + up * PAW_TOP, s.fromZ, big(last), squash, yaw);
  }
  if (s.left <= 0) return;
  // the next one: first its shadow in the shape of a paw, then the paw
  const last = s.left === 1;
  const y = k.groundY(s.x, s.z);
  print(k, s.x, y + 0.09, s.z, radius(last) * (0.35 + t * 0.2), yaw, "#160a14", 0.25 + t * 0.4);
  const down = clamp((t - (1 - DOWN)) / DOWN);
  if (down > 0) paw(k, s.x, y + (1 - down) * PAW_TOP, s.z, big(last), 1.12, yaw);
}

function paw(k: FxKit, x: number, y: number, z: number, size: number, stretch: number, yaw: number): void {
  // (side, depth): to the right of the picture and towards the camera
  const [rx, rz, cx, cz] = [Math.cos(yaw), -Math.sin(yaw), Math.sin(yaw), Math.cos(yaw)];
  const wide = 2 - stretch;
  const box = (side: number, up: number, near: number, sx: number, sy: number, sz: number, c: string) =>
    k.solid.box(x + (rx * side + cx * near) * size * wide, y + up * size * stretch, z + (rz * side + cz * near) * size * wide, sx * size * wide, sy * size * stretch, sz * size * wide, c, yaw);
  box(0, 0.55, 0, 2.3, 1.1, 1.9, FUR);
  box(0, 0.65, -0.05, 1.9, 1.3, 2.1, FUR);
  for (const side of [-0.84, -0.28, 0.28, 0.84]) {
    box(side, 0.42, 1.05, 0.5, 0.78, 0.6, "#ffffff");
    box(side, 0.12, 1.42, 0.14, 0.2, 0.26, GOLD);
  }
  for (const side of [-0.56, 0, 0.56]) box(side, 0.36, 1.34, 0.07, 0.55, 0.06, "#c9a98a");
  // the leg goes up out of the picture, with the red cuff and gold band of the god
  box(0, 5.6, -0.1, 1.5, 9, 1.4, FUR);
  box(0, 2.1, -0.1, 1.66, 0.5, 1.56, RED);
  box(0, 2.42, -0.1, 1.72, 0.14, 1.62, GOLD);
  for (let i = 0; i < 5; i++) k.glow.box(x + rx * (i - 2) * 0.5 * size, y + (3 + hash(i) * 5) * size, z + rz * (i - 2) * 0.5 * size, 0.08, 1.8, 1.7, GOLD, yaw, 0, 0, 1.3);
}
