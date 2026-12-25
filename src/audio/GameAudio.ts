import type { Theme } from "../game/content/theme";
import type { PickupKind, World } from "../game/simulation/types";
import { maxHpOf } from "../game/simulation/stats";
import { GOD_LAND, GOD_SKY } from "../game/descent";
import { filmTime } from "../game/simulation/red";
import { BIND_ON, MORPH_ON } from "../game/simulation/bossScenes";
import { tutorialFoe } from "../game/simulation/tutorial";
import { audio, type MusicId } from "./engine";

/** Cast sound per weapon. Orbiting and aura weapons have none: they never stop. */
const CAST: Record<string, { name: string; gain?: number; rate?: number }> = {
  rotan: { name: "swing" },
  slipper: { name: "shoot", rate: 0.8 },
  hanger: { name: "swing", rate: 1.25, gain: 0.8 },
  relatives: { name: "strike" },
  tehtarik: { name: "beam" },
  durian: { name: "launch", rate: 0.85 },
  sambal: { name: "plop" },
  grab: { name: "zoom" },
  aircond: { name: "hiss" },
  lottery: { name: "shoot", rate: 1.2 },
  boleh: { name: "nova" },
  karaoke: { name: "meow", gain: 0.8 },
  horn: { name: "swing", rate: 0.75, gain: 1.2 },
  goodmorning: { name: "shoot", rate: 1.1 },
  homework: { name: "launch", gain: 0.6, rate: 1.2 },
  walao: { name: "launch" },
  chalk: { name: "shoot" },
  nurse: { name: "heal", gain: 0.6 },
};
const PICKUP: Record<PickupKind, string> = { heal: "heal", chest: "pick", magnet: "magnet" };

/**
 * Turns what happens in the simulation into sound. It only compares the world
 * with the previous frame, so the simulation knows nothing about audio.
 */
export class GameAudio {
  private world: World | null = null;
  private lastId = 0;
  private kills = 0;
  private xp = 0;
  private gemChain = 0;
  private gemT = 0;
  private dashT = 0;
  private jumps = 0;
  private grounded = true;
  private hurtT = 0;
  private casts: Record<string, number> = {};
  private pickups = new Map<number, PickupKind>();
  private pending: World["pending"] = null;
  private mission: World["mission"] = null;
  private phase: World["phase"] = "playing";
  private boss = false;
  private rank = -1;
  private styleChanges = 0;
  private dangerT = 0;
  private scene: { id: number; step: number; hits: number; out: boolean } | null = null;
  private flung = false;
  private filmT: number | null = null;
  private nukeT: number | null = null;

  constructor(private theme: Theme) {}

  private reset(w: World): void {
    this.world = w;
    this.lastId = w.nextId - 1;
    this.kills = w.kills;
    this.xp = w.player.xp;
    this.dashT = this.hurtT = this.dangerT = this.gemChain = this.gemT = 0;
    this.jumps = w.player.jumps;
    this.grounded = true;
    this.casts = {};
    this.pickups.clear();
    this.pending = w.pending;
    this.mission = null;
    this.phase = w.phase;
    this.boss = w.bossSpawned && !w.portal;
    this.rank = w.style.rank;
    this.styleChanges = w.style.changes;
    audio.playMusic(this.battleSong(), { restart: true });
  }

  private battleSong(): MusicId {
    return this.boss ? "boss" : this.theme === "kl" ? "battle_kl" : "battle_cat";
  }

  update(w: World, paused: boolean): void {
    if (w !== this.world) this.reset(w);
    const pl = w.player;

    // ---- music
    const over = w.phase === "gameover" || w.phase === "victory" || w.phase === "cleared";
    const pd = w.pending;
    const story = pd?.kind === "event" && !!w.mapEvents.find((e) => e.id === pd.eventId)?.def.scene;
    if (w.phase !== this.phase && over && this.phase !== "cleared") audio.jingle(w.phase === "gameover" || w.soldOut ? "gameover" : "victory", "cozy");
    if (w.portal && this.boss) {
      this.boss = false;
      audio.play("success");
    }
    if (w.tutorial && this.boss && !tutorialFoe(w)) {
      this.boss = false;
      audio.play("success");
    }
    if (w.bossSpawned && !w.portal && !this.boss && (!w.tutorial || tutorialFoe(w))) {
      this.boss = true;
      this.mission = null; // the boss cancels the mission: not a failure
      audio.play("warning");
    }
    if (!over) audio.playMusic(story ? "cozy" : this.battleSong());
    audio.setMuffled(paused || (w.phase === "choice" && !story) || w.scene?.kind === "talk" || w.scene?.kind === "offer" || filmTime(w) !== null || (w.red?.id === "zawarudo" && w.red.activeT > 0));

    this.updateScene(w);
    this.updateFilm(w);
    if (!!pl.flung !== this.flung) {
      this.flung = !!pl.flung;
      if (this.flung) audio.play("launch", { rate: 0.6, gain: 1.6 });
    }

    // ---- choices
    if (pd !== this.pending) {
      const was = this.pending;
      if (was && was.kind !== "event") audio.play("pick");
      if (pd?.kind === "levelup") audio.play("levelup");
      else if (pd?.kind === "event") audio.play("event");
      else if (pd?.kind === "chest") audio.play("chest");
      this.pending = pd;
    }
    if (w.mission !== this.mission) {
      const was = this.mission;
      if (was) audio.play(was.progress >= was.goal ? "success" : "fail");
      if (w.mission) audio.play("mission");
      this.mission = w.mission;
    }

    // ---- player
    if (pl.dashT > this.dashT) audio.play("dash", { vary: true });
    this.dashT = pl.dashT;
    if (pl.jumps !== this.jumps) audio.play("swing", { rate: pl.airJumps < w.stats.jumps ? 1.7 : 1.45, gain: 0.55 });
    this.jumps = pl.jumps;
    if (pl.grounded && !this.grounded) audio.play("plop", { rate: 0.8, gain: 0.4 });
    this.grounded = pl.grounded;
    if (pl.hurtFlashT > this.hurtT) audio.play("hurt", { vary: true });
    this.hurtT = pl.hurtFlashT;
    if (w.phase === "playing" && !paused && pl.hp > 0 && pl.hp < maxHpOf(w.stats) * 0.25 && w.time - this.dangerT > 1.1) {
      this.dangerT = w.time;
      audio.play("danger");
    }
    if (pl.xp !== this.xp) {
      // quick pickups climb in pitch
      this.gemChain = w.time - this.gemT < 0.6 ? Math.min(12, this.gemChain + 1) : 0;
      this.gemT = w.time;
      this.xp = pl.xp;
      audio.play("gem", { rate: 2 ** (this.gemChain / 24) });
    }
    const here = new Set(w.pickups.map((p) => p.id));
    for (const [id, kind] of this.pickups) {
      if (here.has(id)) continue;
      this.pickups.delete(id);
      audio.play(PICKUP[kind]);
    }
    for (const p of w.pickups) this.pickups.set(p.id, p.kind);

    // ---- fighting
    for (const [id, t] of Object.entries(w.lastCast)) {
      if (this.casts[id] === t) continue;
      this.casts[id] = t;
      const c = CAST[id];
      if (c) audio.play(id === "karaoke" && this.theme === "kl" ? "nova" : c.name, { ...c, vary: true });
    }
    if (w.nextId - 1 > this.lastId) {
      for (const fx of w.effects) {
        if (fx.id <= this.lastId) continue;
        if (fx.kind === "explosion") audio.play("explode", { vary: true, rate: fx.radius > 3 ? 0.75 : 1.1, gain: fx.radius > 3 ? 1.2 : 0.8 });
        else if (fx.kind === "burst") this.burst(fx.text, fx.radius);
        else if (fx.kind === "text") audio.play(fx.big ? "crit" : "hit", { vary: true });
      }
      for (const e of w.enemies) if (e.id > this.lastId && e.elite) audio.play("elite");
      for (const f of w.screenFx) if (f.id > this.lastId && f.kind === "red" && f.redId !== "catgod") audio.play(f.redId === "zawarudo" ? "timestop" : "mythic");
      this.lastId = w.nextId - 1;
    }
    if (w.kills !== this.kills) {
      this.kills = w.kills;
      audio.play("kill", { vary: true });
    }
    if (w.style.changes !== this.styleChanges) {
      this.styleChanges = w.style.changes;
      if (w.style.rank > this.rank) audio.play("rankup", { rate: 1 + w.style.rank * 0.06 });
      else if (w.style.rank < this.rank) audio.play("rankdown");
      this.rank = w.style.rank;
    }
    this.phase = w.phase;
  }

  /** What a boss attack sounds like when it lands. */
  private burst(look: string, size: number): void {
    const heavy = { cucumber: 0.7, dumbbell: 0.9, pie: 0.65, kpi: 1.2, splash: 0.6, shock: 0.7, deadline: 1.1, layoff: 1 }[look];
    if (heavy) audio.play("explode", { rate: heavy, gain: Math.min(1, 0.4 + size * 0.2), vary: true });
    else if (look === "clipper") audio.play("strike", { rate: 1.6, vary: true });
    else if (look === "punch") audio.play("strike", { rate: 1 + (this.scene?.hits ?? 0) * 0.12, gain: 1.4 });
    else if (look === "miss") audio.play("fail");
    else if (look === "boing") audio.play("strike", { rate: 0.6, gain: 1.6 });
    else audio.play("plop", { vary: true, gain: 0.8 });
  }

  /** The Cat God's film: rumble, the fall, the landing, its name. */
  private updateFilm(w: World): void {
    const t = filmTime(w);
    const was = this.filmT;
    this.filmT = t;
    const n = w.red?.nuke?.t ?? null;
    const nWas = this.nukeT;
    this.nukeT = n;
    if (n !== null) {
      const boom = (s: number) => n >= s && (nWas === null || nWas < s);
      if (boom(0)) {
        audio.play("explode", { rate: 0.35, gain: 2 });
        audio.play("mythic", { rate: 0.6 });
      }
      for (const s of [0.25, 0.6, 1.1]) if (boom(s)) audio.play("explode", { rate: 0.45 - s * 0.1, gain: 1.5 - s * 0.6 });
    }
    if (t === null) return;
    const at = (s: number) => t >= s && (was === null ? s <= 0.05 : was < s);
    if (at(0)) audio.play("warning", { rate: 0.6, gain: 0.8 });
    if (at(GOD_SKY)) audio.play("launch", { rate: 0.45, gain: 1.6 });
    if (at(GOD_LAND - 0.9)) audio.play("launch", { rate: 0.7, gain: 1.6 });
    for (let i = 0; i < 4; i++) if (at(GOD_LAND + 0.3 + i * 0.13)) audio.play("strike", { rate: 0.7 + i * 0.1 });
    if (at(GOD_LAND)) {
      audio.play("explode", { rate: 0.5, gain: 1.8 });
      audio.play("mythic", { rate: 0.8 });
    }
    if (at(GOD_LAND + 1)) audio.play("meow", { rate: 0.45, gain: 1.5 });
  }

  /** Boss moments: the camera, the parts of the talk, the engine. */
  private updateScene(w: World): void {
    const s = w.scene;
    const was = this.scene;
    if (!s) {
      this.scene = null;
      return;
    }
    if (was?.id !== s.id) {
      audio.play("zoom", { rate: 0.8, gain: 1.2 });
      if (s.kind === "qte" || s.kind === "hug") audio.play("warning");
      if (s.kind === "scan") audio.play("beam", { rate: 0.7 });
    } else {
      if (s.step === 2 && was.step !== 2) {
        if (s.kind === "talk") audio.play(s.picked === s.right ? "success" : "fail");
        if (s.kind === "talk" && s.lost > 0) audio.play("coins", { rate: 0.7 });
        if (s.kind === "offer") audio.play(s.picked === 0 ? "coins" : "mythic", { rate: 0.9 });
        if (s.kind === "qte" && s.hits.every(Boolean)) audio.play("success");
        if (s.kind === "hug") audio.play(s.meter >= 1 ? "success" : "fail");
      }
      if (s.kind === "bind" && this.sceneT < BIND_ON && s.t >= BIND_ON) audio.play("plop", { rate: 0.6, gain: 1.6 });
      if (s.kind === "morph" && this.sceneT < MORPH_ON && s.t >= MORPH_ON) {
        audio.play("explode", { rate: 0.6, gain: 1.8 });
        audio.play("mythic", { rate: 0.7 });
      }
    }
    this.sceneT = s.t;
    this.scene = { id: s.id, step: s.step, hits: s.hits.length, out: s.out !== null };
  }
  private sceneT = 0;

  /** The camera rushes over to a boss. */
  bossEnters(): void {
    audio.play("zoom", { rate: 0.7, gain: 1.4 });
  }

  /** The boss hits the ground and its name slams in. */
  bossLands(): void {
    audio.play("explode", { rate: 0.55, gain: 2 });
    audio.play("mythic", { rate: 0.8, gain: 0.8 });
  }

  dispose(): void {
    audio.setMuffled(false);
  }
}
