import { CHEST_ITEMS } from "../content/items";
import type { EventDef } from "../content/types";
import { LEVEL_MAX_SECONDS, NEXT_LEVEL_HEAL, levelTag, nextLevel, orderOf, parseStageRef, type StageRef } from "../content/stages";
import { healPercent } from "./heal";
import { bagSize } from "./limits";
import { resolveChoice, skipStartChoice } from "./progression";
import { maxDashes, maxHpOf, recomputeStats } from "./stats";
import { newStyle } from "./style";
import { rankOf, readyTalents } from "./talents";
import { TALENT } from "../content/talents";
import type { RunRecord } from "../score";
import type { PendingChoice, World } from "./types";
import { createWorld } from "./world";

/** What a run has usually picked up per level, for a test start further on. */
const TYPICAL = { levels: 9, items: 4 };

/** A new run. Real ones start at 1-1; a test start further on gets a random build to match. */
export function startStage(seed: number, events: readonly EventDef[], ref: StageRef): World {
  const w = createWorld(seed, events, "stage", ref);
  const done = orderOf(ref);
  if (done === 0) return w;
  w.player.level += done * TYPICAL.levels;
  w.pendingLevelUps += done * TYPICAL.levels;
  while (w.pending) resolveChoice(w, w.pending.kind === "levelup" ? w.rng.int(0, w.pending.options.length - 1) : -1);
  while (w.items.length < Math.min(bagSize(w), done * TYPICAL.items)) w.items.push(w.rng.pick(CHEST_ITEMS));
  recomputeStats(w);
  w.player.hp = maxHpOf(w.stats);
  return w;
}

/** Everything a player takes through a portal. Plain data: this is also what a save holds. */
export interface Carry {
  /** The level it leads to, like "2-1", and the seed of its map. */
  to: string;
  seed: number;
  pastTime: number;
  kills: number;
  /** Missing in saves from before there was a fever. */
  unpaidKills?: number;
  /** Missing in saves from before there was a leaderboard. */
  bossTimes?: number[];
  levelTimes?: (number | null)[];
  baseStats: World["baseStats"];
  levelStats: World["levelStats"];
  weapons: { id: string; level: number }[];
  items: string[];
  red: string | null;
  /** Missing in saves from before there were talents. */
  talents?: World["talents"];
  lifeUsed?: boolean;
  buffs: World["buffs"];
  rewards: World["rewards"];
  quizSeen: string[];
  style: { rank: number; gauge: number; best: number };
  level: number;
  xp: number;
  hp: number;
  /** Choices the player had not made yet. */
  pendingLevelUps: number;
  queue: PendingChoice[];
}

export function packUp(w: World, seed: number): Carry {
  const next = w.stage && nextLevel(w.stage);
  if (!next) throw new Error("There is no next level");
  const p = w.player;
  return {
    to: levelTag(next),
    seed,
    pastTime: w.pastTime + w.time,
    kills: w.kills,
    unpaidKills: w.unpaidKills,
    bossTimes: [...w.bossTimes],
    levelTimes: [...w.levelTimes],
    baseStats: { ...w.baseStats },
    levelStats: { ...w.levelStats },
    weapons: w.weapons.map(({ id, level }) => ({ id, level })),
    items: [...w.items],
    red: w.red?.id ?? null,
    talents: { ...w.talents },
    lifeUsed: w.lifeUsed,
    buffs: w.buffs.map((b) => ({ ...b })),
    rewards: { coins: w.rewards.coins, affection: { ...w.rewards.affection } },
    quizSeen: [...w.quizSeen],
    style: { rank: w.style.rank, gauge: w.style.gauge, best: w.style.best },
    level: p.level,
    xp: p.xp,
    hp: p.hp,
    pendingLevelUps: w.pendingLevelUps + (w.pending?.kind === "levelup" ? 1 : 0),
    queue: [...(w.pending ? [w.pending] : []), ...w.queue].filter((c) => c.kind === "chest" || c.kind === "swap" || c.kind === "red"),
  };
}

/** What the leaderboard gets to know about a run. */
export function recordOf(w: World): RunRecord | null {
  if (!w.stage || w.training || w.tutorial) return null;
  const at = (w.phase === "cleared" && nextLevel(w.stage)) || w.stage;
  return {
    level: levelTag(at),
    won: w.phase === "victory" && !w.soldOut,
    kills: w.kills,
    feverKills: w.unpaidKills,
    time: w.pastTime + w.time,
    style: w.style.best,
    bossTimes: [...w.bossTimes],
    levelTimes: [...w.levelTimes],
  };
}

/** The level behind the portal, with everything that was carried through it. */
export function unpack(c: Carry, events: readonly EventDef[]): World {
  const ref = parseStageRef(c.to);
  if (!ref) throw new Error(`Unknown level ${c.to}`);
  const w = createWorld(c.seed, events, "stage", ref);
  w.pastTime = c.pastTime;
  w.kills = w.pastKills = c.kills;
  w.unpaidKills = c.unpaidKills ?? 0;
  w.levelTimes = c.levelTimes ? [...c.levelTimes] : Array<null>(orderOf(ref)).fill(null);
  w.bossTimes = c.bossTimes ? [...c.bossTimes] : Array<number>(orderOf(ref)).fill(LEVEL_MAX_SECONDS);
  w.baseStats = { ...w.baseStats, ...c.baseStats };
  w.talents = { ...c.talents };
  w.lifeUsed = c.lifeUsed ?? false;
  readyTalents(w);
  w.levelStats = { ...c.levelStats };
  w.weapons = c.weapons.map((x) => ({ ...x, cooldownT: 0.3, extraT: 0 }));
  w.items = [...c.items];
  if (c.red) w.red = { id: c.red, cd: 0, activeT: 0, angle: 0, windup: 0 };
  w.buffs = c.buffs.map((b) => ({ ...b }));
  w.rewards = { coins: c.rewards.coins, affection: { ...c.rewards.affection } };
  w.quizSeen = [...c.quizSeen];
  w.style = { ...newStyle(), ...c.style };
  w.player.level = c.level;
  w.player.xp = c.xp;
  w.player.invulnT = 2;
  recomputeStats(w);
  w.player.hp = Math.max(1, c.hp);
  w.player.dashes = maxDashes(w.stats);
  healPercent(w, NEXT_LEVEL_HEAL + TALENT.rest * rankOf(w, "rest"));
  w.pendingLevelUps = c.pendingLevelUps;
  w.queue = [...c.queue];
  skipStartChoice(w);
  return w;
}
