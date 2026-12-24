import { Ground } from "../simulation/terrain";
import type { Biome } from "./stages";

/**
 * Small scenery of the stages, as boxes. Like blueprints.ts, the drawing and
 * the hitbox come from one place.
 */
type Part = readonly [x: number, y: number, z: number, w: number, h: number, d: number, color: string];
export interface PropSketch {
  parts: readonly Part[];
  /** Hitboxes from the ground up: x, z, w, d, height. Empty = walk through. */
  solids: readonly (readonly [number, number, number, number, number])[];
}

const G1 = "#2c5f31";
const G2 = "#3b7a3a";
const G3 = "#4d8f3f";
const G4 = "#6aa84f";

export const PROP_SKETCHES = {
  jungleTree: {
    parts: [
      [0, 0, 0, 0.5, 3, 0.5, "#6b4a32"], [0, 0, 0, 0.95, 0.35, 0.95, "#5a3f2b"],
      [0, 2.5, 0, 2.7, 0.7, 2.5, G1], [0.5, 3, 0.3, 1.9, 0.75, 1.8, G2], [-0.6, 3.1, -0.3, 1.6, 0.8, 1.6, G3], [0, 3.7, 0, 1.4, 0.6, 1.3, G4],
      [1.05, 1.5, 0.6, 0.07, 1.1, 0.07, G4], [-0.9, 1.6, 0.9, 0.07, 1, 0.07, G4],
    ],
    solids: [[0, 0, 0.5, 0.5, 3.6]],
  },
  tallTree: {
    parts: [
      [0, 0, 0, 0.42, 4.6, 0.42, "#8a6a4a"], [0.35, 0, 0, 0.35, 0.9, 0.16, "#7a5a3c"], [-0.3, 0, 0.2, 0.3, 0.7, 0.16, "#7a5a3c"],
      [0, 4.2, 0, 2.1, 0.55, 2, G2], [0.2, 4.7, 0.1, 1.5, 0.5, 1.5, G3], [-0.1, 5.1, 0, 0.8, 0.45, 0.9, G4],
    ],
    solids: [[0, 0, 0.42, 0.42, 4.8]],
  },
  fern: {
    parts: [
      [0, 0, 0, 0.3, 0.35, 0.3, G1], [0.32, 0.22, 0, 0.6, 0.09, 0.2, G3], [-0.32, 0.25, 0.05, 0.6, 0.09, 0.2, G4], [0, 0.24, 0.32, 0.2, 0.09, 0.6, G3], [0.05, 0.27, -0.32, 0.2, 0.09, 0.6, G4], [0, 0.38, 0, 0.22, 0.14, 0.22, G4],
    ],
    solids: [],
  },
  rock: {
    parts: [[0, 0, 0, 1.2, 0.55, 1, "#8b9590"], [0.12, 0.5, -0.05, 0.8, 0.35, 0.7, "#a3ada8"], [-0.3, 0.52, 0.22, 0.5, 0.1, 0.4, "#5f8f4c"]],
    solids: [[0, 0, 1.2, 1, 0.55], [0.12, -0.05, 0.8, 0.7, 0.85]],
  },
  log: {
    parts: [[0, 0, 0, 2.2, 0.5, 0.55, "#7a573c"], [1.11, 0.06, 0, 0.04, 0.38, 0.42, "#d2ab7c"], [-0.4, 0.48, 0, 0.9, 0.08, 0.5, "#5f8f4c"], [0.5, 0.5, 0.1, 0.09, 0.14, 0.09, "#f3ead7"], [0.5, 0.62, 0.1, 0.24, 0.1, 0.24, "#e0604c"]],
    solids: [[0, 0, 2.2, 0.55, 0.5]],
  },
  mushroom: {
    parts: [[0, 0, 0, 0.16, 0.35, 0.16, "#f3ead7"], [0, 0.32, 0, 0.52, 0.17, 0.52, "#e05a4a"], [0, 0.47, 0, 0.3, 0.1, 0.3, "#ee7a66"], [0.3, 0, 0.2, 0.1, 0.2, 0.1, "#f3ead7"], [0.3, 0.18, 0.2, 0.3, 0.12, 0.3, "#f0a04b"]],
    solids: [],
  },
  mangrove: {
    parts: [
      [0, 0.8, 0, 0.32, 1.6, 0.32, "#7d6450"], [0.4, 0, 0.1, 0.12, 0.95, 0.12, "#7d6450"], [-0.38, 0, 0.22, 0.12, 0.95, 0.12, "#7d6450"], [0.1, 0, -0.42, 0.12, 0.95, 0.12, "#7d6450"], [0, 0.82, 0, 0.95, 0.12, 0.8, "#6b5341"],
      [0, 2.1, 0, 1.9, 0.55, 1.8, "#4a7a3c"], [0.1, 2.55, 0, 1.2, 0.5, 1.2, "#6a9a4a"],
    ],
    solids: [[0, 0, 0.7, 0.7, 2.6]],
  },
  townLamp: {
    parts: [[0, 0, 0, 0.3, 0.25, 0.3, "#3b4a45"], [0, 0.25, 0, 0.12, 2.1, 0.12, "#3b4a45"], [0, 2.3, 0, 0.34, 0.4, 0.34, "#ffe2a8"], [0, 2.68, 0, 0.44, 0.1, 0.44, "#3b4a45"]],
    solids: [[0, 0, 0.16, 0.16, 2.7]],
  },
  bicycle: {
    parts: [[-0.5, 0.05, 0, 0.5, 0.5, 0.07, "#22282e"], [0.5, 0.05, 0, 0.5, 0.5, 0.07, "#22282e"], [0, 0.42, 0, 0.95, 0.09, 0.08, "#3fa39a"], [-0.25, 0.5, 0, 0.09, 0.3, 0.08, "#3fa39a"], [-0.25, 0.78, 0, 0.32, 0.09, 0.18, "#7d4f2a"], [0.42, 0.5, 0, 0.09, 0.42, 0.08, "#3fa39a"], [0.42, 0.88, 0, 0.08, 0.07, 0.5, "#c9ced6"], [0.68, 0.62, 0, 0.3, 0.26, 0.36, "#d9a45b"]],
    solids: [[0, 0, 1.4, 0.3, 0.75]],
  },
  flowerpots: {
    parts: [[-0.4, 0, 0, 0.4, 0.36, 0.4, "#b86b3a"], [0.1, 0, 0.1, 0.34, 0.3, 0.34, "#c9824e"], [0.5, 0, -0.05, 0.36, 0.42, 0.36, "#3a6ea5"], [-0.4, 0.36, 0, 0.5, 0.36, 0.5, G3], [0.1, 0.3, 0.1, 0.42, 0.3, 0.42, G4], [0.5, 0.42, -0.05, 0.46, 0.42, 0.46, G2], [-0.4, 0.68, 0.1, 0.2, 0.14, 0.2, "#f472b6"], [0.1, 0.56, 0.15, 0.18, 0.12, 0.18, "#fde047"], [0.55, 0.8, 0, 0.2, 0.14, 0.2, "#f87171"]],
    solids: [[0.05, 0, 1.2, 0.4, 0.5]],
  },
  fishRack: {
    parts: [[-0.8, 0, 0, 0.1, 1.2, 0.1, "#7d4f2a"], [0.8, 0, 0, 0.1, 1.2, 0.1, "#7d4f2a"], [0, 1.15, 0, 1.8, 0.08, 0.08, "#a8713f"], [0, 0.6, 0, 1.7, 0.06, 0.06, "#a8713f"], ...[-0.55, -0.2, 0.15, 0.5].map((x) => [x, 0.74, 0.04, 0.16, 0.42, 0.07, "#b9c7cf"] as const)],
    solids: [[0, 0, 1.8, 0.2, 1.2]],
  },
  desk: {
    parts: [
      [0, 0.68, 0, 1.9, 0.1, 0.9, "#e2c79c"], [-0.85, 0, 0, 0.1, 0.68, 0.8, "#64748b"], [0.85, 0, 0, 0.1, 0.68, 0.8, "#64748b"],
      [0, 0.78, -0.2, 0.75, 0.52, 0.09, "#1f2937"], [0, 0.85, -0.15, 0.65, 0.38, 0.02, "#7dd3fc"], [0, 0.78, 0.18, 0.6, 0.04, 0.2, "#cbd5e1"], [0.65, 0.78, 0.1, 0.16, 0.2, 0.16, "#ff8a65"], [-0.65, 0.78, 0, 0.4, 0.16, 0.45, "#ffffff"],
    ],
    solids: [[0, 0, 1.9, 0.9, 0.78]],
  },
  chair: {
    parts: [[0, 0.1, 0, 0.12, 0.35, 0.12, "#1f2937"], [0, 0.02, 0, 0.6, 0.08, 0.12, "#1f2937"], [0, 0.02, 0, 0.12, 0.08, 0.6, "#1f2937"], [0, 0.42, 0, 0.6, 0.12, 0.6, "#3b82f6"], [0, 0.54, -0.27, 0.58, 0.62, 0.1, "#2563eb"]],
    solids: [[0, 0, 0.6, 0.6, 0.5]],
  },
  plant: {
    parts: [[0, 0, 0, 0.55, 0.5, 0.55, "#f4f1ea"], [0, 0.5, 0, 0.12, 0.3, 0.12, "#6b4a32"], [0, 0.72, 0, 0.85, 0.32, 0.85, G2], [0.1, 1, 0, 0.6, 0.35, 0.6, G3], [0, 1.3, 0.05, 0.35, 0.25, 0.35, G4]],
    solids: [[0, 0, 0.55, 0.55, 1.2]],
  },
  cooler: {
    parts: [[0, 0, 0, 0.55, 1, 0.55, "#f1f5f9"], [0, 1, 0, 0.45, 0.6, 0.45, "#7dc8f0"], [0, 0.65, 0.29, 0.3, 0.14, 0.06, "#334155"], [0.09, 0.8, 0.29, 0.08, 0.08, 0.06, "#ef4444"], [-0.09, 0.8, 0.29, 0.08, 0.08, 0.06, "#3b82f6"]],
    solids: [[0, 0, 0.55, 0.55, 1.6]],
  },
  boxes: {
    parts: [[0, 0, 0, 1, 0.7, 0.9, "#c99a5f"], [0, 0.7, 0, 1.02, 0.03, 0.2, "#e8d2a6"], [0.1, 0.7, 0, 0.75, 0.55, 0.7, "#b98a50"], [0.1, 1.25, 0, 0.77, 0.03, 0.16, "#e8d2a6"], [-0.75, 0, 0.3, 0.5, 0.45, 0.5, "#d3a76c"]],
    solids: [[0, 0, 1, 0.9, 0.7], [0.1, 0, 0.75, 0.7, 1.25], [-0.75, 0.3, 0.5, 0.5, 0.45]],
  },
  cabinet: {
    parts: [[0, 0, 0, 0.8, 1.5, 0.7, "#8894a5"], [0, 0.1, 0.36, 0.7, 0.4, 0.03, "#a9b4c2"], [0, 0.55, 0.36, 0.7, 0.4, 0.03, "#a9b4c2"], [0, 1, 0.36, 0.7, 0.4, 0.03, "#a9b4c2"], [0, 0.28, 0.39, 0.22, 0.05, 0.04, "#334155"], [0, 0.73, 0.39, 0.22, 0.05, 0.04, "#334155"], [0, 1.18, 0.39, 0.22, 0.05, 0.04, "#334155"], [0.1, 1.5, 0, 0.5, 0.18, 0.4, "#ffffff"]],
    solids: [[0, 0, 0.8, 0.7, 1.5]],
  },
  paper: {
    parts: [[0, 0, 0, 0.5, 0.03, 0.36, "#ffffff"], [0.35, 0, 0.3, 0.36, 0.03, 0.5, "#eef2f7"], [-0.4, 0, 0.2, 0.2, 0.16, 0.2, "#f8fafc"]],
    solids: [],
  },
} satisfies Record<string, PropSketch>;

export type PropSketchKind = keyof typeof PROP_SKETCHES;
export const isSketch = (k: string): k is PropSketchKind => k in PROP_SKETCHES;

interface Scatter {
  /** Hides what is behind it: kept away from the front of buildings. */
  tall?: boolean;
  kind: PropSketchKind;
  count: number;
  /** Half the room it needs. */
  r: number;
  size: [number, number];
  on: Ground[];
}

/** What stands around on each map, big things first. */
export const SCATTER: Partial<Record<Biome, Scatter[]>> = {
  forest: [
    { kind: "jungleTree", count: 48, r: 0.6, tall: true, size: [0.9, 1.4], on: [Ground.Grass] },
    { kind: "tallTree", count: 26, r: 0.5, tall: true, size: [0.9, 1.3], on: [Ground.Grass] },
    { kind: "townLamp", count: 16, r: 0.3, size: [1, 1], on: [Ground.Sidewalk] },
    { kind: "fishRack", count: 5, r: 1, size: [1, 1], on: [Ground.Sidewalk] },
    { kind: "bicycle", count: 9, r: 0.8, size: [1, 1], on: [Ground.Sidewalk] },
    { kind: "flowerpots", count: 16, r: 0.7, size: [0.9, 1.15], on: [Ground.Sidewalk] },
    { kind: "mangrove", count: 16, r: 0.6, tall: true, size: [0.9, 1.25], on: [Ground.Dirt] },
    { kind: "log", count: 10, r: 1.1, size: [0.9, 1.15], on: [Ground.Grass] },
    { kind: "rock", count: 22, r: 0.7, size: [0.8, 1.3], on: [Ground.Grass, Ground.Dirt, Ground.Plateau] },
    { kind: "fern", count: 70, r: 0.4, size: [0.9, 1.5], on: [Ground.Grass] },
    { kind: "mushroom", count: 22, r: 0.3, size: [0.8, 1.4], on: [Ground.Grass] },
  ],
  office: [
    { kind: "desk", count: 34, r: 1, size: [1, 1], on: [Ground.Paving, Ground.Plateau] },
    { kind: "chair", count: 30, r: 0.4, size: [1, 1], on: [Ground.Paving, Ground.Grass, Ground.Plateau] },
    { kind: "cabinet", count: 16, r: 0.5, size: [1, 1], on: [Ground.Paving, Ground.Dirt, Ground.Plateau] },
    { kind: "boxes", count: 16, r: 1, size: [0.9, 1.1], on: [Ground.Paving, Ground.Dirt] },
    { kind: "plant", count: 26, r: 0.4, size: [0.9, 1.3], on: [Ground.Paving, Ground.Grass, Ground.Plateau] },
    { kind: "cooler", count: 9, r: 0.4, size: [1, 1], on: [Ground.Paving, Ground.Grass] },
    { kind: "paper", count: 60, r: 0.4, size: [0.9, 1.3], on: [Ground.Paving, Ground.Road, Ground.Dirt] },
  ],
};
