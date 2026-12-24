import type { World } from "./types";

/**
 * Devil May Cry-style combo rank: D C B A S SS SSS.
 * Kills fill the gauge; when it is full you go up a rank. The gauge drains all the
 * time (faster at high ranks and when you stop killing); an empty gauge drops you
 * one rank. Getting hit only knocks 40 off the gauge (hits within 1.5 s count once),
 * and dashing past enemies or bullets earns points.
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
  /** Game time of the last hit that cost gauge. */
  lastHit: number;
  /** Enemy / bullet ids already counted for the current dash. */
  dashSeen: number[];
}

export const newStyle = (): StyleState => ({ rank: -1, gauge: 0, idleT: 0, best: -1, changes: 0, lastHit: -99, dashSeen: [] });

const HIT_COST = 40;
const HIT_GRACE = 1.5;
const DODGE_POINTS = 6;
const DODGE_RANGE = 1.4;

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
  if (world.time - s.lastHit < HIT_GRACE) return;
  s.lastHit = world.time;
  s.gauge -= HIT_COST;
  if (s.gauge >= 0) return;
  if (s.rank < 0) {
    s.gauge = 0;
    return;
  }
  s.rank--;
  s.gauge = s.rank < 0 ? 0 : 60;
  s.changes++;
}

/** Called when a dash starts. */
export function styleDashStart(world: World): void {
  world.style.dashSeen = [];
}

/** Dashing close past enemies or enemy bullets is stylish. */
function dodges(world: World): void {
  const p = world.player;
  if (p.dashT <= 0) return;
  const s = world.style;
  for (const e of world.enemies) {
    if (e.dead || s.dashSeen.includes(e.id)) continue;
    if (Math.hypot(e.x - p.x, e.z - p.z) <= DODGE_RANGE + e.radius) {
      s.dashSeen.push(e.id);
      addStyle(world, DODGE_POINTS);
    }
  }
  for (const b of world.enemyBullets) {
    if (b.dead || s.dashSeen.includes(-b.id)) continue;
    if (Math.hypot(b.x - p.x, b.z - p.z) <= DODGE_RANGE) {
      s.dashSeen.push(-b.id);
      addStyle(world, DODGE_POINTS + 2);
    }
  }
}

export function updateStyle(world: World, dt: number): void {
  dodges(world);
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
