import { BIND_LINES, CEO_REFUSED, CEO_SOLD, DRILL, DRILL_BAD, DRILL_OK, DRILL_PERFECT, HUG, HUG_FREE, HUG_KISSED, MANAGER_ASKS, MANAGER_LATE, MANAGER_RIGHT, MANAGER_WRONG, MORPH, OFFERS, SCAN } from "../content/bossLines";
import { IQ, type IqItem } from "../content/iq";
import type { Bilingual } from "../content/types";
import { TAU } from "../core/math";
import { tr } from "../../i18n/lang";
import { GATES, newAi, stunBoss } from "./bosses/kit";
import { printCopies } from "./bosses/office";
import { hitEnemy, killEnemy } from "./combat";
import { addEffect, nextId, toast } from "./entities";
import { isBlocked } from "./mapgen";
import { groundUnder } from "./movement";
import { launch } from "./player";
import { maxHpOf } from "./stats";
import type { BondId, Enemy, InputState, World } from "./types";

/**
 * Moments where a boss stops the fight: the Shiba's drill, the Manager's quiz,
 * the Big Boss's offers and so on. The world stands still, `phase` is "scene",
 * and only what is in here moves. The camera is in ../sceneShot.ts, the text
 * and buttons in ui/BossScene.tsx.
 */
export type SceneKind = "qte" | "talk" | "offer" | "hug" | "bind" | "morph" | "scan";
export type QteKey = "dash" | "jump" | "skill";
const KEYS: readonly QteKey[] = ["dash", "jump", "skill"];

export interface BossScene {
  id: number;
  kind: SceneKind;
  bossId: number;
  defId: string;
  /** Which time this happens in the fight, from 0. */
  round: number;
  t: number;
  /** Seconds since it is over and the camera goes back; null = still going. */
  out: number | null;
  /** 0 = opening line, 1 = the player's turn, 2 = the answer. */
  step: number;
  stepT: number;
  /** Seconds left for the player's turn, and all of them. */
  left: number;
  limit: number;
  // the Shiba's drill; for a hug the one key that helps
  keys: QteKey[];
  hits: boolean[];
  // quiz and offers
  options: Bilingual[];
  item: IqItem | null;
  /** Index of the right answer. */
  right: number;
  /** What the player chose; -1 = too late. */
  picked: number | null;
  /** Coins a wrong answer cost. */
  lost: number;
  /** Hug: how free the player is, 0..1. */
  meter: number;
}

/** The camera needs this long to come, and to go back. */
export const SCENE_IN = 0.45;
export const SCENE_OUT = 0.45;
export const QTE_KEYS = 5;
/** Seconds per key in the three rounds; a thumb gets a little more. */
const QTE_LIMIT = [1.3, 1.1, 0.95];
const QTE_TOUCH = 1.25;
const QTE_GAP = 0.16;
/** Share of max HP that the first, second, ... wrong key of a set costs: each one hurts more than the last. */
export const QTE_COST = [0.05, 0.08, 0.11, 0.14, 0.17];
export const TALK_LIMIT = 25;
/** Share of the coins earned in this run that a wrong answer costs. */
const TALK_COST = 0.25;
export const HUG_TIME = 3.4;
const HUG_PUSH = 0.12;
const HUG_SAG = 0.2;
/** The wrong key costs this much. */
const HUG_SLIP = 0.05;
/** What the vet puts on the player, phase by phase. */
export const BONDS: readonly BondId[] = ["cone", "numb", "wrap"];
export const bondOf = (s: BossScene): BondId => BONDS[Math.min(s.round, BONDS.length - 1)]!;
/** Scenes that play by themselves, and how long. */
const AUTO: Partial<Record<SceneKind, number>> = { bind: 2.6, morph: 3.8, scan: 2.4 };
/** Seconds into the scene when the bond is on, and when the wheels are. */
export const BIND_ON = 1.05;
export const MORPH_ON = 1.8;
/** Auto scenes can be skipped after this. */
const SKIP_FROM = 0.8;
/** No damage for this long when the fight goes on. */
const GRACE = 1.2;
/** Dazed for this long after a win of the player. */
const REWARD_STUN = 4;

export const sceneBoss = (world: World): Enemy | undefined => world.enemies.find((e) => e.id === world.scene?.bossId);

/** Coins of this run so far (what the results will show, without the combo bonus). */
export const coinsEarned = (world: World): number => Math.max(0, Math.floor((world.kills - world.unpaidKills) / 5) + Math.floor((world.pastTime + world.time) / 20) + Math.round(world.rewards.coins));

/** The line being said right now. */
export function sceneLine(s: BossScene): Bilingual | null {
  const at = (list: readonly Bilingual[]) => list[Math.min(s.round, list.length - 1)]!;
  switch (s.kind) {
    case "talk":
      if (s.step === 0) return at(MANAGER_ASKS);
      if (s.step === 1) return s.item!.question;
      return s.picked === s.right ? at(MANAGER_RIGHT) : s.picked === -1 ? MANAGER_LATE : at(MANAGER_WRONG);
    case "offer": {
      const o = OFFERS[Math.min(s.round, OFFERS.length - 1)]!;
      return s.step === 0 ? o.pitch : s.step === 1 ? o.ask : at(s.picked === 0 ? CEO_SOLD : CEO_REFUSED);
    }
    case "qte": {
      if (s.step < 2) return at(DRILL);
      const missed = s.hits.filter((h) => !h).length;
      return missed === 0 ? DRILL_PERFECT : missed < 3 ? DRILL_OK : DRILL_BAD;
    }
    case "hug":
      return s.step < 2 ? HUG : s.meter >= 1 ? HUG_FREE : HUG_KISSED;
    case "bind":
      return BIND_LINES[bondOf(s)];
    case "morph":
      return MORPH;
    case "scan":
      return SCAN;
  }
}

/** Moves the boss right beside the player, if there is room, for scenes with both in the picture. */
function bringTogether(world: World, e: Enemy, gap: number): void {
  const p = world.player;
  const from = Math.atan2(e.z - p.z, e.x - p.x);
  for (let i = 0; i < 16; i++) {
    const a = from + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (TAU / 16);
    const [x, z] = [p.x + Math.cos(a) * gap, p.z + Math.sin(a) * gap];
    if (isBlocked(world, x, z, 0.5)) continue;
    e.x = e.px = x;
    e.z = e.pz = z;
    e.y = e.py = groundUnder(world, x, z);
    return;
  }
}

export function startScene(world: World, kind: SceneKind, e: Enemy): void {
  const ai = (e.ai ??= newAi(1));
  const p = world.player;
  // back in the fight, nobody runs into what was in the air before
  world.enemyBullets = [];
  world.hazards = [];
  world.beat = null;
  p.flung = null;
  Object.assign(ai, { move: null, t: 0, was: 0, stun: 0, lift: 0, roll: 0, hidden: false, pose: "", rest: 1 });
  const round = kind === "hug" ? 0 : ai.gate;
  const s: BossScene = {
    id: nextId(world), kind, bossId: e.id, defId: e.def.id, round, t: 0, out: null, step: 0, stepT: 0, left: 0, limit: 0,
    keys: [], hits: [], options: [], item: null, right: 0, picked: null, lost: 0, meter: 0.15,
  };
  if (kind === "qte") {
    for (let i = 0; i < QTE_KEYS; i++) s.keys.push(world.rng.pick(i && s.keys[i - 1] === s.keys[i - 2] ? KEYS.filter((k) => k !== s.keys[i - 1]) : KEYS));
    bringTogether(world, e, 2.6);
  }
  if (kind === "hug") {
    // a different key every time
    s.keys = [world.rng.pick(KEYS)];
    bringTogether(world, e, 1.35);
  }
  if (kind === "talk") {
    // four different questions in one fight, without keeping a list: walk on from a random place
    ai.x = round === 0 ? world.rng.int(0, IQ.length - 1) : ai.x;
    s.item = IQ[(ai.x + round * 5) % IQ.length]!;
    s.right = world.rng.int(0, 2);
    s.options = [...s.item.wrong];
    s.options.splice(s.right, 0, s.item.answer);
  }
  if (kind === "offer") {
    const o = OFFERS[Math.min(round, OFFERS.length - 1)]!;
    s.options = [o.accept, o.no];
  }
  ai.face = Math.atan2(p.z - e.z, p.x - e.x);
  world.scene = s;
  world.phase = "scene";
}

/** Starts the scene of a boss that has reached one of its gates, once nothing else is playing. */
export function openDueScene(world: World): void {
  if (world.phase !== "playing" || !world.player.grounded) return;
  const r = world.red;
  if (r && (r.windup > 0 || r.nuke || (r.castT ?? 9) < 1.6)) return;
  const e = world.enemies.find((x) => x.ai?.due && !x.dead);
  if (!e?.ai) return;
  const gate = GATES[e.def.id]?.[e.ai.gate];
  e.ai.due = false;
  if (!gate) return;
  startScene(world, gate.scene, e);
  e.ai.gate++;
}

const go = (s: BossScene, step: number) => {
  s.step = step;
  s.stepT = 0;
};
const leave = (s: BossScene) => {
  s.out ??= 0;
};

/** Lets the talk go on: from the greeting to the question, and out after the answer. */
export function nextLine(world: World): void {
  const s = world.scene;
  if (!s || s.out !== null || (s.kind !== "talk" && s.kind !== "offer")) return;
  if (s.step === 0) {
    go(s, 1);
    if (s.kind === "talk") s.left = s.limit = TALK_LIMIT;
  } else if (s.step === 2) leave(s);
}

/** The player picks an answer. -1 = ran out of time. */
export function answerScene(world: World, i: number): void {
  const s = world.scene;
  if (!s || s.step !== 1 || s.picked !== null || i >= s.options.length) return;
  if (s.kind === "talk") {
    s.picked = i;
    if (i !== s.right && !world.training) {
      s.lost = Math.round(coinsEarned(world) * TALK_COST);
      world.rewards.coins -= s.lost;
    }
    go(s, 2);
  } else if (s.kind === "offer" && i >= 0) {
    s.picked = i;
    go(s, 2);
  }
}

/** Cuts a scene short that only needs watching. */
export function skipScene(world: World): void {
  const s = world.scene;
  if (s && AUTO[s.kind] && s.t > SKIP_FROM) leave(s);
}

/** Takes HP without ending the run. */
function drain(world: World, share: number): void {
  if (world.training?.invincible) return;
  const p = world.player;
  p.hp = Math.max(1, p.hp - maxHpOf(world.stats) * share);
  p.hurtFlashT = 0.25;
  p.calmT = 0;
}

/** Back to the fight, with whatever the scene has decided. */
function finish(world: World, s: BossScene): void {
  const e = sceneBoss(world);
  const p = world.player;
  world.scene = null;
  world.phase = "playing";
  p.invulnT = Math.max(p.invulnT, GRACE);
  if (!e?.ai) return;
  const away = (speed: number, lift: number) => launch(world, p.x - e.x || 0.01, p.z - e.z, speed, lift);
  switch (s.kind) {
    case "qte": {
      const missed = s.hits.filter((h) => !h).length;
      if (missed === 0) {
        hitEnemy(world, e, e.maxHp * 0.03, { raw: true });
        stunBoss(world, e, REWARD_STUN);
      } else {
        drain(world, QTE_COST.slice(0, missed).reduce((a, b) => a + b, 0));
        if (missed >= 3) away(12, 10);
      }
      break;
    }
    case "hug":
      if (s.meter >= 1) stunBoss(world, e, 2.8);
      else drain(world, 0.15);
      away(6, 6);
      break;
    case "bind":
      if (!p.bonds.includes(bondOf(s))) p.bonds.push(bondOf(s));
      break;
    case "morph":
      e.form = "car";
      e.ai.rest = 0.2;
      break;
    case "scan":
      printCopies({ world, e }, () => tr("你的复印件", "Copy of you"));
      break;
    case "talk":
      if (s.picked === s.right) stunBoss(world, e, REWARD_STUN);
      break;
    case "offer":
      if (s.picked === 0) {
        if (world.training) {
          toast(world, tr("训练场不收钱：老板下班了", "No bribes in the training ground, so the boss went home"), "#ffd700");
          e.dead = true;
          world.enemies = world.enemies.filter((x) => x !== e);
          return;
        }
        const o = OFFERS[Math.min(s.round, OFFERS.length - 1)]!;
        world.rewards.coins += o.coins;
        world.soldOut = { promo: o.promo };
        world.phase = "victory";
        return;
      }
      e.ai.fury++;
      break;
  }
  // it was only held up by the talk
  const gate = GATES[e.def.id]?.[s.round];
  if (gate?.at === 0 && s.kind === gate.scene) killEnemy(world, e);
}

function stepQte(world: World, s: BossScene, input: InputState): void {
  if (s.step === 0) {
    if (s.stepT < 1.25) return;
    go(s, 1);
    s.limit = s.left = QTE_LIMIT[Math.min(s.round, 2)]! * (input.touch ? QTE_TOUCH : 1);
    return;
  }
  if (s.step === 2) {
    if (s.stepT > 1.2) leave(s);
    return;
  }
  if (s.stepT < QTE_GAP) return; // a breath between two keys
  const want = s.keys[s.hits.length]!;
  const pressed = KEYS.filter((k) => input[k]);
  if (!pressed.length && s.left > 0) return;
  const e = sceneBoss(world);
  const good = pressed.length > 0 && pressed.includes(want);
  s.hits.push(good);
  world.screenShake = good ? 0.35 : 0.8;
  if (e) addEffect(world, "burst", (e.x + world.player.x) / 2, (e.z + world.player.z) / 2, 0.35, { y: world.player.y + 0.7, radius: 1, text: good ? "punch" : "miss" });
  s.left = s.limit;
  go(s, s.hits.length >= s.keys.length ? 2 : 1);
}

function stepHug(world: World, s: BossScene, input: InputState, dt: number): void {
  if (s.step === 0) {
    if (s.stepT > SCENE_IN) {
      go(s, 1);
      s.left = s.limit = HUG_TIME;
    }
    return;
  }
  if (s.step === 2) {
    if (s.stepT > 0.9) leave(s);
    return;
  }
  if (input[s.keys[0]!]) {
    s.meter += HUG_PUSH;
    world.screenShake = 0.4;
  } else if (KEYS.some((k) => input[k])) s.meter -= HUG_SLIP;
  s.meter = Math.max(0, s.meter - HUG_SAG * dt);
  if (s.meter >= 1) s.meter = 1;
  if (s.meter >= 1 || s.left <= 0) go(s, 2);
}

/** Runs instead of the normal step while a scene plays. */
export function stepScene(world: World, input: InputState, dt: number): void {
  const s = world.scene;
  if (!s) {
    world.phase = "playing";
    return;
  }
  world.tick++;
  s.t += dt;
  const p = world.player;
  p.px = p.x;
  p.pz = p.z;
  p.py = p.y;
  p.hurtFlashT = Math.max(0, p.hurtFlashT - dt);
  for (const e of world.enemies) {
    e.px = e.x;
    e.pz = e.z;
    e.py = e.y;
    e.flashT = Math.max(0, e.flashT - dt);
  }
  for (const fx of world.effects) fx.life -= dt;
  world.effects = world.effects.filter((fx) => fx.life > 0);
  world.screenShake = Math.max(0, world.screenShake - dt * 2.5);
  if (!sceneBoss(world)) leave(s);

  if (s.out !== null) {
    s.out += dt;
    if (s.out >= SCENE_OUT) finish(world, s);
    return;
  }
  s.stepT += dt;
  if (s.step === 1 && s.limit > 0 && !(s.kind === "qte" && s.stepT < QTE_GAP)) s.left = Math.max(0, s.left - dt);
  if (s.kind === "qte") stepQte(world, s, input);
  else if (s.kind === "hug") stepHug(world, s, input, dt);
  else if (s.kind === "talk" && s.step === 1 && s.left <= 0) answerScene(world, -1);
  else if (s.kind === "morph" && s.t >= MORPH_ON) {
    const e = sceneBoss(world);
    if (e && !e.form) {
      e.form = "car";
      e.label = () => tr("鳄鱼大哥·东马汽车", "Big Croc: Car Mode");
      world.screenShake = 1;
    }
  }
  const auto = AUTO[s.kind];
  if (auto && s.t >= auto) leave(s);
}
