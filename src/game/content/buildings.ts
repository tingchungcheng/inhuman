import type { BuildingTheme } from "./types";

/** Themed buildings placed at random positions each run. */
export const BUILDING_THEMES: BuildingTheme[] = [
  { id: "shoplot", sign: "店屋", color: "#d9c7a7", roof: "#b5562e", minW: 6, maxW: 9, minD: 3, maxD: 4, height: [3, 4] },
  { id: "mamak", sign: "Mamak 档", color: "#f4d35e", roof: "#2a9d8f", minW: 4, maxW: 6, minD: 3, maxD: 4, height: [1.6, 2.2] },
  { id: "flats", sign: "组屋", color: "#a8c5da", roof: "#5f7c8a", minW: 4, maxW: 6, minD: 4, maxD: 6, height: [6, 8] },
  { id: "construction", sign: "工地", color: "#f4a261", roof: "#e76f51", minW: 5, maxW: 8, minD: 5, maxD: 7, height: [1, 2] },
  { id: "parking", sign: "停车场", color: "#9e9e9e", roof: "#616161", minW: 6, maxW: 8, minD: 6, maxD: 8, height: [2.5, 3.5] },
  { id: "store", sign: "便利店", color: "#ffffff", roof: "#e63946", minW: 3, maxW: 4, minD: 3, maxD: 4, height: [2, 2.5] },
  { id: "nightmarket", sign: "夜市", color: "#ffb4a2", roof: "#9d0208", minW: 6, maxW: 9, minD: 2, maxD: 3, height: [1.2, 1.6] },
  { id: "kopitiam", sign: "Kopitiam", color: "#e9c46a", roof: "#264653", minW: 4, maxW: 6, minD: 4, maxD: 5, height: [2, 3] },
  { id: "temple", sign: "庙", color: "#c1121f", roof: "#ffb703", minW: 4, maxW: 5, minD: 4, maxD: 5, height: [2.5, 3.5] },
  { id: "college", sign: "大学", color: "#cdb4db", roof: "#6d597a", minW: 6, maxW: 8, minD: 5, maxD: 6, height: [4, 5] },
];
