import * as THREE from "three";
import { TAU } from "../core/math";
import { GOD_LAND, GOD_OUT, GOD_SKY, GOD_TOTAL, godHeight } from "../descent";
import type { RedState } from "../simulation/types";
import type { FxKit } from "./bossFx";
import { P } from "./catModels";
import { humanoid, restPose, type CharacterBatch } from "./characters";

/** The Cat God: how it looks, how it is filmed (game/descent.ts), and its paws in the fight. */

const BLUE = "#1c9be6";
const GOLD = "#ffc531";
const RED = "#e0242f";
const INK = "#1b2438";
/** The propeller: colour and tip of each blade. */
const BLADES = [["#ff3b4e", "#ffffff"], ["#ffc21f", "#ff8a1f"], ["#34c759", "#d9ff5a"], ["#a45bff", "#ff8ad8"]] as const;
const SCALE = 4.4;
const TALL = 1.75 * SCALE;
const FLAT = -Math.PI / 2;

const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Censor bar in blocks, like on television: `shift` deals the greys anew. */
const GREYS = ["#f4f1ea", "#d9d4cf", "#b9b6bb", "#8f8f9c", "#6a6d80", "#c9d6e2", "#e6dccf"];
const mosaic = (cols: number, rows: number, y: number, z: number, shift: number) =>
  Array.from({ length: cols * rows }, (_, i) => {
    const [c, row] = [i % cols, Math.floor(i / cols)];
    return P("body", [TILE, TILE, 0.02], [(c - (cols - 1) / 2) * TILE, y - row * TILE, z], GREYS[Math.floor(hash(i * 3.7 + shift * 31 + y * 90) * GREYS.length)]!);
  });
const TILE = 0.062;

/** Blue and white, a red collar with a yellow bell, sunglasses, a propeller, no ears; the pocket is censored. */
const model = (shift: number) => humanoid({
  skin: "#ffffff", hair: BLUE, hairStyle: "bald", top: BLUE, bottom: BLUE, shoes: "#ffffff", wide: 1.25,
  extras: [
    // a round head: blue all over, white face
    P("head", [0.58, 0.4, 0.5], [0, 0.25, 0], BLUE),
    P("head", [0.48, 0.5, 0.44], [0, 0.25, 0], BLUE),
    P("head", [0.48, 0.26, 0.03], [0, 0.17, 0.25], "#ffffff"),
    P("head", [0.38, 0.07, 0.03], [0, 0.32, 0.25], "#ffffff"),
    // sunglasses: one bar, two lenses that step inwards, arms along the head
    P("head", [0.6, 0.05, 0.03], [0, 0.4, 0.275], INK),
    ...[-0.145, 0.145].flatMap((x) => [
      P("head", [0.25, 0.1, 0.03], [x, 0.345, 0.278], "#0c0f18"),
      P("head", [0.17, 0.05, 0.03], [x, 0.275, 0.278], "#0c0f18"),
      P("head", [0.04, 0.05, 0.01], [x + 0.07, 0.36, 0.296], "#8fd8ff"),
      P("head", [0.04, 0.04, 0.01], [x + 0.03, 0.32, 0.296], "#4a7fa8"),
      P("head", [0.03, 0.05, 0.5], [x < 0 ? -0.302 : 0.302, 0.4, 0.03], INK),
    ]),
    P("head", [0.075, 0.05, 0.04], [0, 0.23, 0.275], INK),
    P("head", [0.014, 0.1, 0.01], [0, 0.165, 0.268], INK),
    P("head", [0.28, 0.016, 0.01], [0, 0.11, 0.268], INK),
    // collar, bell, white belly with its pocket, red ball of a tail
    P("body", [0.54, 0.08, 0.44], [0, 0.47, 0], RED),
    P("body", [0.14, 0.14, 0.1], [0, 0.4, 0.23], "#ffe640"),
    P("body", [0.15, 0.02, 0.11], [0, 0.415, 0.23], "#e0b010"),
    P("body", [0.04, 0.04, 0.02], [0, 0.365, 0.28], INK),
    P("body", [0.46, 0.34, 0.03], [0, 0.2, 0.185], "#ffffff"),
    ...mosaic(6, 4, 0.258, 0.205, shift),
    P("body", [0.05, 0.05, 0.12], [0, 0.08, -0.24], INK),
    P("body", [0.13, 0.13, 0.13], [0, 0.08, -0.34], RED),
  ],
});
/** The mosaic flickers, so there are a few of it. */
const MODELS = [0, 1, 2, 3].map(model);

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
    return { subject: new THREE.Vector3(spot.x, spot.y + godHeight(t) + TALL * 0.5, spot.z), view: TALL * (3.1 - 0.9 * smooth(u)) * narrow, pitch: 0.3, roll: -0.1 + u * 0.05, turn: 0.1, k, shake: 0.05 + u * 0.22 };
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
    // the sky behind it goes dark, so that only its own light is left (the soft light itself is in ui/GodFilm.tsx)
    const [bx, bz] = [spot.x - Math.cos(facing) * 14, spot.z - Math.sin(facing) * 14];
    glow.box(bx, y, bz, 160, 160, 0.2, "#1d1a22", Math.PI / 2 - facing);
    for (let i = 0; i < 40; i++) {
      const a = hash(i) * TAU;
      const r = 1.8 + hash(i + 40) * 6;
      const sy = y + ((hash(i + 80) + wall * (1.6 + hash(i + 7))) % 1) * 26 - 9;
      glow.box(spot.x + Math.cos(a) * r, sy, spot.z + Math.sin(a) * r, 0.05, 2 + hash(i + 60) * 3, 0.05, ["#ff5a78", "#ffb3c1", "#a8c4c8", "#ff2f52"][i % 4]!, 0, 0, 0, 0.9);
    }
    // sparks torn off its feet
    for (let i = 0; i < 30; i++) {
      const u = (hash(i + 5) + wall * 2.4) % 1;
      const a = hash(i + 15) * TAU;
      const s = 0.22 * (1 - u);
      glow.box(spot.x + Math.cos(a) * (0.6 + u * 1.6), y + u * 7 - 0.4, spot.z + Math.sin(a) * (0.6 + u * 1.6), s, s * 2.4, s, i % 3 ? "#ffffff" : "#ff8098", a, 0, 0, 1.5);
    }
  } else {
    if (fresh) {
      particles.explosion(spot.x, spot.z, 6, "#ff2f52", spot.y);
      particles.dust(spot.x, spot.z, 60, 5, "#e8dfcf", spot.y);
      particles.shatter(spot.x, spot.y, spot.z, ["#8f8798", "#6b6478", "#c9c2d2"], 1.7, 0, 0, 44);
    }
    // rings and cracks run out from its feet
    for (const [speed, c] of [[18, "#ffffff"], [12, "#ff2f52"], [7, "#ff8098"]] as const) {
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
        glow.box(x + Math.cos(b) * len * 0.5, spot.y + 0.1, z + Math.sin(b) * len * 0.5, len, 0.05, 0.2 - j * 0.04, since < 1.2 - j * 0.25 ? "#ff3b5c" : "#2a1016", -b);
        x += Math.cos(b) * len;
        z += Math.sin(b) * len;
      }
    }
    for (let i = 0; i < 22; i++) {
      const up = (hash(i) + wall * 0.25) % 1;
      const a = hash(i + 30) * TAU;
      glow.box(spot.x + Math.cos(a) * (1.5 + hash(i + 8) * 3), spot.y + up * TALL * 1.2, spot.z + Math.sin(a) * (1.5 + hash(i + 8) * 3), 0.1, 0.1, 0.1, i % 2 ? "#ff5a78" : "#ffd9df", wall + i, wall, 0, 1.6 * (1 - up));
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
  // red-hot from the fall, cools down on the ground
  const hot = since < 0 ? 0.16 : 0.16 * (1 - clamp(since / 0.7));
  chars.draw(MODELS[Math.floor(k.wall * 5) % MODELS.length]!, pose, spot.x, y - dip * 0.5, spot.z, facing, SCALE, 0, "#ff9aa8", hot);
  const [fx, fz] = [Math.cos(facing), Math.sin(facing)];
  // the propeller on its head: a blur in the fall, running down on the ground
  const top = y + 6.15 - dip * 1.2;
  const spin = since < 0 ? t * 21 : GOD_LAND * 21 + 21 * (1 - Math.exp(-since * 0.9)) + since * 3;
  k.solid.box(spot.x, top + 0.45, spot.z, 0.2, 1.1, 0.2, GOLD, facing);
  k.solid.box(spot.x, top + 1.12, spot.z, 0.5, 0.42, 0.5, "#ffffff", -spin);
  BLADES.forEach(([c, edge], i) => {
    const a = spin + (i / BLADES.length) * TAU;
    for (const [from, len, wide, color] of [[0.2, 1.5, 0.55, c], [1.7, 0.5, 0.72, edge]] as const) {
      const r = from + len / 2;
      k.glow.box(spot.x + Math.cos(a) * r, top + 1.12, spot.z + Math.sin(a) * r, len, 0.12, wide, color, -a, 0.35);
    }
  });
  // a flash runs over the sunglasses once it stands
  const u = (since - 0.75) / 0.4;
  if (u > 0 && u < 1) {
    const side = (0.5 - u) * 0.5;
    const [gx, gz] = [spot.x + fx * 0.31 * SCALE - fz * side * SCALE, spot.z + fz * 0.31 * SCALE + fx * side * SCALE];
    const size = Math.sin(u * Math.PI);
    k.glow.box(gx, y + 1.25 * SCALE, gz, 0.1, 1.3 * size, 0.06, "#ffffff", Math.PI / 2 - facing, 0, 0, 1.6);
    k.glow.box(gx, y + 1.25 * SCALE, gz, 1.3 * size, 0.1, 0.06, "#ffffff", Math.PI / 2 - facing, 0, 0, 1.6);
  }
}

function disc(k: FxKit, x: number, y: number, z: number, r: number, color: string, alpha: number): void {
  const m = k.flat.draw(color, alpha);
  m.rotation.x = FLAT;
  m.scale.setScalar(Math.max(0.01, r));
  m.position.set(x, y, z);
}

/** The camera of the blast: from the game's own angle it pulls back and looks a little lower, so the cloud fits. */
export function nukeCam(t: number, you: THREE.Vector3, yaw: number, view: number, pitch: number): GodCam {
  const k = smooth(clamp(t / 0.25)) * (1 - smooth(clamp((t - 2) / 0.95)));
  return { subject: new THREE.Vector3(you.x - Math.sin(yaw) * 5, you.y + 3.2, you.z - Math.cos(yaw) * 5), view: view * 1.75, pitch: pitch * 0.62, roll: 0, turn: 0, k, shake: 0.55 * Math.exp(-t * 1.6) };
}

/** From white-hot to smoke, by age 0..1. */
const HEAT = ["#ffffff", "#fff0c2", "#ffc24a", "#ff7a2a", "#e0303a", "#8a2433", "#4a2a35", "#3a3038"].map((c) => new THREE.Color(c));
const heat = (age: number, out: THREE.Color): THREE.Color => {
  const u = clamp(age) * (HEAT.length - 1);
  const i = Math.min(HEAT.length - 2, Math.floor(u));
  return out.copy(HEAT[i]!).lerp(HEAT[i + 1]!, u - i);
};
const tint = new THREE.Color();

/** In the fight: one mushroom cloud, and the wave that runs out over the map. */
export function drawNuke(k: FxKit, n: NonNullable<RedState["nuke"]>, radius: number, total: number): void {
  const { t } = n;
  const y = k.groundY(n.x, n.z);
  const rise = 1 - Math.exp(-t * 2.4);
  const gone = 1 - smooth(clamp((t - (total - 0.7)) / 0.7));
  disc(k, n.x, y + 0.08, n.z, 7 * clamp(t * 6), "#1c0f14", 0.6 * gone);
  const puff = (x: number, up: number, z: number, size: number, age: number, i: number) => {
    const s = size * gone;
    if (s < 0.03) return;
    // it glows while hot; once it is smoke it takes light like everything else
    (age < 0.62 ? k.glow : k.solid).box(n.x + x, y + up, n.z + z, s, s, s, heat(age, tint), i + t * 0.5, i * 1.7 + t * 0.3, 0, age < 0.62 ? 1.15 : 1);
  };
  const top = 1.5 + rise * 6.2;
  // the cap: a ring of puffs that rolls outwards, over a dome
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * TAU * 5 + hash(i) * 0.5;
    const roll = hash(i + 20) * TAU + t * 2.2;
    const wide = (1 + rise * 2.7) * (0.85 + hash(i + 3) * 0.3);
    const thick = 0.5 + rise * 0.95;
    const age = t * 0.34 + hash(i + 60) * 0.16 + (Math.sin(roll) > 0 ? 0.13 : 0);
    puff(Math.cos(a) * (wide + Math.cos(roll) * thick), top + Math.sin(roll) * thick, Math.sin(a) * (wide + Math.cos(roll) * thick), 0.7 + rise * 0.7, age, i);
  }
  for (let i = 0; i < 40; i++) {
    const a = hash(i + 200) * TAU;
    const out = Math.sqrt(hash(i + 240)) * (0.8 + rise * 2.4);
    puff(Math.cos(a) * out, top + 0.5 + rise * (1.5 - out * 0.3), Math.sin(a) * out, 0.8 + rise * 0.8, t * 0.36 + hash(i + 280) * 0.2, i);
  }
  // the stem, always streaming up, and its skirt on the ground
  for (let i = 0; i < 70; i++) {
    const u = (hash(i + 300) + t * 0.55) % 1;
    const a = hash(i + 340) * TAU + u * 2;
    const r = 0.95 + 1.1 * (1 - u) ** 4;
    puff(Math.cos(a) * r, u * top, Math.sin(a) * r, 0.75 + hash(i + 380) * 0.5, t * 0.27 + u * 0.2, i);
  }
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU;
    const r = 1.5 + rise * (3 + hash(i + 400) * 1.6);
    puff(Math.cos(a) * r, 0.35 + hash(i + 440) * 0.5, Math.sin(a) * r, 0.8 + hash(i + 480) * 0.7, 0.3 + t * 0.3, i);
  }
  // the wave: a bright edge and the dust it pushes along
  if (radius < 60) {
    for (const [back, c, a] of [[1, "#ffffff", 1], [0.93, "#ff5a3a", 0.9], [0.84, "#ffc24a", 0.6]] as const) {
      const m = k.ring.draw(c, a);
      m.rotation.x = FLAT;
      m.scale.setScalar(Math.max(0.1, radius * back));
      m.position.set(n.x, y + 0.2, n.z);
    }
    for (let i = 0; i < 110; i++) {
      const a = (i / 110) * TAU + hash(i + 500) * 0.05;
      const r = radius * (0.9 + hash(i + 540) * 0.1);
      const [x, z] = [n.x + Math.cos(a) * r, n.z + Math.sin(a) * r];
      const s = 0.4 + hash(i + 580) * 0.9;
      k.solid.box(x, k.groundY(x, z) + s * 0.5, z, s, s * 1.5, s, i % 4 ? "#d9c3a6" : "#ff7a2a", -a, 0, 0.35);
    }
  }
}
