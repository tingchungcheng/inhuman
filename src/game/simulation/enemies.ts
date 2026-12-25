import { tutorialFloor } from "./tutorial";
import { TAU } from "../core/math";
import { CHEST, addEffect, nextId, spawnEnemy, threatTime } from "./entities";
import { touchBoss, updateBoss } from "./bosses";
import { updateCopy } from "./bosses/copies";
import { bossTakes } from "./bosses/kit";
import { hitEnemy, hurtPlayer, killEnemy } from "./combat";
import { tryStomp } from "./gear";
import { bodyScale, flagCount } from "./stats";
import { MAP_HALF } from "./mapgen";
import { nextStep } from "./flow";
import { groundUnder, moveGround } from "./movement";
import { BODY_HEIGHT, SOLID_STEP, glide } from "./solids";
import { DUMMY_TAG, recordDamage } from "./training";
import { canStep, heightAt } from "./terrain";
import type { Enemy, World } from "./types";
import { tr } from "../../i18n/lang";
import { enemyBullet } from "../../i18n/content";
import { getTheme } from "../content/theme";

const BULLET_COLOR = "#ff3860";

export const isFlying = (e: Enemy): boolean => e.def.hover !== undefined;

/** How far a mob on the ground can reach up at someone standing on a car or a fence. */
const REACH_UP = 0.3;
/** Share of a mob's box that can hurt someone jumping over it, and the most it can ever reach. */
const AIR_WIDTH = 0.75;
const AIR_HEIGHT = 0.6;
const AIR_MAX_HEIGHT = 0.75;
/** A boss walks through anything lower than this. */
const BOSS_WADES = 2.4;
/** Climbing and sinking speed of flying mobs. */
const CLIMB = 4.5;
const DIVE_SPEED = 11;
/** Bombs fall with this acceleration. */
const BOMB_FALL = 9;
const BOMB_BLAST = 1.3;

const bodyHeight = (e: Enemy): number => (e.boss ? 3 : 0.55 + e.radius * 0.9);

export function fireBullet(world: World, e: Enemy, angle: number, speed: number, glyph?: string): void {
  if (world.enemyBullets.length > 600) return;
  // aim at the chest of someone standing where the player is; a jump goes over it
  const p = world.player;
  const y = e.y + (e.boss ? 1.4 : CHEST);
  const dist = Math.max(2.5, Math.hypot(p.x - e.x, p.z - e.z));
  const slope = Math.max(-0.7, Math.min(0.7, (p.floorY + CHEST - y) / dist));
  world.enemyBullets.push({
    id: nextId(world),
    x: e.x + Math.cos(angle) * e.radius,
    z: e.z + Math.sin(angle) * e.radius,
    px: e.x,
    pz: e.z,
    y,
    py: y,
    vy: slope * speed,
    blast: 0,
    vx: Math.cos(angle) * speed,
    vz: Math.sin(angle) * speed,
    radius: 0.28,
    damage: Math.max(4, e.damage * 0.7),
    life: 6,
    glyph: glyph ?? enemyBullet(e.def) ?? "•",
    color: e.boss ? "#ffd700" : BULLET_COLOR,
    dead: false,
  });
}

function dropBomb(world: World, e: Enemy): void {
  if (world.enemyBullets.length > 600) return;
  world.enemyBullets.push({
    id: nextId(world),
    x: e.x,
    z: e.z,
    px: e.x,
    pz: e.z,
    y: e.y,
    py: e.y,
    vy: 1,
    vx: 0,
    vz: 0,
    blast: BOMB_BLAST,
    radius: 0.3,
    damage: e.damage,
    life: 6,
    glyph: enemyBullet(e.def) ?? "•",
    color: "#ff7a1a",
    dead: false,
  });
}

function radial(world: World, e: Enemy, count: number, speed: number, offset = 0): void {
  for (let i = 0; i < count; i++) fireBullet(world, e, offset + (i / count) * TAU, speed);
}

function fan(world: World, e: Enemy, count: number, spread: number, speed: number): void {
  const p = world.player;
  const base = Math.atan2(p.z - e.z, p.x - e.x);
  for (let i = 0; i < count; i++) {
    const a = count === 1 ? base : base - spread / 2 + (spread * i) / (count - 1);
    fireBullet(world, e, a, speed);
  }
}

/**
 * Contact damage needs bodies to overlap in height too. In the air the mob's box
 * is smaller than it looks, so a jump that seems to clear it does; landing on one
 * still hurts. The boss is too big to jump over.
 */
function touchesPlayer(world: World, e: Enemy, dist: number): boolean {
  const p = world.player;
  const reach = e.radius + p.radius;
  if (!p.grounded && !e.boss) {
    // bumping into something that shoots from overhead is not an attack
    if (e.def.hover && e.def.behavior !== "diver") return false;
    return dist < reach * AIR_WIDTH && p.y < e.y + Math.min(AIR_MAX_HEIGHT, bodyHeight(e) * AIR_HEIGHT) && e.y < p.y + BODY_HEIGHT;
  }
  const perched = p.grounded && p.y > e.y + SOLID_STEP;
  return dist < reach + (perched ? 0.25 : 0) && p.y < e.y + bodyHeight(e) + (perched ? REACH_UP : 0) && e.y < p.y + BODY_HEIGHT;
}

/** A charge is this many times faster than walking, and ends this far behind the player's spot. */
const CHARGE_SPEED = 6;
const CHARGE_PAST = 2.5;

export function updateEnemies(world: World, dt: number): void {
  const p = world.player;
  const thorns = flagCount(world, "thorns");

  for (const e of world.enemies) {
    if (e.dead) continue;
    e.px = e.x;
    e.pz = e.z;
    e.py = e.y;
    e.flashT = Math.max(0, e.flashT - dt);
    e.contactT = Math.max(0, e.contactT - dt);
    if (e.slowT > 0) {
      e.slowT -= dt;
      if (e.slowT <= 0) e.slowAmt = 0;
    }
    if (e.burnT > 0) {
      e.burnT -= dt;
      const burn = bossTakes(e, e.burnDps * dt);
      e.hp = world.tutorial ? Math.max(e.hp - burn, tutorialFloor(world, e)) : e.hp - burn;
      recordDamage(world, burn);
      if (e.hp <= 0) {
        killEnemy(world, e);
        continue;
      }
    }

    if (e.tag === DUMMY_TAG) {
      e.x = e.aimX;
      e.z = e.aimZ;
      e.kbX = e.kbZ = 0;
      continue;
    }

    const dx = p.x - e.x;
    const dz = p.z - e.z;
    const dist = Math.hypot(dx, dz) || 0.0001;
    const flying = isFlying(e);
    // Mobs on the ground walk round cars and buildings, and take the stairs.
    const wp = flying || (e.boss && world.mode !== "stage") ? p : nextStep(world, e.x, e.z);
    const wdx = wp.x - e.x;
    const wdz = wp.z - e.z;
    const wd = Math.hypot(wdx, wdz) || 0.0001;
    const nx = wdx / wd;
    const nz = wdz / wd;
    const speed = e.speed * (1 - e.slowAmt);
    let vx = nx * speed;
    let vz = nz * speed;

    switch (e.def.behavior) {
      case "swarm": {
        e.wiggle += dt * 5;
        const w = Math.sin(e.wiggle) * 0.8;
        vx = (nx - nz * w) * speed;
        vz = (nz + nx * w) * speed;
        break;
      }
      case "charger":
        e.stateT -= dt;
        if (e.state === 0) {
          // only with a clear way, and always far enough to run through the spot where the player is now
          if (e.stateT <= 0 && dist < 10 && wp === p) {
            e.state = 1;
            e.stateT = 0.7;
            e.reach = Math.max(6, dist + CHARGE_PAST);
            e.aimX = nx;
            e.aimZ = nz;
            addEffect(world, "dashline", e.x, e.z, 0.7, { x2: e.x + nx * e.reach, z2: e.z + nz * e.reach, color: "#ff3333", radius: e.radius });
          }
        } else if (e.state === 1) {
          vx = 0;
          vz = 0;
          if (e.stateT <= 0) {
            e.state = 2;
            e.stateT = (e.reach ?? 6) / (e.speed * CHARGE_SPEED);
          }
        } else {
          vx = e.aimX * e.speed * CHARGE_SPEED;
          vz = e.aimZ * e.speed * CHARGE_SPEED;
          if (e.stateT <= 0) {
            e.state = 0;
            e.stateT = world.rng.range(2.5, 4);
          }
        }
        break;
      case "shooter": {
        if (dist < 5) {
          vx = -nx * speed;
          vz = -nz * speed;
        } else if (dist < 8.5) {
          vx = -nz * speed * 0.6;
          vz = nx * speed * 0.6;
        }
        e.shootT -= dt;
        if (e.shootT <= 0 && dist < 13) {
          e.shootT = world.rng.range(2.2, 3.2) / (e.elite ? 1.6 : 1);
          fan(world, e, e.elite ? 5 : 3, 0.5, 5.5);
        }
        break;
      }
      case "caster":
        vx *= 0.7;
        vz *= 0.7;
        e.shootT -= dt;
        if (e.shootT <= 0 && dist < 13) {
          e.shootT = world.rng.range(3, 4) / (e.elite ? 1.5 : 1);
          radial(world, e, e.elite ? 16 : 10, 4.2, world.rng.range(0, TAU));
        }
        break;
      case "diver":
        // hovers closer, points at you, then rams down in a straight line
        e.stateT -= dt;
        if (e.state === 0) {
          if (dist < 4) vx = vz = 0;
          if (e.stateT <= 0 && dist < 9) {
            e.state = 1;
            e.stateT = 0.75;
            e.aimX = nx;
            e.aimZ = nz;
            addEffect(world, "dashline", e.x, e.z, 0.75, { y: p.floorY, x2: e.x + nx * 9, z2: e.z + nz * 9, color: "#ff3333", radius: e.radius });
          }
        } else if (e.state === 1) {
          vx = vz = 0;
          if (e.stateT <= 0) {
            e.state = 2;
            e.stateT = 0.85;
          }
        } else {
          vx = e.aimX * DIVE_SPEED;
          vz = e.aimZ * DIVE_SPEED;
          if (e.stateT <= 0) {
            e.state = 0;
            e.stateT = world.rng.range(2, 3.2);
          }
        }
        break;
      case "strafer": {
        // keeps flying circles around you
        const side = e.id % 2 ? 1 : -1;
        const pull = Math.max(-1, Math.min(1, (dist - 6.5) / 2));
        vx = (nx * pull - nz * side * (1 - Math.abs(pull) * 0.6)) * speed;
        vz = (nz * pull + nx * side * (1 - Math.abs(pull) * 0.6)) * speed;
        e.shootT -= dt;
        if (e.shootT <= 0 && dist < 11) {
          e.shootT = world.rng.range(2.2, 3) / (e.elite ? 1.6 : 1);
          fan(world, e, e.elite ? 5 : 3, 0.3, 6.5);
        }
        break;
      }
      case "bomber":
        // hangs over your head and drops things on it
        if (dist < 0.6) vx = vz = 0;
        e.shootT -= dt;
        if (e.shootT <= 0 && dist < 2.5) {
          e.shootT = world.rng.range(1.5, 2.2) / (e.elite ? 1.6 : 1);
          dropBomb(world, e);
        }
        break;
      case "boss":
        if (getTheme() === "cat") ({ vx, vz } = updateBoss(world, e, dt, nx, nz, dist));
        else updateOldBoss(world, e, dt);
        break;
      default:
        break;
    }

    if (e.form === "copy") {
      ({ vx, vz } = updateCopy(world, e, dt, nx, nz, dist));
      if (e.dead) continue;
    }

    // Knockback decays quickly.
    if (flying || e.boss) {
      e.x += (vx + e.kbX) * dt;
      e.z += (vz + e.kbZ) * dt;
    } else {
      moveGround(world.terrain, e, (vx + e.kbX) * dt, (vz + e.kbZ) * dt);
    }
    const decay = Math.exp(-dt * 9);
    e.kbX *= decay;
    e.kbZ *= decay;

    if (flying) {
      // hover over whatever is below, and stay above a player on a roof
      const diving = e.def.behavior === "diver" && e.state === 2;
      const over = Math.max(world.solids.surfaceAt(e.x, e.z, e.radius + 0.5), p.floorY);
      const want = diving ? p.floorY + 0.25 : over + (e.def.hover ?? 0);
      const rate = (diving ? 6 : CLIMB) * dt;
      e.y = Math.max(world.solids.floorAt(e.x, e.z, 0.1, e.y), e.y + Math.max(-rate, Math.min(rate, want - e.y)));
    } else e.y = groundUnder(world, e.x, e.z);

    if (e.ai && (e.ai.hidden || e.ai.lift > 1.2)) continue;
    if (tryStomp(world, e, dist, bodyHeight(e))) continue;
    if (touchesPlayer(world, e, dist)) {
      if (e.boss && touchBoss(world, e, dt, vx, vz, dist)) continue;
      if (hurtPlayer(world, e.damage) || thorns > 0) {
        if (thorns > 0 && e.contactT <= 0) {
          e.contactT = 0.4;
          hitEnemy(world, e, (10 + threatTime(world) / 12) * thorns, { raw: true, knockback: 1.5 });
        }
      }
    }
  }

  separateAndCollide(world);
}

/** The KL theme's one boss: rings, fans, spirals and interns in turn. */
function updateOldBoss(world: World, e: Enemy, dt: number): void {
  e.patternT -= dt;
  e.shootT -= dt;
  const phase2 = e.hp < e.maxHp * 0.5;
  if (e.patternT <= 0) {
    e.state = (e.state + 1) % 4;
    e.patternT = phase2 ? 3.2 : 4.2;
    e.stateT = 0;
    const names = [tr("画大饼！", "Empty promises!"), tr("KPI 扇形攻击！", "KPI fan attack!"), tr("加班螺旋！", "Overtime spiral!"), tr("召唤实习生！", "Summon the interns!")];
    addEffect(world, "text", e.x, e.z - 2.2, 0.9, { text: names[e.state] ?? "", color: "#ffd700", big: true });
    e.shootT = 0.6; // telegraph before firing
  }
  if (e.shootT > 0) return;
  e.stateT += dt;
  switch (e.state) {
    case 0: // radial bursts
      radial(world, e, phase2 ? 22 : 16, 4.5, e.stateT * 2);
      e.shootT = 1.1;
      break;
    case 1: // aimed fans
      fan(world, e, phase2 ? 7 : 5, 0.7, 6.5);
      e.shootT = 0.55;
      break;
    case 2: // rotating spiral
      for (let k = 0; k < (phase2 ? 3 : 2); k++) {
        fireBullet(world, e, e.stateT * 4.2 + (k * TAU) / (phase2 ? 3 : 2), 5);
      }
      e.shootT = 0.09;
      break;
    case 3: // minions
      for (let i = 0; i < (phase2 ? 8 : 5); i++) {
        const a = world.rng.range(0, TAU);
        spawnEnemy(world, "basic", e.x + Math.cos(a) * 2.5, e.z + Math.sin(a) * 2.5, { label: () => tr("实习生", "Intern") });
      }
      e.shootT = 99;
      break;
  }
}

function separateAndCollide(world: World): void {
  const enemies = world.enemies;
  for (let i = 0; i < enemies.length; i++) {
    const a = enemies[i];
    if (!a || a.dead) continue;
    world.grid.query(a.x, a.z, a.radius * 2 + 0.5, (j) => {
      if (j <= i) return;
      const b = enemies[j];
      if (!b || b.dead) return;
      if (Math.abs(a.y - b.y) > 1.2) return;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const rr = (a.radius + b.radius) * 0.9;
      const d2 = dx * dx + dz * dz;
      if (d2 >= rr * rr || d2 < 1e-8) return;
      const d = Math.sqrt(d2);
      const push = (rr - d) * 0.5;
      const ux = dx / d;
      const uz = dz / d;
      const wa = a.boss ? 0 : b.boss ? 1 : 0.5; // a crowd cannot hold a boss back
      a.x -= ux * push * 2 * wa;
      a.z -= uz * push * 2 * wa;
      b.x += ux * push * 2 * (1 - wa);
      b.z += uz * push * 2 * (1 - wa);
    });
  }
  for (const e of enemies) {
    if (e.dead) continue;
    // Big mobs squeeze between parked cars; the boss wades through anything lower than a wall.
    if (isFlying(e)) world.solids.pushOut(e, e.radius, e.y - 0.3, 1, true);
    // a wide boss squeezes a little into the corners of an aisle instead of getting stuck there
    // and, like the smaller mobs whose paths it follows, fits under roofs
    else if (e.boss && world.mode === "stage") world.solids.pushOut(e, Math.min(0.7, e.radius), heightAt(world.terrain, e.x, e.z) + BOSS_WADES, BODY_HEIGHT - BOSS_WADES);
    else if (e.boss) world.solids.pushOut(e, e.radius, heightAt(world.terrain, e.x, e.z) + BOSS_WADES, 1);
    else world.solids.pushOut(e, Math.min(0.45, e.radius), heightAt(world.terrain, e.x, e.z));
    // Separation must not shove ground units up or down cliffs.
    if (!isFlying(e) && !e.boss && !canStep(world.terrain, e.px, e.pz, e.x, e.z)) {
      const tx = e.x;
      const tz = e.z;
      e.x = e.px;
      e.z = e.pz;
      moveGround(world.terrain, e, tx - e.px, tz - e.pz);
    }
    const lim = MAP_HALF - e.radius;
    e.x = Math.max(-lim, Math.min(lim, e.x));
    e.z = Math.max(-lim, Math.min(lim, e.z));
  }
}

export function updateEnemyBullets(world: World, dt: number): void {
  const p = world.player;
  for (const b of world.enemyBullets) {
    if (b.dead) continue;
    b.px = b.x;
    b.pz = b.z;
    b.py = b.y;
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || Math.abs(b.x) > MAP_HALF || Math.abs(b.z) > MAP_HALF) {
      b.dead = true;
      continue;
    }
    if (b.blast > 0) {
      b.vy -= BOMB_FALL * dt;
      const floor = world.solids.floorAt(b.x, b.z, 0.1, b.y);
      if (b.y <= floor + 0.1) {
        b.dead = true;
        addEffect(world, "explosion", b.x, b.z, 0.35, { y: floor, radius: b.blast, color: b.color });
        if (Math.hypot(p.x - b.x, p.z - b.z) < b.blast + p.radius * 0.5 && Math.abs(p.y - floor) < 1) hurtPlayer(world, b.damage);
      }
      continue;
    }
    // Cars, walls, trunks and cliffs give cover.
    if (!glide(world.solids, b)) {
      b.dead = true;
      addEffect(world, "puff", b.px, b.pz, 0.2, { y: b.y, color: b.color });
      continue;
    }
    const rr = b.radius + p.radius * 0.8;
    const dx = b.x - p.x;
    const dz = b.z - p.z;
    if (dx * dx + dz * dz < rr * rr && b.y > p.y - 0.1 && b.y < p.y + BODY_HEIGHT * bodyScale(world)) {
      if (hurtPlayer(world, b.damage)) {
        b.dead = !b.pierce;
        if (b.slow) {
          p.slowAmt = Math.max(p.slowAmt, b.slow);
          p.slowT = Math.max(p.slowT, 1.2);
        }
      }
    }
  }
  world.enemyBullets = world.enemyBullets.filter((b) => !b.dead);
}
