import { BOSS_ID } from "../content/enemies";
import { BOSSES, STAGE_BY_ID, type StageId } from "../content/stages";
import { TAU } from "../core/math";
import { tr } from "../../i18n/lang";
import { spawnElite, spawnPool, spawnPoint } from "./director";
import { spawnEnemy, toast } from "./entities";
import type { Loadout } from "./loadout";
import { isBlocked } from "./mapgen";
import { giveRed } from "./red";
import { maxHpOf, recomputeStats } from "./stats";
import type { Enemy, World } from "./types";
import { createWorld } from "./world";

/** Who you practise on. */
export type Foe = "dummy" | "crowd" | "elite" | "boss";
export interface TrainingOptions {
  foe: Foe;
  /** Which boss comes when `foe` is "boss". */
  boss: string;
  /** Where you practise: the small practice yard, or the map of a stage. */
  map: "yard" | StageId;
  invincible: boolean;
  /** Red powers come back after a few seconds instead of their full cooldown. */
  fastRed: boolean;
}
export interface TrainingState extends TrainingOptions {
  /** Damage per 0.25 s slice, newest last. */
  slices: number[];
  sliceT: number;
  dps: number;
  best: number;
  respawnT: number;
}

export const DEFAULT_TRAINING: TrainingOptions = { foe: "dummy", boss: BOSS_ID, map: "yard", invincible: true, fastRed: true };
export const DUMMY_TAG = "dummy";
const SLICE = 0.25;
const SLICES = 12; // a 3 s window
const FAST_RED = 3;
const CROWD = 28;
/** Red powers grow with the run level, so practise at a typical mid-run one. */
const LEVEL = 10;

/** The chosen map without events, waves or level rules. */
export function trainingWorld(seed: number, map: TrainingOptions["map"]): World {
  if (map === "yard" || !STAGE_BY_ID[map]?.build) return createWorld(seed, [], "proto");
  const w = createWorld(seed, [], "stage", { stage: map, level: 1 });
  w.stage = null;
  return w;
}

export function startTraining(world: World, loadout: Loadout, options: TrainingOptions): void {
  world.training = { ...options, slices: [], sliceT: 0, dps: 0, best: 0, respawnT: 0 };
  world.mapEvents = [];
  world.pending = null;
  world.queue = [];
  world.phase = "playing";
  world.player.level = LEVEL;
  applyLoadout(world, loadout);
  world.player.hp = maxHpOf(world.stats);
}

/** Swap gear mid-fight. Whatever stays equipped keeps its cooldown. */
export function applyLoadout(world: World, loadout: Loadout): void {
  world.weapons = loadout.weapons.map(({ id, level }) => {
    const old = world.weapons.find((w) => w.id === id);
    return { id, level, cooldownT: old?.cooldownT ?? 0.3, extraT: old?.extraT ?? 0 };
  });
  const kept = new Set(loadout.weapons.map((w) => w.id));
  world.shots = world.shots.filter((s) => s.kind !== "orbit" || kept.has(s.weaponId));
  world.items = [...loadout.items];
  if ((world.red?.id ?? null) !== loadout.red) {
    world.red = null;
    if (loadout.red) giveRed(world, loadout.red);
  }
  recomputeStats(world);
  world.player.hp = Math.min(world.player.hp, maxHpOf(world.stats));
  resetMeter(world);
}

export function setTrainingOptions(world: World, options: TrainingOptions): void {
  const t = world.training;
  if (!t) return;
  if (t.foe !== options.foe || (options.foe === "boss" && t.boss !== options.boss)) {
    world.enemies = [];
    world.enemyBullets = [];
    t.respawnT = 0;
    resetMeter(world);
  }
  Object.assign(t, options);
}

function resetMeter(world: World): void {
  if (world.training) Object.assign(world.training, { slices: [], sliceT: 0, dps: 0, best: 0 });
}

export function recordDamage(world: World, amount: number): void {
  const t = world.training;
  if (!t) return;
  if (t.slices.length === 0) t.slices.push(0);
  t.slices[t.slices.length - 1]! += amount;
}

/** Nobody loses in the training ground. */
export function trainingRevive(world: World): void {
  world.player.hp = maxHpOf(world.stats);
  world.player.invulnT = 1.5;
  toast(world, tr("倒下了！训练场帮你补满血", "Knocked out! The training ground patched you up"), "#7CFC00");
}

function updateMeter(world: World, dt: number): void {
  const t = world.training!;
  if (t.slices.length === 0) return;
  t.sliceT += dt;
  if (t.sliceT < SLICE) return;
  t.sliceT -= SLICE;
  t.dps = t.slices.reduce((a, b) => a + b, 0) / (SLICES * SLICE);
  t.best = Math.max(t.best, t.dps);
  t.slices.push(0);
  if (t.slices.length > SLICES) t.slices.shift();
}

function placeDummies(world: World): void {
  const p = world.player;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const r = i % 2 ? 5.5 : 3.2;
    const x = p.x + Math.cos(a) * r;
    const z = p.z + Math.sin(a) * r;
    if (isBlocked(world, x, z, 0.8)) continue;
    const e = spawnEnemy(world, "basic", x, z, { label: () => tr("站桩黄瓜", "Dummy Cucumber"), tag: DUMMY_TAG });
    e.hp = e.maxHp = 1e9;
    // dummies never aim, so the aim point holds the spot they stand on
    e.aimX = x;
    e.aimZ = z;
  }
}

function spawnBoss(world: World, minR: number, maxR: number): Enemy | null {
  const pt = spawnPoint(world, minR, maxR);
  const id = world.training!.boss;
  return pt && spawnEnemy(world, BOSSES.includes(id) ? id : BOSS_ID, pt.x, pt.z);
}

/** Clears the arena and brings in the chosen boss at once. */
export function summonBoss(world: World): Enemy | null {
  world.enemies = [];
  world.enemyBullets = [];
  // a red power that is still going would talk over the entrance
  if (world.red) Object.assign(world.red, { windup: 0, activeT: 0 });
  resetMeter(world);
  for (let i = 0; i < 5; i++) {
    const boss = spawnBoss(world, 7, 10);
    if (boss) return boss;
  }
  return null;
}

function spawnFoes(world: World, dt: number): void {
  const t = world.training!;
  const alive = world.enemies.filter((e) => !e.dead);
  t.respawnT = Math.max(0, t.respawnT - dt);
  switch (t.foe) {
    case "dummy": {
      const p = world.player;
      if (alive.some((e) => Math.hypot(e.x - p.x, e.z - p.z) < 14)) return;
      world.enemies = [];
      placeDummies(world);
      return;
    }
    case "crowd": {
      if (alive.length >= CROWD || t.respawnT > 0) return;
      t.respawnT = 0.12;
      const pt = spawnPoint(world, 9, 14);
      const id = world.rng.weighted(spawnPool(99).map((e) => ({ item: e.id, weight: e.weight })));
      if (pt) spawnEnemy(world, id, pt.x, pt.z);
      return;
    }
    default: {
      const present = alive.some((e) => (t.foe === "boss" ? e.boss : e.elite));
      if (present) t.respawnT = 1.5;
      else if (t.respawnT <= 0) {
        if (t.foe === "elite") spawnElite(world);
        else spawnBoss(world, 8, 11);
      }
    }
  }
}

export function updateTraining(world: World, dt: number): void {
  const t = world.training;
  if (!t) return;
  const r = world.red;
  if (t.fastRed && r && r.activeT <= 0) r.cd = Math.min(r.cd, FAST_RED);
  updateMeter(world, dt);
  spawnFoes(world, dt);
}
