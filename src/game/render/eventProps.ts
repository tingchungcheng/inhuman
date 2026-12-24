import { propText } from "../../i18n/mapText";
import { stageEventProps } from "./stageEventProps";
import type * as THREE from "three";
import { Kit, type V3 } from "./propKit";
import type { RenderMode } from "./GameRenderer";

/**
 * The object or character that stands on the map for every event. Keys are the
 * event ids of content/events.txt and content/events_cat.txt; an event can also
 * borrow another one's prop with a 「素材: id」 line. Fronts face +z.
 */

export interface PropCtx {
  /** Seconds, for looping motion. */
  t: number;
  /** 0 far away, 1 right next to the prop. */
  near: number;
  /** Angle that makes something facing +z look at the player. */
  toPlayer: number;
}

export interface PropNode {
  at: V3;
  build?: (k: Kit) => void;
  /** Moves the node around its own pivot; called every frame. */
  anim?: (o: THREE.Object3D, c: PropCtx) => void;
  kids?: PropNode[];
  only?: RenderMode;
  /** A living thing: Pixel 2.5D shows this flat picture (render/flatArt.ts) instead of the node's blocks and kids. */
  flat?: { id: string; size: number };
}

export interface EventProp {
  nodes: PropNode[];
  /** Height of the name sticker. */
  label: number;
  /** Main cat standing in the scene: its GIF in Pixel 2.5D (the block model in `nodes` is for Full 3D). */
  sprite?: { weapon: string; at: V3; size: number };
  /** What stays on the ground after the event is done. */
  after?: (k: Kit) => void;
}

const N = (at: V3, build: (k: Kit) => void, anim?: PropNode["anim"]): PropNode => (anim ? { at, build, anim } : { at, build });
/** Marks a living thing, see PropNode.flat. */
const alive = (id: string, size: number, n: PropNode): PropNode => ({ ...n, flat: { id, size } });
const { sin, cos, PI, abs, max } = Math;

const WOOD = "#a8713f";
const WOOD_D = "#7d4f2a";
const INK = "#2b2b33";
const STEEL = "#b8c0ca";
const CREAM = "#fff3dc";
const WHITE = "#f8fafc";

// ------------------------------------------------------------ shared pieces

function table(k: Kit, w: number, d: number, h: number, top = WOOD, leg = WOOD_D): void {
  k.box([w, 0.1, d], [0, h - 0.05, 0], top);
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box([0.1, h - 0.1, 0.1], [x * (w / 2 - 0.1), (h - 0.1) / 2, z * (d / 2 - 0.1)], leg);
}

/** Striped awning, sloping to the front. */
function awning(k: Kit, w: number, y: number, z: number, d: number, a: string, b: string): void {
  const n = 7;
  const s = w / n;
  for (let i = 0; i < n; i++) {
    const c = i % 2 ? b : a;
    const x = -w / 2 + s * (i + 0.5);
    k.box([s, 0.09, d], [x, y, z], c, { r: [0.32, 0, 0] });
    k.ball([s / 2, 0.13, 0.06], [x, y - (d / 2) * sin(0.32) - 0.05, z + (d / 2) * cos(0.32)], c);
  }
}

function stool(k: Kit, x: number, z: number, c: string): void {
  k.cyl(0.2, 0.08, [x, 0.42, z], c);
  k.cyl([0.13, 0.19], 0.38, [x, 0.19, z], c);
}

function cup(k: Kit, x: number, y: number, z: number, body: string, drink: string, s = 1): void {
  k.cyl([0.14 * s, 0.1 * s], 0.3 * s, [x, y + 0.15 * s, z], body);
  k.cyl(0.12 * s, 0.03 * s, [x, y + 0.3 * s, z], drink);
}

function butterfly(at: V3, c: string): PropNode {
  const wing = (side: number): PropNode => ({
    at: [0, 0, 0],
    build: (k) => k.ball([0.12, 0.03, 0.1], [side * 0.13, 0, 0.03], c).ball([0.08, 0.03, 0.07], [side * 0.1, 0, -0.1], CREAM),
    anim: (o, { t }) => (o.rotation.z = side * sin(t * 14) * 0.9),
  });
  return {
    at,
    flat: { id: "butterfly", size: 0.55 },
    build: (k) => k.cap(0.025, 0.16, [0, 0, 0], INK, { r: [PI / 2, 0, 0] }),
    kids: [wing(1), wing(-1)],
    anim: (o, { t }) => {
      o.position.set(cos(t * 1.1) * 0.55, sin(t * 2.3) * 0.18, sin(t * 1.1) * 0.55);
      o.rotation.y = -t * 1.1;
    },
  };
}

/** Rising puffs: steam, bubbles, notes. */
function rise(at: V3, n: number, height: number, r: number, c: string, spread = 0.12): PropNode[] {
  return Array.from({ length: n }, (_, i) =>
    N(at, (k) => k.ball(r, [0, 0, 0], c), (o, { t }) => {
      const u = (t * 0.45 + i / n) % 1;
      o.position.set(sin(i * 2.4 + t) * spread, u * height, cos(i * 1.7 + t * 0.8) * spread);
      o.scale.setScalar(max(0.01, sin(u * PI)));
    }),
  );
}

// ------------------------------------------------------------ the four main cats (Full 3D models)

interface CatLook {
  fur: string;
  belly: string;
  ear: string;
  face: (k: Kit) => void;
  costume?: (k: Kit) => void;
  hood?: (k: Kit) => void;
  body?: string;
  dance?: "happy" | "cry" | "shake" | "still" | "lift";
}

/** A rounded chibi cat, about as tall as the player. */
function cat3d(at: V3, L: CatLook): PropNode {
  const arm = (side: number): PropNode => ({
    at: [side * 0.27, 0.72, 0.03],
    build: (k) => k.cap(0.085, 0.24, [0, -0.15, 0], L.fur).ball(0.1, [0, -0.32, 0.01], L.belly),
    anim: (o, { t, near }) => {
      if (L.dance === "happy") o.rotation.z = side * (1.2 + sin(t * 9 + (side > 0 ? 0 : PI)) * 0.8);
      else if (L.dance === "shake" && side > 0) o.rotation.x = -1.45 + sin(t * (4 + near * 6)) * (0.1 + near * 0.2);
      else if (L.dance === "cry") o.rotation.set(-2.1, 0, -side * (0.35 + sin(t * 10) * 0.1));
      else if (L.dance === "lift") o.rotation.set(0, 0, side * (2.75 - abs(sin(t * 2)) * 0.5));
      else o.rotation.set(-0.9, 0, -side * 0.7);
    },
  });
  return {
    at,
    only: "3d",
    anim: (o, { t, near, toPlayer }) => {
      o.rotation.y = 0.6 + (toPlayer - 0.6) * near;
      if (L.dance === "happy") {
        o.position.y = abs(sin(t * 9)) * 0.13;
        o.rotation.z = sin(t * 9) * 0.12;
      } else if (L.dance === "cry") o.position.x = sin(t * 34) * 0.012;
      const breathe = 1 + sin(t * 2.4) * 0.018;
      o.scale.set(1.18, 1.18 * breathe, 1.18);
    },
    build: (k) => {
      k.cap(0.25, 0.24, [0, 0.5, 0], L.body ?? L.fur);
      k.ball([0.18, 0.27, 0.08], [0, 0.5, 0.19], L.body ?? L.belly);
      for (const s of [1, -1]) {
        k.cap(0.1, 0.1, [s * 0.14, 0.17, 0.02], L.body ?? L.fur);
        k.ball([0.11, 0.075, 0.15], [s * 0.14, 0.07, 0.08], L.belly);
      }
      k.cap(0.055, 0.3, [0.08, 0.3, -0.34], L.fur, { r: [-1.0, 0, 0] });
      k.cap(0.055, 0.22, [0.08, 0.52, -0.5], L.fur, { r: [0.1, 0, 0] });
      L.costume?.(k);
    },
    kids: [
      arm(1),
      arm(-1),
      {
        at: [0, 0.92, 0.02],
        // chin up: the camera looks down from high above
        anim: (o, { t }) => o.rotation.set(-0.42, 0, L.dance === "happy" ? -sin(t * 9) * 0.16 : sin(t * 1.3) * 0.04),
        build: (k) => {
          k.ball([0.42, 0.36, 0.35], [0, 0.26, 0], L.fur);
          if (!L.hood) for (const s of [1, -1]) {
            k.cyl([0.015, 0.15], 0.27, [s * 0.26, 0.6, -0.02], L.fur, { r: [0, 0, -s * 0.28] });
            k.cyl([0.01, 0.09], 0.18, [s * 0.255, 0.585, 0.065], L.ear, { r: [0, 0, -s * 0.28] });
          }
          L.face(k);
          L.hood?.(k);
        },
      },
    ],
  };
}

function eyes(k: Kit, y: number, r: number, c = "#17171c"): void {
  for (const s of [1, -1]) {
    k.ball([r, r * 1.12, 0.05], [s * 0.17, y, 0.31], c);
    k.ball(r * 0.34, [s * 0.17 + r * 0.32, y + r * 0.4, 0.355], WHITE);
  }
}
function muzzle(k: Kit, c: string, nose = "#ff8fa3"): void {
  k.ball([0.1, 0.075, 0.07], [0.07, 0.14, 0.31], c).ball([0.1, 0.075, 0.07], [-0.07, 0.14, 0.31], c);
  k.ball([0.04, 0.028, 0.03], [0, 0.2, 0.365], nose);
  for (const s of [1, -1]) for (const a of [0.12, -0.1]) k.cap(0.007, 0.2, [s * 0.32, 0.15 + a * 0.4, 0.27], WHITE, { r: [0, 0, PI / 2 + s * a] });
}

const happyCat = (at: V3): PropNode =>
  cat3d(at, {
    fur: "#8f8390", belly: "#cfc4c6", ear: "#e7b3b8", dance: "happy",
    face: (k) => {
      k.ball([0.075, 0.22, 0.05], [0, 0.36, 0.29], WHITE, { r: [-0.3, 0, 0] });
      eyes(k, 0.29, 0.075);
      muzzle(k, WHITE);
      k.ball([0.075, 0.05, 0.03], [0, 0.075, 0.335], "#b3394a");
    },
  });

const bananaCat = (at: V3): PropNode =>
  cat3d(at, {
    fur: "#b9a596", belly: "#d8cabd", ear: "#ffe135", body: "#ffd92e", dance: "cry",
    costume: (k) => {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * PI * 2 + 0.3;
        k.box([0.16, 0.05, 0.24], [sin(a) * 0.3, 0.24, cos(a) * 0.3], "#f5c518", { r: [0.75, a, 0] });
      }
    },
    face: (k) => {
      k.ball([0.33, 0.27, 0.1], [0, 0.22, 0.27], "#cdbcae");
      eyes(k, 0.24, 0.085, "#241d1a");
      muzzle(k, "#e9ded4");
      k.torus(0.05, 0.014, [0, 0.055, 0.345], "#5a3a35");
      for (const s of [1, -1]) k.ball([0.035, 0.085, 0.03], [s * 0.19, 0.1, 0.34], "#8fdcff");
    },
    hood: (k) => {
      k.ball([0.47, 0.44, 0.39], [0, 0.33, -0.06], "#ffe135");
      k.cyl([0.11, 0.27], 0.26, [0, 0.76, -0.06], "#ffe135");
      k.cyl([0.06, 0.075], 0.2, [0.02, 0.96, -0.06], "#6b4a1f", { r: [0, 0, -0.18] });
    },
  });

const handshakeCat = (at: V3): PropNode =>
  cat3d(at, {
    fur: "#2b2733", belly: "#5d5468", ear: "#5b4754", dance: "shake",
    face: (k) => {
      for (const s of [1, -1]) {
        k.ball([0.085, 0.07, 0.05], [s * 0.17, 0.3, 0.305], "#ffe066");
        k.ball([0.026, 0.06, 0.03], [s * 0.17, 0.3, 0.345], "#111111");
      }
      k.ball([0.035, 0.025, 0.03], [0, 0.215, 0.36], "#6b5560");
      // the famous grin
      k.ball([0.22, 0.085, 0.08], [0, 0.12, 0.29], "#111111");
      for (let i = -3; i <= 3; i++) k.box([0.048, 0.075, 0.03], [i * 0.055, 0.125 + abs(i) * 0.008, 0.37 - abs(i) * 0.018], WHITE);
    },
  });

const sigmaCat = (at: V3, dance: CatLook["dance"] = "still"): PropNode =>
  cat3d(at, {
    fur: "#24242a", belly: "#f4f1ea", ear: "#c99a9a", ...(dance ? { dance } : {}),
    face: (k) => {
      k.ball([0.085, 0.2, 0.06], [0, 0.35, 0.28], "#f4f1ea", { r: [-0.3, 0, 0] });
      k.ball([0.3, 0.17, 0.12], [0, 0.1, 0.235], "#f4f1ea");
      k.box([0.24, 0.12, 0.12], [0, -0.03, 0.27], "#e9e4da"); // that jawline
      for (const s of [1, -1]) {
        k.ball([0.08, 0.035, 0.05], [s * 0.17, 0.28, 0.305], "#d9e8a0");
        k.ball([0.028, 0.034, 0.03], [s * 0.17, 0.28, 0.345], "#111111");
      }
      k.box([0.17, 0.035, 0.05], [0.17, 0.365, 0.33], "#0d0d10", { r: [0, 0, 0.28] }); // raised brow
      k.box([0.17, 0.035, 0.05], [-0.17, 0.335, 0.33], "#f4f1ea", { r: [0, 0, 0.1] });
      k.ball([0.04, 0.028, 0.03], [0, 0.19, 0.36], "#d98c8c");
      k.cap(0.012, 0.13, [0.01, 0.085, 0.355], "#6b5a55", { r: [0, 0, PI / 2 + 0.12] });
    },
  });

const SPRITE = { happy: "boleh", banana: "durian", handshake: "relatives", sigma: "tehtarik" } as const;
const sprite = (id: keyof typeof SPRITE, at: V3, size = 1.15) => ({ weapon: SPRITE[id], at, size });

// ------------------------------------------------------------ cat stage

const cat: Record<string, EventProp> = {
  vase_on_table: {
    label: 2.5,
    nodes: [
      N([0, 0, 0], (k) => {
        table(k, 1.5, 0.95, 0.85);
        k.box([1.0, 0.03, 0.97], [-0.1, 0.865, 0], "#e85d75").box([0.86, 0.035, 0.98], [-0.1, 0.867, 0], CREAM);
        k.box([0.3, 0.06, 0.4], [-0.45, 0.91, 0.1], "#4f86c6").box([0.28, 0.06, 0.38], [-0.45, 0.97, 0.1], "#f2c14e", { r: [0, 0.3, 0] });
      }),
      N([0.42, 0.86, 0.12], (k) => {
        k.cyl([0.12, 0.14], 0.05, [0, 0.03, 0], "#3f6fb5").ball([0.24, 0.27, 0.24], [0, 0.3, 0], WHITE);
        k.torus(0.235, 0.022, [0, 0.3, 0], "#3f6fb5", { r: [PI / 2, 0, 0] }).torus(0.2, 0.018, [0, 0.42, 0], "#3f6fb5", { r: [PI / 2, 0, 0] });
        k.cyl([0.13, 0.09], 0.2, [0, 0.6, 0], WHITE).torus(0.12, 0.025, [0, 0.7, 0], "#3f6fb5", { r: [PI / 2, 0, 0] });
        for (const [x, z, h, c] of [[0, 0, 0.5, "#ff7eb6"], [0.13, 0.05, 0.36, "#ffd23f"], [-0.13, 0.03, 0.4, "#ff9b54"]] as const) {
          k.cap(0.02, h, [x * 0.6, 0.65 + h / 2, z], "#4a8f46", { r: [0, 0, -x * 1.2] });
          for (let i = 0; i < 5; i++) k.ball(0.055, [x + cos(i * 1.257) * 0.075, 0.72 + h + sin(i * 1.257) * 0.075, z], c);
          k.ball(0.05, [x, 0.72 + h, z + 0.03], "#fff2a8");
        }
      }, (o, { t, near }) => {
        // the closer you get, the closer it gets to the edge
        o.position.x = near * 0.2;
        o.rotation.z = -(0.03 + near * 0.16) * (1 + sin(t * (3 + near * 7)));
      }),
    ],
    after: (k) => {
      k.cyl(0.5, 0.015, [0.35, 0.02, 0.2], "#8ecdf0");
      for (const [x, z, a] of [[0.1, 0.1, 0.3], [0.5, 0.35, 1.2], [0.55, -0.05, 2], [0.25, 0.5, 2.8], [0.75, 0.2, 0.9]] as const) k.box([0.17, 0.05, 0.11], [x, 0.05, z], (x * 10) % 2 > 1 ? "#3f6fb5" : WHITE, { r: [0.2, a, 0.15] });
      k.ball(0.07, [0.4, 0.07, 0.6], "#ff7eb6").cap(0.018, 0.3, [0.2, 0.05, 0.6], "#4a8f46", { r: [0, 0, PI / 2] });
    },
  },

  cucumber_surprise: {
    label: 2.35,
    nodes: [
      N([-0.45, 0, 0.5], (k) => {
        k.cyl([0.28, 0.34], 0.18, [0, 0.09, 0], "#ff6b6b").cyl(0.23, 0.05, [0, 0.17, 0], "#7a4e2a");
        for (let i = 0; i < 9; i++) k.ball(0.05, [cos(i * 2.4) * 0.03 * i * 0.7, 0.2 + (i % 3) * 0.02, sin(i * 2.4) * 0.03 * i * 0.7], i % 2 ? "#b97a3f" : "#9a5f2c");
      }),
      N([0.3, 0, -0.1], (k) => {
        k.cap(0.32, 0.95, [0, 0.8, 0], "#3f9b43");
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * PI * 2;
          k.cap(0.05, 0.85, [sin(a) * 0.29, 0.8, cos(a) * 0.29], "#69bf5b");
        }
        for (const [a, y] of [[0.4, 0.55], [0.9, 1.05], [-0.3, 0.75], [1.5, 0.7], [0.1, 1.2], [2.2, 1]] as const) k.ball(0.04, [sin(a) * 0.33, y, cos(a) * 0.33], "#d8f3c8");
        k.cyl([0.05, 0.08], 0.16, [0, 1.48, 0], "#2e6b30", { r: [0, 0, 0.3] }).ball([0.12, 0.06, 0.1], [0, 1.41, 0], "#ffd84d");
        for (const s of [1, -1]) k.ball([0.075, 0.1, 0.05], [s * 0.12 + 0.06, 1.08, 0.3], WHITE).ball([0.035, 0.05, 0.03], [s * 0.12 + 0.07, 1.07, 0.345], INK);
        k.cap(0.02, 0.14, [0.06, 0.88, 0.32], "#1f5a24", { r: [0, 0, PI / 2] });
      }, (o, { t, near }) => {
        // pops up from hiding as you walk over
        const hop = abs(sin(t * 7)) * near;
        o.position.y = -0.55 * (1 - near) + hop * 0.22;
        o.rotation.z = sin(t * 2.2) * 0.07;
        o.scale.set(1 + near * 0.08 - hop * 0.06, 1 + hop * 0.08, 1 + near * 0.08 - hop * 0.06);
      }),
    ],
  },

  cardboard_box: {
    label: 2.0,
    nodes: [
      N([0, 0, 0], (k) => {
        const c = "#c8945a";
        const d = "#a87542";
        k.box([1.5, 0.05, 1.15], [0, 0.03, 0], d);
        k.box([1.5, 0.8, 0.06], [0, 0.42, 0.56], c).box([1.5, 0.8, 0.06], [0, 0.42, -0.56], d);
        k.box([0.06, 0.8, 1.15], [0.73, 0.42, 0], "#ba8650").box([0.06, 0.8, 1.15], [-0.73, 0.42, 0], d);
        k.box([1.46, 0.04, 0.42], [0, 0.72, 0.73], "#dbab70", { r: [0.75, 0, 0] }).box([1.46, 0.04, 0.42], [0, 0.92, -0.73], "#dbab70", { r: [-0.5, 0, 0] });
        k.box([0.42, 0.04, 1.1], [0.88, 0.74, 0], "#d3a267", { r: [0, 0, -0.7] });
        k.box([0.2, 0.55, 0.02], [0.45, 0.3, 0.595], "#e8d3a4");
        for (const [x, y, r] of [[-0.35, 0.35, 0.1], [-0.5, 0.5, 0.042], [-0.39, 0.55, 0.042], [-0.28, 0.54, 0.042], [-0.19, 0.46, 0.042]] as const) k.ball([r, r * 0.85, 0.02], [x, y, 0.595], "#6b4423");
      }),
      alive("box_cat", 1.6, N([-0.1, 0.42, 0], (k) => {
        k.ball([0.42, 0.36, 0.34], [0, 0.1, 0], "#ff9b42").ball([0.2, 0.12, 0.1], [0, 0.02, 0.28], CREAM);
        for (const s of [1, -1]) {
          k.cyl([0.015, 0.15], 0.27, [s * 0.25, 0.44, 0], "#ff9b42", { r: [0, 0, -s * 0.28] }).cyl([0.01, 0.09], 0.18, [s * 0.245, 0.42, 0.08], "#ffb8c6", { r: [0, 0, -s * 0.28] });
          k.ball([0.085, 0.1, 0.05], [s * 0.16, 0.16, 0.3], "#c9f25c").ball([0.03, 0.075, 0.03], [s * 0.16, 0.16, 0.34], INK);
          k.ball([0.1, 0.07, 0.09], [s * 0.36, 0.42 - 0.14, 0.52], CREAM);
        }
        k.ball([0.035, 0.025, 0.03], [0, 0.08, 0.375], "#ff7a9a");
        for (const x of [-0.1, 0, 0.1]) k.box([0.04, 0.03, 0.2], [x, 0.44 - abs(x) * 0.3, 0.05], "#d9661f");
      }, (o, { t, near }) => {
        const u = (t * 0.22) % 1;
        const peek = max(near, u < 0.6 ? 0.55 + sin(t * 2) * 0.08 : 0);
        o.position.y = -0.42 + peek * 0.72;
        o.rotation.y = sin(t * 1.4) * 0.35 * (1 - near) + near * 0.5;
      })),
    ],
    after: (k) => k.box([1.7, 0.04, 1.3], [0, 0.03, 0], "#b98450", { r: [0, 0.35, 0] }).box([0.5, 0.045, 1.1], [0.95, 0.04, 0.5], "#cf9e63", { r: [0, 0.6, 0] }),
  },

  red_dot: {
    label: 2.3,
    nodes: [
      N([0, 0, 0], (k) => {
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * PI * 2 + 0.5;
          k.cap(0.035, 0.95, [-0.55 + sin(a) * 0.2, 0.48, -0.45 + cos(a) * 0.2], INK, { r: [-0.4 * cos(a), 0, 0.4 * sin(a)] });
        }
        k.ball(0.09, [-0.55, 0.98, -0.45], STEEL);
        k.box([1.25, 0.04, 0.95], [0.35, 0.025, 0.4], "#6d8fb8", { r: [0, 0.2, 0] }).box([1.1, 0.045, 0.8], [0.35, 0.027, 0.4], "#8fb0d6", { r: [0, 0.2, 0] });
        for (const x of [0, 0.12, 0.24]) k.box([0.03, 0.05, 0.4], [0.3 + x, 0.03, 0.45], "#4c6b92", { r: [0, 0.5, 0] }); // claw marks
      }),
      N([-0.55, 1.12, -0.45], (k) => {
        k.cyl(0.11, 0.7, [0, 0, 0.1], "#d8dde4", { r: [PI / 2, 0, 0] }).cyl(0.125, 0.12, [0, 0, 0.44], "#ff2d2d", { r: [PI / 2, 0, 0] });
        k.cyl(0.05, 0.03, [0, 0, 0.51], "#ffb3b3", { r: [PI / 2, 0, 0], glow: true }).ball([0.04, 0.03, 0.06], [0, 0.11, 0.1], "#ff2d2d");
      }, (o, { t, near }) => {
        const [x, z] = dotAt(t, near);
        o.rotation.set(Math.atan2(1.1, Math.hypot(x + 0.9, z + 0.85)), Math.atan2(x + 0.9, z + 0.85), 0);
      }),
      N([0.35, 0.07, 0.4], (k) => k.ball([0.15, 0.025, 0.15], [0, 0, 0], "#ff1f1f", { glow: true }).ball([0.07, 0.035, 0.07], [0, 0, 0], "#ffd0d0", { glow: true }), (o, { t, near }) => {
        const [x, z] = dotAt(t, near);
        o.position.set(x, 0, z);
        o.scale.setScalar(1 + sin(t * 12) * 0.12);
      }),
    ],
  },

  bath_time: {
    label: 2.3,
    nodes: [
      N([0, 0, 0], (k) => {
        for (const x of [-1, 1]) for (const z of [-1, 1]) k.ball([0.09, 0.13, 0.09], [x * 0.6, 0.12, z * 0.32], "#d9a83c");
        // tub: rounded trough with a rim
        k.ball([0.92, 0.34, 0.56], [0, 0.42, 0], WHITE).box([1.5, 0.36, 1.02], [0, 0.55, 0], WHITE).cyl(0.51, 0.36, [0.72, 0.55, 0], WHITE).cyl(0.51, 0.36, [-0.72, 0.55, 0], WHITE);
        k.box([1.5, 0.08, 1.12], [0, 0.75, 0], "#ffb3c7").cyl(0.56, 0.08, [0.72, 0.75, 0], "#ffb3c7").cyl(0.56, 0.08, [-0.72, 0.75, 0], "#ffb3c7");
        k.box([1.5, 0.06, 0.9], [0, 0.78, 0], "#8fdcff").cyl(0.45, 0.06, [0.72, 0.78, 0], "#8fdcff").cyl(0.45, 0.06, [-0.72, 0.78, 0], "#8fdcff");
        for (const [x, z, r] of [[-0.8, 0.1, 0.22], [-0.55, -0.2, 0.19], [-0.5, 0.2, 0.17], [-0.95, -0.15, 0.16], [0.75, 0.2, 0.17], [0.95, 0, 0.14], [0.1, -0.3, 0.15]] as const) k.ball(r, [x, 0.84, z], WHITE);
        k.cyl(0.05, 0.55, [1.0, 1.05, -0.35], "#d9a83c").cyl(0.045, 0.3, [0.87, 1.3, -0.3], "#d9a83c", { r: [0, 0, PI / 2] }).ball(0.07, [1.0, 1.33, -0.35], "#d9a83c");
        k.box([0.5, 0.04, 0.5], [-0.15, 0.8, 0.42], "#4fc3f7").box([0.5, 0.42, 0.05], [-0.15, 0.6, 0.63], "#4fc3f7").box([0.5, 0.06, 0.055], [-0.15, 0.48, 0.635], WHITE);
      }),
      N([0.3, 0.84, 0.05], (k) => {
        k.ball([0.2, 0.14, 0.15], [0, 0.06, 0], "#ffd92e").ball(0.12, [0.12, 0.24, 0], "#ffd92e").ball([0.07, 0.03, 0.05], [0.25, 0.22, 0], "#ff8a1f");
        k.ball(0.022, [0.18, 0.28, 0.09], INK).cyl([0.01, 0.07], 0.14, [-0.18, 0.13, 0], "#ffd92e", { r: [0, 0, 0.8] });
      }, (o, { t }) => {
        o.position.y = sin(t * 2.6) * 0.035;
        o.rotation.set(sin(t * 2) * 0.08, -0.6 + sin(t * 0.7) * 0.4, sin(t * 2.6) * 0.1);
      }),
      ...rise([-0.5, 0.95, 0], 5, 1.0, 0.075, "#e6f7ff", 0.3),
    ],
  },

  cat_cafe: {
    label: 2.95,
    nodes: [
      N([0, 0, 0], (k) => {
        k.box([1.9, 0.75, 0.8], [0, 0.5, -0.1], "#ffb347").box([1.7, 0.5, 0.05], [0, 0.52, 0.31], "#ffd9a0").box([2.05, 0.09, 0.98], [0, 0.92, -0.08], WOOD);
        for (const x of [-0.6, 0.6]) k.cyl(0.24, 0.1, [x, 0.24, 0.36], INK, { r: [PI / 2, 0, 0] }).cyl(0.1, 0.12, [x, 0.24, 0.37], STEEL, { r: [PI / 2, 0, 0] });
        for (const x of [-0.92, 0.92]) k.cyl(0.04, 1.25, [x, 1.55, -0.42], WOOD_D).cyl(0.04, 1.0, [x, 1.4, 0.28], WOOD_D);
        awning(k, 2.15, 2.1, -0.05, 1.1, "#ff7a59", CREAM);
        // paw logo
        k.ball([0.14, 0.12, 0.03], [0, 0.45, 0.35], "#e0672f");
        for (const [x, y] of [[-0.17, 0.58], [-0.06, 0.66], [0.06, 0.66], [0.17, 0.58]] as const) k.ball([0.048, 0.058, 0.03], [x, y, 0.35], "#e0672f");
        // the three samples: kibble, tuna, catnip
        k.cyl([0.2, 0.14], 0.14, [-0.6, 1.04, 0.08], "#4fc3f7").ball([0.17, 0.09, 0.17], [-0.6, 1.12, 0.08], "#a8692f");
        k.cyl(0.2, 0.13, [0, 1.03, 0.08], STEEL).cyl(0.18, 0.02, [0, 1.1, 0.08], "#ffb09c").ball([0.12, 0.05, 0.06], [0, 1.12, 0.08], "#ff8f7a").cyl(0.19, 0.02, [0.1, 1.2, -0.08], "#dfe5ec", { r: [1.1, 0, -0.3] });
        k.cyl([0.13, 0.1], 0.18, [0.6, 1.05, 0.08], "#c4673f");
        for (let i = 0; i < 7; i++) k.ball([0.075, 0.03, 0.05], [0.6 + cos(i * 2.4) * 0.09, 1.18 + i * 0.035, 0.08 + sin(i * 2.4) * 0.09], i % 2 ? "#5fae4e" : "#7ccb62", { r: [0, i, 0.4] });
      }),
      ...rise([-0.6, 1.2, 0.05], 3, 0.6, 0.05, WHITE, 0.06),
    ],
  },

  vet_visit: {
    label: 2.5,
    nodes: [
      N([0, 0, 0], (k) => {
        k.box([1.6, 0.08, 0.85], [0, 0.78, 0], "#e8eef4").box([1.5, 0.05, 0.76], [0, 0.84, 0], "#80d0ff").cyl([0.09, 0.09], 0.6, [0, 0.42, 0], STEEL).box([0.9, 0.1, 0.6], [0, 0.07, 0], STEEL);
        // carrier
        k.box([0.72, 0.5, 0.55], [-0.38, 1.12, -0.05], "#ff8fab").box([0.76, 0.08, 0.6], [-0.38, 1.12, -0.05], "#e46a8b").box([0.5, 0.36, 0.03], [-0.38, 1.1, 0.24], "#46323a");
        for (let i = -2; i <= 2; i++) k.cyl(0.014, 0.36, [-0.38 + i * 0.09, 1.1, 0.265], WHITE);
        k.ball([0.05, 0.06, 0.02], [-0.47, 1.12, 0.25], "#c9f25c", { glow: true }).ball([0.05, 0.06, 0.02], [-0.29, 1.12, 0.25], "#c9f25c", { glow: true });
        k.torus(0.14, 0.03, [-0.38, 1.4, -0.05], "#e46a8b");
        // red cross board
        k.cyl(0.04, 1.9, [0.72, 0.95, -0.35], STEEL).cyl(0.34, 0.09, [0.72, 1.85, -0.33], WHITE, { r: [PI / 2, 0, 0] }).box([0.4, 0.13, 0.05], [0.72, 1.85, -0.27], "#ff4d5e").box([0.13, 0.4, 0.05], [0.72, 1.85, -0.27], "#ff4d5e");
      }),
      N([0.42, 1.25, 0.12], (k) => {
        k.cyl(0.115, 0.55, [0, 0, 0], "#e6f6ff").cyl(0.118, 0.3, [0, -0.11, 0], "#7be0a6").cyl(0.17, 0.05, [0, 0.29, 0], WHITE).cyl(0.045, 0.26, [0, 0.42, 0], WHITE).cyl(0.12, 0.05, [0, 0.56, 0], WHITE);
        k.cyl([0.06, 0.03], 0.1, [0, -0.32, 0], "#80d0ff").cyl(0.014, 0.28, [0, -0.48, 0], "#cfd6de");
      }, (o, { t, near }) => {
        o.position.y = 0.35 + sin(t * 2) * 0.08 - near * 0.1;
        o.rotation.z = 0.5 + sin(t * (3 + near * 12)) * (0.08 + near * 0.12);
      }),
    ],
  },

  three_am: {
    label: 2.75,
    nodes: [
      N([0, 0, 0], (k) => {
        k.cyl([0.95, 1.0], 0.06, [0, 0.03, 0], "#5b4a8a").cyl([0.75, 0.78], 0.07, [0, 0.035, 0], "#7a66b3");
        // knocked-over bowl
        k.cyl([0.24, 0.17], 0.14, [-0.62, 0.2, 0.55], "#ffd23f", { r: [0.3, 0, 1.2] });
        for (let i = 0; i < 6; i++) k.ball(0.045, [-0.35 + cos(i * 2.4) * 0.13, 0.1, 0.62 + sin(i * 2.4) * 0.12], "#a8692f");
      }),
      N([0.1, 0.1, 0], (k) => {
        const c = "#ff6b8b";
        for (const s of [1, -1]) k.cap(0.05, 0.16, [s * 0.3, 0.1, 0], INK, { r: [0, 0, s * 0.4] }).ball([0.2, 0.15, 0.17], [s * 0.36, 1.28, 0], "#ffd23f", { r: [0, 0, -s * 0.6] });
        k.cyl(0.56, 0.32, [0, 0.72, 0], c, { r: [PI / 2, 0, 0] }).cyl(0.47, 0.36, [0, 0.72, 0], CREAM, { r: [PI / 2, 0, 0] });
        k.cyl(0.03, 0.2, [0, 1.35, 0], INK).ball([0.09, 0.06, 0.06], [0, 1.46, 0], INK);
        for (let i = 0; i < 12; i++) k.ball(i % 3 ? 0.022 : 0.042, [sin((i / 12) * PI * 2) * 0.38, 0.72 + cos((i / 12) * PI * 2) * 0.38, 0.19], INK);
        // 3 o'clock
        k.box([0.055, 0.32, 0.03], [0, 0.87, 0.2], INK).box([0.24, 0.07, 0.03], [0.11, 0.72, 0.205], INK).ball(0.05, [0, 0.72, 0.2], "#ff3b5c");
      }, (o, { t, near }) => {
        const ring = (t * 0.5) % 1 < 0.45 ? 1 : near;
        o.rotation.z = sin(t * 45) * 0.07 * ring;
        o.position.y = abs(sin(t * 16)) * 0.08 * ring;
      }),
      N([-0.55, 1.75, -0.3], (k) => {
        for (let i = -8; i <= 8; i++) {
          const a = i * 0.2;
          k.ball(0.125 - abs(i) * 0.012, [-cos(a) * 0.24, sin(a) * 0.3, 0], "#ffe98a", { glow: true });
        }
      }, (o, { t }) => {
        o.position.y = sin(t * 1.5) * 0.06;
        o.rotation.set(-0.7, 0.7, -0.3 + sin(t) * 0.08);
      }),
    ],
  },

  lucky_cat: {
    label: 2.7,
    nodes: [
      N([0, 0, 0], (k) => {
        k.box([1.35, 0.28, 1.05], [0, 0.14, 0], "#b3263a").box([1.42, 0.07, 1.12], [0, 0.29, 0], "#ffd23f");
        k.ball([0.5, 0.52, 0.42], [0, 0.76, 0], "#ffd766").ball([0.32, 0.36, 0.12], [0, 0.72, 0.34], CREAM);
        for (const s of [1, -1]) k.ball([0.17, 0.12, 0.24], [s * 0.3, 0.42, 0.28], "#ffd766");
        k.ball([0.52, 0.42, 0.42], [0, 1.42, 0], "#ffd766");
        for (const s of [1, -1]) k.cyl([0.02, 0.17], 0.3, [s * 0.31, 1.82, 0], "#ffd766", { r: [0, 0, -s * 0.25] }).cyl([0.01, 0.1], 0.2, [s * 0.305, 1.8, 0.09], "#ff7a8a", { r: [0, 0, -s * 0.25] });
        for (const s of [1, -1]) for (const a of [-0.6, 0, 0.6]) k.ball(0.028, [s * 0.19 + sin(a) * 0.09, 1.44 + cos(a) * 0.055, 0.4], INK);
        k.ball([0.05, 0.035, 0.03], [0, 1.34, 0.425], "#ff5c7a").ball([0.09, 0.05, 0.05], [0.07, 1.27, 0.38], CREAM).ball([0.09, 0.05, 0.05], [-0.07, 1.27, 0.38], CREAM);
        for (const s of [1, -1]) k.ball([0.075, 0.045, 0.03], [s * 0.33, 1.32, 0.31], "#ffa27a");
        k.torus(0.34, 0.055, [0, 1.07, 0.02], "#e0313f", { r: [PI / 2, 0, 0] }).ball(0.085, [0, 1.0, 0.38], "#fff2a8");
        // coin
        k.cyl(0.23, 0.07, [-0.02, 0.68, 0.48], "#ffb703", { r: [PI / 2, 0, 0] }).torus(0.2, 0.025, [-0.02, 0.68, 0.52], "#fff0a0").box([0.09, 0.09, 0.03], [-0.02, 0.68, 0.53], "#b3701a");
        k.cap(0.11, 0.18, [-0.4, 0.8, 0.27], "#ffd766", { r: [-1.0, 0, 0.6] });
      }),
      N([0.48, 1.05, 0.12], (k) => k.cap(0.115, 0.42, [0.02, 0.26, 0], "#ffd766").ball(0.15, [0.02, 0.58, 0.02], CREAM), (o, { t, near }) => {
        o.rotation.x = sin(t * (3.2 + near * 5)) * 0.5 + 0.15;
      }),
      ...[0, 1, 2].map((i) =>
        N([0, 0.5, 0], (k) => k.cyl(0.11, 0.04, [0, 0, 0], "#ffd23f", { r: [PI / 2, 0, 0] }), (o, { t }) => {
          const a = t * 1.1 + (i / 3) * PI * 2;
          o.position.set(cos(a) * 0.98, 0.3 + sin(t * 2 + i) * 0.15, sin(a) * 0.98);
          o.rotation.y = t * 4;
        }),
      ),
    ],
  },

  tasty_grass: {
    label: 2.15,
    nodes: [
      N([0, 0, 0], (k) => {
        k.box([1.7, 0.42, 1.0], [0, 0.21, 0], "#d98757").box([1.78, 0.1, 1.08], [0, 0.42, 0], "#eaa273").box([1.6, 0.06, 0.9], [0, 0.46, 0], "#5a3b26");
        for (const x of [-0.45, 0, 0.45]) k.ball([0.09, 0.075, 0.02], [x, 0.2, 0.505], CREAM).ball(0.03, [x - 0.1, 0.29, 0.505], CREAM).ball(0.03, [x, 0.32, 0.505], CREAM).ball(0.03, [x + 0.1, 0.29, 0.505], CREAM);
        k.box([0.03, 0.7, 0.03], [0.72, 0.8, 0.4], WOOD_D).box([0.42, 0.26, 0.04], [0.72, 1.12, 0.42], CREAM);
        k.text("NOM?", [0.72, 1.12, 0.446], 0.38, 0.22, CREAM, "#4a8f46");
      }),
      ...[0, 1, 2, 3].map((g) =>
        N([-0.6 + g * 0.38, 0.45, 0], (k) => {
          for (let i = 0; i < 11; i++) {
            const x = (((i * 37) % 11) / 11 - 0.5) * 0.42;
            const z = (((i * 53 + g * 7) % 11) / 11 - 0.5) * 0.75;
            const h = 0.45 + ((i * 29 + g * 13) % 10) * 0.045;
            k.cyl([0.012, 0.045], h, [x, h / 2, z], ["#6cc04a", "#8fd95f", "#4f9e3a"][i % 3]!, { r: [z * 0.35, 0, -x * 0.7] });
          }
        }, (o, { t, near }) => {
          o.rotation.z = sin(t * 1.8 + g * 0.7) * 0.1;
          o.rotation.x = near * 0.22 * sin(t * 6 + g);
        }),
      ),
    ],
    after: (k) => {
      k.box([1.7, 0.42, 1.0], [0, 0.21, 0], "#d98757").box([1.78, 0.1, 1.08], [0, 0.42, 0], "#eaa273").box([1.6, 0.06, 0.9], [0, 0.46, 0], "#5a3b26");
      for (let i = 0; i < 16; i++) k.cyl(0.03, 0.12, [-0.68 + i * 0.09, 0.52, (((i * 53) % 11) / 11 - 0.5) * 0.7], "#7fae4a");
    },
  },

  sunny_spot: {
    label: 2.5,
    nodes: [
      N([0, 0, 0], (k) => {
        // window with the sun behind it, and a cushioned sill
        k.box([1.9, 0.5, 0.7], [0, 0.25, 0.05], CREAM).box([2.05, 0.09, 0.86], [0, 0.54, 0.08], WOOD);
        k.box([1.9, 1.35, 0.06], [0, 1.25, -0.32], "#8fdcff");
        k.ball([0.3, 0.3, 0.05], [0.45, 1.5, -0.27], "#ffd23f", { glow: true });
        for (const x of [-0.95, 0, 0.95]) k.box([0.09, 1.45, 0.12], [x, 1.27, -0.28], WHITE);
        for (const y of [0.62, 1.28, 1.97]) k.box([1.98, 0.09, 0.12], [0, y, -0.28], WHITE);
        for (const s of [-1, 1]) k.box([0.3, 1.3, 0.1], [s * 0.98, 1.3, -0.18], "#ffb3c7");
        k.ball([0.72, 0.11, 0.34], [0, 0.66, 0.1], "#ff9f43");
      }),
      alive("loaf_cat", 1.6, N([-0.05, 0.72, 0.12], (k) => {
        // a cat melted into a loaf
        k.ball([0.42, 0.2, 0.25], [0, 0.16, 0], "#f5a04c").ball([0.19, 0.17, 0.17], [0.38, 0.26, 0.06], "#f5a04c").ball([0.09, 0.07, 0.05], [0.42, 0.21, 0.2], CREAM);
        for (const s of [-1, 1]) k.cyl([0.01, 0.065], 0.13, [0.38 + s * 0.1, 0.44, 0.05], "#e0802f").box([0.07, 0.02, 0.02], [0.38 + s * 0.075, 0.29, 0.225], INK);
        for (const x of [-0.2, -0.03, 0.14]) k.ball([0.035, 0.05, 0.2], [x, 0.33, 0], "#e0802f");
        k.cap(0.05, 0.35, [-0.35, 0.1, 0.2], "#e0802f", { r: [0, 0, PI / 2] });
      }, (o, { t }) => {
        o.scale.set(1, 1 + sin(t * 2) * 0.05, 1);
      })),
      ...rise([0.45, 1.15, 0.2], 3, 0.6, 0.05, "#fff1a8", 0.08),
    ],
  },

  fish_soup: {
    label: 2.95,
    nodes: [
      N([0, 0, 0], (k) => {
        k.box([1.9, 0.75, 0.8], [0, 0.45, -0.1], "#3b7fb5").box([1.7, 0.5, 0.05], [0, 0.46, 0.31], "#a9d8f5").box([2.05, 0.09, 0.98], [0, 0.87, -0.08], WOOD);
        for (const x of [-0.92, 0.92]) k.cyl(0.04, 1.25, [x, 1.5, -0.42], WOOD_D).cyl(0.04, 1.0, [x, 1.36, 0.28], WOOD_D);
        awning(k, 2.15, 2.1, -0.05, 1.1, "#3b7fb5", CREAM);
        // fish on the front board
        k.ball([0.26, 0.13, 0.03], [0.05, 0.48, 0.35], "#ff8c42").cyl([0.02, 0.13], 0.2, [-0.27, 0.48, 0.35], "#ff8c42", { r: [0, 0, -PI / 2] }).ball([0.025, 0.025, 0.02], [0.2, 0.51, 0.38], INK);
        // pot, with a tail sticking out
        k.cyl([0.4, 0.34], 0.36, [-0.2, 1.1, 0], STEEL).torus(0.09, 0.025, [-0.64, 1.14, 0], INK).torus(0.09, 0.025, [0.24, 1.14, 0], INK).cyl(0.36, 0.04, [-0.2, 1.28, 0], "#fff0c2");
        k.ball([0.06, 0.16, 0.05], [-0.3, 1.38, 0], "#4aa8e0", { r: [0, 0, 0.2] }).ball([0.13, 0.06, 0.03], [-0.34, 1.53, 0], "#4aa8e0", { r: [0, 0, 0.2] });
        for (const [x, z] of [[-0.05, 0.12], [-0.12, -0.16], [-0.42, 0.1]] as const) k.ball([0.06, 0.02, 0.06], [x, 1.31, z], "#6cc04a");
        for (let i = 0; i < 3; i++) k.cyl([0.16, 0.1], 0.1, [0.62, 0.97 + i * 0.07, 0.05], i % 2 ? CREAM : "#ff8c42");
      }),
      ...rise([-0.15, 1.35, 0], 5, 0.7, 0.075, WHITE, 0.16),
    ],
  },

  cat_spa: {
    label: 2.4,
    nodes: [
      N([0, 0, 0], (k) => {
        // massage bed, towels, candle and a bamboo screen
        for (const x of [-0.65, 0.65]) for (const z of [-0.25, 0.25]) k.cyl(0.05, 0.5, [x, 0.25, z], WOOD_D);
        k.box([1.7, 0.12, 0.78], [0, 0.55, 0], WOOD).box([1.6, 0.14, 0.72], [0, 0.67, 0], "#ffd6e6").ball([0.2, 0.09, 0.28], [-0.62, 0.79, 0], WHITE);
        for (let i = 0; i < 9; i++) k.cyl(0.085, 1.55, [-0.8 + i * 0.2, 0.78, -0.6], i % 2 ? "#9ccc65" : "#7cb342");
        k.box([1.85, 0.07, 0.1], [0, 1.35, -0.55], WOOD_D);
        for (let i = 0; i < 3; i++) k.box([0.36 - i * 0.03, 0.09, 0.26], [1.05, 0.42 + i * 0.1, 0.35], ["#ff9fd0", WHITE, "#8fdcff"][i]!);
        k.box([0.5, 0.36, 0.4], [1.05, 0.18, 0.35], WOOD);
      }),
      alive("spa_cat", 1.6, N([0.05, 0.74, 0], (k) => {
        // customer: flat on its belly, cucumber slices on the eyes
        k.ball([0.5, 0.17, 0.27], [0.08, 0.14, 0], "#cfd6de").box([0.42, 0.07, 0.6], [0.22, 0.27, 0], WHITE).ball([0.21, 0.18, 0.2], [-0.48, 0.22, 0], "#cfd6de");
        for (const s of [-1, 1]) k.cyl([0.01, 0.07], 0.14, [-0.48, 0.42, s * 0.11], "#aeb7c2").cyl(0.065, 0.03, [-0.52 + s * 0.09, 0.26, 0.19], "#7ccb62", { r: [PI / 2, 0, 0] });
        k.cap(0.045, 0.4, [0.72, 0.12, 0], "#aeb7c2", { r: [0, 0, PI / 2] });
      })),
      // two paws making biscuits on its back (part of the flat picture in Pixel 2.5D)
      ...[-1, 1].map((s): PropNode => ({
        ...N([0.25, 1.2, s * 0.13], (k) => k.cap(0.085, 0.3, [0, 0.12, 0], "#f5a04c").ball([0.12, 0.085, 0.11], [0, -0.09, 0], CREAM), (o, { t, near }) => {
          o.position.y = sin(t * (4 + near * 4) + (s > 0 ? 0 : PI)) * 0.09;
        }),
        only: "3d",
      })),
      ...rise([0.75, 0.95, 0.3], 3, 0.8, 0.05, "#ffc6e0", 0.15),
    ],
  },

  // ---------------------------------------------------------- story events

  story_happy_dance: {
    label: 3.05,
    sprite: sprite("happy", [0, 0.12, 0.1], 1.3),
    nodes: [
      ...[0, 1].map((p) =>
        N([0, 0, 0], (k) => {
          const pal = p ? ["#ff5fa2", "#ffd23f"] : ["#37d6ff", "#9b6bff"];
          for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 === p) k.box([0.45, 0.08, 0.45], [(i - 1.5) * 0.48, 0.05, (j - 1.5) * 0.48], pal[(i >> 1) % 2]!, { glow: true });
        }, (o, { t }) => (o.position.y = Math.floor(t * 3) % 2 === p ? 0.03 : -0.09)),
      ),
      N([0, 0, 0], (k) => {
        k.box([2.02, 0.07, 2.02], [0, 0.035, 0], INK).cyl(0.04, 2.3, [-0.9, 1.15, -0.9], STEEL).cyl(0.035, 0.95, [-0.55, 2.28, -0.55], STEEL, { r: [PI / 2, PI / 4, 0] });
        for (const s of [-1, 1]) k.box([0.3, 0.5, 0.3], [s > 0 ? 0.86 : -0.86, 0.3, s > 0 ? -0.86 : 0.3], "#3a3a48").cyl(0.1, 0.03, [s > 0 ? 0.86 : -0.86, 0.36, s > 0 ? -0.7 : 0.46], STEEL, { r: [PI / 2, 0, 0] });
      }),
      N([-0.22, 1.95, -0.22], (k) => {
        k.ball(0.27, [0, 0, 0], "#c9d3e0");
        for (let i = 0; i < 6; i++) for (let j = -2; j <= 2; j++) k.box([0.11, 0.09, 0.03], [sin(i * 1.047 + j) * 0.265 * cos(j * 0.45), sin(j * 0.45) * 0.265, cos(i * 1.047 + j) * 0.265 * cos(j * 0.45)], (i + j) % 2 ? "#ffffff" : "#ff9be0", { r: [-j * 0.45, i * 1.047 + j, 0], glow: true });
      }, (o, { t }) => (o.rotation.y = t * 1.5)),
      happyCat([0, 0.12, 0.1]),
    ],
  },

  story_happy_lost: {
    label: 2.75,
    sprite: sprite("happy", [0.35, 0, 0.35]),
    nodes: [
      N([-0.5, 0, -0.3], (k) => {
        k.cyl(0.07, 2.05, [0, 1.02, 0], WOOD_D).ball(0.1, [0, 2.08, 0], WOOD);
        for (const [y, a, c, s] of [[1.8, 0.35, "#ffd23f", 1], [1.48, -0.25, "#ff8fab", -1], [1.16, 0.75, "#7fd1ff", 1]] as const) {
          k.box([0.72, 0.23, 0.06], [cos(a) * 0.28 * s, y, -sin(a) * 0.28 * s + 0.06], c, { r: [0, a, 0] });
          k.box([0.165, 0.165, 0.055], [cos(a) * 0.64 * s, y, -sin(a) * 0.64 * s + 0.06], c, { r: [0, a, PI / 4] });
        }
        k.text("?", [0.28, 1.8, 0.0], 0.2, 0.2, "#ffd23f", INK, [0, 0.35, 0]);
        k.ball([0.35, 0.12, 0.3], [0, 0.05, 0], "#6cae4a");
      }),
      butterfly([0.35, 1.75, 0.3], "#6fb6ff"),
      happyCat([0.35, 0, 0.35]),
    ],
  },

  story_banana_cry: {
    label: 2.75,
    sprite: sprite("banana", [-0.45, 0, 0.1]),
    nodes: [
      N([0, 0, 0], (k) => {
        k.cyl(0.62, 0.02, [-0.45, 0.015, 0.2], "#8fdcff").cyl(0.36, 0.022, [-0.1, 0.016, 0.62], "#8fdcff");
        k.cyl(0.42, 0.06, [0.62, 0.48, 0.05], CREAM).cyl(0.07, 0.42, [0.62, 0.24, 0.05], WOOD_D).cyl(0.27, 0.05, [0.62, 0.03, 0.05], WOOD_D);
        k.cyl(0.33, 0.24, [0.62, 0.63, 0.05], "#ffb3d1").cyl(0.335, 0.07, [0.62, 0.73, 0.05], WHITE).cyl(0.22, 0.18, [0.62, 0.86, 0.05], "#fff2a8");
        for (let i = 0; i < 8; i++) k.ball(0.05, [0.62 + cos(i * 0.785) * 0.28, 0.78, 0.05 + sin(i * 0.785) * 0.28], "#ff5c7a");
        k.cyl(0.03, 0.22, [0.62, 1.05, 0.05], "#7fd1ff");
      }),
      N([0.62, 1.22, 0.05], (k) => k.ball([0.05, 0.09, 0.05], [0, 0, 0], "#ffb42e", { glow: true }).ball([0.025, 0.05, 0.03], [0, -0.02, 0.03], "#fff6c4", { glow: true }), (o, { t }) => o.scale.set(1, 1 + sin(t * 17) * 0.2, 1)),
      ...[1, -1].map((s) =>
        N([-0.45 + s * 0.3, 1.2, 0.45], (k) => k.ball([0.045, 0.06, 0.045], [0, 0, 0], "#9fe3ff"), (o, { t }) => {
          const u = (t * 1.3 + (s > 0 ? 0.5 : 0)) % 1;
          o.position.set(s * u * 0.35, 0.25 * sin(u * PI) - u * 1.1, u * 0.2);
        }),
      ),
      bananaCat([-0.45, 0, 0.1]),
    ],
  },

  story_banana_rain: {
    label: 3.1,
    sprite: sprite("banana", [0, 0, 0.1]),
    nodes: [
      N([0, 0, 0], (k) => k.cyl(0.95, 0.02, [0, 0.012, 0.05], "#6fb3d9").cyl(0.5, 0.024, [0.55, 0.013, 0.5], "#8fcdf0")),
      N([0, 2.35, 0], (k) => {
        for (const [x, y, z, r] of [[0, 0, 0, 0.42], [0.45, -0.05, 0.05, 0.33], [-0.45, -0.04, 0, 0.34], [0.2, 0.18, -0.1, 0.32], [-0.2, 0.16, 0.05, 0.33], [0.75, -0.12, 0, 0.2], [-0.76, -0.11, 0.05, 0.21]] as const) k.ball([r, r * 0.8, r * 0.9], [x, y, z], r > 0.33 ? "#8a94a6" : "#a3adbd");
      }, (o, { t }) => o.position.set(sin(t * 0.8) * 0.08, sin(t * 1.3) * 0.04, 0)),
      ...Array.from({ length: 12 }, (_, i) =>
        N([cos(i * 2.4) * (0.25 + (i % 4) * 0.19), 2.1, sin(i * 2.4) * (0.25 + (i % 4) * 0.16)], (k) => k.cap(0.016, 0.16, [0, 0, 0], "#b9e6ff", { glow: true }), (o, { t }) => (o.position.y = -((t * 1.7 + i * 0.37) % 1) * 2.0)),
      ),
      N([0.72, 0, 0.45], (k) => {
        // closed umbrella leaning on nothing in particular
        k.cyl([0.13, 0.03], 0.7, [0, 0.5, 0], "#ff5c7a", { r: [0, 0, 0.25] }).cyl(0.02, 1.1, [0, 0.55, 0], INK, { r: [0, 0, 0.25] }).torus(0.07, 0.022, [-0.2, 1.1, 0], INK);
      }),
      bananaCat([0, 0, 0.1]),
    ],
  },

  story_handshake_deal: {
    label: 2.95,
    sprite: sprite("handshake", [-0.1, 0, -0.45], 1.25),
    nodes: [
      N([0, 0, 0.45], (k) => {
        k.box([1.7, 0.08, 0.72], [0, 0.6, 0], "#8a4b2a").box([1.6, 0.52, 0.06], [0, 0.32, 0.22], "#a45c35");
        for (const s of [-1, 1]) k.box([0.32, 0.56, 0.6], [s * 0.62, 0.3, 0], "#74401f").ball(0.03, [s * 0.62, 0.38, 0.32], "#ffd23f");
        k.box([0.46, 0.02, 0.36], [-0.1, 0.655, 0.05], WHITE, { r: [0, 0.15, 0] });
        for (const z of [-0.07, 0.0, 0.07]) k.box([0.32, 0.022, 0.018], [-0.1, 0.66, 0.02 + z], "#9aa3b0", { r: [0, 0.15, 0] });
        k.ball([0.055, 0.015, 0.045], [0.04, 0.67, 0.17], "#e0313f"); // paw stamp
        k.cyl([0.19, 0.13], 0.11, [0.52, 0.7, 0], "#9ad1ff");
        for (let i = 0; i < 4; i++) k.ball([0.13, 0.04, 0.05], [0.52, 0.78 + i * 0.045, (i - 1.5) * 0.05], "#c9d6e2", { r: [0, i * 0.9, 0.1] }).ball(0.012, [0.6, 0.8 + i * 0.045, 0.04], INK);
        k.box([0.34, 0.12, 0.05], [-0.62, 0.7, 0.24], "#ffd23f");
        k.text(propText("deal"), [-0.62, 0.7, 0.27], 0.32, 0.11, "#ffd23f", INK);
      }),
      handshakeCat([-0.1, 0, -0.45]),
    ],
  },

  story_handshake_paw: {
    label: 2.95,
    sprite: sprite("handshake", [-0.25, 0.1, 0.1], 1.25),
    nodes: [
      N([0, 0, 0], (k) => {
        k.cyl([0.55, 0.62], 0.12, [-0.25, 0.06, 0.1], "#9ad1ff").torus(0.55, 0.03, [-0.25, 0.12, 0.1], WHITE, { r: [PI / 2, 0, 0] });
        k.cyl(0.045, 1.9, [0.75, 0.95, -0.25], STEEL).cyl([0.2, 0.24], 0.08, [0.75, 0.04, -0.25], INK);
        k.box([0.86, 0.72, 0.07], [0.68, 1.7, -0.2], "#ffd23f").box([0.78, 0.64, 0.075], [0.68, 1.7, -0.197], CREAM);
        k.ball([0.12, 0.1, 0.02], [0.68, 1.75, -0.155], "#ff7a9a");
        for (const [x, y] of [[-0.14, 0.1], [-0.05, 0.17], [0.05, 0.17], [0.14, 0.1]] as const) k.ball([0.04, 0.05, 0.02], [0.68 + x, 1.77 + y, -0.155], "#ff7a9a");
        k.text(propText("free"), [0.68, 1.51, -0.152], 0.6, 0.2, CREAM, INK);
      }),
      handshakeCat([-0.25, 0.1, 0.1]),
    ],
  },

  story_sigma_rooftop: {
    label: 3.2,
    sprite: sprite("sigma", [0, 0.62, 0.1], 1.2),
    nodes: [
      N([0, 0, 0], (k) => {
        // a slice of rooftop
        k.box([1.9, 0.55, 1.6], [0, 0.275, 0], "#7d8794").box([2.0, 0.09, 1.7], [0, 0.58, 0], "#aab3bf");
        for (let i = 0; i < 4; i++) k.box([0.28, 0.24, 0.02], [-0.69 + i * 0.46, 0.27, 0.81], i % 3 ? "#ffd27a" : "#33405a", i % 3 ? { glow: true } : {});
        for (let i = 0; i < 3; i++) k.box([0.02, 0.24, 0.28], [0.96, 0.27, -0.46 + i * 0.46], i % 2 ? "#33405a" : "#ffd27a", i % 2 ? {} : { glow: true });
        k.box([0.5, 0.36, 0.42], [-0.65, 0.8, -0.5], "#cfd6de").cyl(0.15, 0.03, [-0.65, 0.8, -0.285], INK, { r: [PI / 2, 0, 0] });
        k.cyl(0.03, 1.7, [0.75, 1.45, -0.6], STEEL);
        for (const y of [1.6, 1.85, 2.1]) k.cyl(0.018, 0.5 - (y - 1.6) * 0.4, [0.75, y, -0.6], STEEL, { r: [0, 0, PI / 2] });
      }),
      N([0.75, 2.34, -0.6], (k) => k.ball(0.06, [0, 0, 0], "#ff3b3b", { glow: true }), (o, { t }) => o.scale.setScalar(sin(t * 4) > 0 ? 1.4 : 0.6)),
      sigmaCat([0, 0.62, 0.1]),
    ],
  },

  story_sigma_grind: {
    label: 2.9,
    sprite: sprite("sigma", [0.2, 0.06, 0.15], 1.1),
    nodes: [
      N([0, 0, 0], (k) => {
        k.box([1.5, 0.05, 1.1], [0.2, 0.03, 0.15], "#3b82c4");
        k.box([0.65, 0.08, 0.6], [-0.72, 0.05, -0.45], "#8f95a0").cyl(0.14, 1.45, [-0.72, 0.8, -0.45], "#d9b98a");
        for (let i = 0; i < 9; i++) k.torus(0.135, 0.022, [-0.72, 0.2 + i * 0.15, -0.45], "#b8925c", { r: [PI / 2, 0, 0] });
        k.cyl(0.28, 0.09, [-0.72, 1.55, -0.45], "#8f95a0");
        k.cyl(0.04, 0.42, [-0.5, 0.17, 0.75], STEEL, { r: [0, 0, PI / 2] });
        for (const x of [-0.72, -0.28]) k.cyl(0.16, 0.13, [x, 0.17, 0.75], INK, { r: [0, 0, PI / 2] });
        k.cyl([0.2, 0.16], 0.32, [0.95, 0.16, -0.45], "#4fc3f7").cyl(0.17, 0.02, [0.95, 0.32, -0.45], "#d6f3ff");
      }),
      { // overhead barbell
        at: [0.2, 1.95, 0.15],
        build: (k) => {
          k.cyl(0.03, 1.5, [0, 0, 0], STEEL, { r: [0, 0, PI / 2] });
          for (const s of [1, -1]) k.cyl(0.27, 0.1, [s * 0.62, 0, 0], "#e0313f", { r: [0, 0, PI / 2] }).cyl(0.19, 0.09, [s * 0.73, 0, 0], INK, { r: [0, 0, PI / 2] });
        },
        anim: (o, { t }) => (o.position.y = -abs(sin(t * 2)) * 0.12),
      },
      sigmaCat([0.2, 0.06, 0.15], "lift"),
    ],
  },
};

/** Where the laser dot is, relative to the middle of the mat. */
function dotAt(t: number, near: number): [number, number] {
  const s = 1 + near * 0.8;
  const step = Math.floor(t * 0.7 * s);
  const u = Math.min(1, ((t * 0.7 * s) % 1) * 4);
  const p = (n: number): [number, number] => [sin(n * 12.9) * 0.45, cos(n * 7.3) * 0.32];
  const [a, b] = [p(step), p(step + 1)];
  const w = 0.03 * sin(t * 23);
  return [a[0] + (b[0] - a[0]) * u + w, b[1] * u + a[1] * (1 - u) + w];
}

// ------------------------------------------------------------ KL stage

const kl: Record<string, EventProp> = {
  sister_car: {
    label: 2.0,
    nodes: [
      N([0, 0, 0], (k) => {
        for (const x of [-0.72, 0.72]) for (const z of [-0.5, 0.5]) k.cyl(0.23, 0.16, [x, 0.23, z], INK, { r: [PI / 2, 0, 0] }).cyl(0.11, 0.18, [x, 0.23, z], STEEL, { r: [PI / 2, 0, 0] });
      }),
      N([0, 0, 0], (k) => {
        const c = "#ff5fa8";
        k.box([2.3, 0.4, 1.02], [0, 0.45, 0], c).ball([0.42, 0.2, 0.5], [0.76, 0.6, 0], c).ball([0.36, 0.17, 0.48], [-0.82, 0.62, 0], c);
        k.box([1.2, 0.42, 0.86], [-0.12, 0.84, 0], "#2d4258").box([0.95, 0.1, 0.84], [-0.14, 1.08, 0], c);
        for (const x of [-0.7, -0.12, 0.44]) k.box([0.07, 0.42, 0.89], [x, 0.84, 0], c);
        k.box([0.05, 0.36, 0.7], [0.5, 0.84, 0], "#8fd0ee").box([2.36, 0.09, 1.06], [0, 0.32, 0], "#e0488c");
        for (const z of [-0.34, 0.34]) k.ball([0.05, 0.1, 0.12], [1.14, 0.52, z], "#fff6c4", { glow: true }).ball([0.05, 0.08, 0.1], [-1.14, 0.52, z], "#ff3b3b", { glow: true });
        // eyelashes and a bow, because it is sis's car
        for (const z of [-0.44, -0.34, -0.24, 0.24, 0.34, 0.44]) k.cap(0.013, 0.09, [1.16, 0.66, z], INK, { r: [0, 0, -0.7] });
        k.ball([0.1, 0.08, 0.16], [0.86, 0.82, 0.13], "#ffd23f").ball([0.1, 0.08, 0.16], [0.86, 0.82, -0.13], "#ffd23f").ball(0.07, [0.86, 0.83, 0], "#ff9f1c");
        k.text("SIS 1", [0.1, 0.42, 0.52], 0.5, 0.15, "#ffffff", INK);
      }, (o, { t, near }) => {
        o.position.y = sin(t * 26) * (0.006 + near * 0.012);
        o.rotation.z = sin(t * 3) * near * 0.02;
      }),
    ],
  },

  food_stall: {
    label: 2.95,
    nodes: [
      N([0, 0, 0], (k) => {
        k.box([1.95, 0.8, 0.75], [0, 0.42, -0.1], "#d9dee4").box([1.97, 0.18, 0.77], [0, 0.6, -0.1], "#ff8a3d").box([2.05, 0.07, 0.9], [0, 0.86, -0.1], STEEL);
        for (const x of [-0.92, 0.92]) k.cyl(0.035, 1.3, [x, 1.5, -0.4], STEEL).cyl(0.035, 1.05, [x, 1.38, 0.24], STEEL);
        awning(k, 2.15, 2.1, -0.08, 1.05, "#2a9d8f", CREAM);
        k.box([1.1, 0.36, 0.05], [0.3, 1.62, -0.42], "#33261d");
        k.text("MENU", [0.3, 1.62, -0.39], 0.95, 0.26, "#33261d", "#ffd27a");
        // three plates
        for (const [x, c] of [[0, "#fff8e6"], [0.42, "#c98a3e"], [0.8, "#ff8fd0"]] as const) k.cyl([0.18, 0.12], 0.05, [x, 0.92, 0.12], "#4f86c6").ball([0.11, 0.08, 0.11], [x, 0.97, 0.12], c).ball(0.03, [x + 0.09, 0.97, 0.17], "#ff4d3d");
        k.cyl([0.3, 0.16], 0.16, [-0.58, 0.98, -0.05], INK);
        for (let i = 0; i < 6; i++) k.ball([0.08, 0.04, 0.05], [-0.58 + cos(i * 2.4) * 0.13, 1.06, -0.05 + sin(i * 2.4) * 0.13], i % 2 ? "#e2b46a" : "#a8652f");
        k.cap(0.025, 0.4, [-0.95, 1.12, 0.05], WOOD_D, { r: [0, 0, 1.1] });
      }),
      N([-0.58, 0.9, -0.05], (k) => k.cyl([0.05, 0.2], 0.06, [0, -0.01, 0.0], "#ff7a1a", { glow: true }), (o, { t }) => o.scale.set(1 + sin(t * 19) * 0.12, 1, 1)),
      ...rise([-0.58, 1.12, -0.05], 5, 0.95, 0.09, "#eef2f6", 0.1),
    ],
  },

  utar_milo: {
    label: 2.75,
    nodes: [
      N([0, 0, 0], (k) => {
        const g = "#2f8f4e";
        for (const x of [-0.68, 0.72]) for (const z of [-0.42, 0.42]) k.cyl(0.22, 0.16, [x, 0.22, z], INK, { r: [PI / 2, 0, 0] }).cyl(0.1, 0.18, [x, 0.22, z], STEEL, { r: [PI / 2, 0, 0] });
        k.box([1.55, 1.15, 0.95], [-0.28, 0.85, 0], g).box([0.62, 0.72, 0.9], [0.8, 0.62, 0], g).box([0.06, 0.36, 0.76], [1.1, 0.78, 0], "#a7dcf2").box([0.36, 0.24, 0.93], [0.84, 0.77, 0], "#a7dcf2");
        k.box([1.05, 0.5, 0.04], [-0.32, 1.02, 0.47], "#3a2417").box([1.15, 0.06, 0.28], [-0.32, 0.74, 0.6], CREAM).box([1.15, 0.05, 0.4], [-0.32, 1.4, 0.62], "#f5e14a", { r: [0.35, 0, 0] });
        k.box([1.57, 0.1, 0.97], [-0.28, 0.42, 0], CREAM);
        for (const x of [-0.65, -0.32, 0.01]) cup(k, x, 0.77, 0.6, WHITE, "#6b3f22", 0.75);
        k.text("FREE", [-0.32, 1.12, 0.495], 0.8, 0.24, "#3a2417", "#f5e14a");
        for (const z of [-0.3, 0.3]) k.ball([0.04, 0.08, 0.09], [1.12, 0.45, z], "#fff6c4", { glow: true });
      }),
      N([-0.3, 1.45, -0.05], (k) => {
        cup(k, 0, 0, 0, "#3ea45f", "#6b3f22", 2.0);
        k.torus(0.16, 0.04, [0.3, 0.3, 0], "#3ea45f").ball([0.12, 0.05, 0.09], [0.05, 0.63, 0.05], "#a8703f").cap(0.025, 0.35, [-0.1, 0.75, 0], "#ffd23f", { r: [0, 0, 0.25] });
      }, (o, { t }) => (o.rotation.y = sin(t * 1.2) * 0.4)),
    ],
  },

  kopitiam_4d: {
    label: 2.8,
    nodes: [
      N([0, 0, 0], (k) => {
        k.box([1.7, 0.62, 0.7], [0, 0.32, 0], "#e0313f").box([1.8, 0.08, 0.8], [0, 0.66, 0], "#ffd23f").box([1.4, 0.34, 0.03], [0, 0.32, 0.36], "#ffd23f");
        k.text("4D", [0, 0.32, 0.38], 0.9, 0.3, "#ffd23f", "#b3162a");
        for (const s of [-1, 1]) k.cyl(0.04, 0.85, [s * 0.62, 1.12, 0], STEEL).ball(0.06, [s * 0.62, 1.56, 0], "#ffd23f");
        k.box([0.3, 0.16, 0.24], [0.62, 0.78, 0.24], WHITE).box([0.18, 0.1, 0.02], [0.62, 0.88, 0.3], CREAM);
      }),
      N([0, 1.3, 0], (k) => {
        // open drum: rings and bars, so the balls inside show
        for (const x of [-0.44, 0, 0.44]) k.torus(0.5, 0.03, [x, 0, 0], "#ffd23f", { r: [0, PI / 2, 0] });
        for (let i = 0; i < 8; i++) k.cyl(0.018, 0.9, [0, cos(i * 0.785) * 0.5, sin(i * 0.785) * 0.5], "#fff0a0", { r: [0, 0, PI / 2] });
      }, (o, { t, near }) => (o.rotation.x = t * (1.4 + near * 3))),
      ...["#ff4d5e", "#37b6ff", "#5fce5a", "#ff9f1c", "#b78bff", WHITE].map((c, i) =>
        N([0, 1.3, 0], (k) => k.ball(0.125, [0, 0, 0], c), (o, { t }) => {
          const a = t * 2.3 + i * 1.3;
          o.position.set((((i * 5) % 6) / 5 - 0.5) * 0.62, -0.2 + abs(sin(a)) * 0.42, cos(a * 0.8 + i) * 0.22);
        }),
      ),
    ],
  },

  cny_relatives: {
    label: 2.1,
    nodes: [
      N([0, 0, 0], (k) => {
        k.cyl(0.78, 0.08, [0, 0.72, 0], "#c8323f").cyl([0.78, 0.7], 0.3, [0, 0.55, 0], "#e0535f").cyl([0.1, 0.35], 0.5, [0, 0.25, 0], WOOD_D);
        for (let i = 0; i < 5; i++) stool(k, cos(i * 1.257 + 0.5) * 1.05, sin(i * 1.257 + 0.5) * 1.05, i % 2 ? "#ff6b6b" : "#4f86c6");
      }),
      N([0, 0.79, 0], (k) => {
        k.cyl(0.5, 0.04, [0, 0, 0], "#cfe8f2");
        k.ball([0.24, 0.05, 0.14], [0.05, 0.05, 0.27], WHITE).ball([0.19, 0.06, 0.07], [0.03, 0.09, 0.27], "#ff9b6b").cyl([0.01, 0.07], 0.12, [-0.2, 0.09, 0.27], "#ff9b6b", { r: [0, 0, -PI / 2] });
        k.cyl([0.19, 0.12], 0.13, [-0.27, 0.08, -0.1], WHITE).ball([0.15, 0.06, 0.15], [-0.27, 0.15, -0.1], "#ffd98a");
        k.cyl(0.16, 0.04, [0.27, 0.04, -0.14], WHITE);
        for (const [x, z] of [[0.21, -0.2], [0.33, -0.18], [0.27, -0.06]] as const) k.ball(0.075, [x, 0.12, z], "#ff9f1c").ball(0.02, [x, 0.195, z], "#4a8f46");
      }, (o, { t }) => (o.rotation.y = t * 0.5)),
      ...[0, 1, 2].map((i) =>
        N([(i - 1) * 0.42, 1.38, 0], (k) => k.box([0.24, 0.36, 0.035], [0, 0, 0], "#e0202f").box([0.24, 0.1, 0.04], [0, 0.13, 0], "#b3162a").cyl(0.05, 0.05, [0, 0.07, 0], "#ffd23f", { r: [PI / 2, 0, 0] }), (o, { t }) => {
          o.position.y = sin(t * 2.2 + i * 1.4) * 0.12;
          o.rotation.y = 0.6 + sin(t * 1.6 + i) * 0.5;
        }),
      ),
    ],
  },

  tuition_centre: {
    label: 2.6,
    nodes: [
      N([0, 0, 0], (k) => {
        for (const x of [-0.7, 0.7]) k.box([0.08, 1.95, 0.08], [x, 0.97, -0.5], WOOD_D);
        k.box([1.65, 0.95, 0.08], [0, 1.5, -0.5], WOOD).box([1.5, 0.8, 0.09], [0, 1.5, -0.49], "#2f5d4a");
        k.text("1+1=?", [0, 1.53, -0.44], 1.15, 0.42, "#2f5d4a", "#f4f7e8");
        k.box([0.5, 0.05, 0.1], [0.3, 1.05, -0.42], WOOD).cyl(0.025, 0.14, [0.25, 1.1, -0.42], WHITE, { r: [0, 0, PI / 2] });
      }),
      N([0, 0, 0.3], (k) => {
        table(k, 1.45, 0.72, 0.68, "#e2b46a", "#8f95a0");
        ["#ff6b6b", "#4fc3f7", "#ffd23f", "#7ccb62", "#b78bff"].forEach((c, i) => {
          const at: V3 = [-0.45 + sin(i * 2) * 0.03, 0.73 + i * 0.1, 0];
          const r: V3 = [0, sin(i * 3) * 0.25, 0];
          k.box([0.44, 0.05, 0.36], at, CREAM, { r }).box([0.42, 0.1, 0.32], at, c, { r });
        });
        k.box([0.3, 0.03, 0.4], [0.05, 0.7, 0.05], WHITE, { r: [0, 0.1, 0.06] }).box([0.3, 0.03, 0.4], [0.34, 0.7, 0.05], WHITE, { r: [0, 0.1, -0.06] });
        k.cyl([0.12, 0.15], 0.04, [0.58, 0.7, -0.2], "#4f86c6").cap(0.022, 0.4, [0.58, 0.9, -0.2], "#4f86c6").cyl([0.06, 0.16], 0.16, [0.5, 1.12, -0.16], "#4f86c6", { r: [0.2, 0, -0.5] }).ball(0.07, [0.46, 1.06, -0.13], "#fff2b0", { glow: true });
      }),
      N([0.15, 0.85, 0.35], (k) => k.cyl(0.035, 0.4, [0, 0.2, 0], "#ffd23f").cyl([0.035, 0.005], 0.09, [0, -0.04, 0], CREAM).cyl(0.038, 0.06, [0, 0.42, 0], "#ff8fab"), (o, { t }) => {
        o.position.set(sin(t * 5) * 0.1, 0, cos(t * 2.4) * 0.08);
        o.rotation.z = -0.4 + sin(t * 10) * 0.1;
      }),
    ],
  },

  mamak_supper: {
    label: 2.6,
    nodes: [
      N([0, 0, 0], (k) => {
        k.cyl(0.6, 0.06, [0, 0.72, 0], "#d9dee4").cyl(0.61, 0.03, [0, 0.69, 0], "#8f95a0").cyl(0.05, 0.68, [0, 0.36, 0], STEEL).cyl([0.1, 0.35], 0.08, [0, 0.05, 0], STEEL);
        stool(k, 0.88, 0.35, "#ff4d5e");
        stool(k, -0.85, 0.4, "#ff4d5e");
        stool(k, 0.1, 1.0, "#37b6ff");
        // roti on a steel tray, with a curry dip
        k.box([0.52, 0.04, 0.36], [0.22, 0.77, 0.2], STEEL).cyl(0.16, 0.04, [0.15, 0.81, 0.2], "#e8b765").cyl(0.13, 0.04, [0.17, 0.845, 0.2], "#d49a45").cyl(0.07, 0.06, [0.38, 0.81, 0.24], "#e07a1f");
        // glass mug of teh tarik
        k.cyl(0.15, 0.32, [-0.28, 0.91, 0.12], "#c98350").cyl(0.155, 0.1, [-0.28, 1.1, 0.12], "#f7e6cf").torus(0.09, 0.022, [-0.46, 0.92, 0.12], "#e8eef4");
      }),
      { // the pull: a jug pours into a mug and swings up again
        at: [-0.1, 1.2, -0.35],
        build: (k) => k.cap(0.03, 0.85, [0, 0.38, 0], "#d18f5a"),
        anim: (o, { t }) => o.scale.set(1, 0.75 + sin(t * 2) * 0.25, 1),
      },
      N([-0.1, 0.95, -0.35], (k) => k.cyl([0.17, 0.13], 0.3, [0, 0, 0], STEEL).cyl(0.14, 0.02, [0, 0.15, 0], "#f7e6cf")),
      N([-0.1, 2.05, -0.35], (k) => k.cyl([0.17, 0.13], 0.3, [-0.12, 0.05, 0], STEEL, { r: [0, 0, -1.9] }).torus(0.1, 0.025, [-0.32, 0.16, 0], STEEL), (o, { t }) => (o.position.y = (sin(t * 2) - 1) * 0.22)),
      ...rise([-0.28, 1.15, 0.12], 3, 0.5, 0.05, WHITE, 0.05),
    ],
  },

  pasar_malam: {
    label: 2.9,
    nodes: [
      N([0, 0, 0], (k) => {
        for (const x of [-0.95, 0.95]) for (const z of [-0.6, 0.55]) k.cyl(0.035, 1.65, [x, 0.82, z], STEEL);
        // pointed market tent
        for (let i = 0; i < 6; i++) k.box([2.1 - i * 0.33, 0.12, 1.4 - i * 0.22], [0, 1.68 + i * 0.105, -0.02], i % 2 ? CREAM : "#d92f3f");
        k.box([1.85, 0.58, 0.6], [0, 0.3, 0.1], "#7a3fa0").box([1.95, 0.07, 0.72], [0, 0.62, 0.1], "#ffd23f");
        // skewers, corn, drinks
        for (let i = 0; i < 4; i++) k.cyl(0.013, 0.5, [-0.72 + i * 0.13, 0.86, 0.1], "#e8d3a4").ball(0.065, [-0.72 + i * 0.13, 0.86, 0.1], "#b5561f").ball(0.065, [-0.72 + i * 0.13, 0.97, 0.1], "#d97a2b").ball(0.065, [-0.72 + i * 0.13, 1.08, 0.1], "#b5561f");
        for (let i = 0; i < 3; i++) k.cap(0.065, 0.24, [0, 0.72 + i * 0.03, -0.05 + i * 0.15], "#ffd23f", { r: [0, 0, PI / 2] });
        cup(k, 0.42, 0.66, 0.1, "#ff8fd0", WHITE, 0.95);
        cup(k, 0.62, 0.66, 0.2, "#7fe0c0", WHITE, 0.95);
        cup(k, 0.8, 0.66, 0.05, "#ffb347", WHITE, 0.95);
      }),
      ...[0, 1].map((p) =>
        N([0, 1.55, 0.62], (k) => {
          for (let i = 0; i < 8; i++) if (i % 2 === p) k.ball(0.065, [-0.9 + i * 0.257, -0.1 * sin((i / 7) * PI * 2) ** 2, 0], ["#ffe066", "#ff7eb6", "#7fe0ff", "#a6ff8a"][i % 4]!, { glow: true });
        }, (o, { t }) => o.scale.setScalar(Math.floor(t * 2.5) % 2 === p ? 1 : 0.94)),
      ),
    ],
  },

  aircond_war: {
    label: 2.65,
    nodes: [
      N([0, 0, 0], (k) => {
        for (const x of [-0.7, 0.7]) k.box([0.08, 1.4, 0.08], [x, 0.7, -0.35], STEEL).box([0.12, 0.07, 0.7], [x, 0.04, -0.25], STEEL);
        k.box([1.85, 0.6, 0.46], [0, 1.65, -0.3], WHITE).box([1.7, 0.1, 0.05], [0, 1.46, -0.07], "#33506b").box([1.72, 0.03, 0.3], [0, 1.41, -0.03], "#dfe7ee", { r: [0.5, 0, 0] });
        k.text("16°C", [0.55, 1.74, -0.065], 0.42, 0.2, "#12303f", "#7dffea");
        k.ball(0.03, [-0.7, 1.74, -0.06], "#5fff8a", { glow: true });
      }),
      N([0.1, 0.05, 0.5], (k) => {
        k.box([0.36, 0.95, 0.16], [0, 0.5, 0], "#e8eef4").box([0.27, 0.24, 0.02], [0, 0.8, 0.085], "#a6d8c0").text("16", [0, 0.8, 0.1], 0.24, 0.2, "#a6d8c0", INK);
        k.ball([0.05, 0.05, 0.025], [0, 0.58, 0.085], "#ff4d5e");
        for (const x of [-0.08, 0.08]) for (const y of [0.42, 0.28, 0.15]) k.ball([0.042, 0.035, 0.022], [x, y, 0.085], "#4f86c6");
      }, (o, { t, near }) => {
        o.position.y = 0.1 + sin(t * 2) * 0.05;
        o.rotation.set(-0.12, 0.5 + sin(t * 1.5) * 0.25, sin(t * 22) * 0.06 * near);
      }),
      ...Array.from({ length: 6 }, (_, i) =>
        N([-0.7 + i * 0.28, 1.35, 0], (k) => k.box([0.15, 0.025, 0.025], [0, 0, 0], "#c9f3ff", { glow: true }).box([0.025, 0.15, 0.025], [0, 0, 0], "#c9f3ff", { glow: true }), (o, { t }) => {
          const u = (t * 0.6 + i * 0.29) % 1;
          o.position.set(sin(i + t) * 0.08, -u * 1.05, 0.1 + u * 0.75);
          o.rotation.z = t * 2 + i;
          o.scale.setScalar(max(0.01, 1 - u * u));
        }),
      ),
    ],
  },

  lost_grab: {
    label: 2.85,
    nodes: [
      N([0, 0, 0], (k) => {
        const g = "#1fb35c";
        for (const x of [-0.68, 0.72]) k.torus(0.23, 0.075, [x, 0.3, 0], INK).cyl(0.09, 0.12, [x, 0.3, 0], STEEL, { r: [PI / 2, 0, 0] });
        k.box([0.75, 0.13, 0.36], [0.05, 0.36, 0], g).ball([0.48, 0.24, 0.23], [-0.5, 0.55, 0], g).box([0.72, 0.12, 0.3], [-0.42, 0.78, 0], INK);
        k.cap(0.06, 0.65, [0.6, 0.68, 0], STEEL, { r: [0, 0, 0.3] }).ball([0.12, 0.34, 0.24], [0.46, 0.66, 0], g, { r: [0, 0, 0.3] }).ball([0.2, 0.09, 0.13], [0.74, 0.52, 0], g);
        k.cyl(0.03, 0.72, [0.46, 1.1, 0], INK, { r: [PI / 2, 0, 0] }).ball([0.12, 0.13, 0.17], [0.52, 1.04, 0], g).ball(0.085, [0.62, 1.05, 0], "#fff6c4", { glow: true });
        for (const s of [-1, 1]) k.cyl(0.013, 0.24, [0.42, 1.2, s * 0.26], INK).ball([0.02, 0.07, 0.08], [0.42, 1.35, s * 0.26], "#a7dcf2");
        k.box([0.62, 0.56, 0.62], [-0.72, 1.13, 0], g).box([0.64, 0.08, 0.64], [-0.72, 1.4, 0], "#148a43").box([0.4, 0.05, 0.63], [-0.72, 1.13, 0], WHITE);
        k.cyl(0.02, 0.32, [-0.05, 0.16, 0.2], STEEL, { r: [0.4, 0, 0] });
      }),
      N([0.35, 1.95, 0], (k) => {
        k.ball([0.27, 0.27, 0.16], [0, 0.22, 0], "#ff4d5e").cyl([0.2, 0.01], 0.4, [0, -0.07, 0], "#ff4d5e").ball([0.11, 0.11, 0.18], [0, 0.23, 0], WHITE);
      }, (o, { t }) => {
        o.position.y = abs(sin(t * 3)) * 0.22;
        o.rotation.y = t * 2;
      }),
    ],
  },
};

export const EVENT_PROPS: Readonly<Record<string, EventProp>> = { ...cat, ...kl, ...stageEventProps };

/** New events without their own prop: a wrapped mystery box in the event's colour. */
export function mysteryProp(color: string): EventProp {
  return {
    label: 2.3,
    nodes: [
      N([0, 0, 0], (k) => k.box([1.15, 0.85, 1.15], [0, 0.43, 0], color).box([0.22, 0.87, 1.18], [0, 0.43, 0], WHITE).box([1.18, 0.87, 0.22], [0, 0.43, 0], WHITE)),
      N([0, 0.86, 0], (k) => {
        k.box([1.27, 0.2, 1.27], [0, 0.1, 0], color).box([0.24, 0.22, 1.29], [0, 0.1, 0], WHITE).box([1.29, 0.22, 0.24], [0, 0.1, 0], WHITE);
        for (const s of [1, -1]) k.torus(0.17, 0.055, [s * 0.18, 0.33, 0], WHITE, { r: [0, 0, 0] });
        k.ball(0.1, [0, 0.27, 0], WHITE);
      }, (o, { t, near }) => {
        o.position.y = abs(sin(t * 5)) * (0.06 + near * 0.2);
        o.rotation.z = sin(t * 5) * (0.04 + near * 0.08);
      }),
    ],
  };
}

export const propFor = (def: { id: string; prop?: string; color: string }): EventProp => EVENT_PROPS[def.prop ?? def.id] ?? mysteryProp(def.color);

/** Lamp posts that fence off a "stay here" mission; bulbs light up as the timer fills. */
export const LAMP_H = 1.5;
export function lampPost(k: Kit): void {
  k.cyl([0.13, 0.19], 0.12, [0, 0.06, 0], INK).cyl(0.045, LAMP_H - 0.2, [0, LAMP_H / 2, 0], "#4b5262").ball([0.1, 0.05, 0.1], [0, LAMP_H - 0.12, 0], "#ffd23f");
}
export function lampBulb(k: Kit, on: boolean, paw: boolean): void {
  const c = on ? "#ffe27a" : "#8b93a3";
  const o = { glow: on };
  if (!paw) {
    k.ball(0.17, [0, 0.12, 0], c, o);
    return;
  }
  // a round lamp with a paw on it, tilted up at the camera
  const r: V3 = [-0.6, 0, 0];
  k.cyl(0.27, 0.12, [0, 0.2, 0], c, { ...o, r: [PI / 2 - 0.6, 0, 0] });
  const at = (x: number, y: number): V3 => [x, 0.2 + y * cos(0.6) + 0.06 * sin(0.6), 0.06 * cos(0.6) - y * sin(0.6)];
  k.ball([0.1, 0.08, 0.03], at(0, -0.06), "#8a4b2a", { r });
  for (const [x, y] of [[-0.14, 0.05], [-0.05, 0.12], [0.05, 0.12], [0.14, 0.05]] as const) k.ball([0.038, 0.046, 0.03], at(x, y), "#8a4b2a", { r });
}
/** Two chevrons pointing down at the building. */
export function missionArrow(k: Kit): void {
  for (const y of [0, 0.5]) for (const s of [1, -1]) k.cap(0.11, 0.55, [s * 0.24, 0.3 + y, 0], y ? "#fff0a0" : "#ffd23f", { r: [0, 0, -s * 0.85] });
}
