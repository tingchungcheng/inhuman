import { weaponColor } from "../../../i18n/content";
import type { WeaponDef } from "../../content/types";
import { WEAPON_BY_ID } from "../../content/weapons";
import { TAU } from "../../core/math";
import { killEnemy } from "../combat";
import { fireBullet } from "../enemies";
import { addEffect } from "../entities";
import { addHazard } from "../hazards";
import type { Enemy, World } from "../types";
import { effectiveParams } from "../weapons";

/**
 * Photocopies of the player. They hold what the player holds and use it in
 * turn, slower and always with a warning, since the player has to dodge it.
 */

/** Share of the printer's HP that each copy has, and of its damage. */
export const COPY_HP = 0.06;
const COPY_DAMAGE = 0.5;
/** What a copy throws, or marks on the ground, is drawn as the weapon with this id. */
export const COPY_LOOK = "weapon:";

export function makeCopy(world: World, boss: Enemy, c: Enemy, turn: number): void {
  c.form = "copy";
  c.speed = 3.2;
  c.hp = c.maxHp = boss.maxHp * COPY_HP;
  c.damage = boss.damage * COPY_DAMAGE;
  // not all of them at once, and each with another weapon first
  c.state = turn;
  c.shootT = 1 + turn * 0.6;
  addEffect(world, "burst", c.x, c.z, 0.4, { radius: 1, text: "paper" });
}

/** The weapon it uses next. */
export function copyWeapon(world: World, c: Enemy): string | undefined {
  return world.weapons.length ? world.weapons[c.state % world.weapons.length]!.id : undefined;
}

/** Keeps some distance and attacks. Returns where it walks; (nx, nz) is the way to the player. */
export function updateCopy(world: World, c: Enemy, dt: number, nx: number, nz: number, dist: number): { vx: number; vz: number } {
  if (!world.enemies.some((e) => e.def.id === "b_printer" && !e.dead)) {
    // no printer, no copies
    killEnemy(world, c);
    return { vx: 0, vz: 0 };
  }
  const speed = c.speed * (1 - c.slowAmt);
  const side = c.id % 2 ? 1 : -1;
  c.shootT -= dt;
  if (c.shootT <= 0 && dist < 11) {
    const owned = world.weapons[c.state % (world.weapons.length || 1)];
    const def = owned && WEAPON_BY_ID[owned.id];
    if (def) attack(world, c, def, Math.max(1, Math.min(5, effectiveParams(world, owned, def).count)), dist);
    c.state++;
    c.shootT = world.rng.range(1.9, 2.6);
  }
  if (dist > 5) return { vx: nx * speed, vz: nz * speed };
  if (dist < 2.6) return { vx: -nx * speed * 0.8, vz: -nz * speed * 0.8 };
  return { vx: -nz * side * speed * 0.7, vz: nx * side * speed * 0.7 };
}

function attack(world: World, c: Enemy, def: WeaponDef, count: number, dist: number): void {
  const p = world.player;
  const { rng } = world;
  const look = COPY_LOOK + def.id;
  const aim = Math.atan2(p.z - c.z, p.x - c.x);
  const [dx, dz] = [Math.cos(aim), Math.sin(aim)];

  const shoot = (n: number, spread: number, speed: number, life = 4, pierce = false) => {
    for (let i = 0; i < n; i++) {
      const before = world.enemyBullets.length;
      fireBullet(world, c, aim + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0), speed);
      const b = world.enemyBullets[before];
      if (b) Object.assign(b, { look, life, pierce, radius: 0.34, damage: c.damage * 0.8 });
    }
  };
  const mark = (x: number, z: number, radius: number, delay: number, more: { hold?: number; slow?: number; follow?: number } = {}) =>
    addHazard(world, { look, shape: "circle", x, z, radius, delay, damage: c.damage, ...more });
  const near = (i: number, r: number) => {
    const a = rng.range(0, TAU);
    return i ? { x: p.x + Math.cos(a) * rng.range(1.5, r), z: p.z + Math.sin(a) * rng.range(1.5, r) } : p;
  };

  switch (def.archetype) {
    case "projectile":
      shoot(count, Math.min(1.4, count * 0.24), 6.5);
      break;
    case "boomerang":
      shoot(Math.min(3, count), 0.9, 7, 2, true);
      break;
    case "orbit":
      // it lets go of what turns around it
      shoot(8, TAU * (7 / 8), 5, 1.1, true);
      break;
    case "arc":
    case "cone": {
      // a swing at arm's length
      const reach = Math.min(dist, 2.6);
      mark(c.x + dx * reach, c.z + dz * reach, 1.8, 0.7, { slow: def.id === "aircond" ? 0.5 : 0 });
      break;
    }
    case "strike":
    case "lob":
    case "rain":
      for (let i = 0; i < Math.min(3, count); i++) {
        const at = near(i, 3.5);
        mark(at.x, at.z, 1.4, 0.95 + i * 0.12, { follow: i ? undefined : 0.55 });
      }
      break;
    case "zone":
      mark(p.x, p.z, 1.5, 0.95, { hold: 2.5 });
      break;
    case "aura":
      mark(c.x, c.z, 2.3, 0.8, { hold: 1.2, slow: 0.35 });
      break;
    case "beam":
    case "dashby": {
      const from = def.archetype === "beam" ? 0.5 : -6;
      addHazard(world, { look, shape: "line", x: c.x + dx * from, z: c.z + dz * from, x2: c.x + dx * 11, z2: c.z + dz * 11, radius: 0.75, delay: 0.85, damage: c.damage });
      break;
    }
    case "nova":
      addHazard(world, { look, shape: "wave", x: c.x, z: c.z, radius: 0.5, speed: 5.5, reach: 6, delay: 0.5, damage: c.damage });
      break;
    case "heal":
      c.hp = Math.min(c.maxHp, c.hp + c.maxHp * 0.12);
      addEffect(world, "ring", c.x, c.z, 0.6, { y: c.y, radius: 1.3, color: weaponColor(def) });
      break;
  }
}
