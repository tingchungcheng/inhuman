import { buildingName } from "../../i18n/mapText";
import { BOSS_ID, ENEMIES } from "../content/enemies";
import { TAU, pointInRect } from "../core/math";
import { spawnEnemy, toast } from "./entities";
import { isBlocked } from "./mapgen";
import { openChoice, openChest } from "./progression";
import { updateTraining } from "./training";
import type { EnemyDef } from "../content/types";
import type { Enemy, Mission, World } from "./types";
import { getLang, tr } from "../../i18n/lang";
import { RIDDLES, drawRiddle, withRiddle } from "../content/riddles";
import { enemyName } from "../../i18n/content";
import { getTheme } from "../content/theme";

export const BOSS_TIME = 8 * 60;
const MAX_ALIVE_BASE = 90;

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

function pickEnemyType(world: World): string {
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

export function updateDirector(world: World, dt: number): void {
  if (world.training) {
    updateTraining(world, dt);
    return;
  }
  if (world.mode === "proto") {
    updateProtoDirector(world, dt);
    return;
  }
  const t = world.time;
  const alive = world.enemies.length;
  const maxAlive = Math.min(340, MAX_ALIVE_BASE + t * 0.55);

  // Regular trickle
  if (!world.bossSpawned || t < BOSS_TIME + 60) {
    const rate = Math.min(9, 0.8 + t / 38);
    world.spawnAcc += rate * dt;
    while (world.spawnAcc >= 1) {
      world.spawnAcc -= 1;
      if (alive >= maxAlive) continue;
      const pt = spawnPoint(world, 16, 20);
      if (pt) spawnEnemy(world, pickEnemyType(world), pt.x, pt.z);
    }
  }

  // Nobody on the ground can reach a rooftop, so camping there calls in the air force
  const perch = world.player.perchT;
  if (perch > 4 && Math.floor(perch / 2.2) > Math.floor((perch - dt) / 2.2) && alive < maxAlive) {
    const flyers = spawnPool(99).filter((e) => e.hover);
    const pt = flyers.length ? spawnPoint(world, 13, 16) : null;
    if (pt) spawnEnemy(world, world.rng.pick(flyers).id, pt.x, pt.z);
  }

  // Minute-mark swarms
  const prev = t - dt;
  if (Math.floor(t / 60) > Math.floor(prev / 60) && t < BOSS_TIME) {
    const minute = Math.floor(t / 60);
    const kind = minute % 2 === 1 ? "mosquito" : "basic";
    spawnSwarm(world, kind, 12 + minute * 3);
    toast(world, kind === "mosquito" ? (getTheme() === "cat" ? tr("🔴 一大群红点来了！", "🔴 A swarm of red dots!") : tr("🐀 Tikus 大军来袭！", "🐀 Tikus swarm incoming!")) : tr("敌人包围了你！", "You are surrounded!"), "#ff6b6b");
  }

  // Random elites
  world.nextEliteT -= dt;
  if (world.nextEliteT <= 0) {
    world.nextEliteT = world.rng.range(70, 110);
    const e = spawnElite(world);
    if (e) toast(world, tr(`精英怪「${e.label()}」出现了！`, `Elite ${e.label()} appeared!`), "#ffd700");
  }

  // Boss
  if (!world.bossSpawned && t >= BOSS_TIME) {
    world.bossSpawned = true;
    const pt = spawnPoint(world, 11, 13) ?? { x: world.player.x + 12, z: world.player.z };
    const boss = spawnEnemy(world, BOSS_ID, pt.x, pt.z);
    world.bossId = boss.id;
    toast(
      world,
      getTheme() === "cat"
        ? tr("⚠ 动物医院院长来了：“该打针了哦～”", "⚠ The Chief Vet arrives: “Time for your shots~”")
        : tr("⚠ 大老板来了：“这个周末加个班吧？”", "⚠ The Big Boss arrives: “Can you work this weekend?”"),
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
    base.goal = 30 + Math.floor(world.time / 8);
    base.timeLeft = 30;
    base.title = () => tr(`限时 ${base.timeLeft} 秒内击败 ${base.goal} 个敌人`, `Defeat ${base.goal} enemies in ${base.timeLeft}s`);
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
    base.title = () => tr(`在亮起路灯的「${buildingName(pick.themeId)}」旁边待满 ${base.goal} 秒`, `Stay inside the lamps around ${buildingName(pick.themeId)} for ${base.goal}s`);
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
    toast(world, tr("任务完成！获得宝箱", "Mission complete! Chest earned"), "#7CFC00");
    openChest(world, tr("任务奖励", "Mission reward"));
  } else {
    toast(world, tr("任务失败……", "Mission failed…"), "#ff6b6b");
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
  if (e.boss && !world.training) {
    world.phase = "victory";
  }
}

// ---------------------------------------------------------------- map events

function checkMapEvents(world: World): void {
  if (world.pending) return;
  const p = world.player;
  for (const ev of world.mapEvents) {
    if (ev.used) continue;
    if (Math.hypot(ev.x - p.x, ev.z - p.z) < ev.radius + p.radius) {
      ev.used = true;
      if (ev.def.riddle) {
        const lang = getLang();
        const { riddle, seen } = drawRiddle(RIDDLES[lang], world.riddlesSeen, (xs) => world.rng.pick(xs));
        world.riddlesSeen = seen;
        ev.def = withRiddle(ev.def, riddle, lang, world.rng.pick([0, 1, 2]));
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
