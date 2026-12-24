import { RED_BY_ID } from "../content/rarity";
import { TAU, angleDiff } from "../core/math";
import { hitEnemy } from "./combat";
import { addEffect, nextId, toast } from "./entities";
import { maxHpOf } from "./stats";
import type { World } from "./types";
import { tr } from "../../i18n/lang";

/**
 * The red (mythic) powers. One per run, long cooldowns. The active ones are released
 * with Q when ready: the world freezes for a cinematic beat (WINDUP), then the power
 * lands. Nine Lives stays passive (it saves you when you would die).
 */
export const WINDUP = 0.8;
const RAINBOW = ["#ff3b3b", "#ff9f1a", "#ffe066", "#4cd964", "#4aa8ff", "#b46cff"];
const NYAN_RANGE = 16;
const NYAN_TIME = 1.6;

export function giveRed(world: World, id: string): void {
  if (world.red || !RED_BY_ID[id]) return;
  // first trigger comes fairly soon so the player sees what they picked
  // ready straight away so the player can try it
  world.red = { id, cd: 0, activeT: 0, angle: 0, windup: 0 };
}

function cinematic(world: World, id: string): void {
  world.screenFx.push({ id: nextId(world), kind: "red", redId: id });
  if (world.screenFx.length > 6) world.screenFx.shift();
  world.screenShake = 1;
}

/** Damage that grows with the run so a red stays strong late. */
const scaled = (world: World, base: number) => base * (1 + world.player.level * 0.12);

export function updateRed(world: World, dt: number): void {
  const r = world.red;
  if (!r) return;
  const def = RED_BY_ID[r.id];
  if (!def) return;
  const pl = world.player;
  r.cd = Math.max(0, r.cd - dt);

  if (r.activeT > 0) {
    r.activeT -= dt;
    if (r.id === "nyan") {
      const prev = r.angle;
      r.angle += (TAU / NYAN_TIME) * dt;
      const mid = (prev + r.angle) / 2;
      const half = (r.angle - prev) / 2 + 0.12;
      for (const e of world.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - pl.x, e.z - pl.z);
        if (d > NYAN_RANGE) continue;
        if (Math.abs(angleDiff(Math.atan2(e.z - pl.z, e.x - pl.x), mid)) <= half) hitEnemy(world, e, scaled(world, 70), { knockback: 3, fromX: pl.x, fromZ: pl.z });
      }
      RAINBOW.forEach((c, k) => {
        const a = r.angle - k * 0.035;
        addEffect(world, "beam", pl.x, pl.z, 0.22, { x2: pl.x + Math.cos(a) * NYAN_RANGE, z2: pl.z + Math.sin(a) * NYAN_RANGE, color: c, radius: 1.6 });
      });
    }
    if (r.activeT <= 0) r.activeT = 0;
  }

}

/** Is the red power ready to release with Q? */
export const redReady = (world: World): boolean => !!world.red && world.red.id !== "ninelives" && world.red.cd <= 0 && world.red.windup <= 0 && world.red.activeT <= 0;

/** Q pressed: start the cinematic freeze. */
export function releaseRed(world: World): boolean {
  const r = world.red;
  if (!r || !redReady(world)) return false;
  r.cd = RED_BY_ID[r.id]!.cooldown;
  r.windup = WINDUP;
  cinematic(world, r.id);
  return true;
}

/**
 * Runs instead of the normal step while the cinematic freeze is on.
 * Returns true while the world should stay frozen.
 */
export function redFreeze(world: World, dt: number): boolean {
  const r = world.red;
  if (!r || r.windup <= 0) return false;
  r.windup -= dt;
  for (const e of world.enemies) {
    e.px = e.x;
    e.pz = e.z;
  }
  for (const b of world.enemyBullets) {
    b.px = b.x;
    b.pz = b.z;
  }
  world.player.px = world.player.x;
  world.player.pz = world.player.z;
  if (r.windup > 0) return true;
  r.windup = 0;
  land(world, r.id);
  return false;
}

function land(world: World, id: string): void {
  const r = world.red!;
  const pl = world.player;
  world.screenShake = 1;
  switch (id) {
    case "catgod": {
      const R = 12;
      for (const e of world.enemies) {
        if (e.dead || Math.hypot(e.x - pl.x, e.z - pl.z) > R) continue;
        addEffect(world, "strike", e.x, e.z, 0.6, { radius: 1.2, color: "#ffc531" });
        hitEnemy(world, e, scaled(world, e.boss ? 120 : 220), { knockback: 6, fromX: pl.x, fromZ: pl.z });
      }
      addEffect(world, "explosion", pl.x, pl.z, 1.4, { radius: R, color: "#ffc531" });
      addEffect(world, "ring", pl.x, pl.z, 1.1, { radius: R, color: "#ff3b3b" });
      addEffect(world, "ring", pl.x, pl.z, 0.8, { radius: R * 0.6, color: "#ffffff" });
      break;
    }
    case "nyan":
      r.activeT = NYAN_TIME;
      r.angle = pl.facing;
      break;
    case "zawarudo":
      r.activeT = 4;
      addEffect(world, "ring", pl.x, pl.z, 1.2, { radius: 30, color: "#ff3b3b" });
      toast(world, tr("盯——（时间停止 4 秒）", "Staaare... (time stopped, 4 s)"), "#ff3b3b");
      break;
    case "catnip":
      r.activeT = 6;
      pl.hp = Math.min(maxHpOf(world.stats), pl.hp + maxHpOf(world.stats) * 0.3);
      addEffect(world, "ring", pl.x, pl.z, 1, { radius: 8, color: "#7CFC00" });
      toast(world, tr("🌿 猫薄荷狂欢！", "🌿 Catnip frenzy!"), "#7CFC00");
      break;
    case "ninelives":
      for (const e of world.enemies) {
        if (e.dead || Math.hypot(e.x - pl.x, e.z - pl.z) > 7) continue;
        hitEnemy(world, e, scaled(world, 60), { knockback: 9, fromX: pl.x, fromZ: pl.z });
      }
      addEffect(world, "ring", pl.x, pl.z, 1, { radius: 7, color: "#ff3b3b" });
      break;
  }
}

/** Time stop: enemies and enemy bullets don't move. */
export const timeStopped = (world: World): boolean => world.red?.id === "zawarudo" && world.red.activeT > 0;
/** Catnip frenzy: weapons cool down twice as fast and you run faster. */
export const frenzy = (world: World): boolean => world.red?.id === "catnip" && world.red.activeT > 0;

/** Nine Lives: called when the player would die. Returns true if saved. */
export function tryNineLives(world: World): boolean {
  const r = world.red;
  if (!r || r.id !== "ninelives" || r.cd > 0) return false;
  r.cd = RED_BY_ID.ninelives!.cooldown;
  const pl = world.player;
  pl.hp = maxHpOf(world.stats);
  pl.invulnT = 3 + WINDUP;
  r.windup = WINDUP;
  cinematic(world, "ninelives");
  toast(world, tr("😼 九条命：复活！", "😼 Nine Lives: revived!"), "#ff3b3b");
  return true;
}
