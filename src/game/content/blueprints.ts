import type { BuildingId } from "../../i18n/mapText";

/**
 * Signature buildings of the stages, as lists of boxes. The same list is drawn
 * by render/city.ts, turned into hitboxes by simulation/props.ts and
 * photographed for the codex, so a building only has to be described once.
 *
 * Coordinates: x/z from the centre of the footprint (+z is the front, facing
 * the camera), y from the ground. A box is given by its bottom centre.
 */
export interface Block {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  c: string;
  rot: number;
  /** Lit surface: signs, screens, lamps. Never solid. */
  glow: boolean;
  /** Decoration you can walk through. */
  soft: boolean;
}

export interface Blueprint {
  w: number;
  d: number;
  /** Height of the roof you can climb onto; 0 = too high, no climbing blocks. */
  roof: number;
  /** Height for the map picture. */
  height: number;
  color: string;
  top: string;
  /** Name board: height above the ground, distance from the centre to the front, width. */
  sign: [y: number, z: number, w: number];
  blocks: Block[];
}

class Sketch {
  readonly blocks: Block[] = [];
  private add(p: [number, number, number], s: [number, number, number], c: string, o: Partial<Block>): this {
    this.blocks.push({ x: p[0], y: p[1], z: p[2], w: s[0], h: s[1], d: s[2], c, rot: 0, glow: false, soft: false, ...o });
    return this;
  }
  /** Solid box: position of the bottom centre, then size. */
  box(p: [number, number, number], s: [number, number, number], c: string): this {
    return this.add(p, s, c, {});
  }
  deco(p: [number, number, number], s: [number, number, number], c: string, rot = 0): this {
    return this.add(p, s, c, { soft: true, rot });
  }
  glow(p: [number, number, number], s: [number, number, number], c: string, rot = 0): this {
    return this.add(p, s, c, { soft: true, glow: true, rot });
  }
}

const make = (o: Omit<Blueprint, "blocks">, draw: (k: Sketch) => void): Blueprint => {
  const k = new Sketch();
  draw(k);
  return { ...o, blocks: k.blocks };
};

/** Fixed "random" numbers, so a building looks the same everywhere. */
const wob = (i: number, salt = 0) => {
  const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const pick = <T>(xs: readonly T[], i: number, salt = 0): T => xs[Math.floor(wob(i, salt) * xs.length)]!;

const LEAF = ["#2c5f31", "#3b7a3a", "#4d8f3f", "#63a24c"];
/** A clump of leaves: you pass through the thin edges, the middle is out of reach anyway. */
function leaves(k: Sketch, x: number, y: number, z: number, r: number, n: number, salt: number): void {
  for (let i = 0; i < n; i++) {
    const a = wob(i, salt) * Math.PI * 2;
    const q = Math.sqrt(wob(i, salt + 1)) * r;
    const s = 0.7 + wob(i, salt + 2) * 0.9;
    k.deco([x + Math.cos(a) * q, y + wob(i, salt + 3) * 0.9, z + Math.sin(a) * q], [s, s * 0.65, s], pick(LEAF, i, salt), a);
  }
}
/** Gable roof running along x, made of steps. */
function gable(k: Sketch, x: number, y: number, z: number, w: number, d: number, a: string, b: string, steps = 5): void {
  for (let i = 0; i < steps; i++) k.box([x, y + i * 0.3, z], [w - i * 0.06, 0.32, d * (1 - i / steps)], i % 2 ? a : b);
}
const WOOD = "#a8713f";
const WOOD_D = "#7d4f2a";
const STONE = ["#9aa3a0", "#87918e", "#adb5b0"];

export const BLUEPRINTS: Partial<Record<BuildingId, Blueprint>> = {
  // ------------------------------------------------------------ 1 · city
  twintowers: make({ w: 9, d: 5, roof: 0, height: 15, color: "#c7ccd4", top: "#e5e7eb", sign: [1.15, 2.6, 3.4] }, (k) => {
    k.box([0, 0, 0], [9, 1.1, 5], "#8f98a6").box([0, 1.1, 0], [8.6, 0.12, 4.6], "#d8dce3");
    for (let x = -3.6; x <= 3.6; x += 1.2) k.glow([x, 0.2, 2.52], [0.8, 0.65, 0.04], "#bfe9ff");
    for (const s of [-1, 1]) {
      const x = s * 2.5;
      let y = 1.2;
      for (const [r, h] of [[2.9, 6], [2.4, 3], [1.9, 2], [1.3, 1.3], [0.8, 0.9]] as const) {
        k.box([x, y, 0], [r, h, r], "#c7ccd4").box([x, y, 0], [r * 0.7, h, r * 1.14], "#b4bac5").box([x, y, 0], [r * 1.14, h, r * 0.7], "#b4bac5");
        for (let q = 0.35; q < h - 0.1; q += 0.75) k.glow([x, y + q, r * 0.57 + 0.02], [r * 0.62, 0.2, 0.04], "#ffe3a3").glow([x + r * 0.57 + 0.02, y + q, 0], [0.04, 0.2, r * 0.62], "#ffe3a3");
        y += h;
      }
      k.deco([x, y, 0], [0.16, 2.2, 0.16], "#e5e7eb").glow([x, y + 2.2, 0], [0.3, 0.3, 0.3], "#ff5a5a");
    }
    k.box([0, 6, 0], [3, 0.5, 0.8], "#9ca3af").glow([0, 6.12, 0.42], [2.8, 0.25, 0.04], "#bae6fd");
  }),
  skytower: make({ w: 5, d: 5, roof: 0, height: 14, color: "#cbd2dc", top: "#7dd3fc", sign: [1.35, 2.6, 3] }, (k) => {
    k.box([0, 0, 0], [5, 0.9, 5], "#aeb7c4").box([0, 0.9, 0], [3.4, 0.7, 3.4], "#c3cad5");
    for (const x of [-1.6, 0, 1.6]) k.glow([x, 0.15, 2.52], [1, 0.6, 0.04], "#ffe7b0");
    k.box([0, 1.6, 0], [1.3, 8.6, 1.3], "#d8dee7");
    for (let y = 2.4; y < 9.5; y += 1.4) k.deco([0, y, 0], [1.42, 0.14, 1.42], "#b5bfcc");
    k.box([0, 10.2, 0], [3, 0.7, 3], "#aeb7c4").box([0, 10.9, 0], [4.2, 1.2, 4.2], "#9fb0c6").glow([0, 11.25, 0], [4.26, 0.4, 4.26], "#7dd3fc");
    k.box([0, 12.1, 0], [2.8, 0.7, 2.8], "#aeb7c4").deco([0, 12.8, 0], [0.24, 3.4, 0.24], "#f1f5f9").glow([0, 16.2, 0], [0.34, 0.34, 0.34], "#ff5a5a");
  }),
  lrt: make({ w: 9, d: 5, roof: 4.1, height: 5, color: "#e2e8f0", top: "#2563eb", sign: [3.25, 2.55, 3.6] }, (k) => {
    for (const x of [-4, -1.4, 1.4, 4]) k.box([x, 0, -0.9], [0.6, 2.6, 0.6], "#b4b9c2").box([x, 0, 1.6], [0.35, 2.6, 0.35], "#b4b9c2");
    k.box([0, 2.6, 0], [9, 0.45, 5], "#c9ced6").deco([0, 3.05, 2.42], [9, 0.75, 0.1], "#1d4ed8");
    // the train waits on the platform
    k.box([-0.4, 3.05, -1.1], [7.6, 1.05, 1.7], "#f1f5f9").deco([-0.4, 3.2, -1.1], [7.64, 0.22, 1.74], "#2563eb");
    for (let x = -3.6; x <= 2.8; x += 1.05) k.glow([x, 3.55, -0.23], [0.75, 0.38, 0.03], "#bae6fd");
    k.glow([3.42, 3.5, -1.1], [0.03, 0.4, 1.2], "#fff3c4");
    // ticket gates and stairs below
    for (const x of [-2.6, -1.7, -0.8]) k.box([x, 0, 1.4], [0.3, 0.9, 0.9], "#475569").glow([x, 0.9, 1.6], [0.2, 0.05, 0.3], "#4ade80");
    for (let i = 0; i < 6; i++) k.box([2.7, i * 0.42, 2 - i * 0.5], [1.5, 0.42, 0.5], "#cbd5e1");
    k.glow([0, 2.3, 1.2], [5, 0.08, 0.2], "#f8fafc");
  }),

  // ------------------------------------------------------------ 2 · forest
  ranger: make({ w: 7, d: 5, roof: 3.1, height: 4, color: "#8b6b45", top: "#3f6b3a", sign: [2.35, 2.25, 2.6] }, (k) => {
    k.box([0, 0, 0], [7, 0.3, 5], WOOD_D).box([0, 0.3, -0.6], [6, 2.4, 3.2], "#8b6b45");
    for (let y = 0.5; y < 2.6; y += 0.4) k.deco([0, y, 1.02], [6.04, 0.06, 0.04], "#6e5233");
    for (const x of [-3.2, 3.2]) k.box([x, 0.3, 2.2], [0.2, 2.4, 0.2], WOOD_D);
    k.box([0, 2.7, 0], [7.2, 0.4, 5.2], "#3f6b3a").box([0, 3.1, -0.4], [6, 0.35, 3], "#4b7b44").box([0, 3.45, -0.4], [4.6, 0.3, 1.4], "#3f6b3a");
    k.deco([0, 0.3, 1.03], [1, 1.7, 0.06], "#4a3420").glow([-1.9, 1.1, 1.04], [1.1, 0.8, 0.05], "#ffdf9a").glow([1.9, 1.1, 1.04], [1.1, 0.8, 0.05], "#ffdf9a");
    // radio mast, map board, boots
    k.box([2.6, 3.4, -1.4], [0.12, 2.6, 0.12], "#cbd5e1").glow([2.6, 6, -1.4], [0.2, 0.2, 0.2], "#ff5a5a");
    k.deco([-2.4, 0.3, 1.9], [1.1, 0.9, 0.1], "#eadfb8").deco([-2.6, 0.7, 1.96], [0.4, 0.25, 0.03], "#5aa04c").deco([1.6, 0.3, 1.8], [0.2, 0.35, 0.35], "#2f3b2f").deco([1.9, 0.3, 1.8], [0.2, 0.35, 0.35], "#2f3b2f");
  }),
  watchtower: make({ w: 5, d: 5, roof: 0, height: 9, color: WOOD, top: "#b8863f", sign: [5.35, 2.05, 2.4] }, (k) => {
    for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) k.box([x, 0, z], [0.32, 5, 0.32], WOOD_D);
    for (const y of [1.4, 3]) k.deco([0, y, 1.6], [3.4, 0.16, 0.12], WOOD).deco([1.6, y, 0], [0.12, 0.16, 3.4], WOOD);
    k.deco([0, 0.2, 1.62], [0.12, 4.6, 0.12], WOOD, 0);
    for (let y = 0.4; y < 5; y += 0.45) k.deco([0, y, 1.75], [0.8, 0.09, 0.09], "#c79a5b");
    for (const s of [-0.4, 0.4]) k.deco([s, 0, 1.75], [0.09, 5, 0.09], "#c79a5b");
    k.box([0, 5, 0], [4, 0.25, 4], WOOD).box([0, 5.25, -1.9], [4, 0.7, 0.12], WOOD_D).box([0, 5.25, 1.9], [4, 0.7, 0.12], WOOD_D).box([-1.9, 5.25, 0], [0.12, 0.7, 4], WOOD_D).box([1.9, 5.25, 0], [0.12, 0.7, 4], WOOD_D);
    for (const x of [-1.7, 1.7]) for (const z of [-1.7, 1.7]) k.box([x, 5.25, z], [0.16, 2, 0.16], WOOD_D);
    for (let i = 0; i < 5; i++) k.box([0, 7.2 + i * 0.28, 0], [4.8 - i, 0.3, 4.8 - i], i % 2 ? "#a3742f" : "#b8863f");
    k.glow([0, 6.6, 0], [0.35, 0.45, 0.35], "#ffd27a").deco([1.2, 5.95, 1.6], [0.5, 0.2, 0.7], "#334155", 0.5);
  }),
  stilthouse: make({ w: 9, d: 6, roof: 0, height: 6, color: "#a98455", top: "#7a5a33", sign: [3.1, 2.45, 2.8] }, (k) => {
    for (const x of [-4, -2, 0, 2, 4]) for (const z of [-2.2, 0, 2.2]) k.box([x, 0, z], [0.28, 2, 0.28], WOOD_D);
    k.box([0, 2, 0], [9, 0.25, 6], WOOD).box([0, 2.25, -0.8], [8.4, 1.8, 3.6], "#a98455");
    for (let x = -4; x <= 4; x += 0.5) k.deco([x, 2.25, 1.03], [0.05, 1.8, 0.05], "#8a683f");
    for (const x of [-2.8, 0, 2.8]) k.deco([x, 2.25, 1.05], [0.8, 1.5, 0.05], "#4a3420").glow([x + 1.4, 2.9, 1.05], [0.6, 0.6, 0.05], "#ffdf9a");
    gable(k, 0, 4.05, -0.4, 9.2, 5.8, "#7a5a33", "#8d6a3e", 6);
    // veranda rail, steps, drying mats
    for (let x = -4.3; x <= 4.4; x += 0.62) if (Math.abs(x) > 0.7) k.box([x, 2.25, 2.85], [0.1, 0.6, 0.1], WOOD_D);
    k.box([-2.6, 2.8, 2.85], [3.7, 0.1, 0.12], WOOD_D).box([2.6, 2.8, 2.85], [3.7, 0.1, 0.12], WOOD_D);
    for (let i = 0; i < 5; i++) k.box([0, i * 0.4, 5 - i * 0.42], [1.3, 0.4, 0.42], WOOD);
    k.deco([-3, 2.26, 2.1], [1.4, 0.05, 0.9], "#e0c070").deco([3.2, 2.26, 2.1], [0.5, 0.5, 0.5], "#b86b3a").deco([2.5, 2.26, 2.2], [0.36, 0.4, 0.36], "#c9824e");
  }),
  canopy: make({ w: 9, d: 5, roof: 0, height: 8, color: "#6b4a32", top: "#3b7a3a", sign: [1.6, 0.75, 2.6] }, (k) => {
    for (const x of [-3.6, 3.6]) {
      k.box([x, 0, -0.4], [1.1, 7, 1.1], "#6b4a32").box([x, 0, -0.4], [1.7, 0.5, 1.7], "#5a3f2b").box([x, 4.1, -0.4], [2.5, 0.22, 2.5], WOOD);
      for (const z of [-1.55, 0.75]) k.box([x, 4.3, z], [2.5, 0.65, 0.1], WOOD_D);
      leaves(k, x, 6.7, -0.4, 1.9, 14, x + 9);
    }
    // the sagging rope bridge
    for (let i = 0; i <= 10; i++) {
      const u = (i - 5) / 5;
      const y = 3.55 + u * u * 0.55;
      k.box([u * 2.4, y, -0.4], [0.42, 0.12, 1.1], i % 2 ? "#c79a5b" : "#b08548");
      for (const z of [-0.95, 0.15]) k.deco([u * 2.4, y + 0.1, z], [0.05, 0.7, 0.05], "#d9c08a").deco([u * 2.4, y + 0.75, z], [0.5, 0.06, 0.06], "#d9c08a");
    }
    k.box([0, 0, 0.6], [0.16, 1.4, 0.16], WOOD_D);
    for (let y = 0.4; y < 4.1; y += 0.5) k.deco([-3.6, y, 0.22], [0.7, 0.08, 0.1], "#c79a5b");
  }),
  batcave: make({ w: 8, d: 6, roof: 0, height: 6, color: "#87918e", top: "#5f8f4c", sign: [4.05, 2.75, 2.6] }, (k) => {
    for (const s of [-1, 1]) k.box([s * 3, 0, 0], [2, 4.2, 5.4], STONE[1]!).box([s * 3.4, 0, 1], [1.2, 2.6, 3.8], STONE[0]!).box([s * 2.2, 0, -1], [1, 4.6, 3.6], STONE[2]!);
    k.box([0, 0, -2.1], [5, 4.4, 1.8], "#6f7a77").box([0, 3.6, -0.2], [6.2, 1.5, 5.4], STONE[0]!).box([-0.6, 5, -0.6], [4.4, 0.9, 3.8], STONE[1]!).box([0.8, 5.8, -0.9], [2.2, 0.6, 2.2], STONE[2]!);
    k.deco([0, 0.02, 0.8], [4, 0.04, 3.4], "#2b2f3a").deco([0, 0, -1.15], [4, 3.6, 0.1], "#1a1d26");
    // stalactites, eyes in the dark, moss
    for (const [x, h] of [[-1.5, 0.9], [-0.9, 0.5], [0.2, 1.1], [0.9, 0.6], [1.5, 0.8]] as const) k.deco([x, 3.6 - h, 1.8], [0.26, h, 0.26], "#b9c1bc");
    for (const [x, y] of [[-1.1, 1.9], [0.5, 2.4], [1.2, 1.6], [-0.3, 1.3]] as const) for (const s of [-0.12, 0.12]) k.glow([x + s, y, -1.05], [0.11, 0.11, 0.04], "#ffe14d");
    for (let i = 0; i < 9; i++) k.deco([-3.4 + i * 0.85, 5.05 - Math.abs(i - 4) * 0.12, 1.6 - wob(i) * 1.8], [1, 0.16, 0.9], pick(LEAF, i));
  }),
  pinnacles: make({ w: 8, d: 6, roof: 0, height: 8, color: "#adb5b0", top: "#dfe5e1", sign: [1.5, 3.05, 2.4] }, (k) => {
    k.box([0, 0, 0], [8, 0.35, 6], "#7f8a83");
    const spikes: [number, number, number, number][] = [[-3, -1.6, 1.5, 6], [-1.4, -2, 1.3, 7.6], [0.3, -1.5, 1.6, 8.4], [2, -2, 1.3, 6.8], [3.2, -1, 1.2, 5], [-2.3, 0.2, 1.3, 4.6], [-0.5, 0.4, 1.2, 5.6], [1.3, 0.3, 1.3, 5], [2.8, 1, 1, 3], [-3.2, 1.6, 1, 2.6], [-1.2, 1.9, 0.9, 2.2]];
    spikes.forEach(([x, z, r, h], i) => {
      for (let s = 0; s < 4; s++) k.box([x + (wob(i, s) - 0.5) * 0.2, 0.3 + (h * s) / 4, z], [r * (1 - s * 0.24), h / 4 + 0.02, r * (1 - s * 0.24)], pick(["#adb5b0", "#c4cbc6", "#98a19c"], i + s));
      if (i % 2) k.deco([x, 0.3 + h * 0.5, z + r * 0.35], [r * 0.5, 0.2, 0.3], "#5f8f4c");
    });
    k.box([0, 0.35, 2.85], [0.14, 1, 0.14], WOOD_D);
  }),
  rafflesia: make({ w: 7, d: 6, roof: 1.35, height: 2, color: "#b8322c", top: "#d9463c", sign: [1.7, 3.05, 2.2] }, (k) => {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
      const x = Math.cos(a) * 1.95;
      const z = Math.sin(a) * 1.7;
      k.box([x, 0, z], [2.3, 0.55, 2], "#b8322c").deco([x, 0.55, z], [1.9, 0.12, 1.6], "#d9463c", -a);
      for (let q = 0; q < 6; q++) k.deco([x + (wob(q, i) - 0.5) * 1.7, 0.64, z + (wob(q, i + 7) - 0.5) * 1.4], [0.28, 0.07, 0.24], "#f3b8a0");
    }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      k.deco([Math.cos(a) * 1.1, 0.5, Math.sin(a) * 1.1], [0.78, 0.85, 0.42], "#e0604c", -a + Math.PI / 2);
    }
    k.box([0, 0, 0], [1.9, 0.8, 1.9], "#7c1d1a").box([0, 0.8, 0], [0.9, 0.3, 0.9], "#f0a04b");
    for (let i = 0; i < 7; i++) k.deco([Math.cos(i * 0.9) * 0.32, 1.1, Math.sin(i * 0.9) * 0.32], [0.1, 0.25, 0.1], "#ffd08a");
    // flies above it, a little sign post
    for (const [x, y, z] of [[1, 2, 0.4], [-0.8, 2.3, 0], [0.2, 2.6, -0.6]] as const) k.deco([x, y, z], [0.12, 0.1, 0.12], "#1f2937");
    k.box([0, 0, 2.9], [0.12, 1.4, 0.12], WOOD_D);
  }),
  gianttree: make({ w: 7, d: 6, roof: 0, height: 10, color: "#6b4a32", top: "#3b7a3a", sign: [1.7, 2.3, 2.4] }, (k) => {
    k.box([0, 0, 0], [2.6, 6.5, 2.4], "#6b4a32").box([0.2, 0, 0.9], [1.4, 5.5, 1], "#5e4230");
    // buttress roots
    for (const [x, z, w, d] of [[-2.1, 0, 1.9, 0.5], [2.1, 0.3, 1.9, 0.5], [0, 2, 0.5, 1.6], [0.2, -1.9, 0.5, 1.6]] as const) k.box([x, 0, z], [w, 1.1, d], "#7a573c").box([x * 0.75, 1.1, z * 0.75], [w * 0.6, 1, d], "#6b4a32");
    leaves(k, 0, 6.2, 0, 3.6, 26, 3);
    leaves(k, 0.3, 7.4, -0.2, 2.8, 18, 5);
    leaves(k, 0, 8.6, 0, 1.6, 9, 8);
    for (let i = 0; i < 8; i++) k.deco([-2.6 + i * 0.75, 4.4 + wob(i) * 1, 1.4 + wob(i, 2) * 1.2], [0.07, 2, 0.07], "#7fae5a");
    // a hollow with something shiny inside
    k.deco([-0.3, 0.7, 1.42], [0.9, 1.1, 0.08], "#2b1c12").glow([-0.3, 1.05, 1.47], [0.24, 0.24, 0.04], "#ffe14d");
  }),
  boathouse: make({ w: 8, d: 5, roof: 2.9, height: 4, color: "#4f8fa8", top: "#c65b4a", sign: [2.05, 1.75, 2.4] }, (k) => {
    k.box([0, 0, 0], [8, 0.3, 5], WOOD).box([-1.2, 0.3, -0.5], [4.8, 2.2, 3.4], "#4f8fa8");
    for (let y = 0.6; y < 2.4; y += 0.45) k.deco([-1.2, y, 1.22], [4.84, 0.07, 0.04], "#3f7488");
    k.box([-1.2, 2.5, -0.4], [5.4, 0.35, 4], "#c65b4a").box([-1.2, 2.85, -0.5], [4.4, 0.35, 2.4], "#d87563");
    k.deco([-1.2, 0.3, 1.23], [1.4, 1.6, 0.05], "#e9dcc0").glow([-2.9, 1, 1.23], [0.8, 0.7, 0.05], "#ffdf9a");
    // boats, oars, life ring
    for (const [z, c] of [[0.7, "#e0a050"], [-1.1, "#5fae7c"]] as const) k.box([2.7, 0.3, z], [2.2, 0.45, 1.1], c).deco([2.7, 0.75, z], [1.8, 0.04, 0.7], "#7d4f2a").box([1.45, 0.3, z], [0.4, 0.65, 0.6], c).box([3.95, 0.3, z], [0.4, 0.65, 0.6], c);
    k.deco([-3.9, 0.3, 1.5], [0.1, 1.9, 0.1], "#d9c08a").deco([-3.9, 2, 1.5], [0.32, 0.6, 0.07], "#d9c08a");
    k.deco([0.6, 1.3, 1.25], [0.8, 0.8, 0.12], "#ff7a4d").deco([0.6, 1.5, 1.27], [0.4, 0.4, 0.13], "#4f8fa8").deco([0.6, 1.3, 1.28], [0.18, 0.2, 0.12], "#f8fafc");
  }),
  treehouse: make({ w: 7, d: 6, roof: 0, height: 9, color: WOOD, top: "#d08a3a", sign: [4.35, 2.05, 2.4] }, (k) => {
    k.box([0, 0, -0.4], [1.8, 7, 1.8], "#6b4a32").box([0, 0, -0.4], [2.6, 0.7, 2.6], "#5a3f2b");
    k.box([0, 3, 0], [6.4, 0.28, 4.8], WOOD).box([-1.1, 3.28, -0.4], [3.6, 1.9, 2.8], "#c08a4e");
    for (let y = 3.5; y < 5.1; y += 0.42) k.deco([-1.1, y, 1.02], [3.64, 0.06, 0.04], "#9a6b3a");
    gable(k, -1.1, 5.2, -0.4, 4.4, 3.9, "#d08a3a", "#b9762c", 4);
    k.deco([-1.9, 3.28, 1.03], [0.9, 1.3, 0.05], "#4a3420").glow([-0.3, 3.9, 1.03], [0.8, 0.7, 0.05], "#ffdf9a");
    // tyre swing, banana bunches, ladder
    k.deco([2.4, 1.6, 1.2], [0.06, 1.4, 0.06], "#d9c08a").deco([2.4, 0.9, 1.2], [0.8, 0.8, 0.24], "#2b2f3a").deco([2.4, 1.15, 1.22], [0.36, 0.32, 0.26], "#6b7280");
    for (const x of [1.6, 2, 2.4, 2.8]) k.deco([x, 3.28, 1.4], [0.18, 0.5, 0.18], "#ffd23f", 0.3);
    for (let y = 0.3; y < 3; y += 0.42) k.deco([-1.4, y, 2.35], [0.8, 0.09, 0.09], "#c79a5b");
    for (const s of [-1.8, -1]) k.deco([s, 0, 2.35], [0.09, 3, 0.09], "#c79a5b");
    leaves(k, 0.5, 6.8, -0.6, 3.1, 24, 13);
    leaves(k, 0.4, 7.9, -0.6, 1.9, 12, 17);
  }),

  // the river town next to the forest: always there, not signature buildings
  townkopitiam: make({ w: 9, d: 6, roof: 0, height: 5, color: "#6fae9a", top: "#b5533c", sign: [2.02, 1.35, 4.2] }, (k) => {
    k.box([0, 0, -0.8], [9, 0.18, 4.4], "#c98f6a");
    // open ground floor: back wall, counter, posts
    k.box([0, 0.18, -2.7], [9, 2.1, 0.5], "#f1e2bd").box([-4.35, 0.18, -1.2], [0.3, 2.1, 3.4], "#f1e2bd").box([4.35, 0.18, -1.2], [0.3, 2.1, 3.4], "#f1e2bd");
    for (const x of [-4.3, -1.45, 1.45, 4.3]) k.box([x, 0.18, 1.1], [0.26, 2.1, 0.26], "#fdf3da");
    k.box([-2.2, 0.18, -1.7], [3.4, 0.95, 0.7], "#8a5a34").deco([-2.2, 1.13, -1.7], [3.6, 0.08, 0.85], "#f5efe0");
    for (const [x, c] of [[-3.4, "#c9ced6"], [-2.8, "#c9ced6"], [-2.1, "#b86b3a"]] as const) k.deco([x, 1.21, -1.7], [0.34, 0.42, 0.34], c).deco([x + 0.2, 1.42, -1.7], [0.2, 0.08, 0.08], c);
    k.deco([-1.2, 1.21, -1.7], [0.6, 0.55, 0.5], "#dff1f5").glow([2.4, 1.3, -2.42], [2.6, 0.7, 0.04], "#fff3c4");
    for (let i = 0; i < 4; i++) k.deco([1.5 + i * 0.6, 1.36, -2.39], [0.4, 0.5, 0.03], ["#ef4444", "#22a06b", "#f59e0b", "#3b82f6"][i]!);
    // wooden upper floor with shutters
    k.box([0, 2.28, -0.7], [9.2, 0.2, 4.2], "#7d4f2a").box([0, 2.48, -0.8], [8.8, 1.7, 3.8], "#6fae9a");
    for (let y = 2.7; y < 4.1; y += 0.34) k.deco([0, y, 1.12], [8.84, 0.05, 0.04], "#5a9784");
    for (const x of [-3.3, -1.1, 1.1, 3.3]) {
      k.glow([x, 2.95, 1.13], [0.62, 0.85, 0.05], "#ffdf9a");
      for (const s of [-1, 1]) k.deco([x + s * 0.52, 2.9, 1.2], [0.4, 0.95, 0.07], "#fdf3da", s * 0.25);
    }
    gable(k, 0, 4.18, -0.75, 9.6, 5, "#b5533c", "#c96a4e", 5);
    k.deco([0, 2.18, 1.75], [9.2, 0.1, 1.2], "#c96a4e").glow([-2.9, 1.85, 1.2], [0.3, 0.4, 0.3], "#ff6b4a").glow([2.9, 1.85, 1.2], [0.3, 0.4, 0.3], "#ff6b4a");
    // marble tables with kopi, on the five-foot way
    for (const [x, z] of [[-2.8, 2.4], [0.2, 2.2], [3, 2.5]] as const) {
      k.box([x, 0, z], [0.2, 0.62, 0.2], "#5a3f2b").box([x, 0.62, z], [0.95, 0.08, 0.95], "#f8f5ee").deco([x + 0.15, 0.7, z], [0.16, 0.16, 0.16], "#fdfdfb").deco([x + 0.15, 0.83, z], [0.13, 0.04, 0.13], "#5b321a").deco([x - 0.2, 0.7, z + 0.15], [0.34, 0.05, 0.26], "#d9a45b");
      for (const s of [-1, 1]) k.box([x + s * 0.78, 0, z], [0.36, 0.38, 0.36], "#d9482f");
    }
    // a cat that has been a regular for years
    k.deco([1.05, 0.38, 2.2], [0.3, 0.34, 0.28], "#f39a3d").deco([1.05, 0.7, 2.2], [0.34, 0.28, 0.3], "#f7a94f").deco([0.95, 0.96, 2.2], [0.08, 0.1, 0.08], "#f39a3d").deco([1.15, 0.96, 2.2], [0.08, 0.1, 0.08], "#f39a3d");
  }),
  woodshops: make({ w: 9, d: 5, roof: 0, height: 5, color: "#e3b04b", top: "#8b4a34", sign: [2.05, 1.9, 2.6] }, (k) => {
    const shops = [["#e3b04b", "#b8842a", "#2f7d6b"], ["#e58a7b", "#bd6558", "#3a6ea5"], ["#8fc0d8", "#659ab5", "#a8483a"]] as const;
    shops.forEach(([wall, line, door], i) => {
      const x = -3 + i * 3;
      k.box([x, 0, -0.4], [2.94, 3.9, 3.8], wall);
      for (let y = 2.4; y < 3.8; y += 0.3) k.deco([x, y, 1.52], [2.94, 0.05, 0.04], line);
      // folding door half open, shelves inside, window with shutters
      for (let q = 0; q < 6; q++) if (q !== 2 && q !== 3) k.deco([x - 1.15 + q * 0.46, 0.05, 1.54], [0.4, 1.75, 0.06], q % 2 ? door : line);
      k.glow([x, 0.05, 1.52], [0.9, 1.7, 0.03], "#ffe2a8");
      for (const y of [0.5, 0.95, 1.4]) k.deco([x, y, 1.56], [0.8, 0.22, 0.04], pick(["#ef4444", "#22a06b", "#f59e0b", "#3b82f6", "#a855f7"], i * 5 + y * 10));
      k.glow([x, 2.6, 1.53], [0.7, 0.8, 0.04], "#ffdf9a");
      for (const s of [-1, 1]) k.deco([x + s * 0.55, 2.55, 1.58], [0.36, 0.9, 0.06], door, s * 0.2);
      k.deco([x, 1.86, 1.95], [2.9, 0.1, 0.95], i % 2 ? "#f3ead7" : "#d9704f").box([x - 1.35, 0, 2.25], [0.14, 1.86, 0.14], "#fdf3da");
    });
    k.box([4.35, 0, 2.25], [0.14, 1.86, 0.14], "#fdf3da");
    gable(k, 0, 3.9, -0.4, 9.4, 4.6, "#8b4a34", "#a35a40", 4);
    // goods outside
    for (const [x, c] of [[-4, "#f59e0b"], [-1, "#7fae5a"], [2, "#d9482f"]] as const) k.box([x + 0.35, 0, 2.05], [0.7, 0.5, 0.5], "#a8713f").deco([x + 0.35, 0.5, 2.05], [0.6, 0.18, 0.42], c);
  }),
  tamu: make({ w: 9, d: 4, roof: 0, height: 3, color: "#f2c94c", top: "#e05a4a", sign: [2.5, 1.95, 2.6] }, (k) => {
    const FRUIT = [["#7fa83a", "#94b94a"], ["#ffd23f", "#f5b82e"], ["#e0533d", "#f0806a"]] as const;
    ["#e05a4a", "#3fa39a", "#f0a83c"].forEach((c, i) => {
      const x = -3 + i * 3;
      for (const sx of [-1.25, 1.25]) for (const z of [-1.3, 1.5]) k.box([x + sx, 0, z], [0.12, 2.1, 0.12], "#8a5a34");
      for (let q = 0; q < 5; q++) k.deco([x - 1.12 + q * 0.56, 2.1, 0.1], [0.56, 0.12, 3.4], q % 2 ? "#fdf6e6" : c).deco([x - 1.12 + q * 0.56, 1.88, 1.8], [0.56, 0.24, 0.06], q % 2 ? "#fdf6e6" : c);
      k.box([x, 0, 0.6], [2.3, 0.75, 1.2], "#a8713f").deco([x, 0.75, 0.6], [2.4, 0.07, 1.3], "#c08a4e");
      for (let q = 0; q < 12; q++) k.deco([x - 0.85 + (q % 4) * 0.56, 0.82, 0.25 + Math.floor(q / 4) * 0.36], [0.36, 0.26, 0.28], FRUIT[i]![q % 2]!, wob(q, i));
      k.box([x, 0, -1], [0.9, 0.55, 0.7], "#8b6b45");
    });
    k.glow([-1.5, 1.7, 1.2], [0.2, 0.26, 0.2], "#ffe2a8").glow([1.5, 1.7, 1.2], [0.2, 0.26, 0.2], "#ffe2a8");
  }),

  // ------------------------------------------------------------ 4 · office
  cubicles: make({ w: 9, d: 6, roof: 1.6, height: 2, color: "#8fa3bd", top: "#b8c7da", sign: [2, 3.02, 2.4] }, (k) => {
    k.box([0, 0, 0], [0.18, 1.6, 6], "#8fa3bd").box([0, 0, 0], [9, 1.6, 0.18], "#8fa3bd");
    for (const s of [-1, 1]) k.box([s * 4.4, 0, 0], [0.18, 1.6, 6], "#9fb2ca");
    for (const x of [-2.2, 2.2]) for (const z of [-1.5, 1.5]) {
      const back = z - 1.05;
      k.box([x, 0.75, back], [3.4, 0.12, 1], "#e8dcc4").box([x - 1.6, 0, back], [0.1, 0.75, 0.9], "#64748b").box([x + 1.6, 0, back], [0.1, 0.75, 0.9], "#64748b");
      k.box([x, 0.87, back - 0.2], [1.1, 0.75, 0.12], "#1f2937").glow([x, 0.97, back - 0.12], [0.96, 0.56, 0.03], pick(["#7dd3fc", "#86efac", "#fca5a5"], x + z * 3 + 9));
      k.deco([x + 0.9, 0.87, back + 0.1], [0.22, 0.26, 0.22], "#ff8a65").deco([x - 1, 0.87, back], [0.55, 0.22, 0.5], "#f8fafc").deco([x, 0.87, back + 0.25], [0.8, 0.05, 0.26], "#cbd5e1");
      k.box([x, 0, z + 0.45], [0.7, 0.55, 0.65], "#334155").deco([x, 0.55, z + 0.75], [0.7, 0.75, 0.12], "#475569");
    }
    for (const [x, c] of [[-3.4, "#ffe066"], [-2.9, "#ff9fd0"], [1.6, "#a7f3d0"], [2.2, "#ffe066"]] as const) k.deco([x, 1, 0.11], [0.32, 0.3, 0.03], c);
    k.box([0, 0, 2.95], [0.14, 1.7, 0.14], "#64748b");
  }),
  meetingroom: make({ w: 9, d: 6, roof: 2.9, height: 3, color: "#a5d8e6", top: "#475569", sign: [2.35, 3.08, 3] }, (k) => {
    k.box([0, 0, -2.9], [9, 2.9, 0.2], "#e2e8f0").box([-4.4, 0, 0], [0.2, 2.9, 6], "#e2e8f0");
    // glass walls you can look through at the camera side
    for (let x = -4.4; x <= 4.4; x += 1.76) if (Math.abs(x) > 0.1) k.box([x, 0, 2.95], [0.12, 2.9, 0.12], "#475569");
    k.box([-2.7, 0, 2.95], [3.4, 0.5, 0.08], "#a5d8e6").box([2.7, 0, 2.95], [3.4, 0.5, 0.08], "#a5d8e6").box([4.4, 0, 0], [0.12, 0.5, 6], "#a5d8e6");
    for (const z of [-2.9, 0, 2.95]) k.box([4.4, 0, z], [0.14, 2.9, 0.14], "#475569");
    k.deco([0, 2.8, 2.95], [9, 0.14, 0.16], "#475569").deco([4.4, 2.8, 0], [0.16, 0.14, 6], "#475569");
    k.box([0, 0, 0], [5.6, 0.85, 1.9], "#8a5a34").deco([0, 0.85, 0], [5.8, 0.08, 2.1], "#a8713f");
    for (const x of [-2, -0.7, 0.7, 2]) for (const s of [-1, 1]) k.box([x, 0, s * 1.55], [0.6, 0.55, 0.55], "#1f2937").deco([x, 0.55, s * 1.82], [0.6, 0.7, 0.1], "#334155");
    k.glow([0, 0.95, -2.76], [3.6, 1.6, 0.04], "#dbeafe").deco([-0.8, 1.2, -2.72], [0.3, 0.5, 0.03], "#60a5fa").deco([-0.3, 1.2, -2.72], [0.3, 0.8, 0.03], "#60a5fa").deco([0.2, 1.2, -2.72], [0.3, 0.35, 0.03], "#f87171").deco([0.7, 1.2, -2.72], [0.3, 0.15, 0.03], "#f87171");
    for (const x of [-2, 0.7]) k.deco([x, 0.93, 0.4], [0.18, 0.2, 0.18], "#f8fafc").deco([x + 0.5, 0.93, 0.3], [0.55, 0.04, 0.4], "#cbd5e1");
  }),
  pantry: make({ w: 8, d: 5, roof: 2.6, height: 3, color: "#f4c98a", top: "#7fc6a4", sign: [2.05, -0.92, 2.6] }, (k) => {
    k.box([0, 0, -1.9], [8, 2.6, 1.1], "#f4c98a").box([-3.7, 0, 0], [0.4, 2.6, 4.4], "#f1dcb8");
    k.box([0.4, 0, -1.1], [6.8, 1, 0.8], "#7fc6a4").deco([0.4, 1, -1.1], [7, 0.1, 0.95], "#f8fafc");
    // fridge, microwave, coffee machine, sink
    k.box([3.4, 0, -1.2], [1.1, 2.4, 1], "#e5e7eb").deco([3.4, 1.4, -0.68], [1.02, 0.05, 0.04], "#94a3b8").deco([3.05, 1.6, -0.66], [0.08, 0.6, 0.06], "#64748b");
    for (const [x, c] of [[3.6, "#ffe066"], [3.3, "#ff9fd0"]] as const) k.deco([x, 0.8, -0.67], [0.24, 0.24, 0.03], c);
    k.box([1.6, 1.1, -1.2], [1, 0.6, 0.6], "#334155").glow([1.5, 1.2, -0.88], [0.6, 0.36, 0.03], "#ffd27a");
    k.box([-0.2, 1.1, -1.2], [0.8, 0.9, 0.6], "#b91c1c").deco([-0.2, 1.1, -0.86], [0.4, 0.3, 0.12], "#1f2937").glow([-0.2, 1.7, -0.88], [0.5, 0.12, 0.03], "#4ade80");
    k.deco([-2, 1.12, -1.1], [1, 0.06, 0.5], "#94a3b8").deco([-2, 1.12, -1.4], [0.08, 0.5, 0.08], "#94a3b8");
    // round table with instant noodles
    k.box([-0.4, 0, 1.2], [1.6, 0.85, 1.6], "#fef3c7").deco([-0.4, 0.85, 1.2], [1.9, 0.08, 1.9], "#a8713f").deco([-0.4, 0.93, 1.2], [0.4, 0.4, 0.4], "#ef4444").deco([-0.4, 1.33, 1.2], [0.42, 0.05, 0.42], "#fef9c3");
    for (const [x, z] of [[-1.9, 1.3], [1.1, 1.1], [-0.4, 2.3]] as const) k.box([x, 0, z], [0.55, 0.5, 0.55], "#f97316");
  }),
  copier: make({ w: 7, d: 5, roof: 2.75, height: 4, color: "#d5dbe3", top: "#94a3b8", sign: [1.45, 2.3, 2.6] }, (k) => {
    k.box([0, 0, 0], [6, 2, 4], "#d5dbe3").box([0, 2, -0.3], [6, 0.75, 3.4], "#b7c0cc").box([-0.8, 2.75, -0.6], [4, 0.5, 2.2], "#94a3b8");
    k.deco([0, 0.35, 2.02], [5, 0.4, 0.06], "#94a3b8").deco([0, 0.9, 2.02], [5, 0.35, 0.06], "#94a3b8");
    k.glow([2.1, 2.3, 1.42], [1.2, 0.35, 0.04], "#ff5a5a").box([2.2, 2.75, 0.9], [1.4, 0.15, 0.9], "#334155").glow([2.2, 2.9, 0.9], [1.1, 0.04, 0.6], "#86efac");
    // paper everywhere
    k.box([-1.2, 1.35, 2.5], [3, 0.12, 1.2], "#64748b");
    for (let i = 0; i < 6; i++) k.deco([-1.2 + (wob(i) - 0.5) * 0.7, 1.47 + i * 0.08, 2.5], [1.5, 0.07, 1], i % 2 ? "#ffffff" : "#eef2f7", (wob(i, 3) - 0.5) * 0.4);
    for (let i = 0; i < 14; i++) k.deco([-3.2 + wob(i, 5) * 6.6, 0.02 + i * 0.004, 2.2 + wob(i, 6) * 1.2], [0.6, 0.04, 0.45], "#f8fafc", wob(i, 7) * 3);
    for (const [x, h] of [[-3.1, 1.5], [3.2, 1]] as const) for (let q = 0; q < h; q += 0.5) k.box([x, q, -1], [0.8, 0.48, 1.1], q % 1 ? "#f8fafc" : "#e2e8f0");
  }),
  servers: make({ w: 8, d: 5, roof: 0, height: 4, color: "#1f2937", top: "#38bdf8", sign: [3.55, 0.92, 2.6] }, (k) => {
    k.box([0, 0, 0], [8, 0.2, 5], "#475569");
    for (const [z, n] of [[-1.4, 4], [0.3, 4]] as const) for (let i = 0; i < n; i++) {
      const x = -2.85 + i * 1.9;
      k.box([x, 0.2, z], [1.6, z < 0 ? 3.7 : 3.2, 1.1], "#1f2937");
      for (let y = 0.5; y < 3.1; y += 0.32) {
        const c = pick(["#38bdf8", "#4ade80", "#4ade80", "#f87171"], i * 7 + y * 10);
        k.glow([x - 0.5, y, z + 0.57], [0.16, 0.1, 0.03], c).glow([x - 0.24, y, z + 0.57], [0.1, 0.1, 0.03], pick(["#4ade80", "#facc15"], i + y * 13)).deco([x + 0.3, y, z + 0.57], [0.7, 0.16, 0.03], "#334155");
      }
    }
    for (let i = 0; i < 9; i++) k.deco([-3.6 + i * 0.9, 0.22, 1.5 + wob(i) * 0.7], [1.1, 0.09, 0.09], pick(["#38bdf8", "#facc15", "#f472b6", "#4ade80"], i), wob(i, 4) * 3);
    k.box([3.2, 0.2, 1.7], [0.8, 0.9, 0.8], "#e5e7eb").deco([3.2, 0.35, 2.12], [0.6, 0.5, 0.04], "#94a3b8");
  }),
  ceo: make({ w: 9, d: 6, roof: 0, height: 5, color: "#6d3b26", top: "#d4a72c", sign: [3.45, -1.62, 3.2] }, (k) => {
    k.box([0, 0, 0], [9, 0.25, 6], "#7f1d1d").box([0, 0.25, -2.5], [9, 4.2, 0.9], "#6d3b26").box([0, 4.45, -2.4], [9.3, 0.3, 1.2], "#d4a72c");
    for (const x of [-4, -2, 2, 4]) k.box([x, 0.25, -1.95], [0.35, 4.2, 0.3], "#8a4f33");
    // throne behind a huge desk
    k.box([0, 0.25, -1], [1.7, 0.8, 1.2], "#1f2937").box([0, 1.05, -1.5], [1.8, 2, 0.35], "#111827").deco([0, 3.05, -1.5], [0.8, 0.35, 0.36], "#d4a72c").box([-0.95, 0.9, -1], [0.25, 0.45, 1.1], "#111827").box([0.95, 0.9, -1], [0.25, 0.45, 1.1], "#111827");
    k.box([0, 0.25, 0.9], [5, 1.05, 1.5], "#7a4128").deco([0, 1.3, 0.9], [5.3, 0.12, 1.8], "#93512f").deco([0, 0.5, 1.68], [1.6, 0.5, 0.05], "#d4a72c");
    k.glow([-1.5, 1.42, 0.7], [0.7, 0.5, 0.06], "#bfe9ff").deco([1.5, 1.42, 0.9], [0.35, 0.5, 0.35], "#d4a72c").deco([1.5, 1.92, 0.9], [0.55, 0.12, 0.55], "#f2c94c").deco([0.1, 1.42, 1.2], [0.9, 0.05, 0.5], "#f8fafc");
    for (const x of [-3.7, 3.7]) k.box([x, 0.25, 1.8], [0.8, 0.7, 0.8], "#e7e5e4").deco([x, 0.95, 1.8], [1, 1.3, 1], "#3b7a3a");
    k.glow([-3, 1.9, -2.02], [1.2, 1.5, 0.05], "#ffe9b0").deco([3, 1.9, -2.02], [1.2, 1.5, 0.05], "#d4a72c").deco([3, 2.1, -1.98], [0.8, 1.1, 0.05], "#4f86c6");
  }),
  punchclock: make({ w: 6, d: 4, roof: 0, height: 6, color: "#f97316", top: "#fed7aa", sign: [0.8, 1.68, 2.6] }, (k) => {
    k.box([0, 0, 0], [6, 0.35, 4], "#64748b").box([0, 0.35, -0.4], [4, 5, 2], "#f97316").box([0, 5.35, -0.4], [4.3, 0.4, 2.3], "#fb923c");
    k.box([0, 0.35, 0.95], [2.6, 0.9, 1], "#c2410c");
    // clock face at 8:59
    k.deco([0, 2.6, 0.62], [2.7, 2.4, 0.1], "#1f2937").glow([0, 2.75, 0.68], [2.4, 2.1, 0.05], "#fff7ed");
    k.deco([0, 3.75, 0.73], [0.12, 0.95, 0.04], "#1f2937").deco([-0.38, 3.72, 0.73], [0.75, 0.14, 0.04], "#1f2937").deco([0.3, 3.62, 0.74], [0.1, 0.1, 0.04], "#ef4444");
    for (const [x, y] of [[0, 4.6], [0, 2.85], [1, 3.72], [-1, 3.72]] as const) k.deco([x, y, 0.73], [0.14, 0.14, 0.04], "#c2410c");
    k.glow([0, 1.6, 0.63], [1.6, 0.45, 0.05], "#ff5a5a").deco([0, 1.35, 0.65], [1.2, 0.1, 0.06], "#111827").deco([0.2, 1.25, 0.85], [0.6, 0.05, 0.6], "#fef9c3");
    // racks of time cards
    for (const s of [-1, 1]) { k.box([s * 2.5, 0.35, -0.2], [0.6, 2.8, 1.8], "#475569"); for (let y = 0.7; y < 3; y += 0.45) k.deco([s * 2.5, y, 0.72], [0.42, 0.32, 0.06], pick(["#fef9c3", "#ffffff", "#fecaca"], y * 7 + s)); }
  }),
  vending: make({ w: 7, d: 4, roof: 0, height: 4, color: "#2563eb", top: "#ef4444", sign: [3.55, 1.05, 2.6] }, (k) => {
    k.box([0, 0, 0], [7, 0.2, 4], "#64748b");
    for (const [x, c, c2] of [[-2.2, "#ef4444", "#fca5a5"], [0, "#2563eb", "#93c5fd"], [2.2, "#16a34a", "#86efac"]] as const) {
      k.box([x, 0.2, -0.2], [2, 4, 1.9], c).glow([x - 0.25, 1.7, 0.77], [1.25, 1.9, 0.05], "#f8fafc").deco([x + 0.7, 1.6, 0.77], [0.35, 1.6, 0.05], "#1f2937").glow([x + 0.7, 2.7, 0.8], [0.25, 0.25, 0.04], c2);
      for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) k.deco([x - 0.7 + q * 0.3, 1.8 + r * 0.45, 0.82], [0.2, 0.3, 0.05], pick(["#ef4444", "#facc15", "#2563eb", "#16a34a", "#f97316", "#a855f7"], r * 4 + q + x * 3));
      k.deco([x - 0.2, 0.55, 0.78], [1.2, 0.5, 0.05], "#111827");
    }
    k.deco([1, 0.2, 1.4], [0.24, 0.4, 0.24], "#facc15", 0.4).deco([-1.4, 0.2, 1.5], [0.4, 0.22, 0.24], "#ef4444", 0.8);
  }),
  lift: make({ w: 8, d: 4, roof: 0, height: 5, color: "#94a3b8", top: "#d4a72c", sign: [3.55, 1.32, 2.6] }, (k) => {
    k.box([0, 0, -0.4], [8, 4.4, 3], "#94a3b8").box([0, 4.4, -0.4], [8.3, 0.3, 3.3], "#64748b");
    for (const x of [-2.5, 0, 2.5]) {
      k.box([x, 0, 1.1], [2.1, 3, 0.2], "#d4a72c").deco([x - 0.43, 0.05, 1.22], [0.84, 2.7, 0.05], "#dbe2ea").deco([x + 0.43, 0.05, 1.22], [0.84, 2.7, 0.05], "#cbd5e1");
      k.glow([x, 3.12, 1.13], [0.7, 0.32, 0.05], x === 0 ? "#ff5a5a" : "#ffd27a");
    }
    // one is stuck half open
    k.deco([0, 0.05, 1.24], [0.6, 2.7, 0.05], "#111827").glow([-0.1, 1.3, 1.26], [0.1, 0.1, 0.04], "#ffe14d").glow([0.12, 1.3, 1.26], [0.1, 0.1, 0.04], "#ffe14d");
    for (const x of [-1.25, 1.25]) k.deco([x, 1.2, 1.13], [0.24, 0.5, 0.05], "#1f2937").glow([x, 1.45, 1.16], [0.12, 0.12, 0.04], "#ffd27a");
    k.box([-3.6, 0, 1.6], [0.7, 0.7, 0.7], "#e7e5e4").deco([-3.6, 0.7, 1.6], [0.9, 1, 0.9], "#3b7a3a");
    k.box([1, 0, 1.7], [0.5, 0.9, 0.12], "#facc15");
  }),
  kpiboard: make({ w: 8, d: 3, roof: 0, height: 6, color: "#f8fafc", top: "#ef4444", sign: [5.05, 0.42, 2.4] }, (k) => {
    for (const x of [-3.4, 3.4]) k.box([x, 0, 0], [0.35, 5, 0.35], "#64748b").box([x, 0, 0], [0.7, 0.25, 2.6], "#475569");
    k.box([0, 1.2, 0], [7.6, 3.7, 0.3], "#cbd5e1").glow([0, 1.35, 0.17], [7.2, 3.4, 0.03], "#f8fafc");
    // the only arrow that goes up is the workload
    [[-2.8, 2.4], [-2, 2], [-1.2, 1.6], [-0.4, 1.2]].forEach(([x, h], i) => k.deco([x!, 1.7, 0.21], [0.55, h!, 0.04], ["#22c55e", "#facc15", "#fb923c", "#ef4444"][i]!));
    k.deco([-1.6, 1.6, 0.21], [3.3, 0.07, 0.05], "#1f2937").deco([-3.2, 1.6, 0.21], [0.07, 2.8, 0.05], "#1f2937");
    for (let i = 0; i < 9; i++) k.deco([0.8 + i * 0.28, 1.7 + i * 0.27, 0.22], [0.32, 0.32, 0.04], "#ef4444");
    k.deco([2.9, 4.1, 0.22], [0.75, 0.2, 0.05], "#ef4444").deco([3.2, 3.6, 0.22], [0.2, 0.7, 0.05], "#ef4444");
    for (const [x, y, c] of [[0.6, 4, "#ffe066"], [1.1, 3.7, "#ff9fd0"], [2.9, 1.8, "#a7f3d0"]] as const) k.deco([x, y, 0.23], [0.4, 0.4, 0.04], c, 0);
    k.box([0, 1.1, 0.35], [5, 0.1, 0.4], "#94a3b8").deco([-1, 1.2, 0.35], [0.5, 0.1, 0.12], "#2563eb").deco([0.4, 1.2, 0.35], [0.5, 0.1, 0.12], "#ef4444");
  }),
};
