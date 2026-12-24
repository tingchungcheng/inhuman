import { TAU, pointInRect, pushCircleOutOfRect } from "../core/math";
import { addEffect, nextId, spawnEnemy } from "./entities";
import { hitEnemy, hurtPlayer, killEnemy } from "./combat";
import { hasFlag } from "./stats";
import { MAP_HALF } from "./mapgen";
import { moveGround, waypoint } from "./movement";
import { DUMMY_TAG, recordDamage } from "./training";
import { canStep } from "./terrain";
import type { Enemy, World } from "./types";
import { tr } from "../../i18n/lang";
import { enemyBullet } from "../../i18n/content";
import { getTheme } from "../content/theme";

const BULLET_COLOR = "#ff3860";

export function isFlying(e: Enemy): boolean {
  return e.def.behavior === "swarm" || e.def.behavior === "boss";
}

export function fireBullet(world: World, e: Enemy, angle: number, speed: number, glyph?: string): void {
  if (world.enemyBullets.length > 600) return;
  world.enemyBullets.push({
    id: nextId(world),
    x: e.x + Math.cos(angle) * e.radius,
    z: e.z + Math.sin(angle) * e.radius,
    px: e.x,
    pz: e.z,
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

export function updateEnemies(world: World, dt: number): void {
  const p = world.player;
  const thorns = hasFlag(world, "thorns");

  for (const e of world.enemies) {
    if (e.dead) continue;
    e.px = e.x;
    e.pz = e.z;
    e.flashT = Math.max(0, e.flashT - dt);
    e.contactT = Math.max(0, e.contactT - dt);
    if (e.slowT > 0) {
      e.slowT -= dt;
      if (e.slowT <= 0) e.slowAmt = 0;
    }
    if (e.burnT > 0) {
      e.burnT -= dt;
      e.hp -= e.burnDps * dt;
      recordDamage(world, e.burnDps * dt);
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
    // Ground units route around cliffs via stairs.
    const wp = flying ? p : waypoint(world.terrain, e.x, e.z, p.x, p.z);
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
          if (e.stateT <= 0 && dist < 10) {
            e.state = 1;
            e.stateT = 0.7;
            e.aimX = nx;
            e.aimZ = nz;
            addEffect(world, "dashline", e.x, e.z, 0.7, { x2: e.x + nx * 8, z2: e.z + nz * 8, color: "#ff3333", radius: e.radius });
          }
        } else if (e.state === 1) {
          vx = 0;
          vz = 0;
          if (e.stateT <= 0) {
            e.state = 2;
            e.stateT = 0.45;
          }
        } else {
          vx = e.aimX * e.speed * 6;
          vz = e.aimZ * e.speed * 6;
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
      case "boss":
        updateBoss(world, e, dt);
        break;
      default:
        break;
    }

    // Knockback decays quickly.
    if (flying) {
      e.x += (vx + e.kbX) * dt;
      e.z += (vz + e.kbZ) * dt;
    } else {
      moveGround(world.terrain, e, (vx + e.kbX) * dt, (vz + e.kbZ) * dt);
    }
    const decay = Math.exp(-dt * 9);
    e.kbX *= decay;
    e.kbZ *= decay;

    // Contact damage
    const touch = e.radius + p.radius;
    if (dist < touch) {
      if (hurtPlayer(world, e.damage) || thorns) {
        if (thorns && e.contactT <= 0) {
          e.contactT = 0.4;
          hitEnemy(world, e, 10 + world.time / 12, { raw: true, knockback: 1.5 });
        }
      }
    }
  }

  separateAndCollide(world);
}

function updateBoss(world: World, e: Enemy, dt: number): void {
  e.patternT -= dt;
  e.shootT -= dt;
  const phase2 = e.hp < e.maxHp * 0.5;
  if (e.patternT <= 0) {
    e.state = (e.state + 1) % 4;
    e.patternT = phase2 ? 3.2 : 4.2;
    e.stateT = 0;
    const names = getTheme() === "cat"
      ? [tr("打针！", "Shots!"), tr("疫苗扇形攻击！", "Vaccine fan!"), tr("洗澡漩涡！", "Bath whirlpool!"), tr("召唤护士！", "Call the nurses!")]
      : [tr("画大饼！", "Empty promises!"), tr("KPI 扇形攻击！", "KPI fan attack!"), tr("加班螺旋！", "Overtime spiral!"), tr("召唤实习生！", "Summon the interns!")];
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
        spawnEnemy(world, "basic", e.x + Math.cos(a) * 2.5, e.z + Math.sin(a) * 2.5, { label: tr("实习生", "Intern") });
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
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const rr = (a.radius + b.radius) * 0.9;
      const d2 = dx * dx + dz * dz;
      if (d2 >= rr * rr || d2 < 1e-8) return;
      const d = Math.sqrt(d2);
      const push = (rr - d) * 0.5;
      const ux = dx / d;
      const uz = dz / d;
      const wa = a.boss ? 0.05 : b.boss ? 0.95 : 0.5;
      a.x -= ux * push * 2 * wa;
      a.z -= uz * push * 2 * wa;
      b.x += ux * push * 2 * (1 - wa);
      b.z += uz * push * 2 * (1 - wa);
    });
  }
  for (const e of enemies) {
    if (e.dead) continue;
    for (const b of world.buildings) {
      if (Math.abs(e.x - b.rect.x) > b.rect.w / 2 + e.radius + 0.1) continue;
      if (Math.abs(e.z - b.rect.z) > b.rect.d / 2 + e.radius + 0.1) continue;
      const fix = pushCircleOutOfRect(e.x, e.z, e.radius, b.rect);
      if (fix) {
        e.x = fix.x;
        e.z = fix.z;
      }
    }
    // Separation must not shove ground units up or down cliffs.
    if (!isFlying(e) && !canStep(world.terrain, e.px, e.pz, e.x, e.z)) {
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
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.life -= dt;
    if (b.life <= 0 || Math.abs(b.x) > MAP_HALF || Math.abs(b.z) > MAP_HALF) {
      b.dead = true;
      continue;
    }
    // Buildings give cover from enemy bullets.
    for (const bd of world.buildings) {
      if (pointInRect(b.x, b.z, bd.rect)) {
        b.dead = true;
        break;
      }
    }
    if (b.dead) continue;
    const rr = b.radius + p.radius * 0.8;
    const dx = b.x - p.x;
    const dz = b.z - p.z;
    if (dx * dx + dz * dz < rr * rr) {
      if (hurtPlayer(world, b.damage)) b.dead = true;
    }
  }
  world.enemyBullets = world.enemyBullets.filter((b) => !b.dead);
}
