/**
 * The little film of the Cat God (red power "catgod"): the world stands still,
 * the player looks up, the cat comes straight down, lands, and only when the
 * film is over does the game go on and the paws fall. simulation/red.ts runs
 * the clock, render/catGod.ts the camera and the cat, ui/GodFilm.tsx the bars and text.
 */

/** Cut to the sky, and the moment it hits the ground. */
export const GOD_SKY = 1;
export const GOD_LAND = 2.4;
/** Its line appears. */
export const GOD_LINE = 3;
export const GOD_TOTAL = 5;
/** The camera goes back to the player and the bars open. */
export const GOD_OUT = 0.5;
/** Key presses before this don't skip. */
export const GOD_SKIP_FROM = 0.9;

export type GodStep = "ground" | "sky" | "land" | "line" | "out";

export const godStep = (t: number): GodStep => (t < GOD_SKY ? "ground" : t < GOD_LAND ? "sky" : t < GOD_LINE ? "land" : t < GOD_TOTAL - GOD_OUT ? "line" : "out");

/** Height above the ground: it falls dead straight, and does not slow down. */
export const godHeight = (t: number): number => (t >= GOD_LAND ? 0 : ((GOD_LAND - t) / (GOD_LAND - GOD_SKY)) * 46);
