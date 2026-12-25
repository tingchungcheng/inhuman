import { BIND_ON, MORPH_ON, SCENE_IN, SCENE_OUT, type BossScene } from "./simulation/bossScenes";

/**
 * The camera work of the boss moments (simulation/bossScenes.ts): who is in the
 * picture, where on the screen, how close, and how the camera moves meanwhile.
 */
export interface SceneShot {
  /** Who is filmed. */
  on: "boss" | "player" | "both";
  /** 0 = the usual view, 1 = the close-up. */
  k: number;
  /** Where on the screen (0..1). */
  focus: { x: number; y: number; upright: boolean };
  /** Size of the picture; below 1 = closer. */
  zoom: number;
  /** Turns around the subject, in radians. */
  turn: number;
  /** Camera tilt around its own axis. */
  roll: number;
  /** How far down the camera looks, in radians. */
  pitch: number;
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
/** A sudden kick that fades. */
const kick = (since: number, speed = 7) => (since > 0 ? Math.exp(-since * speed) : 0);

export function sceneShot(s: BossScene, width: number, height: number): SceneShot {
  const upright = width / height < 0.95;
  const into = 1 - (1 - clamp(s.t / SCENE_IN)) ** 3;
  const k = into * (1 - (s.out === null ? 0 : smooth(clamp(s.out / SCENE_OUT))));
  const shot: SceneShot = { on: "boss", k, focus: { x: 0.5, y: upright ? 0.34 : 0.4, upright }, zoom: 1, turn: 0, roll: 0, pitch: 0.24 };
  const slow = s.t * 0.02;
  switch (s.kind) {
    case "talk":
    case "offer": {
      // the boss on the left third, the answers beside it
      if (!upright) shot.focus.x = 0.3;
      shot.turn = Math.sin(s.t * 0.25) * 0.1;
      shot.zoom = s.step === 1 ? 1.02 - Math.min(0.12, s.stepT * 0.012) : 1.12 - Math.min(0.06, slow);
      if (s.step === 1) shot.roll = 0.035;
      if (s.step === 2) {
        const bad = s.kind === "talk" ? s.picked !== s.right : s.picked === 0;
        // the answer lands on the player's face when it hurts
        if (bad) Object.assign(shot, { on: "player", focus: { x: upright ? 0.5 : 0.36, y: shot.focus.y, upright }, roll: -0.09 });
        shot.zoom = 0.95 - 0.1 * kick(s.stepT) + Math.min(0.1, s.stepT * 0.03);
      }
      break;
    }
    case "qte": {
      const hits = s.hits.length;
      const last = s.hits[hits - 1];
      Object.assign(shot, { on: "both", focus: { x: 0.5, y: upright ? 0.4 : 0.45, upright } });
      shot.zoom = 1.12 - hits * 0.045 - (last ? 0.12 : 0.05) * kick(s.stepT, 9);
      shot.roll = hits ? (hits % 2 ? 0.07 : -0.07) * (s.step === 2 ? 0 : 1) + (last === false ? 0.1 * kick(s.stepT, 6) : 0) : 0;
      shot.turn = -0.25 + s.t * 0.045;
      if (s.step === 2) shot.zoom = 0.85;
      break;
    }
    case "hug":
      Object.assign(shot, { on: "both", focus: { x: 0.5, y: 0.42, upright } });
      shot.zoom = 0.86 + s.meter * 0.2;
      shot.roll = Math.sin(s.t * 5) * 0.04;
      break;
    case "bind": {
      // from the vet over to the patient
      const at = s.t - BIND_ON + 0.35;
      if (at > 0) shot.on = "player";
      shot.zoom = at > 0 ? 1.05 - Math.min(0.25, at * 0.18) - 0.14 * kick(s.t - BIND_ON) : 1.1 - s.t * 0.12;
      shot.pitch = at > 0 ? 0.42 : 0.18;
      break;
    }
    case "morph": {
      const on = s.t - MORPH_ON;
      shot.pitch = 0.2;
      shot.turn = -0.7 + s.t * 0.3;
      shot.zoom = on < 0 ? 1.15 - s.t * 0.12 : 1.22 - 0.2 * kick(on) - Math.min(0.12, on * 0.05);
      shot.roll = on < 0 ? Math.sin(s.t * 40) * 0.008 * s.t : 0.05;
      if (!upright) shot.focus.y = on < 0 ? 0.46 : 0.4;
      break;
    }
    case "scan":
      Object.assign(shot, { on: "player", zoom: 1.05 - s.t * 0.06, turn: -0.5 + s.t * 0.4, pitch: 0.3 });
      break;
  }
  return shot;
}
