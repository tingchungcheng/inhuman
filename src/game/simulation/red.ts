import { RED_BY_ID } from "../content/rarity";
import { TAU, angleDiff } from "../core/math";
import { hitEnemy } from "./combat";
import { addEffect, nextId, toast } from "./entities";
import { maxHpOf } from "./stats";
import type { World } from "./types";
import { tr } from "../../i18n/lang";

/**
 * The red (mythic) powers. One per run, long cooldowns, and each trigger asks the
 * UI for a cinematic via world.screenFx.
 */
const RAINBOW = ["#ff3b3b", "#ff9f1a", "#ffe066", "#4cd964", "#4aa8ff", "#b46cff"];
const NYAN_RANGE = 16;
const NYAN_TIME = 1.6;

export function giveRed(world: World, id: string): void {
  if (world.red || !RED_BY_ID[id]) return;
  // first trigger comes fairly soon so the player sees what they picked
  world.red = { id, cd: id === "ninelives" ? 0 : 4, activeT: 0, angle: 0 };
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
      const c = RAINBOW[Math.floor(world.time * 12) % RAINBOW.length]!;
      addEffect(world, "beam", pl.x, pl.z, 0.18, { x2: pl.x + Math.cos(r.angle) * NYAN_RANGE, z2: pl.z + Math.sin(r.angle) * NYAN_RANGE, color: c, radius: 1.2 });
    }
    if (r.activeT <= 0) r.activeT = 0;
  }

  if (r.id === "ninelives" || r.cd > 0) return;
  r.cd = def.cooldown;
  cinematic(world, r.id);
  switch (r.id) {
    case "catgod": {
      const R = 12;
      for (const e of world.enemies) {
        if (e.dead || Math.hypot(e.x - pl.x, e.z - pl.z) > R) continue;
        hitEnemy(world, e, scaled(world, e.boss ? 120 : 220), { knockback: 6, fromX: pl.x, fromZ: pl.z });
      }
      addEffect(world, "explosion", pl.x, pl.z, 1.2, { radius: R, color: "#ffc531" });
      addEffect(world, "ring", pl.x, pl.z, 1, { radius: R, color: "#ff3b3b" });
      break;
    }
    case "nyan":
      r.activeT = NYAN_TIME;
      r.angle = pl.facing;
      break;
    case "zawarudo":
      r.activeT = 4;
      toast(world, tr("盯——（时间停止 4 秒）", "Staaare... (time stopped, 4 s)"), "#ff3b3b");
      break;
    case "catnip":
      r.activeT = 6;
      pl.hp = Math.min(maxHpOf(world.stats), pl.hp + maxHpOf(world.stats) * 0.3);
      toast(world, tr("🌿 猫薄荷狂欢！", "🌿 Catnip frenzy!"), "#7CFC00");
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
  pl.invulnT = 3;
  for (const e of world.enemies) {
    if (e.dead || Math.hypot(e.x - pl.x, e.z - pl.z) > 7) continue;
    hitEnemy(world, e, scaled(world, 60), { knockback: 9, fromX: pl.x, fromZ: pl.z });
  }
  addEffect(world, "ring", pl.x, pl.z, 1, { radius: 7, color: "#ff3b3b" });
  cinematic(world, "ninelives");
  toast(world, tr("😼 九条命：复活！", "😼 Nine Lives: revived!"), "#ff3b3b");
  return true;
}
