import type { World } from "./types";

/**
 * Devil May Cry-style combo rank: D C B A S SS SSS.
 * Kills fill the gauge; when it is full you go up a rank. The gauge drains all the
 * time (faster at high ranks and when you stop killing); an empty gauge or getting
 * hit drops you one rank.
 */
export const STYLE_RANKS = ["D", "C", "B", "A", "S", "SS", "SSS"] as const;
export const STYLE_WORDS: [string, string][] = [
  ["呆呆的", "Dozy"],
  ["可爱", "Cute"],
  ["坏猫猫", "Bad Kitty"],
  ["顶级掠食者", "Apex Predator"],
  ["野性爆发", "Savage"],
  ["Sigma Sigma", "Sigma Sigma"],
  ["超级 Sigma 至尊", "Super Sigma Supreme"],
];
const MAX = STYLE_RANKS.length - 1;
const IDLE_AFTER = 2.5;

export interface StyleState {
  /** -1 = no rank yet (meter hidden). */
  rank: number;
  /** 0..100 within the current rank. */
  gauge: number;
  idleT: number;
  best: number;
  /** Bumped on every rank change so the UI can animate it. */
  changes: number;
}

export const newStyle = (): StyleState => ({ rank: -1, gauge: 0, idleT: 0, best: -1, changes: 0 });

export function addStyle(world: World, points: number): void {
  const s = world.style;
  s.idleT = 0;
  // higher ranks need more kills
  s.gauge += points * (1 - Math.max(0, s.rank) * 0.11);
  while (s.gauge >= 100) {
    if (s.rank >= MAX) {
      s.gauge = 100;
      break;
    }
    s.rank++;
    s.gauge = s.rank === 0 ? s.gauge - 100 + 30 : 25;
    s.changes++;
    s.best = Math.max(s.best, s.rank);
  }
}

export function styleHit(world: World): void {
  const s = world.style;
  if (s.rank < 0) {
    s.gauge = 0;
    return;
  }
  s.rank--;
  s.gauge = s.rank < 0 ? 0 : 50;
  s.changes++;
}

export function updateStyle(world: World, dt: number): void {
  const s = world.style;
  if (s.rank < 0 && s.gauge <= 0) return;
  s.idleT += dt;
  const drain = (5 + Math.max(0, s.rank) * 3.5) * (s.idleT > IDLE_AFTER ? 3 : 1);
  s.gauge -= drain * dt;
  if (s.gauge < 0) {
    if (s.rank < 0) s.gauge = 0;
    else {
      s.rank--;
      s.gauge = s.rank < 0 ? 0 : 70;
      s.changes++;
    }
  }
}

/** XP bonus while ranked: +8% per rank (SSS = +56%). */
export const styleXpMult = (world: World): number => 1 + Math.max(0, world.style.rank + 1) * 0.08;
/** Coins for the best rank reached this run (SSS = 70). */
export const styleCoins = (best: number): number => (best < 0 ? 0 : (best + 1) * 10);
