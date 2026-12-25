import { TAU } from "../core/math";
import { FREED } from "../content/bossLines";
import { hurtPlayer } from "./combat";
import { bounceOnFloat } from "./floats";
import { updateHealing } from "./heal";
import { addEffect, toast } from "./entities";
import { MAP_HALF } from "./mapgen";
import { frenzy } from "./red";
import { BODY_HEIGHT, SOLID_STEP } from "./solids";
import { runHaste, slipTime } from "./gear";
import { GRAVITY, dashCooldown, dashTime, flagCount, jumpSpeed, maxDashes, moveSpeed } from "./stats";
import { styleDashStart } from "./style";
import { Ground, STEP_HEIGHT, heightAt, kindAt } from "./terrain";
import { dashNova, landNova } from "./weapons";
import type { InputState, World } from "./types";
import { tr } from "../../i18n/lang";

/** How much a player who was knocked flying can still steer. */
const AIR_STEER = 0.3;

/** Standing uses a slightly smaller circle than bumping, so nobody hangs in the air beside a box. */
const FOOT = 0.9;
/** The vet ties the player up; wrapped in a blanket it goes at this share of the usual speed. */
const BINDER = "boss";
const WRAP_SPEED = 0.82;
const COYOTE = 0.1;
const JUMP_BUFFER = 0.13;
const DASH_SPEED = 3.2;
/** Longest move in one go; faster ones are split, so speed never carries anyone through a wall. */
const MAX_STEP = 0.3;
/** Climbing speed while flying: a little, so holding the key feels like lift. */
const FLY_LIFT = 0.7;
/** Falling this far makes a landing count for "Always Lands on Its Feet". */
const HEAVY_FALL = 1.4;
/** This far above the terrain, ground mobs cannot reach you. */
const PERCH = 1.6;

/** Can the player's centre be at this spot with the feet at their current height? */
function canEnter(world: World, x: number, z: number): boolean {
  const p = world.player;
  const t = world.terrain;
  if (Math.abs(x) > MAP_HALF - p.radius || Math.abs(z) > MAP_HALF - p.radius) return false;
  if (heightAt(t, x, z) > p.y + STEP_HEIGHT) return false;
  // nobody walks into the water by accident, but you can jump over it, or walk on a pier
  if (p.grounded && kindAt(t, x, z) === Ground.Water) return world.solids.topUnder(x, z, p.radius * FOOT, p.y + SOLID_STEP) > p.y - STEP_HEIGHT;
  return true;
}

function moveAcross(world: World, dx: number, dz: number): void {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / MAX_STEP));
  for (let i = 0; i < n; i++) moveBit(world, dx / n, dz / n);
}

function moveBit(world: World, dx: number, dz: number): void {
  const p = world.player;
  if (canEnter(world, p.x + dx, p.z + dz)) {
    p.x += dx;
    p.z += dz;
  } else if (dx !== 0 && canEnter(world, p.x + dx, p.z)) p.x += dx;
  else if (dz !== 0 && canEnter(world, p.x, p.z + dz)) p.z += dz;
  const { x, z } = p;
  if (world.solids.pushOut(p, p.radius, p.y) && !canEnter(world, p.x, p.z)) {
    // squeezed between a wall and a cliff: stay where we were
    p.x = p.px;
    p.z = p.pz;
    if (!canEnter(world, p.x, p.z)) {
      p.x = x;
      p.z = z;
    }
  }
}

function jump(world: World): void {
  const p = world.player;
  const ground = p.grounded || p.coyoteT > 0;
  if (!ground) {
    if (p.airJumps <= 0) return;
    p.airJumps--;
    addEffect(world, "ring", p.x, p.z, 0.3, { y: p.y, radius: 0.8, color: "#ffffff" });
  }
  p.vy = jumpSpeed(world.stats);
  p.grounded = false;
  p.coyoteT = p.jumpBufT = 0;
  p.jumps++;
}

/** Cats hate water: a splash, a little damage, and back to the last dry spot. */
function splash(world: World): void {
  const p = world.player;
  addEffect(world, "ring", p.x, p.z, 0.6, { y: p.y + 0.45, radius: 1.6, color: "#9fe7ff" });
  hurtPlayer(world, 5);
  p.x = p.px = p.safeX;
  p.z = p.pz = p.safeZ;
  p.y = p.py = p.peakY = world.solids.floorAt(p.x, p.z, p.radius * FOOT, heightAt(world.terrain, p.x, p.z));
  p.vy = 0;
  p.dashT = 0;
  p.flung = null;
  p.grounded = true;
  toast(world, tr("掉水里了！猫最讨厌水", "Splash! Cats hate water"), "#9fe7ff");
}

function land(world: World): void {
  const p = world.player;
  const fall = p.peakY - p.y;
  p.vy = 0;
  p.grounded = true;
  p.peakY = p.y;
  if (p.flung) {
    p.flung = null;
    addEffect(world, "ring", p.x, p.z, 0.35, { y: p.y, radius: 1.4, color: "#ffffff" });
  }
  if (fall >= HEAVY_FALL) landNova(world, fall);
}

function moveUpDown(world: World, held: boolean, dt: number): void {
  const p = world.player;
  const r = p.radius * FOOT;
  p.floorY = world.solids.floorAt(p.x, p.z, r, p.y);
  if (p.grounded) {
    // follow stairs and kerbs; anything deeper is a drop
    if (p.floorY >= p.y - STEP_HEIGHT) p.y = p.peakY = p.floorY;
    else {
      p.grounded = false;
      p.vy = 0;
      p.coyoteT = COYOTE;
    }
  } else if (p.dashT > 0) {
    p.vy = 0; // dashing in the air goes straight
  } else {
    p.vy -= GRAVITY * dt;
    if (held && p.vy < 0 && p.flyT > 0) {
      const before = p.flyT;
      p.flyT -= dt;
      p.vy = FLY_LIFT;
      p.peakY = p.y;
      if (Math.floor(before * 8) !== Math.floor(p.flyT * 8)) addEffect(world, "puff", p.x, p.z, 0.25, { y: p.y, color: "#ffffff" });
    }
    let y = p.y + p.vy * dt;
    if (p.vy > 0) {
      const roof = world.solids.ceilingAt(p.x, p.z, r, p.y + BODY_HEIGHT * 0.8) - BODY_HEIGHT;
      if (y > roof) {
        y = Math.max(p.y, roof);
        p.vy = 0;
      }
    }
    p.y = y;
    p.peakY = Math.max(p.peakY, y);
    if (p.vy < 0 && bounceOnFloat(world)) return;
    if (p.vy <= 0 && y <= p.floorY) {
      p.y = p.floorY;
      if (kindAt(world.terrain, p.x, p.z) === Ground.Water && p.y <= heightAt(world.terrain, p.x, p.z) + 0.01) splash(world);
      else land(world);
    }
  }
  if (p.grounded && kindAt(world.terrain, p.x, p.z) !== Ground.Water) {
    p.safeX = p.x;
    p.safeZ = p.z;
  }
}

/** Knocked through the air. A dash gets out of it. */
export function launch(world: World, dx: number, dz: number, speed: number, lift: number): void {
  const p = world.player;
  const d = Math.hypot(dx, dz) || 1;
  p.flung = { vx: (dx / d) * speed, vz: (dz / d) * speed };
  p.vy = lift;
  p.grounded = false;
  p.coyoteT = p.jumpBufT = 0;
  world.screenShake = 1;
}

/** Puts the player somewhere, standing on the ground. */
export function placePlayer(world: World, x: number, z: number): void {
  const p = world.player;
  p.x = p.px = p.safeX = x;
  p.z = p.pz = p.safeZ = z;
  p.y = p.py = p.floorY = p.peakY = world.solids.floorAt(x, z, p.radius * FOOT, heightAt(world.terrain, x, z));
  p.vy = 0;
  p.flung = null;
  p.grounded = true;
}

/** Under anaesthetic every direction leads somewhere else, and it changes every few seconds. */
const NUMB_EVERY = 3;
function numbTurn(world: World, dt: number): number {
  const n = world.player.numb;
  n.t -= dt;
  if (n.t <= 0) {
    // in eighths of a circle: never straight ahead, never the same as before
    const now = Math.round(n.turn / (TAU / 8));
    n.turn = world.rng.pick([1, 2, 3, 4, 5, 6, 7].filter((i) => i !== now)) * (TAU / 8);
    n.t = NUMB_EVERY;
  }
  return n.turn;
}

export function updatePlayer(world: World, input: InputState, dt: number): void {
  const p = world.player;
  p.px = p.x;
  p.pz = p.z;
  p.py = p.y;
  p.invulnT = Math.max(0, p.invulnT - dt);
  p.attackT += dt;
  p.hurtFlashT = Math.max(0, p.hurtFlashT - dt);
  const slots = maxDashes(world.stats);
  p.dashes = Math.min(p.dashes, slots);
  if (p.dashes < slots) {
    p.dashCdT -= dt;
    if (p.dashCdT <= 0) {
      p.dashes++;
      p.dashCdT = p.dashes < slots ? dashCooldown(world.stats) : 0;
    }
  }
  p.coyoteT = Math.max(0, p.coyoteT - dt);
  p.jumpBufT = Math.max(0, p.jumpBufT - dt);
  p.slowT = Math.max(0, p.slowT - dt);
  if (p.slowT <= 0) p.slowAmt = 0;
  const pull = p.pull;
  p.pull = null;
  if (p.bonds.length && !world.enemies.some((e) => e.def.id === BINDER && !e.dead)) {
    p.bonds = [];
    toast(world, tr(FREED.zh, FREED.en), "#b5f2c0");
  }

  const turn = p.bonds.includes("numb") ? numbTurn(world, dt) : 0;
  let mx = input.moveX * Math.cos(turn) - input.moveZ * Math.sin(turn);
  let mz = input.moveX * Math.sin(turn) + input.moveZ * Math.cos(turn);
  const m = Math.hypot(mx, mz);
  if (m > 1) {
    mx /= m;
    mz /= m;
  }
  if (m > 0.1) p.facing = Math.atan2(mz, mx);

  const wrapped = p.bonds.includes("wrap");
  if (input.dash && p.dashes > 0 && p.dashT <= 0 && !wrapped) {
    p.dashes--;
    world.gear.rammed.clear();
    p.dashT = dashTime(world.stats);
    p.flung = null;
    styleDashStart(world);
    if (p.dashCdT <= 0) p.dashCdT = dashCooldown(world.stats);
    p.dashDirX = m > 0.1 ? mx / Math.min(1, m) : Math.cos(p.facing);
    p.dashDirZ = m > 0.1 ? mz / Math.min(1, m) : Math.sin(p.facing);
    dashNova(world);
  }
  if (p.grounded) {
    p.airJumps = Math.max(0, Math.floor(world.stats.jumps));
    p.flyT = Math.max(0, world.stats.fly);
  }
  if (input.jump) p.jumpBufT = JUMP_BUFFER;
  if (p.jumpBufT > 0) jump(world);

  const speed = moveSpeed(world.stats) * runHaste(world) * (frenzy(world) ? 1.4 : 1) * (1 - p.slowAmt) * (wrapped ? WRAP_SPEED : 1);
  if (p.dashT > 0) {
    p.dashT -= dt;
    const slip = p.dashT <= 0 ? slipTime(flagCount(world, "slip")) : 0;
    if (slip > 0) p.invulnT = Math.max(p.invulnT, slip);
    moveAcross(world, p.dashDirX * speed * DASH_SPEED * dt, p.dashDirZ * speed * DASH_SPEED * dt);
  } else if (p.flung) moveAcross(world, (p.flung.vx + mx * speed * AIR_STEER) * dt, (p.flung.vz + mz * speed * AIR_STEER) * dt);
  else moveAcross(world, (mx * speed + (pull?.x ?? 0)) * dt, (mz * speed + (pull?.z ?? 0)) * dt);
  moveUpDown(world, !!input.jumpHeld, dt);
  p.perchT = p.floorY > heightAt(world.terrain, p.x, p.z) + PERCH ? p.perchT + dt : 0;

  updateHealing(world, dt);
}
