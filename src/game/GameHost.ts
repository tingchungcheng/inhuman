import { styleCoins } from "./simulation/style";
import { placePlayer } from "./simulation/player";
import { walkableSpot } from "./simulation/flow";
import { releaseRed } from "./simulation/red";
import { spawnEnemy } from "./simulation/entities";
import { EVENTS_BY_THEME } from "./content/events";
import { getTheme, setTheme, type Theme } from "./content/theme";
import { detectLang, setLang, type Lang } from "../i18n/lang";
import { weaponName } from "../i18n/content";
import { ELITE_AT, LEVEL_MAX_SECONDS, bossKills, levelTag, orderOf, type StageRef } from "./content/stages";
import { ITEM_BY_ID } from "./content/items";
import { WEAPON_BY_ID, MAX_WEAPON_LEVEL } from "./content/weapons";
import type { ItemDef, StatKey, Stats } from "./content/types";
import { Input } from "./input/Input";
import { GameRenderer, type RenderMode } from "./render/GameRenderer";
import { CAMERA_YAW } from "./render/view";
import { FPS_LIMITS, FramePacer, QUALITY, type FpsLimit, type Quality } from "./render/quality";
import { audio } from "../audio/engine";
import type { MapMode } from "./simulation/mapgen";
import { BOSS_TIME, bossProgress } from "./simulation/director";
import { applyTalents } from "./simulation/talents";
import { rerollCards, resolveChoice, xpToNext } from "./simulation/progression";
import {
  dashCooldown,
  maxDashes,
  maxHpOf,
} from "./simulation/stats";
import type { BondId, Enemy, InputState, Mission, PendingChoice, Phase, Toast, World } from "./simulation/types";
import { GATES } from "./simulation/bosses/kit";
import { answerScene, nextLine, skipScene, type SceneKind } from "./simulation/bossScenes";
import { packUp, recordOf, startStage, unpack } from "./simulation/campaign";
import { bagSize, redCooldown, weaponSlots } from "./simulation/limits";
import { submitRun } from "./leaderboard";
import type { Ranks, RunRecord } from "./score";
import { clearRun, loadRun, saveRun, type RunSave } from "./runSave";
import { FIXED_DT, createWorld, step } from "./simulation/world";
import { recomputeStats } from "./simulation/stats";
import { GameAudio } from "../audio/GameAudio";
import { DEFAULT_LOADOUT, cleanLoadout, type Loadout } from "./simulation/loadout";
import { DEFAULT_TRAINING, applyLoadout, setTrainingOptions, startTraining, summonBoss, trainingWorld, type TrainingOptions } from "./simulation/training";
import { advanceTutorial, nextCard, tutorialStep, tutorialWorld } from "./simulation/tutorial";
import { SHOT_GRACE, SHOT_LAND, SHOT_OUT, SHOT_SKIP_FROM, SHOT_TOTAL } from "./bossShot";
import { applyRun, loadMeta, runPerks, saveMeta, type RunResult } from "./meta";

export interface Settings {
  renderMode: RenderMode;
  quality: Quality;
  /** Most frames per second; 0 = whatever the screen can show. */
  fpsLimit: FpsLimit;
  showFps: boolean;
  pixelScale: number;
  screenShake: boolean;
  lang: Lang;
  /** 0..1 volume of sound effects. */
  volume: number;
  /** 0..1 */
  musicVolume: number;
  /** Silences music and effects; both volumes are kept for unmuting. */
  muted: boolean;
}

/** The volumes to play at right now. */
export const outputVolumes = (s: Settings) => (s.muted ? { music: 0, sfx: 0 } : { music: s.musicVolume, sfx: s.volume });

export interface UiState {
  phase: Phase;
  paused: boolean;
  /** The big map is open (the game waits behind it). */
  mapOpen: boolean;
  /** The run has just been started from the menu and the camera is on its way up over the city. */
  opening: boolean;
  /** Map event the player is heading for, 0 = none. */
  tracked: number;
  time: number;
  /** Outside of the campaign: when the boss comes. */
  bossTime: number;
  /** Campaign: how close the boss is in whole percent, until it is there. */
  hunt: number | null;
  /** Item slots, and weapon slots open so far. */
  bag: number;
  slots: number;
  /** Rerolls of level-up cards left. */
  rerolls: number;
  /** Boosts that are on, longest first. */
  buffs: { stat: StatKey; t: number }[];
  /** Campaign level being played. */
  stage: StageRef | null;
  /** Length of the whole run, earlier levels included. */
  totalTime: number;
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  xpNext: number;
  kills: number;
  /** 0..1 until a dash is ready. */
  dashReady: number;
  dashes: number;
  dashMax: number;
  weapons: { id: string; name: string; level: number; maxed: boolean }[];
  items: ItemDef[];
  stats: Stats;
  mission: Mission | null;
  /** `gates`: shares of its HP where it stops the fight for something. */
  boss: { label: string; hp: number; maxHp: number; gates: number[] } | null;
  /** The boss moment being played; `leaving` once the camera goes back. */
  scene: { id: number; kind: SceneKind; leaving: boolean } | null;
  /** The player wears the vet's cone. */
  /** What the vet has put on the player. */
  bonds: BondId[];
  /** The run ended with the Big Boss's money. */
  soldOut: boolean;
  /** The entrance of a boss is playing; `leaving` once the camera goes back. */
  /** `defId` null: no boss but its portal, for a fever after the boss. */
  bossIntro: { id: number | null; defId: string | null; leaving: boolean; fever: boolean } | null;
  /** The fever is on; `feverIn`: seconds until it starts, once that is close. */
  fever: boolean;
  feverIn: number | null;
  toasts: Toast[];
  pending: PendingChoice | null;
  seed: number;
  mapMode: MapMode;
  /** Id of the latest giant Sigma stare (0 = none yet); the UI replays its animation when it changes. */
  sigmaFx: number;
  style: { rank: number; gauge: number; changes: number; best: number };
  /** Latest red cinematic (id 0 = none). */
  redFx: { id: number; redId: string };
  /** The run's red power and its cooldown. */
  red: { id: string; cd: number; max: number; active: boolean; windup: boolean; passive: boolean } | null;
  /** The training ground: current build, options and damage meter (null in a real run). */
  training: { loadout: Loadout; options: TrainingOptions; dps: number; best: number } | null;
  /** The tutorial level: index of the step under way (null in a real run). */
  tutorial: number | null;
  /** Rewards of the run so far, once a level or the run has ended (null while playing). */
  result: RunResult | null;
  /** The finished run for the leaderboard, and the player's ranks once the server has answered. */
  record: RunRecord | null;
  ranks: Ranks | null;
}

/** How a campaign run begins: from 1-1, from the save, or as a test that leaves the save alone. */
export type RunStart = "new" | "resume" | "test";

/** Quiz questions already asked, so the next runs bring new ones. */
/** The countdown to the fever shows for this many seconds. */
const FEVER_WARNING = 45;
const QUIZ_KEY = "inhuman.quiz.v1";
function loadQuizSeen(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(QUIZ_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((q): q is string => typeof q === "string") : [];
  } catch {
    return [];
  }
}

const TRAINING_KEY = "inhuman.training.v1";

function loadTraining(): { loadout: Loadout; options: TrainingOptions } {
  try {
    const raw = localStorage.getItem(TRAINING_KEY);
    if (raw) {
      const p = JSON.parse(raw) as { loadout?: unknown; options?: Partial<TrainingOptions> };
      return { loadout: cleanLoadout(p.loadout), options: { ...DEFAULT_TRAINING, ...p.options } };
    }
  } catch {
    /* unreadable save: start fresh */
  }
  return { loadout: DEFAULT_LOADOUT, options: DEFAULT_TRAINING };
}

/** The minutes of a level that play behind the menu: busy, but before the boss. */
const DEMO_FROM = 100;
const DEMO_TO = 280;

/** Seconds over the city before the first weapon can be picked; without one to pick (a saved run) before the camera comes down. */
const SKYLINE_LOOK = { pick: 0.35, none: 0.7 };

const IDLE_FPS = 30;
const MENU_FPS = 60;

const SETTINGS_KEY = "inhuman.settings.v1";
/** Key from before the game was renamed; still read so existing settings carry over. */
const OLD_SETTINGS_KEY = "kl-meme-mayhem.settings.v1";

/** What music and effects start at. */
const START_VOLUME = 0.15;
/** Saved with the settings since the start volume became 15; older saves still hold the louder ones. */
const VOLUME_VERSION = 2;

export function loadSettings(): Settings {
  const fallback: Settings = { renderMode: "pixel", quality: "high", fpsLimit: 0, showFps: false, pixelScale: 2, screenShake: true, lang: detectLang(), volume: START_VOLUME, musicVolume: START_VOLUME, muted: false };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY) ?? localStorage.getItem(OLD_SETTINGS_KEY);
    if (!raw) {
      setLang(fallback.lang);
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<Settings> & { volumeVersion?: number };
    const { volumeVersion, ...saved } = parsed;
    const s = { ...fallback, ...saved };
    // volumes nobody touched follow the new start volume; chosen ones stay
    if (volumeVersion !== VOLUME_VERSION) {
      if (s.volume === 0.6) s.volume = START_VOLUME;
      if (s.musicVolume === 0.5 || s.musicVolume === 0.4) s.musicVolume = START_VOLUME;
    }
    if (!(s.quality in QUALITY)) s.quality = fallback.quality;
    if (!FPS_LIMITS.includes(s.fpsLimit)) s.fpsLimit = fallback.fpsLimit;
    // the mute button used to set the effects volume to 0
    if (parsed.muted === undefined && parsed.volume === 0) Object.assign(s, { muted: true, volume: fallback.volume });
    setLang(s.lang);
    return s;
  } catch {
    return fallback;
  }
}

export function saveSettings(s: Settings): void {
  setLang(s.lang);
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...s, volumeVersion: VOLUME_VERSION }));
  } catch {
    /* storage unavailable: settings stay in memory */
  }
}

/**
 * Owns the simulation, renderer, input and loop. React talks to it through
 * this small API and a throttled UI snapshot; it never runs the game loop.
 */
export class GameHost {
  world: World;
  private renderer: GameRenderer;
  private input = new Input();
  private raf = 0;
  private last = 0;
  private acc = 0;
  private paused = false;
  private mapOpen = false;
  private trackedId = 0;
  /** The boss entrance being shown, and the last boss that had one. */
  private intro: { id: number | null; defId: string | null; t: number; fever: boolean } | null = null;
  /** The world whose fever has had its cue. */
  private fevered: World | null = null;
  private introduced: { world: World; id: number } | null = null;
  private listeners = new Set<(s: UiState) => void>();
  private lastUiPush = 0;
  private lastPendingRef: PendingChoice | null = null;
  private savedQuiz: string[] | null = null;
  private lastPhase: Phase = "playing";
  private debugEl: HTMLDivElement;
  private debug = false;
  private pacer = new FramePacer();
  /** The frame counter, and the frames since it was last written. */
  private fpsEl = document.createElement("div");
  private fpsFrom = 0;
  private fpsFrames = 0;
  private fps = 0;
  private frameMs = 0;
  private settings: Settings;
  private resizeObs: ResizeObserver;
  /** Test hook: when set, overrides keyboard input. */
  scriptedInput: InputState | null = null;

  readonly mapMode: MapMode;
  /** The campaign level to start on; null outside of the campaign. */
  private readonly startRef: StageRef | null;

  /** The main menu is open and the game plays itself behind it, until begin(). */
  private demo: boolean;
  /**
   * From the start button until the camera is up over the city; then the first
   * weapon is picked, and the camera comes down to the hero. `t`: how long it
   * has been up there.
   */
  private opening: { t: number } | null = null;
  readonly theme: Theme;
  /** Training ground build and options; null in a normal run. */
  private training: { loadout: Loadout; options: TrainingOptions } | null;
  /** The tutorial level: guided, without rewards. */
  private readonly tutorial: boolean;
  private demoTarget = { x: 0, z: 0, t: 0 };
  private demoHome = { x: 0, z: 0 };
  private result: RunResult | null = null;
  private record: RunRecord | null = null;
  private ranks: Ranks | null = null;
  /** The run as it was at the last portal: where to go on after losing. */
  private save: RunSave | null;
  /** Real runs are kept in the browser; ?stage= tests are not. */
  private keepsRun: boolean;
  /** Null behind the menu, where the game is silent. */
  private sound: GameAudio | null;

  constructor(private container: HTMLElement, settings: Settings, seed?: number, mapMode: MapMode = "city", opts: { demo?: boolean; theme?: Theme; training?: boolean; tutorial?: boolean; stage?: StageRef | null; run?: RunStart } = {}) {
    this.settings = settings;
    this.demo = !!opts.demo;
    this.training = opts.training ? loadTraining() : null;
    this.tutorial = !!opts.tutorial;
    this.theme = opts.theme ?? "cat";
    setTheme(this.theme);
    this.sound = this.demo ? null : new GameAudio(this.theme);
    this.startRef = opts.stage ?? null;
    this.mapMode = this.startRef ? "stage" : mapMode;
    this.keepsRun = !!this.startRef && !this.demo && opts.run !== undefined && opts.run !== "test";
    this.save = !this.demo && opts.run === "resume" ? loadRun() : null;
    if (this.keepsRun && !this.save) clearRun();
    this.world = this.save ? unpack(this.save.carry, EVENTS_BY_THEME[this.theme]) : this.newWorld(seed);
    this.world.quizSeen = loadQuizSeen();
    if (!this.save) this.applyPerks(); // a saved run has them already
    this.setupTraining();
    this.renderer = new GameRenderer(container, settings.renderMode, settings.pixelScale, settings.quality);
    this.fpsEl.className = "fps";
    this.fpsEl.hidden = !settings.showFps;
    container.appendChild(this.fpsEl);
    this.debugEl = document.createElement("div");
    this.debugEl.className = "debug-overlay";
    this.debugEl.style.display = "none";
    container.appendChild(this.debugEl);

    this.input.onPause = () => (this.mapOpen ? this.toggleMap() : this.togglePause());
    this.input.onMap = () => this.toggleMap();
    this.input.onDebug = () => {
      this.debug = !this.debug;
      this.debugEl.style.display = this.debug ? "block" : "none";
    };
    this.input.onNumber = (n) => {
      const c = this.world.pending;
      if (!c || this.paused || this.opening) return;
      const def = c.kind === "event" ? this.world.mapEvents.find((e) => e.id === c.eventId)?.def : undefined;
      if (def?.scene || def?.miniGame) return; // these read the keys themselves
      const count = c.kind === "levelup" ? c.options.length : c.kind === "event" ? c.options.length : c.kind === "chest" ? c.items.length + (c.stat ? 1 : 0) : c.kind === "red" ? 1 : this.world.items.length;
      if (n - 1 < count) this.choose(n - 1);
    };
    if (!this.demo) this.input.attach();
    else this.setupDemo();

    this.resizeObs = new ResizeObserver(() => this.handleResize());
    this.resizeObs.observe(container);
    this.handleResize();
    if (this.demo) this.renderer.setAside(this.menuAside(), true);

    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  private newWorld(seed = Math.floor(Math.random() * 1e9)): World {
    if (this.training) return trainingWorld(seed, this.training.options.map);
    if (this.tutorial) return tutorialWorld(seed);
    const events = EVENTS_BY_THEME[this.theme];
    return this.startRef ? startStage(seed, events, this.startRef) : createWorld(seed, events, this.mapMode);
  }

  /** Through the portal: on to the next level with the same build. */
  nextLevel(): void {
    if (this.world.phase !== "cleared" || !this.save) return;
    this.enter(this.save);
  }

  /** Go on with a saved run. */
  private enter(save: RunSave): void {
    this.save = save;
    this.reset(unpack(save.carry, EVENTS_BY_THEME[this.theme]));
  }

  /** Affection-stage perks from the save file: bonus stats at run start. */
  private applyPerks(): void {
    if (this.demo || this.theme !== "cat") return;
    const meta = loadMeta();
    const perks = runPerks(meta);
    for (const [k, v] of Object.entries(perks)) this.world.baseStats[k as keyof typeof perks] += v ?? 0;
    recomputeStats(this.world);
    this.world.player.hp = maxHpOf(this.world.stats);
    if (!this.training && !this.tutorial) applyTalents(this.world, meta.talents);
  }

  /**
   * Pays out coins, XP and affection when a level or the run ends. After a
   * level the run is saved too, so closing the tab only loses the level begun.
   */
  private bankRun(): void {
    const w = this.world;
    if (this.demo || this.result || !(w.phase === "gameover" || w.phase === "victory" || w.phase === "cleared")) return;
    const over = w.phase !== "cleared";
    const won = w.phase === "victory" && !w.soldOut;
    const sum = { kills: w.kills - w.unpaidKills, time: w.pastTime + w.time, victory: won, eventCoins: w.rewards.coins, styleCoins: styleCoins(w.style.best), affection: { ...w.rewards.affection }, thrift: w.talents.thrift ?? 0, soldOut: w.soldOut };
    const { meta, result } = applyRun(loadMeta(), sum, this.save?.banked, over);
    saveMeta(meta);
    this.result = result;
    this.report();
    if (over) {
      this.save = null; // won or dead, there is nothing left to go on with
      if (this.keepsRun) clearRun();
    } else {
      this.save = { carry: packUp(w, Math.floor(Math.random() * 1e9)), banked: { sum, result } };
      if (this.keepsRun) saveRun(this.save);
    }
  }

  /** Sends the run to the leaderboard: after every level too, in case nobody goes on with it. */
  private report(): void {
    const run = recordOf(this.world);
    this.record = run;
    if (!run || !this.keepsRun) return;
    void submitRun(run).then((ranks) => {
      if (this.record !== run) return; // the next run or level has begun
      this.ranks = ranks;
      this.publish();
    });
  }

  private saveQuizSeen(): void {
    if (this.demo || this.world.quizSeen === this.savedQuiz) return;
    this.savedQuiz = this.world.quizSeen;
    try {
      localStorage.setItem(QUIZ_KEY, JSON.stringify(this.savedQuiz));
    } catch {
      /* storage unavailable: questions may repeat next run */
    }
  }

  private onVisibility = () => {
    if (!this.demo && document.hidden && this.running && !this.cardOpen) this.setPaused(true);
  };

  /** Test hook: put an enemy next to the player. */
  debugSpawn(defId: string, dx: number, dz: number): void {
    spawnEnemy(this.world, defId, this.world.player.x + dx, this.world.player.z + dz);
  }

  /** Dev shortcut (?fever): the boss is there and the fever a few seconds away. */
  skipToFever(): void {
    this.skipToBoss();
    this.world.time = LEVEL_MAX_SECONDS - 8;
  }

  /** Dev shortcut (?boss): the clock stands a few seconds before the boss. */
  skipToBoss(): void {
    const w = this.world;
    if (w.stage) {
      w.kills = w.pastKills + bossKills(w.stage);
      w.elitesSent = ELITE_AT.length;
    } else w.time = BOSS_TIME - 3;
  }

  private setupTraining(): void {
    if (this.training) startTraining(this.world, this.training.loadout, this.training.options);
  }

  /** Training ground: change the build or the options; takes effect at once and is remembered. */
  updateTraining(change: { loadout?: Loadout; options?: TrainingOptions }): void {
    if (!this.training) return;
    this.training = { ...this.training, ...change };
    if (change.loadout) applyLoadout(this.world, change.loadout);
    if (change.options) setTrainingOptions(this.world, change.options);
    try {
      localStorage.setItem(TRAINING_KEY, JSON.stringify(this.training));
    } catch {
      /* storage unavailable: the build stays in memory */
    }
    this.publish();
  }

  /** The menu's world: a strong build in the middle of the map, some minutes into the level. */
  private setupDemo(at = this.demoStart()): void {
    const w = this.world;
    placePlayer(w, at.x, at.z);
    w.pending = null;
    w.queue = [];
    w.phase = "playing";
    w.weapons = ["rotan", "belt", "goodmorning", "boleh"].map((id) => ({ id, level: 4, cooldownT: 0, extraT: 0 }));
    w.time = DEMO_FROM;
    this.demoHome = at;
    this.demoTarget = { ...at, t: 0 };
  }

  /** How far a spot is from the closest map event. */
  private fromEvents(w: World, at: { x: number; z: number }): number {
    return Math.min(...w.mapEvents.map((e) => Math.hypot(e.x - at.x, e.z - at.z) - e.radius), 99);
  }

  /** An open spot near the middle of the map. */
  private demoStart(): { x: number; z: number } {
    const w = this.world;
    let best = { x: w.player.x, z: w.player.z };
    let least = Infinity;
    for (let i = 0; i < 40; i++) {
      const at = walkableSpot(w, 18, 42);
      if (!at) break;
      const score = Math.hypot(at.x, at.z - 8) + (this.fromEvents(w, at) < 4 ? 20 : 0);
      if (score < least) [best, least] = [at, score];
    }
    return best;
  }

  /** Wander around the middle, keep the hero alive, auto-pick choices. */
  private demoTick(dt: number): void {
    const w = this.world;
    const tg = this.demoTarget;
    tg.t -= dt;
    const dx = tg.x - w.player.x;
    const dz = tg.z - w.player.z;
    const d = Math.hypot(dx, dz);
    if (d < 1 || tg.t <= 0) {
      const home = this.demoHome;
      const near = Array.from({ length: 6 }, () => walkableSpot(w, 3, 9)).find((s) => s && Math.hypot(s.x - home.x, s.z - home.z) < 9 && this.fromEvents(w, s) > 2);
      this.demoTarget = { ...(near ?? home), t: 6 };
    }
    this.scriptedInput = { moveX: d > 0.01 ? (dx / d) * 0.7 : 0, moveZ: d > 0.01 ? (dz / d) * 0.7 : 0, dash: Math.random() < 0.004, jump: Math.random() < 0.008 };
    w.player.hp = maxHpOf(w.stats);
    w.kills = w.pastKills; // no boss behind the menu
    for (const e of w.mapEvents) if (Math.hypot(e.x - w.player.x, e.z - w.player.z) < e.radius + 1) e.used = true;
    if (w.pending) {
      const c = w.pending;
      this.choose(c.kind === "chest" || c.kind === "swap" ? -1 : 0);
    }
    if (w.time > DEMO_TO || !this.running) {
      const at = { x: w.player.x, z: w.player.z };
      this.world = this.newWorld(w.seed);
      this.setupDemo(at);
      this.demoTarget = { ...at, t: 0 };
      this.renderer.takeOver(this.world, w);
    }
  }

  /** Where the hero stands while the menu covers part of the screen, as shares of the screen away from its middle. */
  private menuAside(): { x: number; y: number } {
    const r = this.container.getBoundingClientRect();
    return r.width < r.height ? { x: 0, y: 0.2 } : { x: 0.14, y: 0 };
  }

  /** The menu starts to leave, and the camera with it: up to the view over the city. */
  leaveMenu(): void {
    this.opening = { t: 0 };
    this.renderer.showSkyline(true);
    this.renderer.setAside({ x: 0, y: 0 });
  }

  /** Can the world behind the menu become this run? Going on with a save and starting over are on different maps. */
  canBegin(run: RunStart): boolean {
    if (!this.demo || !this.startRef || run === "test") return false;
    const carry = run === "resume" ? loadRun()?.carry : null;
    return carry ? carry.to === levelTag(this.startRef) && carry.seed === this.world.seed : run === "new" && orderOf(this.startRef) === 0;
  }

  /**
   * The menu is gone: the real run begins right here, on the map that was
   * behind it and where the hero stands. Only the map and the spot stay; the
   * run itself starts from nothing, like any other.
   */
  begin(run: RunStart, settings: Settings): void {
    if (!this.canBegin(run)) return;
    this.settings = settings; // the menu runs without screen shake
    const old = this.world;
    this.demo = false;
    this.keepsRun = true;
    this.scriptedInput = null;
    this.save = run === "resume" ? loadRun() : null;
    if (!this.save) clearRun();
    this.renderer.setAside({ x: 0, y: 0 });
    this.reset(this.save ? unpack(this.save.carry, EVENTS_BY_THEME[this.theme]) : this.newWorld(old.seed));
    if (!this.save) this.applyPerks();
    const w = this.world;
    // an event right there would open its window at once
    const here = { x: old.player.x, z: old.player.z };
    placePlayer(w, here.x, here.z);
    if (this.fromEvents(w, here) < 1.5) {
      const clear = Array.from({ length: 12 }, () => walkableSpot(w, 3, 7)).find((s) => s && this.fromEvents(w, s) > 1.5);
      if (clear) placePlayer(w, clear.x, clear.z);
    }
    w.player.facing = old.player.facing;
    this.renderer.takeOver(w, old);
    this.sound = new GameAudio(this.theme);
    this.input.attach();
    this.publish();
  }

  /** Up over the city: a short look around, then the weapon to pick or the way down. */
  private updateOpening(dt: number): void {
    if (!this.opening || this.demo || this.paused || !this.renderer.atSkyline) return;
    this.opening.t += dt;
    if (this.opening.t < (this.world.pending ? SKYLINE_LOOK.pick : SKYLINE_LOOK.none)) return;
    this.opening = null;
    this.renderer.showSkyline(false); // it stays up while a choice is open
    this.publish();
  }

  private handleResize(): void {
    const r = this.container.getBoundingClientRect();
    this.renderer.resize(r.width, r.height);
    if (this.demo) this.renderer.setAside(this.menuAside());
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    if (!this.pacer.ready(now, this.frameLimit)) return;
    const delta = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.fps = this.fps * 0.9 + (delta > 0 ? 1 / delta : 0) * 0.1;
    this.countFrame(now);
    const t0 = performance.now();

    if (this.demo) this.demoTick(delta);
    this.updateOpening(delta);
    this.updateIntro(delta);
    if (!this.frozen && this.running) {
      const phase = this.world.phase;
      this.acc += delta * this.tempo(delta);
      let steps = 0;
      while (this.acc >= FIXED_DT && steps < 6) {
        const input = this.scriptedInput ?? this.cameraRelative(this.input.read());
        step(this.world, input);
        this.acc -= FIXED_DT;
        steps++;
        if (this.world.phase !== phase || this.introDue()) break;
      }
      if (steps >= 6) this.acc = 0;
    } else {
      this.acc = 0;
      this.input.read(); // drain queued key presses
    }

    if (this.world.tutorial && advanceTutorial(this.world, { paused: this.paused, mapOpen: this.mapOpen, intro: !!this.intro })) this.publish();

    if (!this.settings.screenShake) this.world.screenShake = 0;
    const alpha = this.running && !this.frozen ? this.acc / FIXED_DT : 1;
    this.renderer.render(this.world, alpha, this.intro && { id: this.intro.id, t: this.intro.t, shake: this.settings.screenShake, fever: this.intro.fever });
    this.sound?.update(this.world, this.paused || this.mapOpen);
    this.frameMs = this.frameMs * 0.9 + (performance.now() - t0) * 0.1;

    const changed = this.world.pending !== this.lastPendingRef || this.world.phase !== this.lastPhase;
    if (changed) {
      this.bankRun();
      this.saveQuizSeen();
    }
    if (changed || now - this.lastUiPush > 100) {
      this.lastPendingRef = this.world.pending;
      this.lastPhase = this.world.phase;
      this.lastUiPush = now;
      this.publish();
    }
    if (this.debug) this.updateDebug();
  };

  /** Behind a window nothing moves: half the pictures are enough. The menu never needs more than 60. */
  private get frameLimit(): number {
    const own = this.settings.fpsLimit || Infinity;
    const still = this.paused || this.mapOpen || (this.world.phase === "choice" && !this.opening);
    const most = Math.min(own, still ? IDLE_FPS : this.demo ? MENU_FPS : Infinity);
    return most === Infinity ? 0 : most;
  }

  private countFrame(now: number): void {
    this.fpsFrames++;
    if (now - this.fpsFrom < 500) return;
    if (this.settings.showFps) this.fpsEl.textContent = `${Math.round((this.fpsFrames * 1000) / (now - this.fpsFrom))} fps`;
    this.fpsFrom = now;
    this.fpsFrames = 0;
  }

  /** The world moves: the fight itself, or a boss moment. */
  private get running(): boolean {
    return this.world.phase === "playing" || this.world.phase === "scene";
  }

  /** Slow motion right after a big hit, easing back to full speed. */
  private tempo(delta: number): number {
    const b = this.world.beat;
    if (!b) return 1;
    b.t -= delta;
    if (b.t <= 0) this.world.beat = null;
    const end = Math.max(0, 1 - b.t / (b.max * 0.4));
    return b.speed + (1 - b.speed) * Math.min(1, end);
  }

  /** A boss has arrived that nobody has introduced yet, or a fever has begun. Waits until no window is open. */
  private introDue(): boolean {
    const w = this.world;
    if (this.demo || this.training || !w.bossSpawned || w.phase !== "playing") return false;
    return this.introduced?.world !== w || this.introduced.id !== w.bossId || (w.fever && this.fevered !== w);
  }

  private updateIntro(dt: number): void {
    const w = this.world;
    if (!this.intro) {
      if (this.frozen || !this.introDue()) return;
      const fever = this.introduced?.world === w && this.introduced.id === w.bossId;
      if (fever) this.fevered = w;
      else this.introduced = { world: w, id: w.bossId };
      const boss = w.enemies.find((e) => e.id === w.bossId);
      if (boss || (fever && w.portal)) this.startIntro(boss ?? null, fever);
      return;
    }
    const was = this.intro.t;
    this.intro.t += dt;
    const passed = (at: number) => was < at && this.intro!.t >= at;
    if (passed(SHOT_LAND)) this.sound?.bossLands();
    if (passed(SHOT_TOTAL - SHOT_OUT)) this.publish();
    if (this.intro.t >= SHOT_TOTAL) this.endIntro();
  }

  /** The entrance of a boss, or the start of a fever: without a boss (null) it shows the portal. */
  private startIntro(boss: Enemy | null, fever = false): void {
    this.intro = { id: boss?.id ?? null, defId: boss?.def.id ?? null, t: 0, fever };
    this.sound?.bossEnters();
    this.publish();
  }

  /** Training ground: practise on another map, with the same build. */
  changeMap(map: TrainingOptions["map"]): void {
    if (!this.training) return;
    this.updateTraining({ options: { ...this.training.options, map } });
    this.restart();
  }

  /** Training ground: bring in this boss, with its entrance. */
  callBoss(id: string): void {
    if (!this.training || this.frozen || this.world.phase !== "playing") return;
    this.updateTraining({ options: { ...this.training.options, foe: "boss", boss: id } });
    const boss = summonBoss(this.world);
    if (boss) this.startIntro(boss);
  }

  private endIntro(): void {
    if (!this.intro) return;
    this.intro = null;
    this.world.player.invulnT = Math.max(this.world.player.invulnT, SHOT_GRACE);
    this.publish();
  }

  /** Enough of the boss: the camera goes back at once. */
  skipIntro(): void {
    const leave = SHOT_TOTAL - SHOT_OUT;
    if (!this.intro || this.intro.t < SHOT_SKIP_FROM || this.intro.t >= leave) return;
    this.intro.t = leave;
    this.publish();
  }

  /** WASD is screen-relative: rotate it by the camera's yaw into world space. */
  /** On-screen joystick (screen directions, length 0..1). */
  setStick(x: number, y: number): void {
    this.input.setStick(x, y);
  }

  /** On-screen buttons. */
  press(action: "jump" | "dash" | "skill"): void {
    if (this.running && !this.frozen) this.input.press(action);
  }

  /** Boss moments: on to the next line, an answer, or enough of it. */
  sceneNext(): void {
    if (!this.frozen) nextLine(this.world);
    this.publish();
  }
  sceneAnswer(i: number): void {
    if (!this.frozen) answerScene(this.world, i);
    this.publish();
  }
  sceneSkip(): void {
    if (!this.frozen) skipScene(this.world);
  }

  /** A card of the tutorial is up and the game waits. */
  private get cardOpen(): boolean {
    return tutorialStep(this.world)?.kind === "card";
  }

  /** Tutorial: the card has been read. */
  tutorialNext(): void {
    const id = tutorialStep(this.world)?.id;
    if (id === "stats") this.paused = false;
    if (id === "events") {
      this.mapOpen = false;
      this.trackedId = this.world.mapEvents[0]?.id ?? 0;
    }
    nextCard(this.world);
    this.publish();
  }

  /** Where a point of the world is on the screen, in css pixels. */
  onScreen(x: number, y: number, z: number): { x: number; y: number } {
    return this.renderer.onScreen(x, y, z);
  }

  /** Where the player is on the screen, in css pixels. */
  playerOnScreen(): { x: number; y: number } {
    return this.renderer.playerOnScreen();
  }

  /** The on-screen jump button is held down (or let go). */
  holdJump(on: boolean): void {
    this.input.holdJump(on);
  }

  /** Click on the red slot = Q. */
  releaseRed(): void {
    if (this.world.phase === "playing" && !this.frozen) releaseRed(this.world);
  }

  private cameraRelative(i: InputState): InputState {
    const c = Math.cos(CAMERA_YAW);
    const s = Math.sin(CAMERA_YAW);
    return { ...i, moveX: c * i.moveX + s * i.moveZ, moveZ: -s * i.moveX + c * i.moveZ };
  }

  private updateDebug(): void {
    const w = this.world;
    this.debugEl.textContent =
      `FPS ${this.fps.toFixed(0)}  frame ${this.frameMs.toFixed(1)}ms\n` +
      `tick ${w.tick}  seed ${w.seed}\n` +
      `player ${w.player.x.toFixed(2)}, ${w.player.z.toFixed(2)}\n` +
      `enemies ${w.enemies.length}  shots ${w.shots.length}  bullets ${w.enemyBullets.length}\n` +
      `gems ${w.gems.length}  fx ${w.effects.length}  draws ${this.renderer.drawCalls}\n` +
      `mode ${this.settings.renderMode} x${this.settings.pixelScale} ${this.settings.quality}`;
  }

  subscribe(fn: (s: UiState) => void): () => void {
    this.listeners.add(fn);
    fn(this.snapshot());
    return () => this.listeners.delete(fn);
  }

  private publish(): void {
    const s = this.snapshot();
    for (const fn of this.listeners) fn(s);
  }

  snapshot(): UiState {
    const w = this.world;
    const st = w.stats;
    const boss = this.training ? w.enemies.find((e) => e.boss) : w.bossSpawned ? w.enemies.find((e) => e.id === w.bossId) : undefined;
    return {
      phase: w.phase,
      paused: this.paused,
      mapOpen: this.mapOpen,
      opening: !!this.opening,
      tracked: this.tracked,
      time: w.time,
      bossTime: BOSS_TIME,
      hunt: w.stage && !w.bossSpawned ? Math.floor(bossProgress(w) * 100) : null,
      bag: bagSize(w),
      slots: weaponSlots(w),
      rerolls: w.rerolls,
      buffs: w.buffs.filter((b) => b.v > 0).map((b) => ({ stat: b.stat, t: b.t })).sort((a, b) => b.t - a.t),
      stage: w.stage,
      totalTime: w.pastTime + w.time,
      hp: w.player.hp,
      maxHp: maxHpOf(st),
      level: w.player.level,
      xp: w.player.xp,
      xpNext: xpToNext(w.player.level),
      kills: w.kills,
      dashReady: w.player.bonds.includes("wrap") ? 0 : w.player.dashes > 0 ? 1 : 1 - w.player.dashCdT / dashCooldown(st),
      dashes: w.player.bonds.includes("wrap") ? 0 : w.player.dashes,
      dashMax: maxDashes(st),
      weapons: w.weapons.map((x) => ({
        id: x.id,
        name: WEAPON_BY_ID[x.id] ? weaponName(WEAPON_BY_ID[x.id]!) : x.id,
        level: x.level,
        maxed: x.level >= MAX_WEAPON_LEVEL,
      })),
      items: w.items.map((id) => ITEM_BY_ID[id]).filter((i): i is ItemDef => !!i),
      stats: { ...st },
      mission: w.mission ? { ...w.mission } : null,
      boss: boss ? { label: boss.label(), hp: boss.hp, maxHp: boss.maxHp, gates: getTheme() === "cat" ? (GATES[boss.def.id] ?? []).map((g) => g.at).filter((at) => at > 0) : [] } : null,
      scene: w.scene && w.phase === "scene" ? { id: w.scene.id, kind: w.scene.kind, leaving: w.scene.out !== null } : null,
      bonds: w.player.bonds,
      soldOut: !!w.soldOut,
      bossIntro: this.intro && { id: this.intro.id, defId: this.intro.defId, leaving: this.intro.t >= SHOT_TOTAL - SHOT_OUT, fever: this.intro.fever },
      fever: w.fever,
      feverIn: w.stage && !w.tutorial && !w.fever && w.time > LEVEL_MAX_SECONDS - FEVER_WARNING ? Math.max(0, (w.feverAt ?? LEVEL_MAX_SECONDS) - w.time) : null,
      toasts: w.toasts.map((t) => ({ ...t })),
      pending: w.pending,
      seed: w.seed,
      mapMode: this.mapMode,
      result: this.result,
      record: this.record,
      ranks: this.ranks,
      tutorial: w.tutorial?.step ?? null,
      training: this.training && w.training ? { ...this.training, dps: w.training.dps, best: w.training.best } : null,
      style: { rank: w.style.rank, gauge: w.style.gauge, changes: w.style.changes, best: w.style.best },
      sigmaFx: w.screenFx.filter((f) => f.kind === "sigma").at(-1)?.id ?? 0,
      redFx: (() => {
        const f = w.screenFx.filter((x) => x.kind === "red").at(-1);
        return { id: f?.id ?? 0, redId: f?.redId ?? "" };
      })(),
      red: w.red ? { id: w.red.id, cd: w.red.cd, max: redCooldown(w, w.red.id), active: w.red.activeT > 0, windup: w.red.windup > 0, passive: w.red.id === "ninelives" } : null,
    };
  }

  choose(index: number): void {
    resolveChoice(this.world, index);
    this.publish();
  }

  /** Other cards for this level-up (a talent). */
  reroll(): void {
    if (this.paused || !rerollCards(this.world)) return;
    audio.play("open");
    this.publish();
  }

  private get frozen(): boolean {
    return this.paused || this.mapOpen || !!this.intro || this.cardOpen || (!!this.opening && !this.demo);
  }

  /** Open or close the big map. Only during play: not over a choice, the pause window or the results. */
  toggleMap(): void {
    if (this.training || this.cardOpen) return;
    if (!this.mapOpen && (this.frozen || this.world.phase !== "playing")) return;
    this.mapOpen = !this.mapOpen;
    audio.play(this.mapOpen ? "open" : "back");
    this.publish();
  }

  /** The event being tracked; it clears itself once the event is done. */
  get tracked(): number {
    return this.world.mapEvents.some((e) => e.id === this.trackedId && !e.used) ? this.trackedId : 0;
  }

  /** Track an event on the minimap, or stop when it is tracked already. */
  track(eventId: number): void {
    this.trackedId = this.tracked === eventId ? 0 : eventId;
    this.publish();
  }

  togglePause(): void {
    if (this.cardOpen) return;
    if (this.world.phase === "gameover" || this.world.phase === "victory" || this.world.phase === "cleared") return;
    if (this.intro) this.skipIntro();
    else this.setPaused(!this.paused);
  }

  setPaused(p: boolean): void {
    if (p) this.endIntro();
    this.paused = p;
    this.mapOpen = false;
    this.publish();
  }

  applySettings(s: Settings, save = true): void {
    this.settings = s;
    if (save) saveSettings(s);
    this.renderer.setMode(s.renderMode, s.pixelScale, s.quality);
    this.fpsEl.hidden = !s.showFps;
    this.handleResize();
  }

  /** A fresh start: in the campaign that is 1-1, and the saved run is gone. */
  restart(seed?: number): void {
    setTheme(this.theme);
    this.save = null;
    if (this.keepsRun) clearRun();
    this.reset(this.newWorld(seed));
    this.applyPerks();
    this.setupTraining();
    this.publish();
  }

  private reset(world: World): void {
    this.world = world;
    this.world.quizSeen = loadQuizSeen();
    this.result = null;
    this.record = null;
    this.ranks = null;
    this.intro = null;
    this.mapOpen = false;
    this.trackedId = 0;
    this.paused = false;
    this.acc = 0;
    this.publish();
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    if (!this.demo) this.input.detach();
    this.sound?.dispose();
    this.resizeObs.disconnect();
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.renderer.dispose();
    this.debugEl.remove();
    this.fpsEl.remove();
  }
}
