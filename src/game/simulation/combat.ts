import { tryNineLives } from "./red";
import { TALENT } from "../content/talents";
import { rankOf, talentsOnKill, tryOneMore } from "./talents";
import { gearOnKill, shieldBlocks } from "./gear";
import { firstAid, healOnHit, healOnKill, snackChance } from "./heal";
import { addStyle, styleHit } from "./style";
import { critChance, critDamage, damageMult, damageTaken, flagCount, stackRadius } from "./stats";
import { addEffect, nextId, spawnEnemy, toast, threatTime } from "./entities";
import { surfaceBelow } from "./movement";
import type { Enemy, World } from "./types";
import { bossTakes } from "./bosses/kit";
import { onEnemyKilled } from "./director";
import { earnsItem } from "./progression";
import { recordDamage, trainingRevive } from "./training";
import { tutorialFloor, tutorialRevive } from "./tutorial";
import { tr } from "../../i18n/lang";

export interface HitOptions {
  knockback?: number;
  fromX?: number;
  fromZ?: number;
  slow?: number;
  slowDur?: number;
  burn?: boolean;
  /** Extra multiplier (e.g. lottery). */
  mult?: number;
  /** Skip the player's crit roll and item on-hit effects (used for DoT / explosions). */
  raw?: boolean;
}

/** Damage already includes weapon level; player STR is applied here. */
export function hitEnemy(world: World, e: Enemy, baseDamage: number, opts: HitOptions = {}): void {
  if (e.dead) return;
  let dmg = baseDamage * (opts.mult ?? 1);
  let crit = false;
  if (!opts.raw) {
    dmg *= damageMult(world.stats);
    if (world.rng.chance(critChance(world.stats))) {
      dmg *= critDamage(world.stats);
      crit = true;
    }
  }
  if (world.red?.id === "zawarudo" && world.red.activeT > 0) dmg *= 1.5;
  if (e.elite || e.boss) dmg *= 1 + TALENT.hunter * rankOf(world, "hunter");
  dmg = bossTakes(e, dmg);
  if (dmg <= 0) return;
  e.hp = world.tutorial ? Math.max(e.hp - dmg, tutorialFloor(world, e)) : e.hp - dmg;
  recordDamage(world, dmg);
  healOnHit(world);
  e.flashT = 0.1;

  if (opts.knockback && !e.boss) {
    const fx = opts.fromX ?? world.player.x;
    const fz = opts.fromZ ?? world.player.z;
    const dx = e.x - fx;
    const dz = e.z - fz;
    const d = Math.hypot(dx, dz) || 1;
    const k = opts.knockback * (e.elite ? 0.3 : 1) * 4;
    e.kbX += (dx / d) * k;
    e.kbZ += (dz / d) * k;
  }

  // each extra chill slows what speed is left
  const slow = Math.max(opts.slow ?? 0, opts.raw ? 0 : 1 - 0.65 ** flagCount(world, "chill"));
  if (slow > 0) {
    e.slowAmt = Math.max(e.slowAmt, Math.min(0.85, slow));
    e.slowT = Math.max(e.slowT, opts.slowDur ?? 1.2);
  }
  const burn = Math.max(opts.burn ? 1 : 0, opts.raw ? 0 : flagCount(world, "burn"));
  if (burn > 0) {
    e.burnT = 3;
    e.burnDps = Math.max(e.burnDps, (4 + threatTime(world) / 40) * burn);
  }

  if (world.effects.length < 300 && (crit || dmg >= 1)) {
    addEffect(world, "text", e.x + world.rng.range(-0.3, 0.3), e.z, 0.6, {
      y: e.y,
      text: String(Math.round(dmg)),
      color: crit ? "#ffdd00" : "#ffffff",
      big: crit,
    });
  }

  const critBlast = crit ? flagCount(world, "critExplode") : 0;
  if (critBlast > 0) {
    explode(world, e.x, e.z, 1.6 * stackRadius(critBlast), baseDamage * 0.5 * critBlast, "#ffdd00", e.y);
  }

  if (e.hp <= 0) killEnemy(world, e);
}

export function explode(world: World, x: number, z: number, radius: number, damage: number, color: string, y?: number): void {
  addEffect(world, "explosion", x, z, 0.35, { radius, color, ...(y !== undefined ? { y } : {}) });
  const r2 = radius * radius;
  for (const e of world.enemies) {
    if (e.dead) continue;
    const dx = e.x - x;
    const dz = e.z - z;
    if (dx * dx + dz * dz <= r2 + e.radius * e.radius) {
      hitEnemy(world, e, damage, { raw: true, knockback: 0.6, fromX: x, fromZ: z });
    }
  }
}

export function killEnemy(world: World, e: Enemy): void {
  if (e.dead) return;
  e.dead = true;
  world.kills++;
  if (e.fever && e.xp === 0) world.unpaidKills++;
  addStyle(world, e.boss ? 150 : e.elite ? 30 : 7);
  if (e.boss) {
    // whatever it had in the air goes with it
    world.hazards = [];
    world.enemyBullets = world.enemyBullets.filter((b) => !b.look);
    world.beat = { t: 1.1, max: 1.1, speed: 0.25, x: e.x, z: e.z };
  }

  // loot drops onto whatever is below
  const y = surfaceBelow(world, e);
  // XP gem (the training ground drops nothing)
  if (e.xp > 0 && !world.training) {
    world.gems.push({ id: nextId(world), x: e.x, y, z: e.z, value: e.xp, magnetized: false, dead: false });
  }
  // Rare heal drop
  if (world.training) {
    // no loot
  } else if (!e.elite && !e.boss && world.rng.chance(snackChance(world))) {
    world.pickups.push({ id: nextId(world), kind: "heal", x: e.x, y, z: e.z, dead: false });
  } else if (!e.elite && !e.boss && world.rng.chance(0.0015)) {
    world.pickups.push({ id: nextId(world), kind: "magnet", x: e.x, y, z: e.z, dead: false });
  }
  if (e.elite && !world.training) {
    const chest = earnsItem(world);
    world.pickups.push({ id: nextId(world), kind: chest ? "chest" : "supply", x: e.x, y, z: e.z, dead: false });
    toast(world, chest ? tr(`击败 ${e.label()}！掉落宝箱`, `Defeated ${e.label()}! Chest dropped`) : tr(`击败 ${e.label()}！掉落补给`, `Defeated ${e.label()}! Supplies dropped`), "#ffd700");
  }

  healOnKill(world);
  gearOnKill(world);
  talentsOnKill(world, e.elite || e.boss);
  const boom = e.boss ? 0 : flagCount(world, "explodeOnKill");
  if (boom > 0) {
    explode(world, e.x, e.z, (1.4 + e.radius) * stackRadius(boom), (6 + threatTime(world) / 20) * (1 + 0.5 * (boom - 1)), "#ff9f1c", e.y);
  }
  if (e.def.splitInto) {
    for (let i = 0; i < 2; i++) {
      const part = spawnEnemy(world, e.def.splitInto, e.x + world.rng.range(-0.6, 0.6), e.z + world.rng.range(-0.6, 0.6));
      // the halves of a fever's mob pay as little as it did
      if (e.fever && e.xp === 0) {
        part.fever = e.fever;
        part.damage *= e.fever;
        part.xp = 0;
      }
    }
  }
  onEnemyKilled(world, e);
}

/** Damage to the player after defence. Returns true if the hit landed. */
export function hurtPlayer(world: World, amount: number): boolean {
  const p = world.player;
  if (p.invulnT > 0 || p.dashT > 0 || world.phase !== "playing" || world.training?.invincible) return false;
  if (shieldBlocks(world, amount)) return false;
  const dmg = Math.max(1, amount * damageTaken(world.stats));
  p.hp -= dmg;
  p.invulnT = 0.6;
  p.calmT = 0;
  styleHit(world);
  p.hurtFlashT = 0.25;
  world.screenShake = Math.min(1, world.screenShake + 0.35);
  if (p.hp <= 0 && !tryNineLives(world) && !tryOneMore(world)) {
    if (world.training) {
      trainingRevive(world);
      return true;
    }
    if (world.tutorial) {
      tutorialRevive(world);
      return true;
    }
    p.hp = 0;
    world.phase = "gameover";
    return true;
  }
  firstAid(world);
  return true;
}
