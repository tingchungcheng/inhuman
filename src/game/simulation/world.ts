import { Random } from "../core/Random";
import { pushCircleOutOfRect } from "../core/math";
import type { EventDef } from "../content/types";
import { BASE_STATS, dashCooldown, maxHpOf, moveSpeed, recomputeStats, regenOf } from "./stats";
import { SpatialGrid } from "./grid";
import { MAP_HALF, generateMap } from "./mapgen";
import { moveGround } from "./movement";
import { updateDirector } from "./director";
import { updateEnemies, updateEnemyBullets } from "./enemies";
import { frenzy, redFreeze, releaseRed, timeStopped, updateRed } from "./red";
import { newStyle, styleDashStart, updateStyle } from "./style";
import { dashNova, updateShots, updateWeapons, updateZones } from "./weapons";
import { makeStartChoice, openChoice, updateBuffs, updatePickups } from "./progression";
import type { InputState, World } from "./types";

export const FIXED_DT = 1 / 60;

export function createWorld(seed: number, events: readonly EventDef[], mode: World["mode"] = "city"): World {
  const rng = new Random(seed);
  const world: World = {
    seed,
    mode,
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
      radius: 0.4,
      hp: 100,
      facing: 0,
      invulnT: 0,
      dashT: 0,
      dashCdT: 0,
      dashDirX: 1,
      dashDirZ: 0,
      hurtFlashT: 0,
      level: 1,
      xp: 0,
      regenAcc: 0,
    },
    baseStats: { ...BASE_STATS },
    levelStats: {},
    stats: { ...BASE_STATS },
    weapons: [],
    items: [],
    buffs: [],
    enemies: [],
    shots: [],
    enemyBullets: [],
    zones: [],
    gems: [],
    pickups: [],
    effects: [],
    terrain: null as unknown as World["terrain"],
    buildings: [],
    mapEvents: [],
    mission: null,
    nextMissionT: 40,
    spawnAcc: 0,
    nextEliteT: 75,
    bossSpawned: false,
    bossId: -1,
    pendingLevelUps: 0,
    pending: null,
    queue: [],
    kills: 0,
    rewards: { coins: 0, affection: {} },
    screenFx: [],
    lastCast: {},
    red: null,
    training: null,
    style: newStyle(),
    toasts: [],
    grid: new SpatialGrid(2),
    nextId: 1,
    screenShake: 0,
  };
  const map = generateMap(rng, events, () => world.nextId++, 18, 7, mode);
  const spawn = map.spawn ?? (mode === "proto" ? { x: 3.6, z: 3.6 } : { x: 0, z: 0 });
  world.player.x = world.player.px = spawn.x;
  world.player.z = world.player.pz = spawn.z;
  world.terrain = map.terrain;
  world.buildings = map.buildings;
  world.mapEvents = map.mapEvents;
  recomputeStats(world);
  world.player.hp = maxHpOf(world.stats);
  openChoice(world, makeStartChoice(world));
  return world;
}

function updatePlayer(world: World, input: InputState, dt: number): void {
  const p = world.player;
  p.px = p.x;
  p.pz = p.z;
  p.invulnT = Math.max(0, p.invulnT - dt);
  p.attackT += dt;
  p.hurtFlashT = Math.max(0, p.hurtFlashT - dt);
  p.dashCdT = Math.max(0, p.dashCdT - dt);

  let mx = input.moveX;
  let mz = input.moveZ;
  const m = Math.hypot(mx, mz);
  if (m > 1) {
    mx /= m;
    mz /= m;
  }
  if (m > 0.1) p.facing = Math.atan2(mz, mx);

  if (input.dash && p.dashCdT <= 0 && p.dashT <= 0) {
    p.dashT = 0.2;
    styleDashStart(world);
    p.dashCdT = dashCooldown(world.stats);
    p.dashDirX = m > 0.1 ? mx : Math.cos(p.facing);
    p.dashDirZ = m > 0.1 ? mz : Math.sin(p.facing);
    dashNova(world);
  }

  const speed = moveSpeed(world.stats) * (frenzy(world) ? 1.4 : 1);
  if (p.dashT > 0) {
    p.dashT -= dt;
    moveGround(world.terrain, p, p.dashDirX * speed * 3.2 * dt, p.dashDirZ * speed * 3.2 * dt);
  } else {
    moveGround(world.terrain, p, mx * speed * dt, mz * speed * dt);
  }

  for (const b of world.buildings) {
    const fix = pushCircleOutOfRect(p.x, p.z, p.radius, b.rect);
    if (fix) {
      p.x = fix.x;
      p.z = fix.z;
    }
  }
  const lim = MAP_HALF - p.radius;
  p.x = Math.max(-lim, Math.min(lim, p.x));
  p.z = Math.max(-lim, Math.min(lim, p.z));

  const regen = regenOf(world.stats);
  if (regen > 0) p.hp = Math.min(maxHpOf(world.stats), p.hp + regen * dt);
}

function rebuildGrid(world: World): void {
  world.grid.clear();
  world.enemies.forEach((e, i) => {
    if (!e.dead) world.grid.insert(i, e.x, e.z);
  });
}

/** Advances the simulation by one fixed step. Pure TypeScript: no DOM, no Three.js. */
export function step(world: World, input: InputState, dt: number = FIXED_DT): void {
  if (world.phase !== "playing") return;
  if (input.skill) releaseRed(world);
  if (redFreeze(world, dt)) {
    world.tick++;
    return;
  }
  world.tick++;
  world.time += dt;

  updatePlayer(world, input, dt);
  rebuildGrid(world);
  updateDirector(world, dt);
  if (timeStopped(world)) {
    for (const e of world.enemies) {
      e.px = e.x;
      e.pz = e.z;
      e.flashT = Math.max(0, e.flashT - dt);
    }
  } else updateEnemies(world, dt);
  rebuildGrid(world);
  updateWeapons(world, frenzy(world) ? dt * 2 : dt);
  updateRed(world, dt);
  updateStyle(world, dt);
  updateShots(world, dt);
  updateZones(world, dt);
  if (timeStopped(world)) for (const b of world.enemyBullets) { b.px = b.x; b.pz = b.z; }
  else updateEnemyBullets(world, dt);
  updatePickups(world, dt);
  updateBuffs(world, dt);

  for (const fx of world.effects) fx.life -= dt;
  world.effects = world.effects.filter((fx) => fx.life > 0);
  for (const t of world.toasts) t.t -= dt;
  world.toasts = world.toasts.filter((t) => t.t > 0);
  world.screenShake = Math.max(0, world.screenShake - dt * 2.5);

  world.enemies = world.enemies.filter((e) => !e.dead);
  world.shots = world.shots.filter((s) => !s.dead);
}
