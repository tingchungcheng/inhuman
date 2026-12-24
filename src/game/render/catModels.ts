import { HUMAN_JOINTS, humanoid, type HumanOpts, type Model, type Part, type Role } from "./characters";

export type V3 = [number, number, number];
export const P = (role: Role, s: V3, p: V3, c: string): Part => ({ role, s, p, c });

export interface CatOpts {
  fur: string;
  belly: string;
  stripe?: string;
  ear?: string;
  eye?: string;
  /** Clothes over the fur (player scarf etc.). */
  top?: string;
  wide?: number;
  extras?: Part[];
}

/** A chibi cat standing on two legs, built on the humanoid rig. */
export function catFolk(o: CatOpts): Model {
  const base: HumanOpts = {
    skin: o.fur,
    hair: o.fur,
    hairStyle: "bald",
    top: o.top ?? o.fur,
    bottom: o.fur,
    shoes: o.belly,
    ...(o.wide ? { wide: o.wide } : {}),
  };
  const m = humanoid(base);
  // recolour the humanoid's eyes and mouth
  for (const part of m.parts) {
    if (part.role === "head" && part.c === "#1b1b1f") part.c = o.eye ?? "#1b1b1f";
    if (part.role === "head" && part.c === "#9a4a3a") {
      part.s = [0.1, 0.025, 0.02];
      part.p = [0, 0.1, 0.215];
      part.c = "#3b2a2a";
    }
  }
  const ear = o.ear ?? "#ff9fb8";
  const extra: Part[] = [
    // ears
    P("head", [0.14, 0.16, 0.1], [0.15, 0.5, -0.02], o.fur),
    P("head", [0.14, 0.16, 0.1], [-0.15, 0.5, -0.02], o.fur),
    P("head", [0.07, 0.09, 0.02], [0.15, 0.49, 0.035], ear),
    P("head", [0.07, 0.09, 0.02], [-0.15, 0.49, 0.035], ear),
    // muzzle, nose, whiskers
    P("head", [0.22, 0.1, 0.03], [0, 0.12, 0.205], o.belly),
    P("head", [0.07, 0.045, 0.02], [0, 0.165, 0.225], "#ff7a9a"),
    P("head", [0.16, 0.015, 0.015], [0.27, 0.13, 0.2], "#ffffff"),
    P("head", [0.16, 0.015, 0.015], [-0.27, 0.13, 0.2], "#ffffff"),
    P("head", [0.15, 0.015, 0.015], [0.27, 0.09, 0.2], "#ffffff"),
    P("head", [0.15, 0.015, 0.015], [-0.27, 0.09, 0.2], "#ffffff"),
    // eye shine
    P("head", [0.03, 0.03, 0.01], [0.12, 0.25, 0.227], "#ffffff"),
    P("head", [0.03, 0.03, 0.01], [-0.08, 0.25, 0.227], "#ffffff"),
    // belly
    P("body", [0.28, 0.3, 0.02], [0, 0.24, 0.16 * Math.min(1.25, o.wide ?? 1)], o.belly),
    // tail: back then up
    P("body", [0.1, 0.1, 0.36], [0, 0.06, -0.32], o.fur),
    P("body", [0.1, 0.38, 0.1], [0, 0.28, -0.5], o.fur),
    P("body", [0.1, 0.1, 0.1], [0, 0.5, -0.5], o.stripe ?? o.belly),
  ];
  if (o.stripe) {
    extra.push(
      P("head", [0.06, 0.03, 0.3], [0, 0.455, 0.02], o.stripe),
      P("head", [0.05, 0.03, 0.24], [0.12, 0.455, -0.02], o.stripe),
      P("head", [0.05, 0.03, 0.24], [-0.12, 0.455, -0.02], o.stripe),
      P("body", [0.52 * (o.wide ?? 1), 0.05, 0.31], [0, 0.4, 0], o.stripe),
      P("body", [0.52 * (o.wide ?? 1), 0.05, 0.31], [0, 0.18, 0], o.stripe),
      P("body", [0.11, 0.05, 0.11], [0, 0.18, -0.5], o.stripe),
    );
  }
  m.parts.push(...extra, ...(o.extras ?? []));
  return m;
}

/** Four-legged dog: diagonal leg pairs share a joint so it trots. */
export function dog(o: { size: number; fur: string; belly: string; ear: string; collar: string; tail?: string }): Model {
  const k = o.size;
  const S = (s: V3): V3 => [s[0] * k, s[1] * k, s[2] * k];
  const Q = (p: V3): V3 => [p[0] * k, p[1] * k, p[2] * k];
  const parts: Part[] = [
    P("body", S([0.4, 0.36, 0.74]), Q([0, 0.05, 0]), o.fur),
    P("body", S([0.3, 0.06, 0.6]), Q([0, -0.13, 0]), o.belly),
    P("body", S([0.12, 0.12, 0.12]), Q([0, 0.2, -0.4]), o.fur), // tail curl
    P("body", S([0.12, 0.12, 0.12]), Q([0, 0.3, -0.32]), o.belly),
    P("head", S([0.42, 0.38, 0.36]), Q([0, 0.12, 0.12]), o.fur),
    P("head", S([0.24, 0.16, 0.18]), Q([0, 0.02, 0.36]), o.belly),
    P("head", S([0.08, 0.06, 0.04]), Q([0, 0.08, 0.46]), "#1b1b1f"),
    P("head", S([0.06, 0.06, 0.02]), Q([0.1, 0.2, 0.305]), "#1b1b1f"),
    P("head", S([0.06, 0.06, 0.02]), Q([-0.1, 0.2, 0.305]), "#1b1b1f"),
    P("head", S([0.12, 0.16, 0.08]), Q([0.14, 0.36, 0.06]), o.ear),
    P("head", S([0.12, 0.16, 0.08]), Q([-0.14, 0.36, 0.06]), o.ear),
    P("head", S([0.44, 0.06, 0.2]), Q([0, -0.07, -0.02]), o.collar),
  ];
  for (const [role, x, z] of [["legL", 0.13, 0.25], ["legL", -0.13, -0.25], ["legR", -0.13, 0.25], ["legR", 0.13, -0.25]] as const) {
    parts.push(P(role, S([0.12, 0.3, 0.12]), Q([x, -0.15, z]), o.fur));
    parts.push(P(role, S([0.13, 0.06, 0.15]), Q([x, -0.29, z + 0.02]), o.belly));
  }
  return {
    parts,
    joints: { ...HUMAN_JOINTS, body: [0, 0.42 * k, 0], head: [0, 0.5 * k, 0.32 * k], legL: [0, 0.32 * k, 0], legR: [0, 0.32 * k, 0] },
    height: 0.9 * k,
    quadruped: true,
  };
}

/** Small walking object with stubby legs (cucumber, spray bottle, yarn). */
export function walker(body: Part[], legColor: string, hipY: number, height: number, armColor?: string): Model {
  const parts = [...body, P("legL", [0.09, hipY, 0.09], [0, -hipY / 2, 0], legColor), P("legR", [0.09, hipY, 0.09], [0, -hipY / 2, 0], legColor)];
  if (armColor) parts.push(P("armL", [0.07, 0.24, 0.07], [0, -0.12, 0], armColor), P("armR", [0.07, 0.24, 0.07], [0, -0.12, 0], armColor));
  return {
    parts,
    joints: { ...HUMAN_JOINTS, body: [0, hipY, 0], head: [0, hipY, 0], legL: [0.1, hipY, 0], legR: [-0.1, hipY, 0], armL: [0.22, hipY + 0.45, 0], armR: [-0.22, hipY + 0.45, 0] },
    height,
  };
}

export const angryEyes = (y: number, z: number): Part[] => [
  P("head", [0.08, 0.08, 0.02], [0.09, y, z], "#ffffff"),
  P("head", [0.08, 0.08, 0.02], [-0.09, y, z], "#ffffff"),
  P("head", [0.04, 0.05, 0.02], [0.08, y - 0.01, z + 0.01], "#111111"),
  P("head", [0.04, 0.05, 0.02], [-0.08, y - 0.01, z + 0.01], "#111111"),
  P("head", [0.1, 0.03, 0.02], [0.1, y + 0.07, z + 0.01], "#111111"),
  P("head", [0.1, 0.03, 0.02], [-0.1, y + 0.07, z + 0.01], "#111111"),
];

function cucumber(): Model {
  const body: Part[] = [
    P("body", [0.36, 0.86, 0.34], [0, 0.43, 0], "#3f9b43"),
    P("body", [0.3, 0.92, 0.28], [0, 0.44, 0], "#4caf50"),
    P("body", [0.06, 0.7, 0.02], [0.09, 0.42, 0.175], "#7ccf6b"),
    P("body", [0.06, 0.6, 0.02], [-0.09, 0.4, 0.175], "#7ccf6b"),
    P("body", [0.18, 0.06, 0.18], [0, 0.92, 0], "#2e7d32"),
    P("body", [0.04, 0.04, 0.02], [0.13, 0.25, 0.175], "#d8f3c8"),
    P("body", [0.04, 0.04, 0.02], [-0.12, 0.6, 0.175], "#d8f3c8"),
    ...angryEyes(0.68, 0.18).map((p) => ({ ...p, role: "body" as Role })),
  ];
  return walker(body, "#2e7d32", 0.22, 1.25, "#2e7d32");
}

function laserDot(): Model {
  return {
    parts: [
      P("body", [0.34, 0.06, 0.34], [0, 0, 0], "#ff2d2d"),
      P("body", [0.24, 0.08, 0.24], [0, 0.01, 0], "#ff6b6b"),
      P("body", [0.12, 0.1, 0.12], [0, 0.02, 0], "#ffe0e0"),
    ],
    joints: { ...HUMAN_JOINTS, body: [0, 0, 0] },
    hover: 0.12,
    height: 0.4,
  };
}

function vacuum(): Model {
  return {
    parts: [
      P("body", [0.95, 0.2, 0.95], [0, 0.1, 0], "#6b7280"),
      P("body", [0.85, 0.22, 0.85], [0, 0.1, 0], "#9aa0a6"),
      P("body", [0.6, 0.04, 0.6], [0, 0.23, 0], "#374151"),
      P("body", [0.14, 0.05, 0.14], [0, 0.26, 0.1], "#22d3ee"),
      P("body", [0.8, 0.1, 0.06], [0, 0.12, 0.46], "#1f2937"),
      P("body", [0.1, 0.05, 0.1], [0.32, 0.03, 0.38], "#111111"),
      P("body", [0.1, 0.05, 0.1], [-0.32, 0.03, 0.38], "#111111"),
      ...angryEyes(0.2, 0.49).map((p) => ({ ...p, role: "body" as Role })),
    ],
    joints: { ...HUMAN_JOINTS, body: [0, 0, 0] },
    height: 0.55,
  };
}

function sprayBottle(): Model {
  const body: Part[] = [
    P("body", [0.36, 0.52, 0.28], [0, 0.26, 0], "#3fa7ff"),
    P("body", [0.3, 0.38, 0.22], [0, 0.2, 0.02], "#8fd0ff"),
    P("body", [0.16, 0.14, 0.16], [0, 0.6, 0], "#f8fafc"),
    P("body", [0.2, 0.12, 0.3], [0, 0.72, 0.06], "#f8fafc"),
    P("body", [0.06, 0.06, 0.08], [0, 0.72, 0.24], "#111827"),
    P("body", [0.06, 0.16, 0.06], [0, 0.6, 0.14], "#e11d48"),
    ...angryEyes(0.36, 0.145).map((p) => ({ ...p, role: "body" as Role })),
  ];
  return walker(body, "#1d4ed8", 0.2, 1.05);
}

function yarn(size: number, color: string, light: string): Model {
  const s = size;
  const body: Part[] = [
    P("body", [0.6 * s, 0.56 * s, 0.6 * s], [0, 0.28 * s, 0], color),
    P("body", [0.66 * s, 0.08 * s, 0.5 * s], [0, 0.4 * s, 0], light),
    P("body", [0.5 * s, 0.08 * s, 0.66 * s], [0, 0.2 * s, 0], light),
    P("body", [0.08 * s, 0.5 * s, 0.64 * s], [0.12 * s, 0.3 * s, 0], light),
    P("body", [0.06, 0.06, 0.4 * s], [0.2 * s, 0.04, -0.4 * s], light), // loose thread
    ...angryEyes(0.34 * s, 0.31 * s).map((p) => ({ ...p, role: "body" as Role })),
  ];
  return walker(body, color, 0.16, 0.85 * s);
}

export const coat = (o: Partial<HumanOpts> & Pick<HumanOpts, "skin" | "hair" | "hairStyle">): Model =>
  humanoid({ top: "#f8fafc", bottom: "#334155", shoes: "#111827", topAccent: "#80d0ff", ...o });

export const CAT_PLAYER_MODEL = catFolk({
  fur: "#ff9b42",
  belly: "#fff3e0",
  stripe: "#d9661f",
  top: "#ff9b42",
  extras: [
    P("body", [0.54, 0.08, 0.34], [0, 0.48, 0], "#2f7de1"), // scarf
    P("body", [0.12, 0.26, 0.04], [0.12, 0.34, 0.18], "#2f7de1"),
    P("body", [0.08, 0.08, 0.04], [0, 0.4, 0.18], "#ffd23f"), // bell
  ],
});

export const CAT_MOB_MODELS: Record<string, Model> = {
  basic: cucumber(),
  mosquito: laserDot(),
  aunty: vacuum(),
  rempit: dog({ size: 1, fur: "#e0a050", belly: "#fff3e0", ear: "#c98a3e", collar: "#e11d48" }),
  matchmaker: sprayBottle(),
  groupchat: yarn(1.15, "#ff6fa8", "#ffb3d1"),
  seen: yarn(0.6, "#ffb3d1", "#ffe0ec"),
  tutor: coat({ skin: "#efc6a2", hair: "#1b1b1f", hairStyle: "short", glasses: "#111827",
    extras: [P("armL", [0.05, 0.05, 0.34], [0, -0.42, 0.16], "#80d0ff"), P("armL", [0.02, 0.02, 0.14], [0, -0.42, 0.38], "#e5e7eb"),
      P("head", [0.3, 0.12, 0.02], [0, 0.11, 0.22], "#a5d8ff")] }), // syringe + mask
  ahlong: dog({ size: 1.45, fur: "#3a2c22", belly: "#b07a45", ear: "#2a1f18", collar: "#9ca3af" }),
  sister: catFolk({ fur: "#ff8c1a", belly: "#ffe7c2", stripe: "#c45f0a", wide: 1.3, eye: "#3b2a00",
    extras: [P("head", [0.04, 0.18, 0.02], [0.1, 0.25, 0.23], "#7a2a1a")] }), // scar
  headteacher: humanoid({ skin: "#f0c9a6", hair: "#4a3326", hairStyle: "long", top: "#7dd3fc", bottom: "#475569", shoes: "#f8fafc",
    extras: [P("armR", [0.2, 0.24, 0.06], [0, -0.42, 0.1], "#fef3c7"), P("armL", [0.14, 0.2, 0.14], [0, -0.44, 0.06], "#3fa7ff")] }), // towel + spray bottle
  // drawn as GIF stickers; these models give their size and the colours they break into
  helicat: catFolk({ fur: "#d98a45", belly: "#f2c48e", stripe: "#a8602a" }),
  rocketcat: catFolk({ fur: "#5a514b", belly: "#f8fafc", stripe: "#2b2624" }),
  pilotcat: catFolk({ fur: "#e6b98a", belly: "#f8fafc", stripe: "#3b82f6" }),
  boss: coat({ skin: "#e3b08a", hair: "#d1d5db", hairStyle: "slick", wide: 1.35, glasses: "#111827",
    extras: [
      P("head", [0.16, 0.16, 0.03], [0, 0.48, 0.2], "#e5e7eb"), // head mirror
      P("body", [0.14, 0.14, 0.02], [0.14, 0.3, 0.2], "#e11d48"), // red cross badge
      P("armR", [0.12, 0.12, 0.7], [0, -0.44, 0.3], "#a5d8ff"), // giant syringe
      P("armR", [0.03, 0.03, 0.3], [0, -0.44, 0.8], "#e5e7eb"),
    ] }),
};

/** Tikus (rat): a tiny grey "dog" with a long pink tail. Used by the KL stage swarm. */
const rat = dog({ size: 0.55, fur: "#7c7f86", belly: "#c9ccd2", ear: "#ffb3c1", collar: "#7c7f86" });
rat.parts.push(P("body", [0.05, 0.05, 0.42], [0, 0.0, -0.4], "#ffb3c1"));
rat.height = 0.6;
export const RAT_MODEL: Model = rat;
