import { Ground } from "../simulation/terrain";
import type { Biome } from "./stages";

/** Colours of the ground, sky and light of each kind of map. Presentation only. */
export interface GroundPalette {
  paving: string[];
  grass: string[];
  flower: string[];
  road: string;
  roadEdge: string;
  lineYellow: string;
  lineWhite: string;
  sidewalk: [string, string];
  plaza: [string, string, string];
  bank: string;
  riverBed: string;
  bridge: string;
  stairs: [string, string];
  deck: [string, string];
  deckEdge: string;
  cliff: [string, string];
  /** Earth under grass. */
  soil: string;
}

export interface BiomeLook {
  ground: GroundPalette;
  water: { color: string; glow: string; opacity: number };
  /** Ground beyond the playable area. */
  outer: string;
  sky: string;
  fog: string;
  hemi: [sky: string, ground: string, power: number];
  sun: [color: string, power: number];
  grassBlades: { perCell: number; colors: string[] };
  /** Minimap and big map; the rest keeps its usual colour. */
  map: Partial<Record<Ground, string>>;
  mapCliff: string;
}

const city: BiomeLook = {
  ground: {
    paving: ["#a8a49b", "#a8a49b"],
    grass: ["#4f8a3c", "#5e9946", "#6aa34d", "#447a34"],
    flower: ["#f472b6", "#facc15", "#f8fafc"],
    road: "#373a42",
    roadEdge: "#61646c",
    lineYellow: "#e8c35a",
    lineWhite: "#d6d6d6",
    sidewalk: ["#c4c1b8", "#bdbab1"],
    plaza: ["#cfc8ba", "#bdb6a7", "#a33b32"],
    bank: "#8d7356",
    riverBed: "#1c3440",
    bridge: "#8a8d94",
    stairs: ["#d2cec5", "#bcb7ab"],
    deck: ["#b9bdc3", "#aeb2b8"],
    deckEdge: "#e0b62e",
    cliff: ["#8a8f98", "#7a7f88"],
    soil: "#7d6a55",
  },
  water: { color: "#2a8c9c", glow: "#277681", opacity: 0.82 },
  outer: "#3a3d46",
  sky: "#8fb8d8",
  fog: "#a9c4dc",
  hemi: ["#d6e6ff", "#7a6a58", 1.35],
  sun: ["#fff0d2", 3.1],
  grassBlades: { perCell: 7, colors: ["#5e9a44", "#6aa84c", "#4f8a3c", "#79b553", "#8cbf5a"] },
  map: {},
  mapCliff: "#8b7f96",
};

export const BIOMES: Record<Biome, BiomeLook> = {
  city,
  forest: {
    ground: {
      ...city.ground,
      grass: ["#3a6f33", "#457d3a", "#4f8a40", "#33632d"],
      flower: ["#e0604c", "#f3e08a", "#c9a2e8"],
      road: "#96734c",
      bank: "#7f6344",
      riverBed: "#4a4a30",
      bridge: "#a8713f",
      stairs: ["#a9825a", "#94704b"],
      deck: ["#a7aea7", "#98a098"],
      deckEdge: "#6f8f58",
      cliff: ["#9aa39d", "#828b86"],
      soil: "#6d5640",
    },
    water: { color: "#4f8a6a", glow: "#1f5a48", opacity: 0.85 },
    outer: "#23402a",
    sky: "#a8cdb6",
    fog: "#b7d3bd",
    hemi: ["#dff5dc", "#5a6a48", 1.4],
    sun: ["#fff3c4", 2.9],
    grassBlades: { perCell: 3, colors: ["#4c8a3a", "#5a9a44", "#3f7a33", "#6eac4e", "#86b857"] },
    map: { [Ground.Grass]: "#5da34a", [Ground.Road]: "#d8b27c", [Ground.Dirt]: "#a98457", [Ground.Water]: "#4fa58c", [Ground.Plateau]: "#c7cec4" },
    mapCliff: "#8a7a60",
  },
  office: {
    ground: {
      ...city.ground,
      paving: ["#8794a8", "#7b889c"],
      grass: ["#6fae62", "#78b86a", "#66a55a", "#6fae62"],
      flower: ["#78b86a"],
      road: "#c9b48e",
      bank: "#5b6472",
      riverBed: "#3a2415",
      bridge: "#f2c94c",
      stairs: ["#d6c3a0", "#c2ae8a"],
      deck: ["#a9714a", "#9c6641"],
      deckEdge: "#d4a72c",
      cliff: ["#e6e1d6", "#d5cfc1"],
      soil: "#e6e1d6",
    },
    water: { color: "#6b3f22", glow: "#2a1408", opacity: 0.94 },
    outer: "#4c5361",
    sky: "#dfe6ee",
    fog: "#dfe6ee",
    hemi: ["#ffffff", "#8a8f9c", 1.55],
    sun: ["#fffaf0", 2.5],
    grassBlades: { perCell: 3, colors: ["#6fae62", "#7cbf6d", "#66a55a"] },
    map: { [Ground.Paving]: "#aeb9cc", [Ground.Road]: "#ecdcb8", [Ground.Dirt]: "#7d8798", [Ground.Water]: "#8a5530", [Ground.Plateau]: "#d09a6c", [Ground.Bridge]: "#ffdf6b" },
    mapCliff: "#a49a8a",
  },
};

export const lookOf = (biome: Biome | undefined): BiomeLook => BIOMES[biome ?? "city"];
