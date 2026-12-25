import * as THREE from "three";
import { uploadInstances } from "./tiles";

/**
 * Voxel character models. Every model is a list of boxes attached to a joint
 * ("role"); the renderer poses the joints each frame and writes every box into
 * one shared InstancedMesh, so hundreds of characters cost a single draw call.
 * Models face +z in their own space.
 */

export type Role = "body" | "head" | "armL" | "armR" | "legL" | "legR" | "wingL" | "wingR" | "root";

export interface Part {
  role: Role;
  /** Box size. */
  s: [number, number, number];
  /** Box centre relative to its joint. */
  p: [number, number, number];
  c: string;
}

export interface Model {
  parts: Part[];
  /** Joint positions in model space. */
  joints: Record<Role, [number, number, number]>;
  /** Hovering models (mosquito) float above the ground. */
  hover?: number;
  height: number;
  /** Four-legged: don't pitch the body forward like a running humanoid. */
  quadruped?: boolean;
}

export interface Pose {
  bob: number;
  lean: number; // forward pitch of the upper body
  roll: number;
  twist: number;
  head: number;
  armL: number;
  armR: number;
  armRRoll: number;
  legL: number;
  legR: number;
  wing: number;
  /** Somersault, and rolling around the long axis; the whole body turns about its middle. */
  flip?: number;
  spin?: number;
}

export const restPose = (): Pose => ({ bob: 0, lean: 0, roll: 0, twist: 0, head: 0, armL: 0, armR: 0, armRRoll: 0, legL: 0, legR: 0, wing: 0 });

const UPPER = new Set<Role>(["body", "head", "armL", "armR", "wingL", "wingR"]);

export const HUMAN_JOINTS: Record<Role, [number, number, number]> = {
  root: [0, 0, 0],
  body: [0, 0.42, 0],
  head: [0, 0.92, 0],
  armL: [0.33, 0.86, 0],
  armR: [-0.33, 0.86, 0],
  legL: [0.12, 0.42, 0],
  legR: [-0.12, 0.42, 0],
  wingL: [0.1, 0.2, 0],
  wingR: [-0.1, 0.2, 0],
};

export interface HumanOpts {
  skin: string;
  hair: string;
  hairStyle: "short" | "long" | "perm" | "bald" | "helmet" | "bun" | "slick";
  top: string;
  topAccent?: string;
  bottom: string;
  shoes: string;
  /** Body width multiplier (aunty, ah long). */
  wide?: number;
  /** Dress / qipao: covers the upper legs. */
  dress?: string;
  glasses?: string;
  extras?: Part[];
}

/** A chibi humanoid: big head, separate arms and legs. */
export function humanoid(o: HumanOpts): Model {
  const w = o.wide ?? 1;
  const parts: Part[] = [];
  const P = (role: Role, s: [number, number, number], p: [number, number, number], c: string) => parts.push({ role, s, p, c });
  // legs + shoes
  for (const [role, side] of [["legL", 1], ["legR", -1]] as const) {
    P(role, [0.17, 0.32, 0.19], [0, -0.16, 0], o.bottom);
    P(role, [0.19, 0.1, 0.26], [0, -0.37, 0.03], o.shoes);
    void side;
  }
  // torso
  P("body", [0.5 * w, 0.5, 0.3 * Math.min(1.25, w)], [0, 0.25, 0], o.top);
  P("body", [0.5 * w + 0.02, 0.08, 0.3 * Math.min(1.25, w) + 0.02], [0, 0.04, 0], o.dress ?? o.bottom); // belt line
  if (o.topAccent) P("body", [0.14, 0.34, 0.02], [0, 0.3, 0.155 * Math.min(1.25, w)], o.topAccent);
  if (o.dress) P("body", [0.54 * w, 0.26, 0.34], [0, -0.1, 0], o.dress);
  // arms (hand at the end)
  for (const role of ["armL", "armR"] as const) {
    P(role, [0.15, 0.34, 0.17], [0, -0.15, 0], o.top);
    P(role, [0.13, 0.12, 0.14], [0, -0.38, 0], o.skin);
  }
  // head + face
  P("head", [0.46, 0.42, 0.42], [0, 0.23, 0], o.skin);
  P("head", [0.07, 0.08, 0.02], [0.1, 0.22, 0.215], "#1b1b1f");
  P("head", [0.07, 0.08, 0.02], [-0.1, 0.22, 0.215], "#1b1b1f");
  P("head", [0.12, 0.03, 0.02], [0, 0.1, 0.215], "#9a4a3a");
  if (o.glasses) {
    P("head", [0.36, 0.04, 0.02], [0, 0.25, 0.225], o.glasses);
    P("head", [0.12, 0.1, 0.02], [0.1, 0.22, 0.228], o.glasses);
    P("head", [0.12, 0.1, 0.02], [-0.1, 0.22, 0.228], o.glasses);
  }
  switch (o.hairStyle) {
    case "short":
      P("head", [0.5, 0.14, 0.46], [0, 0.46, -0.01], o.hair);
      P("head", [0.5, 0.26, 0.1], [0, 0.32, -0.19], o.hair);
      P("head", [0.3, 0.08, 0.06], [0.08, 0.38, 0.21], o.hair); // fringe
      break;
    case "slick":
      P("head", [0.48, 0.1, 0.46], [0, 0.47, -0.02], o.hair);
      P("head", [0.48, 0.3, 0.08], [0, 0.32, -0.2], o.hair);
      break;
    case "long":
      P("head", [0.5, 0.14, 0.46], [0, 0.46, -0.01], o.hair);
      P("head", [0.52, 0.62, 0.12], [0, 0.12, -0.2], o.hair);
      P("head", [0.08, 0.4, 0.3], [0.24, 0.2, -0.04], o.hair);
      P("head", [0.08, 0.4, 0.3], [-0.24, 0.2, -0.04], o.hair);
      break;
    case "perm":
      for (const [x, y, z] of [[-0.18, 0.47, 0], [0, 0.52, 0.02], [0.18, 0.47, 0], [-0.2, 0.36, -0.15], [0.2, 0.36, -0.15], [0, 0.42, -0.18], [-0.25, 0.28, 0], [0.25, 0.28, 0]] as const) {
        P("head", [0.2, 0.18, 0.2], [x, y, z], o.hair);
      }
      break;
    case "bun":
      P("head", [0.5, 0.12, 0.46], [0, 0.46, -0.01], o.hair);
      P("head", [0.22, 0.2, 0.2], [0, 0.55, -0.18], o.hair);
      P("head", [0.5, 0.22, 0.08], [0, 0.34, -0.2], o.hair);
      break;
    case "helmet":
      P("head", [0.56, 0.32, 0.52], [0, 0.4, 0], o.hair);
      P("head", [0.48, 0.14, 0.04], [0, 0.26, 0.26], "#1a2230");
      P("head", [0.1, 0.06, 0.5], [0, 0.58, 0], "#f8fafc");
      break;
    case "bald":
      P("head", [0.48, 0.04, 0.44], [0, 0.45, 0], o.skin);
      break;
  }
  if (o.extras) parts.push(...o.extras);
  return { parts, joints: HUMAN_JOINTS, height: 1.42 };
}

function mosquito(): Model {
  const parts: Part[] = [
    { role: "body", s: [0.2, 0.18, 0.34], p: [0, 0, -0.05], c: "#3b3f46" },
    { role: "body", s: [0.16, 0.14, 0.22], p: [0, -0.02, -0.3], c: "#8a2b2b" }, // blood belly
    { role: "body", s: [0.04, 0.04, 0.03], p: [0, 0, -0.42], c: "#2a2d33" },
    { role: "head", s: [0.16, 0.15, 0.14], p: [0, 0, 0.05], c: "#2a2d33" },
    { role: "head", s: [0.05, 0.05, 0.02], p: [0.05, 0.03, 0.12], c: "#ff3b3b" },
    { role: "head", s: [0.05, 0.05, 0.02], p: [-0.05, 0.03, 0.12], c: "#ff3b3b" },
    { role: "head", s: [0.03, 0.03, 0.28], p: [0, -0.04, 0.25], c: "#1b1b1f" },
    { role: "wingL", s: [0.34, 0.02, 0.16], p: [0.17, 0, 0], c: "#cfe8f5" },
    { role: "wingR", s: [0.34, 0.02, 0.16], p: [-0.17, 0, 0], c: "#cfe8f5" },
  ];
  for (const z of [-0.08, 0.02, 0.12]) for (const x of [-1, 1]) parts.push({ role: "body", s: [0.03, 0.22, 0.03], p: [x * 0.12, -0.14, z - 0.05], c: "#1b1b1f" });
  return {
    parts,
    joints: { ...HUMAN_JOINTS, body: [0, 0, 0], head: [0, 0, 0.12], wingL: [0.08, 0.1, 0], wingR: [-0.08, 0.1, 0] },
    hover: 0.75,
    height: 0.5,
  };
}

/** Walking chat bubble (group chat / "seen"). */
function bubble(color: string, mark: "dots" | "ticks"): Model {
  const parts: Part[] = [
    { role: "body", s: [0.72, 0.5, 0.3], p: [0, 0.3, 0], c: color },
    { role: "body", s: [0.62, 0.6, 0.26], p: [0, 0.3, 0], c: color },
    { role: "body", s: [0.16, 0.16, 0.2], p: [-0.24, 0.0, 0], c: color },
    { role: "legL", s: [0.1, 0.22, 0.1], p: [0, -0.11, 0], c: "#1f3b26" },
    { role: "legR", s: [0.1, 0.22, 0.1], p: [0, -0.11, 0], c: "#1f3b26" },
  ];
  if (mark === "dots") {
    for (const x of [-0.18, 0, 0.18]) parts.push({ role: "body", s: [0.1, 0.1, 0.04], p: [x, 0.3, 0.16], c: "#ffffff" });
  } else {
    parts.push({ role: "body", s: [0.08, 0.16, 0.04], p: [-0.16, 0.26, 0.16], c: "#2b9cff" });
    parts.push({ role: "body", s: [0.08, 0.3, 0.04], p: [-0.06, 0.32, 0.16], c: "#2b9cff" });
    parts.push({ role: "body", s: [0.08, 0.16, 0.04], p: [0.06, 0.26, 0.16], c: "#2b9cff" });
    parts.push({ role: "body", s: [0.08, 0.3, 0.04], p: [0.16, 0.32, 0.16], c: "#2b9cff" });
  }
  return {
    parts,
    joints: { ...HUMAN_JOINTS, body: [0, 0.22, 0], legL: [0.14, 0.22, 0], legR: [-0.14, 0.22, 0] },
    height: 0.9,
  };
}

const hand = (role: Role, s: [number, number, number], p: [number, number, number], c: string): Part => ({ role, s, p, c });

export const PLAYER_MODEL = humanoid({
  skin: "#f2c49b",
  hair: "#1b1b1f",
  hairStyle: "short",
  top: "#2f7de1",
  topAccent: "#f8fafc",
  bottom: "#26324a",
  shoes: "#f1f5f9",
  extras: [
    { role: "body", s: [0.36, 0.38, 0.14], p: [0, 0.3, -0.22], c: "#f08a24" }, // backpack
    { role: "body", s: [0.3, 0.08, 0.04], p: [0, 0.42, -0.3], c: "#c76a12" },
  ],
});

export const ENEMY_MODELS: Record<string, Model> = {
  basic: humanoid({ skin: "#e7b58f", hair: "#2a2320", hairStyle: "slick", top: "#e5e7eb", topAccent: "#d63a3a", bottom: "#2b2f3a", shoes: "#141414",
    extras: [hand("armL", [0.1, 0.24, 0.3], [0, -0.4, 0.1], "#5b3b26")] }), // office worker with briefcase
  mosquito: mosquito(),
  aunty: humanoid({ skin: "#e9b896", hair: "#3b1f2e", hairStyle: "perm", top: "#ff9fd0", topAccent: "#ffe066", bottom: "#6b4f8a", shoes: "#c084fc", wide: 1.3,
    extras: [hand("armL", [0.26, 0.2, 0.1], [0, -0.48, 0.06], "#7a2a3a"), hand("armL", [0.04, 0.14, 0.04], [0, -0.34, 0.06], "#7a2a3a")] }),
  rempit: humanoid({ skin: "#e7b58f", hair: "#ffd166", hairStyle: "helmet", top: "#1f2937", topAccent: "#ffd166", bottom: "#3b5b8a", shoes: "#e11d48" }),
  matchmaker: humanoid({ skin: "#f0c3a0", hair: "#2b1c1c", hairStyle: "bun", top: "#e8453c", topAccent: "#ffd166", bottom: "#e8453c", shoes: "#2b1c1c", dress: "#c9302c",
    extras: [hand("armR", [0.3, 0.24, 0.03], [0, -0.48, 0.1], "#ffd166")] }), // fan
  groupchat: bubble("#4cc95a", "dots"),
  seen: bubble("#e8f6ff", "ticks"),
  tutor: humanoid({ skin: "#efc6a2", hair: "#1b1b1f", hairStyle: "short", top: "#f8fafc", topAccent: "#80d0ff", bottom: "#334155", shoes: "#3b2a1f", glasses: "#111827",
    extras: [hand("armL", [0.26, 0.32, 0.08], [0, -0.46, 0.1], "#80d0ff")] }),
  ahlong: humanoid({ skin: "#e7b58f", hair: "#1b1b1f", hairStyle: "bald", top: "#111111", topAccent: "#ffd23f", bottom: "#3a3a3a", shoes: "#5b3b26", wide: 1.35, glasses: "#0b0b0b",
    extras: [hand("armR", [0.08, 0.5, 0.08], [0, -0.5, 0.12], "#8b5a2b")] }), // stick
  sister: humanoid({ skin: "#f3cbb0", hair: "#3b2320", hairStyle: "long", top: "#ff4fa3", bottom: "#ff4fa3", shoes: "#f8fafc", dress: "#ff7cc0", glasses: "#111111",
    extras: [hand("armR", [0.12, 0.08, 0.16], [0, -0.46, 0.04], "#111827")] }), // car key
  headteacher: humanoid({ skin: "#e8b991", hair: "#9ca3af", hairStyle: "bun", top: "#4b5563", topAccent: "#4fc3f7", bottom: "#374151", shoes: "#111111", glasses: "#111827",
    extras: [hand("armR", [0.05, 0.05, 0.8], [0, -0.4, 0.36], "#c8a165")] }), // rotan cane
  boss: humanoid({ skin: "#e3b08a", hair: "#111111", hairStyle: "slick", top: "#1c1f2b", topAccent: "#d62839", bottom: "#1c1f2b", shoes: "#0b0b0b", wide: 1.3, glasses: "#050505",
    extras: [
      { role: "body", s: [0.52, 0.3, 0.12], p: [0, 0.12, 0.17], c: "#1c1f2b" }, // belly
      hand("armL", [0.14, 0.06, 0.16], [0, -0.3, 0], "#ffd23f"), // gold watch
      hand("armR", [0.12, 0.32, 0.16], [0, -0.48, 0.05], "#2a2a2a"), // phone
    ] }),
};

export const ELITE_CROWN: Part[] = [
  { role: "head", s: [0.34, 0.08, 0.34], p: [0, 0.6, 0], c: "#ffd23f" },
  { role: "head", s: [0.07, 0.12, 0.07], p: [0.13, 0.69, 0.13], c: "#ffd23f" },
  { role: "head", s: [0.07, 0.12, 0.07], p: [-0.13, 0.69, 0.13], c: "#ffd23f" },
  { role: "head", s: [0.07, 0.12, 0.07], p: [0.13, 0.69, -0.13], c: "#ffd23f" },
  { role: "head", s: [0.07, 0.12, 0.07], p: [-0.13, 0.69, -0.13], c: "#ffd23f" },
  { role: "head", s: [0.06, 0.06, 0.02], p: [0, 0.6, 0.18], c: "#ff3b3b" },
];

const STATIC_JOINTS = HUMAN_JOINTS;
const stat = (parts: [number[], number[], string][]): Model => ({
  parts: parts.map(([s, p, c]) => ({ role: "root" as Role, s: s as [number, number, number], p: p as [number, number, number], c })),
  joints: STATIC_JOINTS,
  height: 0.5,
});

/** Pickups as small voxel props. */
export const PICKUP_MODELS: Record<string, Model> = {
  heal: stat([
    [[0.62, 0.06, 0.62], [0, 0.03, 0], "#f8fafc"],
    [[0.34, 0.18, 0.34], [-0.1, 0.15, 0], "#fff7e0"],
    [[0.26, 0.1, 0.3], [0.14, 0.11, 0.02], "#f0c070"],
    [[0.2, 0.04, 0.24], [0.14, 0.18, 0.02], "#c98a3a"],
    [[0.1, 0.06, 0.18], [0.14, 0.08, -0.2], "#4ade80"],
  ]),
  fish: stat([
    [[0.66, 0.06, 0.66], [0, 0.03, 0], "#f8fafc"],
    [[0.4, 0.14, 0.2], [0.04, 0.14, 0], "#7fd3ff"],
    [[0.3, 0.22, 0.16], [0.04, 0.16, 0], "#4aa8e0"],
    [[0.12, 0.12, 0.18], [0.27, 0.15, 0], "#a9e4ff"],
    [[0.08, 0.26, 0.08], [-0.24, 0.16, 0], "#4aa8e0"],
    [[0.04, 0.05, 0.2], [0.29, 0.18, 0], "#1f2937"],
  ]),
  chest: stat([
    [[0.7, 0.4, 0.46], [0, 0.2, 0], "#8b5a2b"],
    [[0.72, 0.14, 0.48], [0, 0.46, 0], "#a86b34"],
    [[0.74, 0.06, 0.06], [0, 0.4, 0.22], "#ffd23f"],
    [[0.12, 0.14, 0.04], [0, 0.32, 0.25], "#ffd23f"],
    [[0.06, 0.52, 0.5], [0.3, 0.26, 0], "#ffd23f"],
    [[0.06, 0.52, 0.5], [-0.3, 0.26, 0], "#ffd23f"],
  ]),
  // a fizzy can with a bolt on it
  supply: stat([
    [[0.4, 0.5, 0.4], [0, 0.29, 0], "#22b8cf"],
    [[0.42, 0.16, 0.42], [0, 0.29, 0], "#ffffff"],
    [[0.34, 0.06, 0.34], [0, 0.03, 0], "#cbd5e1"],
    [[0.34, 0.06, 0.34], [0, 0.57, 0], "#cbd5e1"],
    [[0.14, 0.04, 0.08], [0.02, 0.62, 0], "#94a3b8"],
    [[0.1, 0.26, 0.04], [0, 0.3, 0.21], "#ffc531"],
  ]),
  magnet: stat([
    [[0.16, 0.4, 0.16], [-0.18, 0.3, 0], "#e11d48"],
    [[0.16, 0.4, 0.16], [0.18, 0.3, 0], "#2563eb"],
    [[0.52, 0.16, 0.16], [0, 0.56, 0], "#9ca3af"],
    [[0.16, 0.1, 0.16], [-0.18, 0.06, 0], "#e5e7eb"],
    [[0.16, 0.1, 0.16], [0.18, 0.06, 0], "#e5e7eb"],
  ]),
  // the Cat God's paw, raised: blue sleeve, yellow bell, white paw with pink pads
  red: stat([
    [[0.44, 0.34, 0.4], [0, 0.17, 0], "#2f6bff"],
    [[0.52, 0.1, 0.48], [0, 0.39, 0], "#ff3b3b"],
    [[0.16, 0.16, 0.08], [0, 0.36, 0.27], "#ffd23f"],
    [[0.6, 0.38, 0.44], [0, 0.63, 0], "#ffffff"],
    [[0.17, 0.16, 0.36], [-0.21, 0.88, 0], "#ffffff"],
    [[0.17, 0.2, 0.36], [0, 0.91, 0], "#ffffff"],
    [[0.17, 0.16, 0.36], [0.21, 0.88, 0], "#ffffff"],
    [[0.28, 0.18, 0.04], [0, 0.58, 0.22], "#ff8fb0"],
    [[0.1, 0.09, 0.04], [-0.21, 0.86, 0.18], "#ff8fb0"],
    [[0.1, 0.09, 0.04], [0, 0.89, 0.18], "#ff8fb0"],
    [[0.1, 0.09, 0.04], [0.21, 0.86, 0.18], "#ff8fb0"],
  ]),
};

const tmpA = new THREE.Matrix4();
const tmpB = new THREE.Matrix4();
const tmpRoot = new THREE.Matrix4();
const tmpUpper = new THREE.Matrix4();
const tmpEuler = new THREE.Euler();
const tmpScale = new THREE.Vector3();
const tmpColor = new THREE.Color();
const white = new THREE.Color("#ffffff");

/** Every voxel character box, one InstancedMesh. */
export class CharacterBatch {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private colorCache = new Map<string, THREE.Color>();

  constructor(parent: THREE.Object3D, private capacity = 9000) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: "#ffffff" }), capacity);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, white);
    parent.add(this.mesh);
  }

  begin(): void {
    this.n = 0;
  }

  private col(hex: string): THREE.Color {
    let c = this.colorCache.get(hex);
    if (!c) {
      c = new THREE.Color(hex);
      this.colorCache.set(hex, c);
    }
    return c;
  }

  /**
   * Draw a posed model. `facing` is the simulation angle (0 = +x).
   * `flash` blends to white, `tint` (optional) blends towards a colour.
   */
  draw(model: Model, pose: Pose, x: number, y: number, z: number, facing: number, scale: number, flash = 0, tint?: string, tintAmt = 0, extra?: Part[]): void {
    const rotY = Math.PI / 2 - facing;
    tmpRoot.makeRotationY(rotY);
    tmpRoot.scale(tmpScale.set(scale, scale, scale));
    tmpRoot.setPosition(x, y + (model.hover ?? 0) * scale + pose.bob * scale, z);

    if (pose.flip || pose.spin) {
      const mid = model.height / 2;
      tmpRoot.multiply(tmpA.makeTranslation(0, mid, 0));
      tmpRoot.multiply(tmpA.makeRotationFromEuler(tmpEuler.set(pose.flip ?? 0, 0, pose.spin ?? 0)));
      tmpRoot.multiply(tmpA.makeTranslation(0, -mid, 0));
    }
    const hip = model.joints.body;
    tmpEuler.set(pose.lean, pose.twist, pose.roll, "YXZ");
    tmpUpper.makeTranslation(hip[0], hip[1], hip[2]);
    tmpUpper.multiply(tmpA.makeRotationFromEuler(tmpEuler));
    tmpUpper.multiply(tmpA.makeTranslation(-hip[0], -hip[1], -hip[2]));
    tmpUpper.premultiply(tmpRoot);

    const tintC = tint ? this.col(tint) : null;
    const draw = (part: Part) => {
      if (this.n >= this.capacity) return;
      const j = model.joints[part.role];
      let rx = 0;
      let rz = 0;
      switch (part.role) {
        case "head": rx = pose.head; break;
        case "armL": rx = pose.armL; rz = 0.08; break;
        case "armR": rx = pose.armR; rz = -0.08 + pose.armRRoll; break;
        case "legL": rx = pose.legL; break;
        case "legR": rx = pose.legR; break;
        case "wingL": rz = pose.wing; break;
        case "wingR": rz = -pose.wing; break;
        default: break;
      }
      const base = UPPER.has(part.role) ? tmpUpper : tmpRoot;
      tmpB.makeTranslation(j[0], j[1], j[2]);
      if (rx !== 0 || rz !== 0) {
        tmpEuler.set(rx, 0, rz, "XYZ");
        tmpB.multiply(tmpA.makeRotationFromEuler(tmpEuler));
      }
      tmpB.multiply(tmpA.makeTranslation(part.p[0], part.p[1], part.p[2]));
      tmpB.multiply(tmpA.makeScale(part.s[0], part.s[1], part.s[2]));
      tmpB.premultiply(base);
      this.mesh.setMatrixAt(this.n, tmpB);
      tmpColor.copy(this.col(part.c));
      if (tintC && tintAmt > 0) tmpColor.lerp(tintC, tintAmt);
      if (flash > 0) tmpColor.lerp(white, flash);
      this.mesh.setColorAt(this.n, tmpColor);
      this.n++;
    };
    for (const part of model.parts) draw(part);
    if (extra) for (const part of extra) draw(part);
  }

  end(): void {
    uploadInstances(this.mesh, this.n);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

/** Unlit glowing boxes for projectiles, sparks and slash trails. */
export class GlowBatch {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private c = new THREE.Color();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private sc = new THREE.Vector3();

  constructor(parent: THREE.Object3D, private capacity = 4000, lit = false) {
    const mat = lit ? new THREE.MeshLambertMaterial({ color: "#ffffff" }) : new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false });
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, capacity);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = lit;
    this.mesh.receiveShadow = lit;
    this.mesh.setColorAt(0, this.c.set("#fff"));
    parent.add(this.mesh);
  }

  begin(): void {
    this.n = 0;
  }

  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string | THREE.Color, rotY = 0, rotX = 0, rotZ = 0, brightness = 1): void {
    if (this.n >= this.capacity) return;
    this.e.set(rotX, rotY, rotZ, "YXZ");
    this.q.setFromEuler(this.e);
    this.m.compose(this.v.set(x, y, z), this.q, this.sc.set(sx, sy, sz));
    this.mesh.setMatrixAt(this.n, this.m);
    this.c.set(color);
    if (brightness !== 1) this.c.multiplyScalar(brightness);
    this.mesh.setColorAt(this.n, this.c);
    this.n++;
  }

  end(): void {
    uploadInstances(this.mesh, this.n);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
