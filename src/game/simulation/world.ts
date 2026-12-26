import { Random } from "../core/Random";
import type { EventDef } from "../content/types";
import { HEAD_START, orderOf, type StageRef } from "../content/stages";
import { newGear, updateGear, weaponHaste } from "./gear";
import { BASE_STATS, PLAYER_RADIUS, maxHpOf, recomputeStats } from "./stats";
import { SpatialGrid } from "./grid";
import { MAP_HALF, generateMap } from "./mapgen";
import { createFlow, updateFlow } from "./flow";
import { placePlayer, updatePlayer } from "./player";
import { layoutProps } from "./props";
import { SolidMap } from "./solids";
import { updateDirector } from "./director";
import { updateEnemies, updateEnemyBullets } from "./enemies";
import { frenzy, redFreeze, releaseRed, timeStopped, updateRed } from "./red";
import { openDueScene, stepScene } from "./bossScenes";
import { updateHazards } from "./hazards";
import { newStyle, updateStyle } from "./style";
import { updateShots, updateWeapons, updateZones } from "./weapons";
import { makeStartChoice, openChoice, updateBuffs, updatePickups } from "./progression";
import type { InputState, World } from "./types";

export const FIXED_DT = 1 / 60;

export function createWorld(seed: number, events: readonly EventDef[], mode: World["mode"] = "city", stage: StageRef | null = null): World {
  const rng = new Random(seed);
  const world: World = {
    seed,
    mode: stage ? "stage" : mode,
    stage,
    headStart: stage ? orderOf(stage) * HEAD_START : 0,
    pastTime: 0,
    rng,
    tick: 0,
    time: 0,
    phase: "playing",
    bounds: { minX: -MAP_HALF, maxX: MAP_HALF, minZ: -MAP_HALF, maxZ: MAP_HALF },
    player: {
      attackT: 9,
      x: 0,
      z: 0,
      px: 0,
      pz: 0,
      y: 0,
      py: 0,
      vy: 0,
      grounded: true,
      floorY: 0,
      airJumps: 0,
      jumps: 0,
      coyoteT: 0,
      jumpBufT: 0,
      peakY: 0,
      safeX: 0,
      safeZ: 0,
      perchT: 0,
      radius: PLAYER_RADIUS,
      hp: 100,
      facing: 0,
      invulnT: 0,
      dashT: 0,
      dashes: 1,
      dashCdT: 0,
      flyT: 0,
      dashDirX: 1,
      dashDirZ: 0,
      hurtFlashT: 0,
      level: 1,
      xp: 0,
      healAcc: 0,
      calmT: 0,
      aidCdT: 0,
      flung: null,
      slowT: 0,
      slowAmt: 0,
      pull: null,
      bonds: [],
      numb: { turn: 0, t: 0 },
    },
    baseStats: { ...BASE_STATS },
    levelStats: {},
    stats: { ...BASE_STATS },
    weapons: [],
    items: [],
    gear: newGear(),
    buffs: [],
    enemies: [],
    shots: [],
    enemyBullets: [],
    zones: [],
    hazards: [],
    scene: null,
    soldOut: null,
    beat: null,
    gems: [],
    pickups: [],
    effects: [],
    terrain: null as unknown as World["terrain"],
    buildings: [],
    props: [],
    solids: null as unknown as World["solids"],
    flow: null as unknown as World["flow"],
    mapEvents: [],
    mission: null,
    nextMissionT: 40,
    spawnAcc: 0,
    nextEliteT: 75,
    elitesSent: 0,
    itemShare: 0.5,
    bossSpawned: false,
    bossId: -1,
    bossAt: 0,
    bossTimes: [],
    levelTimes: [],
    feverAt: null,
    fever: false,
    portal: null,
    quizSeen: [],
    floatHits: {},
    pendingLevelUps: 0,
    pending: null,
    queue: [],
    kills: 0,
    pastKills: 0,
    unpaidKills: 0,
    rewards: { coins: 0, affection: {} },
    screenFx: [],
    lastCast: {},
    red: null,
    talents: {},
    lifeUsed: false,
    rerolls: 0,
    training: null,
    tutorial: null,
    style: newStyle(),
    toasts: [],
    grid: new SpatialGrid(2),
    nextId: 1,
    screenShake: 0,
  };
  const map = generateMap(rng, events, () => world.nextId++, 18, 7, mode, stage);
  const spawn = map.spawn ?? (mode === "proto" ? { x: 3.6, z: 3.6 } : { x: 0, z: 0 });
  world.terrain = map.terrain;
  world.buildings = map.buildings;
  world.mapEvents = map.mapEvents;
  const layout = layoutProps({ seed, mode: world.mode, terrain: map.terrain, buildings: map.buildings, mapEvents: map.mapEvents, spawn });
  world.props = layout.props;
  world.solids = new SolidMap(layout.solids, map.terrain);
  world.flow = createFlow(world.solids);
  placePlayer(world, spawn.x, spawn.z);
  recomputeStats(world);
  world.player.hp = maxHpOf(world.stats);
  openChoice(world, makeStartChoice(world));
  return world;
}

function rebuildGrid(world: World): void {
  world.grid.clear();
  world.enemies.forEach((e, i) => {
    if (!e.dead) world.grid.insert(i, e.x, e.z);
  });
}

/** Advances the simulation by one fixed step. Pure TypeScript: no DOM, no Three.js. */
export function step(world: World, input: InputState, dt: number = FIXED_DT): void {
  if (world.phase === "scene") {
    stepScene(world, input, dt);
    return;
  }
  if (world.phase !== "playing") return;
  if (input.skill) releaseRed(world);
  if (redFreeze(world, dt, input)) {
    world.tick++;
    return;
  }
  world.tick++;
  world.time += dt;

  updatePlayer(world, input, dt);
  updateGear(world, Math.hypot(input.moveX, input.moveZ) > 0.1, dt);
  updateFlow(world);
  rebuildGrid(world);
  updateDirector(world, dt);
  if (timeStopped(world)) {
    for (const e of world.enemies) {
      e.px = e.x;
      e.pz = e.z;
      e.py = e.y;
      e.flashT = Math.max(0, e.flashT - dt);
    }
  } else updateEnemies(world, dt);
  rebuildGrid(world);
  updateWeapons(world, dt * weaponHaste(world) * (frenzy(world) ? 2 : 1));
  updateRed(world, dt);
  updateStyle(world, dt);
  updateShots(world, dt);
  updateZones(world, dt);
  if (timeStopped(world)) for (const b of world.enemyBullets) { b.px = b.x; b.pz = b.z; b.py = b.y; }
  else updateEnemyBullets(world, dt);
  if (!timeStopped(world)) updateHazards(world, dt);
  updatePickups(world, dt);
  updateBuffs(world, dt);

  for (const fx of world.effects) fx.life -= dt;
  world.effects = world.effects.filter((fx) => fx.life > 0);
  for (const t of world.toasts) t.t -= dt;
  world.toasts = world.toasts.filter((t) => t.t > 0);
  world.screenShake = Math.max(0, world.screenShake - dt * 2.5);

  world.enemies = world.enemies.filter((e) => !e.dead);
  world.shots = world.shots.filter((s) => !s.dead);
  openDueScene(world);
}
