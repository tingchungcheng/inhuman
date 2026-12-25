/**
 * The entrance of a boss: the world freezes, the camera rushes over, the boss
 * lands, poses while its name slams in, and the camera goes back. GameHost runs
 * the clock, GameRenderer the camera and the pose, ui/BossIntro the lines and text.
 */

/** Seconds from the start until the boss hits the ground. */
export const SHOT_LAND = 0.6;
/** The way back to the player takes this long. */
export const SHOT_OUT = 0.55;
export const SHOT_TOTAL = 4.6;
/** Key presses before this don't skip: they were meant for the fight. */
export const SHOT_SKIP_FROM = 0.9;
/** The player can't be hurt for this long after the fight goes on. */
export const SHOT_GRACE = 1;

export interface BossShot {
  /** Enemy id in the world; null = the portal, for a fever after the boss. */
  id: number | null;
  /** Seconds since the start. */
  t: number;
  shake: boolean;
  /** The start of a fever: the boss (or its portal) is already there, so nothing falls in, and the crowd stays in the picture. */
  fever: boolean;
}

/** Where on the screen the boss stands (0..1): beside the text, or above it on an upright phone. */
export function shotFocus(width: number, height: number): { x: number; y: number; upright: boolean } {
  const upright = width / height < 0.95;
  return upright ? { x: 0.5, y: 0.37, upright } : { x: 0.3, y: 0.52, upright };
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => v * v * (3 - 2 * v);

/** 0 = the view of the player, 1 = the close-up. */
export function shotCloseness(t: number): number {
  const into = 1 - (1 - clamp(t / (SHOT_LAND * 0.8))) ** 3;
  return into * (1 - smooth(clamp((t - (SHOT_TOTAL - SHOT_OUT)) / SHOT_OUT)));
}

/** Height of the falling boss above the ground, in world units. */
export function shotDrop(t: number): number {
  const p = clamp((t - SHOT_LAND * 0.5) / (SHOT_LAND * 0.5));
  return 14 * (1 - p * p);
}
