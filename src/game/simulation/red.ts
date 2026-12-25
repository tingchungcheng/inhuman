import { healPercent } from "./heal";
import { RED_BY_ID } from "../content/rarity";
import { TAU, angleDiff } from "../core/math";
import { hasNextPhase, stunBoss } from "./bosses/kit";
import { hitEnemy } from "./combat";
import { addEffect, nextId, toast } from "./entities";
import { maxHpOf } from "./stats";
import { GOD_SKIP_FROM, GOD_TOTAL } from "../descent";
import type { InputState, World } from "./types";
import { tr } from "../../i18n/lang";

/**
 * The red (mythic) powers. One per run, long cooldowns. The active ones are released
 * with Q when ready: the world freezes for a cinematic beat (WINDUP), then the power
 * lands. Nine Lives stays passive (it saves you when you would die).
 */
export const WINDUP = 0.8;
/** The Cat God has a whole film instead (game/descent.ts). */
const windupOf = (id: string): number => (id === "catgod" ? GOD_TOTAL : WINDUP);
/** Seconds into that film, or null when it is not on. */
export const filmTime = (world: World): number | null => (world.red?.id === "catgod" && world.red.windup > 0 ? GOD_TOTAL - world.red.windup : null);
const STRIPES = ["#ff4d5e", "#ffffff", "#ff4d5e", "#ffffff", "#ff4d5e"];
const SHIBA_RANGE = 16;
const SHIBA_TIME = 2.2;
/** Cat God: one blast behind the player that runs out over the whole map. */
export const NUKE_TIME = 3;
/** Seconds until the wave has crossed the map, and how far that is. */
const NUKE_WAVE = 1.1;
const NUKE_REACH = 130;
const NUKE_BACK = 7;
/** What a boss without phases (or past its last one) loses, of its max HP. */
export const NUKE_BOSS = 0.25;
/** Catnip: seconds between memes, and how many different ones there are (src/assets/red/sprites/meme<n>.png). */
const MEME_GAP = 0.07;
export const MEMES = 16;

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
  if (r.castT !== undefined) r.castT += dt;

  if (r.activeT > 0) {
    r.activeT -= dt;
    if (r.id === "shiba") {
      // two beams back to back, each led by a rocket Shiba
      const prev = r.angle;
      r.angle += (TAU / SHIBA_TIME) * dt;
      const mid = (prev + r.angle) / 2;
      const half = (r.angle - prev) / 2 + 0.12;
      const onBeam = (a: number) => Math.min(Math.abs(angleDiff(a, mid)), Math.abs(angleDiff(a, mid + Math.PI))) <= half;
      for (const e of world.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - pl.x, e.z - pl.z);
        if (d > SHIBA_RANGE) continue;
        if (onBeam(Math.atan2(e.z - pl.z, e.x - pl.x))) hitEnemy(world, e, scaled(world, 70), { knockback: 3, fromX: pl.x, fromZ: pl.z });
      }
      STRIPES.forEach((c, k) => {
        for (const side of [0, Math.PI]) {
          const a = r.angle + side - k * 0.035;
          addEffect(world, "beam", pl.x, pl.z, 0.18, { x2: pl.x + Math.cos(a) * SHIBA_RANGE, z2: pl.z + Math.sin(a) * SHIBA_RANGE, color: c, radius: 1.6 });
        }
      });
    }
    if (r.nuke) updateNuke(world, r.nuke, dt);
    if (r.id === "catnip") {
      r.memeT = (r.memeT ?? 0) - dt;
      while (r.memeT <= 0) {
        r.memeT += MEME_GAP;
        throwMeme(world);
      }
    }
    if (r.activeT <= 0) {
      r.activeT = 0;
      r.nuke = undefined;
    }
  }

}

/** How far the wave is, `t` seconds after the blast: slow while it is in view, then ever faster. */
export const nukeRadius = (t: number): number => NUKE_REACH * Math.min(1, t / NUKE_WAVE) ** 1.8;

/** Everything the wave reaches is gone. A boss is thrown into its next phase. */
function updateNuke(world: World, n: NonNullable<NonNullable<World["red"]>["nuke"]>, dt: number): void {
  n.t += dt;
  const r = nukeRadius(n.t);
  world.screenShake = Math.max(world.screenShake, 1 - n.t / 1.6);
  for (const e of world.enemies) {
    if (e.dead || Math.hypot(e.x - n.x, e.z - n.z) > r) continue;
    if (!e.boss) hitEnemy(world, e, e.hp, { raw: true });
    else if (!n.hit.includes(e.id)) {
      n.hit.push(e.id);
      hitEnemy(world, e, hasNextPhase(e) ? e.hp : e.maxHp * NUKE_BOSS, { raw: true });
      // knocked silly while the cloud stands, so nothing comes flying out of the smoke
      if (!e.dead) stunBoss(world, e, NUKE_TIME - n.t);
    }
  }
}

/** Slap a meme on a random enemy in range, or on the ground when there is none. Never on top of the player. */
function throwMeme(world: World): void {
  const pl = world.player;
  const near = world.enemies.filter((e) => !e.dead && Math.hypot(e.x - pl.x, e.z - pl.z) < 11);
  const e = near.length > 0 && world.rng.chance(0.75) ? world.rng.pick(near) : null;
  const a = e ? Math.atan2(e.z - pl.z, e.x - pl.x) : world.rng.range(0, TAU);
  const d = Math.max(3.2, e ? Math.hypot(e.x - pl.x, e.z - pl.z) : world.rng.range(3.2, 9));
  if (e) hitEnemy(world, e, scaled(world, 22), { knockback: 1.5, fromX: pl.x, fromZ: pl.z });
  addEffect(world, "meme", pl.x + Math.cos(a) * d, pl.z + Math.sin(a) * d, 0.8, { ...(e ? { y: e.y } : {}), text: `meme${world.rng.int(0, MEMES - 1)}`, radius: world.rng.range(1.5, 2.6), angle: world.rng.range(-0.5, 0.5) });
}

/** Is the red power ready to release with Q? */
export const redReady = (world: World): boolean => !!world.red && world.red.id !== "ninelives" && world.red.cd <= 0 && world.red.windup <= 0 && world.red.activeT <= 0;

/** Q pressed: start the cinematic freeze. */
export function releaseRed(world: World): boolean {
  const r = world.red;
  if (!r || !redReady(world)) return false;
  r.cd = RED_BY_ID[r.id]!.cooldown;
  r.windup = windupOf(r.id);
  r.castT = 0;
  cinematic(world, r.id);
  return true;
}

/**
 * Runs instead of the normal step while the cinematic freeze is on.
 * Returns true while the world should stay frozen.
 */
export function redFreeze(world: World, dt: number, input: InputState): boolean {
  const r = world.red;
  if (!r || r.windup <= 0) return false;
  if ((filmTime(world) ?? 0) > GOD_SKIP_FROM && (input.jump || input.skill || input.dash)) r.windup = 0;
  else r.windup -= dt;
  for (const e of world.enemies) {
    e.px = e.x;
    e.pz = e.z;
    e.py = e.y;
  }
  for (const b of world.enemyBullets) {
    b.px = b.x;
    b.pz = b.z;
    b.py = b.y;
  }
  world.player.px = world.player.x;
  world.player.pz = world.player.z;
  world.player.py = world.player.y;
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
      // straight up the screen from the player, so the cloud never hides them (the camera looks along yaw 40°)
      r.nuke = { x: pl.x - 0.643 * NUKE_BACK, z: pl.z - 0.766 * NUKE_BACK, t: 0, hit: [] };
      r.activeT = NUKE_TIME;
      world.enemyBullets = [];
      world.hazards = [];
      pl.invulnT = Math.max(pl.invulnT, 1.5);
      break;
    }
    case "shiba":
      r.activeT = SHIBA_TIME;
      r.angle = pl.facing;
      break;
    case "zawarudo":
      r.activeT = 4;
      addEffect(world, "ring", pl.x, pl.z, 1.2, { radius: 30, color: "#ff3b3b" });
      toast(world, tr("盯——（时间停止 4 秒）", "Staaare... (time stopped, 4 s)"), "#ff3b3b");
      break;
    case "catnip":
      r.activeT = 6;
      r.memeT = 0;
      healPercent(world, 0.3);
      addEffect(world, "ring", pl.x, pl.z, 1, { radius: 8, color: "#7CFC00" });
      toast(world, tr("猫薄荷狂欢！", "Catnip frenzy!"), "#7CFC00");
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
  r.castT = 0;
  cinematic(world, "ninelives");
  toast(world, tr("九条命：复活！", "Nine Lives: revived!"), "#ff3b3b");
  return true;
}
