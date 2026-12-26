import { hitEnemy } from "./combat";
import { CHEST, addEffect, makeShot, nextId, threatTime } from "./entities";
import { healPlayer } from "./heal";
import { flagCount, jumpSpeed, maxHpOf, stackRadius } from "./stats";
import { isBlocked } from "./mapgen";
import { groundUnder } from "./movement";
import type { Enemy, World } from "./types";
import { tr } from "../../i18n/lang";

/** What the item effects of this file need to remember. */
export interface GearState {
  /** Until the next shield is ready. */
  shieldT: number;
  /** Hits the Canned Protection talent still blocks on this level. */
  guard: number;
  /** Kills towards the next zoomies, and time left of the current ones. */
  zoomKills: number;
  zoomT: number;
  /** Seconds spent standing still. */
  stillT: number;
  charmT: number;
  puddleT: number;
  pullT: number;
  gems: number;
  /** Enemies already hit by this dash. */
  rammed: Set<number>;
  /** Until a hit / a kill can heal again. */
  atkHealT: number;
  killHealT: number;
}

export const newGear = (): GearState => ({ shieldT: 0, guard: 0, zoomKills: 0, zoomT: 0, stillT: 0, charmT: 3, puddleT: 0, pullT: 5, gems: 0, rammed: new Set(), atkHealT: 0, killHealT: 0 });

const ZOOM_KILLS = 60;
const ZOOM_TIME = 6;
/** Standing still counts after this long. */
const STILL_AFTER = 0.8;
const GEMS_PER_NOVA = 25;

/** Wait between two triggers of an effect that comes back sooner with every copy, but never sooner than `least`. */
const every = (seconds: number, copies: number, least = 0) => Math.max(least, seconds * 0.8 ** (copies - 1));

const itemShieldUp = (world: World): boolean => flagCount(world, "shield") > 0 && world.gear.shieldT <= 0;
export const shieldUp = (world: World): boolean => world.gear.guard > 0 || itemShieldUp(world);

/** Called when a hit would land. True if the shield took it. */
export function shieldBlocks(world: World, damage: number): boolean {
  if (damage <= 1 || !shieldUp(world)) return false; // not wasted on a scratch
  const p = world.player;
  // the one that grows back goes first
  if (itemShieldUp(world)) world.gear.shieldT = every(20, flagCount(world, "shield"), 5);
  else world.gear.guard--;
  p.invulnT = 0.6;
  addEffect(world, "ring", p.x, p.z, 0.45, { y: p.y, radius: 1.8, color: "#62e2f5" });
  addEffect(world, "text", p.x, p.z, 0.8, { y: p.y + 0.4, text: tr("挡住了！", "Blocked!"), color: "#62e2f5", big: true });
  return true;
}

/** How much faster weapons run because of items. */
export function weaponHaste(world: World): number {
  const g = world.gear;
  return (g.zoomT > 0 ? 1.5 : 1) * (g.stillT > STILL_AFTER ? 1 + 0.4 * flagCount(world, "standFire") : 1);
}
export const runHaste = (world: World): number => (world.gear.zoomT > 0 ? 1.3 : 1);

/** Chance that a weapon goes again right after firing. */
export const doubleCastChance = (world: World): number => 1 - 0.88 ** flagCount(world, "doubleCast");

/** Seconds nothing can touch you after a dash. Copies add less, so dashing never becomes permanent safety. */
export const slipTime = (copies: number): number => (copies > 0 ? 0.4 + 0.1 * (copies - 1) : 0);

export function gearOnKill(world: World): void {
  const n = flagCount(world, "zoomies");
  const g = world.gear;
  if (n === 0 || g.zoomT > 0) return;
  if (++g.zoomKills < every(ZOOM_KILLS, n)) return;
  g.zoomKills = 0;
  g.zoomT = ZOOM_TIME;
  const p = world.player;
  addEffect(world, "text", p.x, p.z, 1, { y: p.y + 0.5, text: tr("发疯了！", "Zoomies!"), color: "#7CFC00", big: true });
}

function wave(world: World, weaponId: string, radius: number, damage: number, color: string, knockback: number): void {
  const p = world.player;
  makeShot(world, { weaponId, kind: "wave", color, x: p.x, z: p.z, explodeRadius: radius, damage, pierce: 999, life: 0.35, knockback });
}

export function gearOnGem(world: World): void {
  const n = flagCount(world, "gemNova");
  if (n === 0 || ++world.gear.gems < GEMS_PER_NOVA) return;
  world.gear.gems = 0;
  wave(world, "gemNova", 3.6 * stackRadius(n), (18 + threatTime(world) / 10) * n, "#7fd1ff", 2);
}

/** Coming down on an enemy with Making Biscuits. True if it was stomped instead of hurting the player. */
export function tryStomp(world: World, e: Enemy, dist: number, height: number): boolean {
  const p = world.player;
  if (p.grounded || p.vy >= 0 || p.dashT > 0 || dist > e.radius + p.radius) return false;
  if (p.y < e.y + height * 0.4 || p.y > e.y + height + 0.25) return false;
  const n = flagCount(world, "stomp");
  if (n === 0) return false;
  p.vy = jumpSpeed(world.stats) * 0.85;
  p.peakY = p.y;
  p.airJumps = Math.max(0, Math.floor(world.stats.jumps));
  p.invulnT = Math.max(p.invulnT, 0.25);
  addEffect(world, "ring", e.x, e.z, 0.3, { y: e.y, radius: 1.2, color: "#ffb38a" });
  hitEnemy(world, e, (30 + threatTime(world) / 6) * n, { raw: true });
  return true;
}

/** Runs every step, after the player has moved. */
export function updateGear(world: World, moving: boolean, dt: number): void {
  const g = world.gear;
  const p = world.player;
  g.shieldT = Math.max(0, g.shieldT - dt);
  g.zoomT = Math.max(0, g.zoomT - dt);
  g.atkHealT = Math.max(0, g.atkHealT - dt);
  g.killHealT = Math.max(0, g.killHealT - dt);
  g.stillT = moving || !p.grounded || p.dashT > 0 ? 0 : g.stillT + dt;

  const nap = g.stillT > STILL_AFTER ? flagCount(world, "standHeal") : 0;
  if (nap > 0) healPlayer(world, maxHpOf(world.stats) * 0.025 * nap * dt);

  if (p.dashT > 0) ram(world);

  const charm = flagCount(world, "charm");
  if (charm > 0 && (g.charmT -= dt) <= 0) {
    const near = world.enemies
      .filter((e) => !e.dead && !e.boss && Math.hypot(e.x - p.x, e.z - p.z) < 7)
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))
      .slice(0, 5 * charm);
    if (near.length > 0) g.charmT = 8;
    for (const e of near) {
      e.slowAmt = 1;
      e.slowT = 2;
      e.shootT += 2;
      addEffect(world, "text", e.x, e.z, 1, { y: e.y + 0.3, text: tr("好萌！", "Aww!"), color: "#ff9db5" });
    }
  }

  const puddle = flagCount(world, "puddle");
  if (puddle > 0 && moving && p.grounded && (g.puddleT -= dt) <= 0) {
    g.puddleT = 3;
    world.zones.push({
      id: nextId(world),
      x: p.x - Math.cos(p.facing) * 0.9,
      z: p.z - Math.sin(p.facing) * 0.9,
      radius: 1.1 * stackRadius(puddle),
      damage: (6 + threatTime(world) / 40) * puddle,
      tickT: 0,
      interval: 0.5,
      life: 5,
      maxLife: 5,
      color: "#9acd32",
      burn: false,
      slow: 0.3,
      poop: true,
    });
  }

  const pull = flagCount(world, "gemPull");
  if (pull > 0 && (g.pullT -= dt) <= 0 && world.gems.length > 0) {
    g.pullT = every(15, pull, 8);
    gatherGems(world);
    addEffect(world, "ring", p.x, p.z, 0.6, { y: p.y, radius: 6, color: "#4aa8ff" });
  }
}

/** Around the player, inside even a narrow phone screen, yet outside the normal pickup range: you still walk over to collect. */
const GATHER_MIN = 3.4;
const GATHER_MAX = 4.3;

/** Brings every XP gem on the map to a ring on the screen. */
function gatherGems(world: World): void {
  const p = world.player;
  world.gems.forEach((gem, i) => {
    if (gem.dead || gem.magnetized || Math.hypot(gem.x - p.x, gem.z - p.z) <= GATHER_MAX) return;
    for (let k = 0; k < 12; k++) {
      const a = (i + k) * 2.4;
      const r = GATHER_MIN + (((i * 7 + k * 3) % 10) / 10) * (GATHER_MAX - GATHER_MIN);
      const x = p.x + Math.cos(a) * r;
      const z = p.z + Math.sin(a) * r;
      if (isBlocked(world, x, z, 0.4)) continue;
      gem.to = { x, y: groundUnder(world, x, z), z };
      return;
    }
    gem.to = { x: p.x, y: p.y, z: p.z }; // hemmed in on all sides
  });
}

function ram(world: World): void {
  const n = flagCount(world, "ram");
  if (n === 0) return;
  const p = world.player;
  const hit = world.gear.rammed;
  for (const e of world.enemies) {
    if (e.dead || hit.has(e.id) || Math.abs(e.y - p.y) > CHEST * 3) continue;
    if (Math.hypot(e.x - p.x, e.z - p.z) > e.radius + p.radius + 0.35) continue;
    hit.add(e.id);
    hitEnemy(world, e, (24 + threatTime(world) / 8) * n, { raw: true, knockback: 6 });
  }
}
