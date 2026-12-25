import { MAX_WEAPON_LEVEL, WEAPON_BY_ID, weaponParamsAt } from "../content/weapons";
import type { WeaponDef, WeaponParams } from "../content/types";
import { TAU, angleDiff } from "../core/math";
import { doubleCastChance } from "./gear";
import { areaMult, cooldownMult, flagCount, hpCap, maxHpOf, stackRadius } from "./stats";
import { CHEST, addEffect, makeShot, nextId, toast, threatTime } from "./entities";
import { healPercent } from "./heal";
import { glide } from "./solids";
import { heightAt } from "./terrain";
import { explode, hitEnemy, hurtPlayer } from "./combat";
import { getTheme } from "../content/theme";
import type { Enemy, OwnedWeapon, Shot, World } from "./types";
import { tr } from "../../i18n/lang";
import { weaponColor, weaponGlyph } from "../../i18n/content";

interface Effective extends WeaponParams {
  awakened: boolean;
}

/** Attack speed has no limit, but no weapon fires more often than this. */
const MIN_COOLDOWN = 0.1;
/** A second shot from Lickable Treats follows this soon. */
const AGAIN_AFTER = 0.12;

export function effectiveParams(world: World, w: OwnedWeapon, def: WeaponDef): Effective {
  const p = weaponParamsAt(def, w.level);
  return {
    ...p,
    cooldown: Math.max(MIN_COOLDOWN, p.cooldown * cooldownMult(world.stats)),
    area: p.area * areaMult(world.stats),
    // the first extra projectile is free, more of them share the damage
    damage: p.damage * 0.97 ** Math.max(0, Math.floor(world.stats.amount) - 1),
    count: Math.floor(p.count + 1e-6) + Math.max(0, Math.floor(world.stats.amount)),
    awakened: w.level >= MAX_WEAPON_LEVEL,
  };
}

export function nearestEnemy(world: World, x: number, z: number, maxR = 30, exclude?: Set<number>): Enemy | null {
  let best: Enemy | null = null;
  let bestD = maxR * maxR;
  for (const e of world.enemies) {
    if (e.dead || exclude?.has(e.id)) continue;
    const dx = e.x - x;
    const dz = e.z - z;
    const d = dx * dx + dz * dz;
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

/** Like nearestEnemy, but prefers one that is not hiding behind a car or a wall. */
function nearestInSight(world: World, x: number, y: number, z: number, maxR: number, exclude?: Set<number>): Enemy | null {
  let best: Enemy | null = null;
  let bestD = maxR * maxR;
  for (const e of world.enemies) {
    if (e.dead || exclude?.has(e.id)) continue;
    const dx = e.x - x;
    const dz = e.z - z;
    const d = dx * dx + dz * dz;
    if (d < bestD && world.solids.clear(x, y, z, e.x, e.y + CHEST, e.z)) {
      bestD = d;
      best = e;
    }
  }
  return best ?? nearestEnemy(world, x, z, maxR, exclude);
}

/** Weapons reach this far up and down: a hovering mob, yes; the street from a rooftop, no. */
const REACH = 2.7;

function enemiesWithin(world: World, x: number, y: number, z: number, r: number, reach = REACH): Enemy[] {
  const out: Enemy[] = [];
  world.grid.query(x, z, r + 1.5, (i) => {
    const e = world.enemies[i];
    if (!e || e.dead || Math.abs(e.y - y) > reach) return;
    const dx = e.x - x;
    const dz = e.z - z;
    const rr = r + e.radius;
    if (dx * dx + dz * dz <= rr * rr) out.push(e);
  });
  return out;
}

function randomEnemyNear(world: World, r: number): Enemy | null {
  const p = world.player;
  const list = world.enemies.filter((e) => !e.dead && Math.abs(e.x - p.x) < r && Math.abs(e.z - p.z) < r);
  return list.length ? world.rng.pick(list) : null;
}

function aimAngle(world: World, t = aimTarget(world)): number {
  const p = world.player;
  return t ? Math.atan2(t.z - p.z, t.x - p.x) : p.facing;
}

function aimTarget(world: World): Enemy | null {
  const p = world.player;
  return nearestInSight(world, p.x, p.y + CHEST, p.z, 18);
}

export function updateWeapons(world: World, dt: number): void {
  for (const w of world.weapons) {
    const def = WEAPON_BY_ID[w.id];
    if (!def) continue;
    const p = effectiveParams(world, w, def);
    w.cooldownT -= dt;

    if (def.archetype === "orbit") {
      maintainOrbit(world, w, def, p);
      continue;
    }
    if (w.extraT > 0) {
      w.extraT -= dt;
      if (w.extraT <= 0 && def.archetype === "nova") fireNova(world, def, p);
    }
    if (w.cooldownT > 0) continue;
    if (def.archetype === "heal") {
      const pl = world.player;
      const share = pl.hp / maxHpOf(world.stats);
      if (pl.hp >= hpCap(world)) continue; // stays ready until it is needed
      w.cooldownT = p.cooldown;
      world.lastCast[w.id] = world.time;
      healPercent(world, (p.heal / 100) * (p.awakened && share < 0.5 ? 2 : 1));
      addEffect(world, "ring", pl.x, pl.z, 0.6, { y: pl.y, radius: 1.5, color: weaponColor(def) });
      continue;
    }
    w.cooldownT = p.cooldown;
    world.player.attackT = 0;
    world.lastCast[w.id] = world.time;
    fire(world, w, def, p);
    if (w.cooldownT > AGAIN_AFTER && world.rng.chance(doubleCastChance(world))) w.cooldownT = AGAIN_AFTER;
  }
}

function fire(world: World, w: OwnedWeapon, def: WeaponDef, p: Effective): void {
  const pl = world.player;
  switch (def.archetype) {
    case "projectile":
      fireProjectiles(world, def, p);
      break;
    case "aura": {
      const dmg = p.awakened ? p.damage * 2 : p.damage;
      for (const e of enemiesWithin(world, pl.x, pl.y, pl.z, p.area)) {
        hitEnemy(world, e, dmg, { slow: p.slow, slowDur: 0.6 });
      }
      break;
    }
    case "arc":
    case "cone": {
      const dirs = [pl.facing];
      const fullCircle = p.awakened && def.id === "horn";
      if (p.awakened && def.id === "rotan") dirs.push(pl.facing + Math.PI);
      const arc = fullCircle ? TAU : ((def.arcDeg ?? 90) * Math.PI) / 180;
      for (const dir of dirs) {
        addEffect(world, "arc", pl.x, pl.z, 0.18, { radius: p.area, angle: dir, arc, color: weaponColor(def), text: weaponGlyph(def), weaponId: def.id });
        for (const e of enemiesWithin(world, pl.x, pl.y, pl.z, p.area)) {
          const a = Math.atan2(e.z - pl.z, e.x - pl.x);
          if (fullCircle || Math.abs(angleDiff(a, dir)) <= arc / 2 + 0.15) {
            const freeze = p.awakened && def.id === "aircond";
            hitEnemy(world, e, p.damage, {
              knockback: p.knockback,
              slow: freeze ? 0.95 : p.slow,
              slowDur: freeze ? 1.5 : 1.2,
            });
          }
        }
      }
      break;
    }
    case "strike": {
      const n = p.awakened ? p.count * 2 : p.count;
      for (let i = 0; i < n; i++) {
        const t = randomEnemyNear(world, 13);
        if (!t) break;
        addEffect(world, "strike", t.x, t.z, 0.4, { y: t.y, radius: p.area, color: weaponColor(def), text: weaponGlyph(def), weaponId: def.id });
        for (const e of enemiesWithin(world, t.x, t.y, t.z, p.area)) hitEnemy(world, e, p.damage);
      }
      break;
    }
    case "lob": {
      const n = p.count + (p.awakened ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const t = randomEnemyNear(world, 10);
        const tx = t ? t.x : pl.x + world.rng.range(-5, 5);
        const tz = t ? t.z : pl.z + world.rng.range(-5, 5);
        makeShot(world, {
          weaponId: def.id,
          kind: "lob",
          glyph: weaponGlyph(def),
          color: weaponColor(def),
          x: pl.x,
          z: pl.z,
          sx: pl.x,
          sz: pl.z,
          tx,
          tz,
          ty: t ? t.y : world.solids.floorAt(tx, tz, 0.1, pl.y),
          life: 0.7,
          damage: p.damage,
          explodeRadius: p.area,
          zoneDuration: p.duration,
          knockback: p.knockback,
        });
      }
      break;
    }
    case "rain": {
      const n = p.awakened ? p.count * 2 : p.count;
      for (let i = 0; i < n; i++) {
        const t = world.rng.chance(0.6) ? randomEnemyNear(world, 9) : null;
        const tx = t ? t.x : pl.x + world.rng.range(-8, 8);
        const tz = t ? t.z : pl.z + world.rng.range(-8, 8);
        makeShot(world, {
          weaponId: def.id,
          kind: "fall",
          glyph: weaponGlyph(def),
          color: weaponColor(def),
          x: tx,
          z: tz,
          sx: tx,
          sz: tz,
          tx,
          tz,
          ty: t ? t.y : world.solids.surfaceAt(tx, tz),
          life: 0.55 + world.rng.range(0, 0.35),
          damage: p.damage,
          explodeRadius: p.area,
          knockback: p.knockback,
        });
      }
      break;
    }
    case "boomerang": {
      const base = aimAngle(world);
      const n = p.count + (p.awakened ? 2 : 0);
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * 0.45;
        makeShot(world, {
          weaponId: def.id,
          kind: "boomerang",
          glyph: weaponGlyph(def),
          color: weaponColor(def),
          x: pl.x,
          z: pl.z,
          vx: Math.cos(a) * p.speed,
          vz: Math.sin(a) * p.speed,
          radius: p.area,
          damage: p.damage,
          pierce: 999,
          life: p.duration * 2.2,
          hitInterval: 0.4,
          knockback: p.knockback,
        });
      }
      break;
    }
    case "beam": {
      const base = aimAngle(world);
      const n = p.count + (p.awakened ? 2 : 0);
      const dirs = Array.from({ length: n }, (_, i) => base + (i - (n - 1) / 2) * 0.45);
      const width = 0.55;
      if (def.id === "tehtarik" && getTheme() === "cat") {
        world.screenFx.push({ id: nextId(world), kind: "sigma" });
        if (world.screenFx.length > 4) world.screenFx.shift();
      }
      for (const a of dirs) {
        const x2 = pl.x + Math.cos(a) * p.area;
        const z2 = pl.z + Math.sin(a) * p.area;
        addEffect(world, "beam", pl.x, pl.z, 0.25, { x2, z2, radius: width, color: weaponColor(def), text: weaponGlyph(def), weaponId: def.id });
        for (const e of world.enemies) {
          if (e.dead || Math.abs(e.y - pl.y) > REACH) continue;
          if (distToSegment(e.x, e.z, pl.x, pl.z, x2, z2) <= width + e.radius) {
            hitEnemy(world, e, p.damage, { knockback: p.knockback });
          }
        }
      }
      break;
    }
    case "nova":
      fireNova(world, def, p);
      if (p.awakened) w.extraT = 0.35;
      break;
    case "dashby": {
      const n = p.count + (p.awakened ? 2 : 0);
      const a = world.rng.range(0, TAU);
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * 2.2 + world.rng.range(-1, 1);
        const sx = pl.x - dx * 18 - dz * off;
        const sz = pl.z - dz * 18 + dx * off;
        makeShot(world, {
          weaponId: def.id,
          kind: "dashby",
          glyph: weaponGlyph(def),
          color: weaponColor(def),
          x: sx,
          z: sz,
          vx: dx * p.speed,
          vz: dz * p.speed,
          radius: p.area,
          damage: p.damage,
          pierce: 999,
          life: 36 / p.speed,
          knockback: p.knockback,
        });
      }
      break;
    }
    case "zone": {
      const area = p.awakened ? p.area * 1.6 : p.area;
      for (let i = 0; i < p.count; i++) {
        const t = randomEnemyNear(world, 6);
        const x = t ? t.x : pl.x + world.rng.range(-4, 4);
        const z = t ? t.z : pl.z + world.rng.range(-4, 4);
        world.zones.push({
          id: nextId(world),
          x,
          z,
          radius: area,
          damage: p.damage,
          tickT: 0,
          interval: 0.5,
          life: p.duration,
          maxLife: p.duration,
          color: weaponColor(def),
          burn: !!def.burn,
          slow: 0,
          ...(def.id === "sambal" && getTheme() === "cat" ? { poop: true } : {}),
        });
      }
      break;
    }
    case "orbit":
    case "heal":
      break;
  }
}

function fireNova(world: World, def: WeaponDef, p: Effective): void {
  const pl = world.player;
  makeShot(world, {
    weaponId: def.id,
    kind: "wave",
    glyph: weaponGlyph(def),
    color: weaponColor(def),
    x: pl.x,
    z: pl.z,
    sx: pl.x,
    sz: pl.z,
    radius: 0.5,
    explodeRadius: p.area,
    damage: p.damage,
    pierce: 999,
    life: 0.45,
    knockback: p.knockback,
  });
}

function fireProjectiles(world: World, def: WeaponDef, p: Effective): void {
  const pl = world.player;
  let angles: number[] = [];
  let climb = 0;
  const n = p.count;
  if (def.aim === "radial") {
    const off = world.time * 0.7;
    for (let i = 0; i < n; i++) angles.push(off + (i / n) * TAU);
  } else if (def.aim === "random") {
    for (let i = 0; i < n; i++) angles.push(world.rng.range(0, TAU));
  } else {
    const t = def.aim === "facing" ? null : aimTarget(world);
    const base = def.aim === "facing" ? pl.facing : aimAngle(world, t);
    // shoot up at things in the air and down from a roof
    if (t) climb = (t.y - pl.y) / Math.max(1, Math.hypot(t.x - pl.x, t.z - pl.z));
    for (let i = 0; i < n; i++) angles.push(base + (i - (n - 1) / 2) * 0.16);
    if (p.awakened && def.id === "karaoke") angles = angles.concat(angles.map((a) => a + Math.PI));
  }
  let pierce = p.pierce;
  if (p.awakened && (def.id === "goodmorning" || def.id === "chalk")) pierce += 2;
  const bounce = (def.bounce ?? 0) + (p.awakened && def.id === "slipper" ? 3 : 0);
  const lottery = def.lottery ? (p.awakened ? 8 : 4) : 0;
  const explodeR = def.explodeRadius ? def.explodeRadius * areaMult(world.stats) * (p.awakened ? 1.6 : 1) : 0;
  angles.forEach((a, i) => {
    makeShot(world, {
      weaponId: def.id,
      kind: def.homing ? "homing" : "normal",
      glyph: weaponGlyph(def),
      color: weaponColor(def),
      x: pl.x + Math.cos(a) * 0.4,
      z: pl.z + Math.sin(a) * 0.4,
      vx: Math.cos(a) * p.speed,
      vz: Math.sin(a) * p.speed,
      vy: climb * p.speed,
      radius: p.area,
      damage: p.damage,
      pierce,
      bounce,
      lottery,
      explodeRadius: explodeR,
      life: p.duration > 0 ? p.duration : 2.2,
      knockback: p.knockback,
      hitInterval: pierce > 50 ? 0.5 : Infinity,
      // Stagger multi-shots slightly so they do not overlap perfectly.
      orbitAngle: i,
    });
  });
}

function maintainOrbit(world: World, w: OwnedWeapon, def: WeaponDef, p: Effective): void {
  const pl = world.player;
  const desired = p.count + (p.awakened ? 2 : 0);
  const active = world.shots.filter((s) => !s.dead && s.weaponId === def.id);
  const permanent = def.base.duration > 1000;
  if (permanent) {
    if (active.length === desired) {
      for (const s of active) s.damage = p.damage;
      return;
    }
    for (const s of active) s.dead = true;
  } else {
    if (active.length > 0) return;
    if (w.cooldownT > 0) return;
    w.cooldownT = p.cooldown + p.duration;
  }
  const duration = permanent ? 1e9 : p.duration * (p.awakened ? 1.5 : 1);
  for (let i = 0; i < desired; i++) {
    makeShot(world, {
      weaponId: def.id,
      kind: "orbit",
      glyph: weaponGlyph(def),
      color: weaponColor(def),
      x: pl.x,
      z: pl.z,
      orbitAngle: (i / desired) * TAU,
      orbitRadius: p.area,
      orbitSpeed: p.speed,
      radius: permanent ? 0.7 : 0.55,
      damage: p.damage,
      pierce: 999,
      life: duration,
      hitInterval: permanent ? 0.6 : 0.4,
      knockback: p.knockback,
    });
  }
}

export function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

// ---------------------------------------------------------------- shots

export function updateShots(world: World, dt: number): void {
  const pl = world.player;
  for (const s of world.shots) {
    if (s.dead) continue;
    s.px = s.x;
    s.pz = s.z;
    s.py = s.y;
    s.life -= dt;
    const age = s.maxLife - s.life;

    switch (s.kind) {
      case "orbit":
        s.orbitAngle += s.orbitSpeed * dt;
        s.x = pl.x + Math.cos(s.orbitAngle) * s.orbitRadius;
        s.z = pl.z + Math.sin(s.orbitAngle) * s.orbitRadius;
        s.y = pl.y + CHEST;
        break;
      case "lob":
      case "fall": {
        const t = Math.min(1, age / s.maxLife);
        s.x = s.sx + (s.tx - s.sx) * t;
        s.z = s.sz + (s.tz - s.sz) * t;
        s.y = s.sy + (s.ty - s.sy) * t;
        if (s.life <= 0) {
          s.dead = true;
          explode(world, s.tx, s.tz, s.explodeRadius, s.damage, s.color, s.ty);
          if (s.zoneDuration > 0) {
            world.zones.push({
              id: nextId(world),
              x: s.tx,
              z: s.tz,
              radius: s.explodeRadius * 0.8,
              damage: s.damage * 0.2,
              tickT: 0.25,
              interval: 0.5,
              life: s.zoneDuration,
              maxLife: s.zoneDuration,
              color: s.color,
              burn: false,
              slow: 0.2,
            });
          }
        }
        continue;
      }
      case "wave": {
        const t = Math.min(1, age / s.maxLife);
        s.radius = 0.5 + (s.explodeRadius - 0.5) * t;
        s.x = s.sx;
        s.z = s.sz;
        for (const e of enemiesWithin(world, s.x, s.y - CHEST, s.z, s.radius)) {
          if (s.hitCd.has(e.id)) continue;
          s.hitCd.set(e.id, Infinity);
          hitEnemy(world, e, s.damage, { knockback: s.knockback, fromX: s.x, fromZ: s.z });
        }
        if (s.life <= 0) s.dead = true;
        continue;
      }
      case "boomerang":
        if (age > s.maxLife * 0.42) {
          const dx = pl.x - s.x;
          const dz = pl.z - s.z;
          const d = Math.hypot(dx, dz) || 1;
          const sp = Math.hypot(s.vx, s.vz);
          s.vx += ((dx / d) * sp * 1.15 - s.vx) * Math.min(1, dt * 6);
          s.vz += ((dz / d) * sp * 1.15 - s.vz) * Math.min(1, dt * 6);
          s.y += (pl.y + CHEST - s.y) * Math.min(1, dt * 4);
          if (d < 0.8) s.dead = true;
        }
        s.x += s.vx * dt;
        s.z += s.vz * dt;
        break;
      case "homing": {
        const t = nearestInSight(world, s.x, s.y, s.z, 9, s.hitCd.size ? new Set(s.hitCd.keys()) : undefined);
        if (t) {
          const sp = Math.hypot(s.vx, s.vz);
          const dx = t.x - s.x;
          const dz = t.z - s.z;
          const d = Math.hypot(dx, dz) || 1;
          s.vx += ((dx / d) * sp - s.vx) * Math.min(1, dt * 8);
          s.vz += ((dz / d) * sp - s.vz) * Math.min(1, dt * 8);
          s.vy = ((t.y + CHEST - s.y) / Math.max(0.5, d)) * sp;
        } else s.vy = 0;
        s.x += s.vx * dt;
        s.z += s.vz * dt;
        s.y += s.vy * dt;
        break;
      }
      default:
        s.x += s.vx * dt;
        s.z += s.vz * dt;
        s.y += s.vy * dt;
    }

    if (s.life <= 0) {
      s.dead = true;
      continue;
    }

    collideShot(world, s);
    // Things that fly straight hit cars, walls and cliffs. Sound waves, boomerangs and stampedes don't care.
    if (!s.dead && (s.kind === "normal" || s.kind === "homing") && s.pierce < 50 && !glide(world.solids, s)) {
      s.dead = true;
      if (s.explodeRadius > 0) explode(world, s.px, s.pz, s.explodeRadius, s.damage * 0.7, s.color, s.y - CHEST);
      else addEffect(world, "puff", s.px, s.pz, 0.2, { y: s.y, color: s.color });
    }
  }
}

function collideShot(world: World, s: Shot): void {
  world.grid.query(s.x, s.z, s.radius + 1.5, (i) => {
    if (s.dead) return;
    const e = world.enemies[i];
    if (!e || e.dead || Math.abs(e.y + CHEST - s.y) > REACH) return;
    const rr = s.radius + e.radius;
    const dx = e.x - s.x;
    const dz = e.z - s.z;
    if (dx * dx + dz * dz > rr * rr) return;
    const until = s.hitCd.get(e.id);
    if (until !== undefined && until > world.time) return;
    s.hitCd.set(e.id, s.hitInterval === Infinity ? Infinity : world.time + s.hitInterval);

    const mult = s.lottery > 0 ? lotteryRoll(world, s.lottery) : 1;
    if (mult >= 4) addEffect(world, "text", e.x, e.z + 0.5, 0.8, { text: mult >= 8 ? tr("头奖!!", "JACKPOT!!") : tr("中奖!", "Winner!"), color: "#ffd23f", big: true });
    hitEnemy(world, e, s.damage, {
      knockback: s.knockback,
      fromX: s.kind === "orbit" ? world.player.x : s.x - s.vx * 0.05,
      fromZ: s.kind === "orbit" ? world.player.z : s.z - s.vz * 0.05,
      slow: s.slow,
      burn: s.burn,
      mult,
    });

    if (s.explodeRadius > 0 && s.kind === "normal") {
      explode(world, s.x, s.z, s.explodeRadius, s.damage * 0.7, s.color, e.y);
      s.dead = true;
      return;
    }
    if (s.bounce > 0) {
      s.bounce--;
      const next = nearestEnemy(world, s.x, s.z, 8, new Set(s.hitCd.keys()));
      if (next) {
        const sp = Math.hypot(s.vx, s.vz);
        const d = Math.hypot(next.x - s.x, next.z - s.z) || 1;
        s.vx = ((next.x - s.x) / d) * sp;
        s.vz = ((next.z - s.z) / d) * sp;
        s.vy = ((next.y + CHEST - s.y) / Math.max(0.5, d)) * sp;
        s.life = Math.max(s.life, 1);
        return;
      }
    }
    s.pierce--;
    if (s.pierce < 0) s.dead = true;
  });
}

function lotteryRoll(world: World, max: number): number {
  const r = world.rng.next();
  if (max >= 8 && r < 0.04) return 8;
  if (r < 0.12) return 4;
  if (r < 0.35) return 2;
  return 1;
}

export function updateZones(world: World, dt: number): void {
  const pl = world.player;
  for (const z of world.zones) {
    z.life -= dt;
    // stepping in your own litter box pile costs 1 HP, once per pile
    if (z.poop && !z.hitPlayer && pl.grounded && Math.hypot(pl.x - z.x, pl.z - z.z) < Math.max(0.5, z.radius * 0.45)) {
      if (hurtPlayer(world, 1)) {
        z.hitPlayer = true;
        toast(world, tr("踩到了……{poop} -1", "Stepped in it... {poop} -1"), "#c08a4a");
      }
    }
    z.tickT -= dt;
    if (z.tickT > 0) continue;
    z.tickT = z.interval;
    // puddles only bother those standing in them
    for (const e of enemiesWithin(world, z.x, heightAt(world.terrain, z.x, z.z), z.z, z.radius, 1.2)) {
      hitEnemy(world, e, z.damage, { burn: z.burn, slow: z.slow, slowDur: 0.6 });
    }
  }
  world.zones = world.zones.filter((z) => z.life > 0);
}

/** Shockwave when dashing with the Grab helmet. */
export function dashNova(world: World): void {
  const n = flagCount(world, "dashNova");
  if (n === 0) return;
  const pl = world.player;
  makeShot(world, {
    weaponId: "dashNova",
    kind: "wave",
    glyph: "",
    color: "#00b14f",
    x: pl.x,
    z: pl.z,
    sx: pl.x,
    sz: pl.z,
    explodeRadius: 3.2 * stackRadius(n),
    damage: (12 + threatTime(world) / 15) * n,
    pierce: 999,
    life: 0.35,
    knockback: 3,
  });
}

/** Shockwave when landing from a height with Always Lands on Its Feet. */
export function landNova(world: World, fall: number): void {
  const pl = world.player;
  const n = flagCount(world, "landNova");
  if (n === 0) return;
  const power = Math.min(3, fall / 1.7);
  world.screenShake = Math.min(1, world.screenShake + 0.15 * power);
  makeShot(world, {
    weaponId: "landNova",
    kind: "wave",
    color: "#ffd23f",
    x: pl.x,
    z: pl.z,
    explodeRadius: (1.8 + power * 0.9) * stackRadius(n),
    damage: (14 + threatTime(world) / 12) * power * n,
    pierce: 999,
    life: 0.3,
    knockback: 2.5,
  });
}
