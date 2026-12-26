import { snackBeforeBoss } from "./talents";
import { buildingName } from "../../i18n/mapText";
import { BOSS_ID, ENEMIES, ENEMY_BY_ID } from "../content/enemies";
import { BOSS_KITS, ELITE_AT, FEVER, LEVEL_MAX_SECONDS, bossKills, levelDef, nextLevel, orderOf, type StageRef } from "../content/stages";
import { TAU, pointInRect } from "../core/math";
import { walkableSpot } from "./flow";
import { nextId, spawnEnemy, threatTime, toast } from "./entities";
import { isBlocked } from "./mapgen";
import { giveReward, openChoice } from "./progression";
import { surfaceBelow } from "./movement";
import { updateTraining } from "./training";
import { updateTutorial } from "./tutorial";
import type { EnemyDef } from "../content/types";
import type { Enemy, Mission, World } from "./types";
import { tr } from "../../i18n/lang";
import { QUIZ, drawQuiz, withQuiz } from "../content/quiz";
import { enemyName } from "../../i18n/content";
import { getTheme } from "../content/theme";

export const BOSS_TIME = 8 * 60;
const MAX_ALIVE_BASE = 90;
/** While the boss of a level is there, only this share of the usual mobs comes, so weapons get to the boss. */
const BOSS_CROWD = 0.6;

export function spawnPoint(world: World, minR: number, maxR: number): { x: number; z: number } | null {
  const p = world.player;
  for (let i = 0; i < 10; i++) {
    const a = world.rng.range(0, TAU);
    const r = world.rng.range(minR, maxR);
    const x = p.x + Math.cos(a) * r;
    const z = p.z + Math.sin(a) * r;
    if (!isBlocked(world, x, z, 0.8)) return { x, z };
  }
  return null;
}

/** Mobs of this stage that show up by now. */
export function spawnPool(minute: number): EnemyDef[] {
  return ENEMIES.filter((e) => e.weight > 0 && e.fromMinute <= minute && (!e.catOnly || getTheme() === "cat"));
}

/** Mobs of this campaign level that show up by now. */
const levelMobs = (world: World, stage: StageRef) => levelDef(stage).mobs.filter((m) => m.from <= world.time).map((m) => ({ item: m.id, weight: m.weight }));

/** Mobs that can reach someone camping on a roof. */
function flyerIds(world: World): string[] {
  if (world.stage) {
    const own = levelDef(world.stage).mobs.map((m) => m.id).filter((id) => ENEMY_BY_ID[id]?.hover);
    return own.length ? own : ["rocketcat", "helicat"];
  }
  return spawnPool(99).filter((e) => e.hover).map((e) => e.id);
}

function pickEnemyType(world: World): string {
  if (world.stage) return world.rng.weighted(levelMobs(world, world.stage));
  const minute = world.time / 60;
  const pool = spawnPool(minute).map((e) => ({
    item: e.id,
    // Older enemy types fade a little so the mix changes over time.
    weight: e.weight * (e.id === "basic" ? Math.max(0.35, 1 - minute * 0.08) : 1),
  }));
  return world.rng.weighted(pool);
}

export function spawnElite(world: World, defId?: string, label?: () => string, tag?: string): Enemy | null {
  const pt = spawnPoint(world, 12, 15);
  if (!pt) return null;
  const minute = world.time / 60;
  const id =
    defId ??
    (world.stage ? world.rng.pick(levelDef(world.stage).elites) : undefined) ??
    world.rng.pick(spawnPool(Math.max(1, minute)).map((e) => e.id));
  const opts: { elite: boolean; label?: () => string; tag?: string } = { elite: true };
  if (label) opts.label = label;
  if (tag) opts.tag = tag;
  return spawnEnemy(world, id, pt.x, pt.z, opts);
}

export function spawnSwarm(world: World, defId: string, count: number): void {
  const p = world.player;
  const offset = world.rng.range(0, TAU);
  for (let i = 0; i < count; i++) {
    const a = offset + (i / count) * TAU;
    const r = 15 + world.rng.range(-1, 1);
    const x = p.x + Math.cos(a) * r;
    const z = p.z + Math.sin(a) * r;
    if (!isBlocked(world, x, z, 0.5)) spawnEnemy(world, defId, x, z);
  }
}

/** Visual test area: keep exactly two different enemies around. */
function updateProtoDirector(world: World, dt: number): void {
  world.spawnAcc += dt;
  const types = ["basic", "aunty"];
  for (const id of types) {
    if (world.enemies.some((e) => e.def.id === id && !e.dead)) continue;
    if (world.spawnAcc < 2.5) continue;
    const pt = spawnPoint(world, 8, 10);
    if (pt) spawnEnemy(world, id, pt.x, pt.z);
  }
  if (world.enemies.length >= types.length) world.spawnAcc = 0;
  checkMapEvents(world);
}

/** How close the boss of this level is, 0..1: by kills, or by the clock for slow hunters. */
export function bossProgress(world: World): number {
  if (!world.stage) return Math.min(1, world.time / BOSS_TIME);
  const kills = (world.kills - world.pastKills) / bossKills(world.stage);
  return Math.min(1, Math.max(kills, world.time >= LEVEL_MAX_SECONDS ? 1 : 0));
}

/** Sends the next elite when it is due. */
function updateElites(world: World, dt: number): void {
  let id: string | undefined;
  if (world.stage) {
    const at = ELITE_AT[world.elitesSent];
    if (at === undefined || bossProgress(world) < at) return;
    const { elites } = levelDef(world.stage);
    id = elites[world.elitesSent++ % elites.length];
  } else {
    world.nextEliteT -= dt;
    if (world.nextEliteT > 0) return;
    world.nextEliteT = world.rng.range(70, 110);
  }
  const e = spawnElite(world, id);
  if (e) toast(world, tr(`精英怪「${e.label()}」出现了！`, `Elite ${e.label()} showed up!`), "#ffd700");
}

const PORTAL_RADIUS = 1.1;
/** The portal takes this long to open, so nobody falls into it by accident. */
export const PORTAL_OPENS = 1.2;

/** The way on: the player walks in when ready. */
function openPortal(world: World, near: { x: number; z: number }): void {
  const spot = walkableSpot(world, 5, 9) ?? near;
  world.portal = { ...spot, at: world.time };
  toast(world, tr("传送门开了！准备好就走进去", "The portal is open! Walk in when you're ready"), "#7fd1ff");
}

function updatePortal(world: World): void {
  const gate = world.portal;
  if (!gate || world.pending) return;
  const p = world.player;
  const inside = world.time - gate.at > PORTAL_OPENS && Math.hypot(p.x - gate.x, p.z - gate.z) < PORTAL_RADIUS;
  if (!inside) return;
  // nobody leaves without the boss's red power
  const red = world.pickups.find((k) => k.kind === "red" && !k.dead);
  if (red) {
    red.x = p.x;
    red.z = p.z;
    return;
  }
  world.phase = "cleared";
}

/** Makes a mob as strong as the fever is by now. */
function heat(world: World, e: Enemy): void {
  const steps = Math.floor((world.time - (world.feverAt ?? world.time)) / FEVER.every);
  const more = 1 + steps * FEVER.more;
  // one that has been through a fever before keeps the HP it got then
  if (!e.fever) {
    e.hp *= FEVER.hp * more;
    e.maxHp *= FEVER.hp * more;
  }
  e.fever = FEVER.damage * more;
  e.damage *= e.fever;
}

/** A mob the fever sent: it gives no XP. */
function heatNew(world: World, e: Enemy): void {
  heat(world, e);
  e.xp = 0;
}

function updateFever(world: World): void {
  if (world.fever || world.feverAt === null || world.time < world.feverAt) return;
  // its cue needs something to look at: the boss, or the portal it left
  if (!world.portal) {
    const boss = world.enemies.find((e) => e.id === world.bossId);
    if (!boss || boss.ai?.hidden) return;
  }
  world.fever = true;
  for (const e of world.enemies) if (!e.boss) heat(world, e);
}

/** The boss is down: a short rest, then the fever is on until the player leaves. */
function restFever(world: World): void {
  world.fever = false;
  world.feverAt = Math.max(LEVEL_MAX_SECONDS, world.time + FEVER.rest);
  for (const e of world.enemies) {
    if (!e.fever) continue;
    e.damage /= e.fever;
    e.fever = 1;
  }
}

export function updateDirector(world: World, dt: number): void {
  if (world.training) {
    updateTraining(world, dt);
    return;
  }
  if (world.tutorial) {
    updateTutorial(world, dt);
    return;
  }
  if (world.mode === "proto") {
    updateProtoDirector(world, dt);
    return;
  }
  const t = world.time;
  const pace = t + world.headStart / 2;
  const alive = world.enemies.length;
  updateFever(world);
  const maxAlive = Math.min(340, MAX_ALIVE_BASE + pace * 0.55 + (world.fever ? FEVER.alive : 0));

  // Regular trickle
  if (world.stage || !world.bossSpawned || t < BOSS_TIME + 60) {
    const fighting = world.stage && world.bossSpawned && !world.portal;
    const rate = Math.min(9, 0.8 + pace / 38) * (world.fever ? FEVER.crowd : fighting ? BOSS_CROWD : 1);
    world.spawnAcc += rate * dt;
    while (world.spawnAcc >= 1) {
      world.spawnAcc -= 1;
      if (alive >= maxAlive) continue;
      const pt = spawnPoint(world, 16, 20);
      if (!pt) continue;
      const e = spawnEnemy(world, pickEnemyType(world), pt.x, pt.z);
      if (world.fever) heatNew(world, e);
    }
  }

  // Nobody on the ground can reach a rooftop, so camping there calls in the air force
  const perch = world.player.perchT;
  if (perch > 4 && Math.floor(perch / 2.2) > Math.floor((perch - dt) / 2.2) && alive < maxAlive) {
    const flyers = flyerIds(world);
    const pt = flyers.length ? spawnPoint(world, 13, 16) : null;
    const e = pt && spawnEnemy(world, world.rng.pick(flyers), pt.x, pt.z);
    if (e && world.fever) heatNew(world, e);
  }

  // Minute-mark swarms
  const prev = t - dt;
  if (Math.floor(t / 60) > Math.floor(prev / 60) && !world.bossSpawned) {
    const minute = Math.floor(t / 60);
    const kind = world.stage ? levelDef(world.stage).swarm : minute % 2 === 1 ? "mosquito" : "basic";
    spawnSwarm(world, kind, 12 + (minute + (world.stage ? orderOf(world.stage) : 0)) * 3);
    const redDots = kind === "mosquito";
    toast(
      world,
      world.stage && !redDots
        ? tr(`一大群「${enemyName(ENEMY_BY_ID[kind]!)}」包围了你！`, `${enemyName(ENEMY_BY_ID[kind]!)} party! You're surrounded!`)
        : redDots
          ? getTheme() === "cat"
            ? tr("{reddot} 一大群红点来了！", "{reddot} A swarm of red dots!")
            : tr("{rat} Tikus 大军来袭！", "{rat} Tikus swarm incoming!")
          : tr("敌人包围了你！", "You are surrounded!"),
      "#ff6b6b",
    );
  }

  updateElites(world, dt);
  updatePortal(world);

  // Boss. It waits for a red power to finish: two cinematics at once would be a mess
  if (!world.bossSpawned && bossProgress(world) >= 1 && (world.red?.activeT ?? 0) <= 0) {
    world.bossSpawned = true;
    const bossId = world.stage ? levelDef(world.stage).boss : BOSS_ID;
    const arrive = BOSS_KITS[bossId]?.arrive;
    const pt = (world.stage && walkableSpot(world, 11, 16)) || spawnPoint(world, 11, 13) || { x: world.player.x + 12, z: world.player.z };
    const boss = spawnEnemy(world, bossId, pt.x, pt.z);
    world.bossId = boss.id;
    snackBeforeBoss(world);
    world.bossAt = world.time;
    if (world.stage && !world.tutorial) world.feverAt = Math.max(LEVEL_MAX_SECONDS, world.time + FEVER.grace);
    toast(
      world,
      getTheme() === "cat" && arrive
        ? tr(arrive.zh, arrive.en)
        : tr("{warn} 大老板来了：“这个周末加个班吧？”", "{warn} The Big Boss arrives: “Can you work this weekend?”"),
      "#ffd700",
    );
    world.mission = null;
  }

  updateMission(world, dt);
  checkMapEvents(world);
}

// ---------------------------------------------------------------- missions

function startMission(world: World): void {
  const kinds: Mission["kind"][] = ["killQuota", "glowZone", "elite"];
  const kind = world.rng.pick(kinds);
  const base: Mission = {
    kind,
    title: () => "",
    timeLeft: 30,
    progress: 0,
    goal: 1,
    zoneX: 0,
    zoneZ: 0,
    zoneRadius: 0,
    buildingId: -1,
    eliteId: -1,
  };
  if (kind === "killQuota") {
    base.goal = 30 + Math.floor(threatTime(world) / 8);
    const limit = 30; // timeLeft counts down; the title names the full limit
    base.timeLeft = limit;
    base.title = () => tr(`限时 ${limit} 秒内击败 ${base.goal} 个敌人`, `Defeat ${base.goal} enemies in ${limit}s`);
  } else if (kind === "glowZone") {
    const p = world.player;
    const near = world.buildings
      .map((b) => ({ b, d: Math.hypot(b.rect.x - p.x, b.rect.z - p.z) }))
      .filter((x) => x.d > 6 && x.d < 28)
      .sort((a, b) => a.d - b.d);
    const pick = near.length ? world.rng.pick(near.slice(0, 4)).b : null;
    if (!pick) return;
    base.buildingId = pick.id;
    base.zoneX = pick.rect.x;
    base.zoneZ = pick.rect.z;
    base.zoneRadius = 2.5;
    base.goal = 8;
    base.timeLeft = 35;
    base.title = () => tr(`在亮起路灯的「${buildingName(pick.themeId)}」旁边待满 ${base.goal} 秒`, `Stand in the lamplight at the ${buildingName(pick.themeId)} for ${base.goal}s`);
  } else {
    const e = spawnElite(world, undefined, undefined, "wanted");
    if (!e) return;
    e.label = () => tr(`通缉·${enemyName(e.def)}`, `Wanted: ${enemyName(e.def)}`);
    base.eliteId = e.id;
    base.timeLeft = 40;
    base.title = () => tr(`限时击败「${e.label()}」`, `Defeat ${e.label()} in time`);
  }
  world.mission = base;
  toast(world, tr(`任务：${base.title()}`, `Mission: ${base.title()}`), "#7fd1ff");
}

function finishMission(world: World, success: boolean): void {
  const m = world.mission;
  world.mission = null;
  world.nextMissionT = world.rng.range(35, 55);
  if (!m) return;
  if (success) {
    toast(world, tr("任务完成！", "Mission complete!"), "#7CFC00");
    giveReward(world, tr("任务奖励", "Mission reward"));
  } else {
    toast(world, tr("任务失败……", "Mission failed..."), "#ff6b6b");
  }
}

function updateMission(world: World, dt: number): void {
  if (world.bossSpawned) return;
  const m = world.mission;
  if (!m) {
    world.nextMissionT -= dt;
    if (world.nextMissionT <= 0) {
      startMission(world);
      if (!world.mission) world.nextMissionT = 5;
    }
    return;
  }
  m.timeLeft -= dt;
  if (m.kind === "glowZone") {
    const b = world.buildings.find((x) => x.id === m.buildingId);
    if (b && pointInRect(world.player.x, world.player.z, b.rect, m.zoneRadius)) m.progress += dt;
  }
  if (m.progress >= m.goal) finishMission(world, true);
  else if (m.timeLeft <= 0) finishMission(world, false);
}

export function onEnemyKilled(world: World, e: Enemy): void {
  const m = world.mission;
  if (m) {
    if (m.kind === "killQuota") m.progress++;
    if (m.kind === "elite" && e.id === m.eliteId) m.progress = m.goal;
  }
  if (e.boss && !world.training && !world.tutorial) {
    if (world.stage) restFever(world);
    world.bossTimes.push(world.time - world.bossAt);
    world.levelTimes.push(world.time);
    const next = world.stage && nextLevel(world.stage);
    if (world.stage && next) {
      // the boss of a big stage leaves a red power
      if (next.stage !== world.stage.stage) world.pickups.push({ id: nextId(world), kind: "red", x: e.x, y: surfaceBelow(world, e), z: e.z, dead: false });
      openPortal(world, e);
    }
    else world.phase = "victory";
  }
}

// ---------------------------------------------------------------- map events

export function checkMapEvents(world: World): void {
  if (world.pending) return;
  const p = world.player;
  for (const ev of world.mapEvents) {
    if (ev.used) continue;
    if (Math.hypot(ev.x - p.x, ev.z - p.z) < ev.radius + p.radius) {
      ev.used = true;
      if (ev.def.quiz) {
        const { item, seen } = drawQuiz(QUIZ, world.quizSeen, (xs) => world.rng.pick(xs));
        world.quizSeen = seen;
        ev.def = withQuiz(ev.def, item, world.rng.pick([0, 1, 2]));
      }
      openChoice(world, {
        kind: "event",
        eventId: ev.id,
        title: ev.def.name,
        text: ev.def.question,
        options: ev.def.options.map((o) => o.label),
      });
      return;
    }
  }
}
