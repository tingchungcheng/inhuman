import { ENEMY_BY_ID } from "../content/enemies";
import { EXPECTED, bossHp, bossKills, orderOf } from "../content/stages";
import { surfaceBelow } from "./movement";
import type { EffectKind, Enemy, Shot, VisualEffect, World } from "./types";
import { tr } from "../../i18n/lang";
import { enemyName } from "../../i18n/content";

/** Shots and bullets fly this high above the feet of whoever fires them. */
export const CHEST = 0.55;

export function nextId(world: World): number {
  return world.nextId++;
}

export function addEffect(
  world: World,
  kind: EffectKind,
  x: number,
  z: number,
  life: number,
  opts: Partial<Omit<VisualEffect, "id" | "kind" | "x" | "z" | "life" | "maxLife">> = {},
): void {
  if (world.effects.length > 400) return;
  world.effects.push({
    id: nextId(world),
    kind,
    x,
    z,
    x2: opts.x2 ?? x,
    z2: opts.z2 ?? z,
    radius: opts.radius ?? 1,
    angle: opts.angle ?? 0,
    arc: opts.arc ?? 0,
    color: opts.color ?? "#ffffff",
    text: opts.text ?? "",
    life,
    maxLife: life,
    big: opts.big ?? false,
    ...(opts.y !== undefined ? { y: opts.y } : {}),
    ...(opts.weaponId ? { weaponId: opts.weaponId } : {}),
  });
}

export function toast(world: World, text: string, color = "#ffe066"): void {
  world.toasts.push({ id: nextId(world), at: world.time, text, t: 3.5, color });
  if (world.toasts.length > 5) world.toasts.shift();
}

/**
 * How far along the difficulty is, in seconds. Every level of a run starts
 * further along the curve, because the player keeps their build.
 */
export const threatTime = (world: World): number => world.time + world.headStart;

/** Time-based HP multiplier so enemies keep up with the player's growth. */
export function hpScale(world: World): number {
  const m = world.training ? 5 : threatTime(world) / 60; // training: always minute 5
  return 1 + m * 0.35 + m * m * 0.04;
}

/**
 * The same for how hard enemies hit. Low at first, since the first death ends
 * the run. Bosses hit hard to begin with, so theirs grows more slowly.
 */
export const damageScale = (world: World, boss = false): number => 0.7 + threatTime(world) / (boss ? 1000 : 600);

/** Part of the lead (or lag) in player level that enemies make up for, set when they appear. */
export function levelScale(world: World): number {
  if (!world.stage || world.training || world.tutorial) return 1;
  const { level, per, least, most } = EXPECTED;
  const at = orderOf(world.stage) + Math.min(1, (world.kills - world.pastKills) / bossKills(world.stage));
  const i = Math.floor(at);
  const last = level[level.length - 1]!;
  const from = level[i] ?? last;
  const expected = from + ((level[i + 1] ?? last) - from) * (at - i);
  return Math.min(most, Math.max(least, 1 + (world.player.level - expected) * per));
}

export function spawnEnemy(
  world: World,
  defId: string,
  x: number,
  z: number,
  opts: { elite?: boolean; label?: () => string; tag?: string } = {},
): Enemy {
  const def = ENEMY_BY_ID[defId];
  if (!def) throw new Error(`Unknown enemy ${defId}`);
  const boss = def.behavior === "boss";
  const elite = !!opts.elite;
  const scale = (boss ? 1 : hpScale(world)) * levelScale(world);
  const baseHp = boss && world.stage ? bossHp(world.stage) : def.hp;
  const hp = baseHp * scale * (elite ? 10 : 1);
  const e: Enemy = {
    id: nextId(world),
    def,
    label: opts.label ?? (() => (elite ? tr(`精英·${enemyName(def)}`, `Elite ${enemyName(def)}`) : enemyName(def))),
    x,
    z,
    px: x,
    pz: z,
    y: 0,
    py: 0,
    hp,
    maxHp: hp,
    speed: def.speed * (elite ? 1.1 : 1),
    damage: def.damage * (elite ? 1.6 : 1) * damageScale(world, boss),
    radius: def.radius * (elite ? 1.6 : 1),
    xp: def.xp * (elite ? 15 : 1),
    elite,
    boss,
    kbX: 0,
    kbZ: 0,
    slowT: 0,
    slowAmt: 0,
    burnT: 0,
    burnDps: 0,
    flashT: 0,
    state: 0,
    stateT: world.rng.range(1, 3),
    aimX: 0,
    aimZ: 0,
    shootT: world.rng.range(1, 2.5),
    patternT: 0,
    wiggle: world.rng.range(0, Math.PI * 2),
    contactT: 0,
    dead: false,
  };
  e.y = e.py = surfaceBelow(world, e);
  if (opts.tag) e.tag = opts.tag;
  world.enemies.push(e);
  return e;
}

export function makeShot(world: World, init: Partial<Shot> & Pick<Shot, "weaponId" | "x" | "z">): Shot {
  const y = init.y ?? world.player.y + CHEST;
  const s: Shot = {
    id: nextId(world),
    kind: "normal",
    glyph: "",
    color: "#ffffff",
    px: init.x,
    pz: init.z,
    y,
    py: y,
    vy: 0,
    vx: 0,
    vz: 0,
    radius: 0.4,
    damage: 10,
    pierce: 0,
    knockback: 0.5,
    slow: 0,
    life: 2,
    maxLife: 2,
    bounce: 0,
    burn: false,
    lottery: 0,
    explodeRadius: 0,
    orbitAngle: 0,
    orbitRadius: 0,
    orbitSpeed: 0,
    tx: 0,
    tz: 0,
    sx: init.x,
    sz: init.z,
    sy: y,
    ty: y,
    zoneDuration: 0,
    hitCd: new Map(),
    hitInterval: Infinity,
    dead: false,
    ...init,
  };
  if (init.maxLife === undefined) s.maxLife = s.life;
  world.shots.push(s);
  return s;
}
