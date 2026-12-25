/**
 * What a run is worth, and which runs can be true. The game and api/scores.ts
 * both use this file, so the server never has to believe a score it is told.
 * Its imports end in .js because Node runs the server's copy without a bundler.
 */
import { CAMPAIGN, levelTag, orderOf, parseStageRef } from "./content/stages.js";

export const BOARDS = ["kills", "level", "time", "score"] as const;
export type Board = (typeof BOARDS)[number];
export type Ranks = Record<Board, number | null>;

/** What the game reports about a run. */
export interface RunRecord {
  /** The level it got to, like "2-1". */
  level: string;
  /** Every level cleared, without selling out. */
  won: boolean;
  kills: number;
  /** Kills made in a fever: they count as kills but give no points. */
  feverKills: number;
  /** Seconds. */
  time: number;
  /** Best combo rank, -1 (none) to 6 (SSS). */
  style: number;
  /** Seconds each beaten boss took, in order. */
  bossTimes: number[];
}

export const POINTS = {
  kill: 5,
  /** The first level cleared gives this much, the second twice as much, and so on. */
  level: 1000,
  /** A boss beaten at once; every second it takes costs `bossSecond`. */
  boss: 3000,
  bossSecond: 25,
  /** For every combo rank, from D = 1 to SSS = 7. */
  style: 1000,
};

export function scoreOf(r: RunRecord): { kills: number; levels: number; boss: number; style: number; total: number } {
  const n = r.bossTimes.length;
  const kills = (r.kills - r.feverKills) * POINTS.kill;
  const levels = ((n * (n + 1)) / 2) * POINTS.level;
  const boss = r.bossTimes.reduce((a, t) => a + Math.max(0, Math.round(POINTS.boss - t * POINTS.bossSecond)), 0);
  const style = (r.style + 1) * POINTS.style;
  return { kills, levels, boss, style, total: kills + levels + boss + style };
}

/** How far a run got as one number that sorts: 2-1 is 210, clearing everything at 4-3 is 431. */
export function depthOf(r: RunRecord): number {
  const at = parseStageRef(r.level)!;
  return at.stage * 100 + at.level * 10 + (r.won ? 1 : 0);
}
export const readDepth = (d: number): { level: string; won: boolean } => ({ level: `${Math.floor(d / 100)}-${Math.floor(d / 10) % 10}`, won: d % 10 === 1 });

const LONGEST = 24 * 3600;
/** Nobody clears a level faster than this. */
const LEVEL_SECONDS = 25;
/** More kills than this per second do not happen, not even in a fever. */
const KILL_RATE = 40;

const between = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && v >= lo && v <= hi;
const whole = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && between(v, lo, hi);

/** The record if it could come from a real run, else null. */
export function checkRecord(v: unknown): RunRecord | null {
  if (typeof v !== "object" || v === null) return null;
  const { level, won, kills, feverKills, time, style, bossTimes } = v as Record<string, unknown>;
  const at = typeof level === "string" ? parseStageRef(level) : null;
  if (!at || typeof won !== "boolean" || !between(time, 0, LONGEST)) return null;
  if (!whole(kills, 0, 500 + time * KILL_RATE) || !whole(feverKills, 0, kills) || !whole(style, -1, 6)) return null;
  if (!Array.isArray(bossTimes) || !bossTimes.every((t) => between(t, 0, LONGEST))) return null;
  // the boss of the last level may be down while the player is still there
  const before = orderOf(at);
  if (won ? bossTimes.length !== CAMPAIGN.length || before !== CAMPAIGN.length - 1 : bossTimes.length < before || bossTimes.length > before + 1) return null;
  if (time < bossTimes.length * LEVEL_SECONDS) return null;
  return { level: levelTag(at), won, kills, feverKills, time, style, bossTimes: bossTimes as number[] };
}
