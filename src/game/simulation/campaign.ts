import type { EventDef } from "../content/types";
import { CATCH_UP_LEVELS, NEXT_LEVEL_HEAL, type LevelNo, type StageRef } from "../content/stages";
import { healPercent } from "./heal";
import { skipStartChoice } from "./progression";
import { maxDashes, recomputeStats } from "./stats";
import type { World } from "./types";
import { createWorld } from "./world";

/** A new run on a campaign level. Starting past level 1 gives level-ups to catch up. */
export function startStage(seed: number, events: readonly EventDef[], ref: StageRef): World {
  const w = createWorld(seed, events, "stage", ref);
  const ups = (ref.level - 1) * CATCH_UP_LEVELS;
  w.player.level += ups;
  w.pendingLevelUps += ups;
  return w;
}

/** The level after this one, or null after the last. */
export const nextLevel = (ref: StageRef): StageRef | null => (ref.level < 3 ? { stage: ref.stage, level: (ref.level + 1) as LevelNo } : null);

/** Goes on to the next level with everything the player has collected. */
export function continueStage(prev: World, seed: number, events: readonly EventDef[]): World {
  const next = prev.stage && nextLevel(prev.stage);
  if (!next) throw new Error("There is no next level");
  const w = createWorld(seed, events, "stage", next);
  w.pastTime = prev.pastTime + prev.time;
  w.baseStats = { ...prev.baseStats };
  w.weapons = prev.weapons.map((x) => ({ ...x, cooldownT: 0.3, extraT: 0 }));
  w.items = [...prev.items];
  w.levelStats = { ...prev.levelStats };
  w.buffs = prev.buffs.map((b) => ({ ...b }));
  if (prev.red) w.red = { id: prev.red.id, cd: 0, activeT: 0, angle: 0, windup: 0 };
  w.kills = prev.kills;
  w.rewards = { coins: prev.rewards.coins, affection: { ...prev.rewards.affection } };
  w.quizSeen = [...prev.quizSeen];
  w.style = { ...prev.style, lastHit: -99, dashSeen: [] };
  w.player.level = prev.player.level;
  w.player.xp = prev.player.xp;
  w.player.invulnT = 2;
  recomputeStats(w);
  w.player.hp = Math.max(1, prev.player.hp);
  w.player.dashes = maxDashes(w.stats);
  healPercent(w, NEXT_LEVEL_HEAL);
  // choices the last boss kill still owed
  w.pendingLevelUps = prev.pendingLevelUps + (prev.pending?.kind === "levelup" ? 1 : 0);
  w.queue = [...(prev.pending ? [prev.pending] : []), ...prev.queue].filter((c) => c.kind === "chest" || c.kind === "swap");
  skipStartChoice(w);
  return w;
}
