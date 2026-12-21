import type { BuildingTheme } from "./types";

/**
 * Themed buildings placed at random positions each run: a KL mix of glass
 * towers and old shop-lots. `style` picks the renderer's voxel recipe.
 */
export const BUILDING_THEMES: BuildingTheme[] = [
  { id: "tower", sign: "科技大厦", style: "tower", color: "#5d7f9e", roof: "#22d3ee", minW: 5, maxW: 7, minD: 5, maxD: 7, height: [11, 16] },
  { id: "datacentre", sign: "数据中心", style: "tower", color: "#46536b", roof: "#a78bfa", minW: 6, maxW: 8, minD: 4, maxD: 6, height: [6, 8] },
  { id: "condo", sign: "公寓", style: "condo", color: "#d8d2c4", roof: "#f472b6", minW: 4, maxW: 6, minD: 4, maxD: 5, height: [9, 13] },
  { id: "mall", sign: "购物中心", style: "mall", color: "#cfc6b8", roof: "#fb923c", minW: 8, maxW: 11, minD: 6, maxD: 8, height: [4, 5] },
  { id: "shoplot", sign: "店屋", style: "shoplot", color: "#e2cfa5", roof: "#b5562e", minW: 6, maxW: 9, minD: 3, maxD: 4, height: [3, 4] },
  { id: "mamak", sign: "Mamak 档", style: "stall", color: "#f4d35e", roof: "#2a9d8f", minW: 4, maxW: 6, minD: 3, maxD: 4, height: [1.8, 2.2] },
  { id: "store", sign: "便利店", style: "stall", color: "#f1f1f1", roof: "#e63946", minW: 3, maxW: 4, minD: 3, maxD: 4, height: [2.2, 2.6] },
  { id: "kopitiam", sign: "Kopitiam", style: "kopitiam", color: "#f1e3c2", roof: "#1f7a5c", minW: 6, maxW: 8, minD: 4, maxD: 5, height: [3.4, 3.8] },
  { id: "university", sign: "大学", style: "university", color: "#e6dcc8", roof: "#8b2e2e", minW: 10, maxW: 13, minD: 7, maxD: 9, height: [5, 6] },
  { id: "construction", sign: "工地", style: "construction", color: "#9ca3af", roof: "#facc15", minW: 5, maxW: 8, minD: 5, maxD: 7, height: [5, 8] },
  { id: "temple", sign: "庙", style: "temple", color: "#b91c1c", roof: "#f59e0b", minW: 4, maxW: 5, minD: 4, maxD: 5, height: [2.6, 3.2] },
];
