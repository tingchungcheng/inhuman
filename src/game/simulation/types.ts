import type { Talents } from "../content/talents";
import type { BuildingId } from "../../i18n/mapText";
import type { BossAi } from "./bosses/kit";
import type { Hazard } from "./hazards";
import type { BossScene } from "./bossScenes";
import type { StyleState } from "./style";
import type { GearState } from "./gear";
import type { TrainingState } from "./training";
import type { TutorialState } from "./tutorial";
import type { Rarity } from "../content/rarity";
import type { StageRef } from "../content/stages";
import type { Random } from "../core/Random";
import type { Rect } from "../core/math";
import type { BuildingStyle, EnemyDef, Stats, StatKey, EventDef } from "../content/types";
import type { SpatialGrid } from "./grid";
import type { FlowField } from "./flow";
import type { Prop } from "./props";
import type { SolidMap } from "./solids";
import type { Terrain } from "./terrain";

export interface InputState {
  moveX: number; // -1..1
  moveZ: number; // -1..1
  /** Shift: a short invincible sprint, on a cooldown. */
  dash: boolean;
  /** Space: jump, again in the air when an item allows it. */
  jump?: boolean;
  /** Space is down: keeps an item that can fly in the air. */
  jumpHeld?: boolean;
  /** Q: release the red (mythic) power when it is ready. */
  skill?: boolean;
  /** Played with the on-screen controls. */
  touch?: boolean;
}

export interface Player {
  /** Seconds since a weapon last fired (presentation uses it for the attack pose). */
  attackT: number;
  x: number;
  z: number;
  px: number;
  pz: number;
  /** Height of the feet. */
  y: number;
  py: number;
  vy: number;
  grounded: boolean;
  /** Height of whatever is right below. */
  floorY: number;
  /** Air jumps left before landing. */
  airJumps: number;
  /** Counts jumps, so sound and effects can tell a new one. */
  jumps: number;
  /** Time left in which a jump still counts after walking off an edge / before landing. */
  coyoteT: number;
  jumpBufT: number;
  /** Highest point since leaving the ground. */
  peakY: number;
  /** Last dry place to stand, for climbing out of the water. */
  safeX: number;
  safeZ: number;
  /** Seconds spent on top of something high, out of reach of ground mobs. */
  perchT: number;
  radius: number;
  hp: number;
  facing: number; // radians, 0 = +x
  invulnT: number;
  dashT: number; // >0 while dashing
  /** Dashes ready to use, and time until the next one comes back. */
  dashes: number;
  dashCdT: number;
  /** Seconds of flight left before landing. */
  flyT: number;
  dashDirX: number;
  dashDirZ: number;
  hurtFlashT: number;
  level: number;
  xp: number;
  /** HP restored since the last green number. */
  healAcc: number;
  /** Seconds since the last hit. */
  calmT: number;
  /** Cooldown of the first-aid item. */
  aidCdT: number;
  /** Knocked flying by a boss: speed over the ground until the landing. */
  flung: { vx: number; vz: number } | null;
  /** Stuck in mud, foam or paperwork: time left, and the share of speed it takes. */
  slowT: number;
  slowAmt: number;
  /** Pulled along by a boss this step (the owner's vacuum cleaner): speed over the ground. */
  pull: { x: number; z: number } | null;
  /** What the vet has put on the player; stays until the vet is beaten. */
  bonds: BondId[];
  /** Anaesthetic: steering is turned by this angle, for this much longer. */
  numb: { turn: number; t: number };
}

/** cone = sees only what is close, numb = steering turned to a random side, wrap = slower and no dash. */
export type BondId = "cone" | "numb" | "wrap";

export interface OwnedWeapon {
  id: string;
  level: number;
  cooldownT: number;
  /** Per-weapon scratch counter (e.g. nova second wave). */
  extraT: number;
}

export interface Enemy {
  id: number;
  def: EnemyDef;
  /** Name in the current language; a function so a language switch mid-run renames it. */
  label: () => string;
  x: number;
  z: number;
  px: number;
  pz: number;
  /** Height of the feet; flying mobs hover. */
  y: number;
  py: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  radius: number;
  xp: number;
  /** Made stronger by the fever: how much its damage was raised. */
  fever?: number;
  elite: boolean;
  boss: boolean;
  kbX: number;
  kbZ: number;
  slowT: number;
  slowAmt: number;
  burnT: number;
  burnDps: number;
  flashT: number;
  state: number; // behaviour-specific state
  stateT: number;
  aimX: number;
  aimZ: number;
  /** Chargers only: how far this charge goes. */
  reach?: number;
  shootT: number;
  patternT: number;
  wiggle: number;
  contactT: number;
  /** Mission tag (e.g. mission elites). */
  tag?: string;
  /** Bosses only: what it is doing (see bosses/). */
  ai?: BossAi;
  /** "car": the crocodile on wheels. "copy": a photocopy of the player. */
  form?: "car" | "copy";
  dead: boolean;
}

export type ShotKind = "normal" | "homing" | "boomerang" | "orbit" | "lob" | "fall" | "dashby" | "wave";

export interface Shot {
  id: number;
  weaponId: string;
  kind: ShotKind;
  glyph: string;
  color: string;
  x: number;
  z: number;
  px: number;
  pz: number;
  /** Height, and climb per second. */
  y: number;
  py: number;
  vy: number;
  vx: number;
  vz: number;
  radius: number;
  damage: number;
  pierce: number;
  knockback: number;
  slow: number;
  life: number;
  maxLife: number;
  bounce: number;
  burn: boolean;
  lottery: number; // 0 = no lottery, otherwise max multiplier
  explodeRadius: number;
  // orbit
  orbitAngle: number;
  orbitRadius: number;
  orbitSpeed: number;
  // lob
  tx: number;
  tz: number;
  sx: number;
  sz: number;
  /** Heights where a lobbed shot starts and lands. */
  sy: number;
  ty: number;
  zoneDuration: number;
  /** Enemy id -> time when it can be hit again. */
  hitCd: Map<number, number>;
  hitInterval: number;
  dead: boolean;
}

export interface EnemyBullet {
  id: number;
  x: number;
  z: number;
  px: number;
  pz: number;
  y: number;
  py: number;
  vy: number;
  vx: number;
  vz: number;
  /** A dropped bomb: falls and bursts with this radius (0 = a normal bullet). */
  blast: number;
  radius: number;
  damage: number;
  life: number;
  glyph: string;
  color: string;
  /** What a boss throws, e.g. "slice" (drawn by render/bossFx.ts). */
  look?: string;
  /** Flies on through the player. */
  pierce?: boolean;
  /** Share of speed a hit takes away for a moment. */
  slow?: number;
  dead: boolean;
}

export interface Zone {
  id: number;
  x: number;
  z: number;
  radius: number;
  damage: number;
  tickT: number;
  interval: number;
  life: number;
  maxLife: number;
  color: string;
  burn: boolean;
  slow: number;
  /** Cat theme litter box: a mosaic poop pile that also hurts the player once. */
  poop?: boolean;
  hitPlayer?: boolean;
}

export interface Gem {
  id: number;
  x: number;
  z: number;
  y: number;
  value: number;
  magnetized: boolean;
  /** Flying to this spot (Bird-Watching Channel). */
  to?: { x: number; y: number; z: number };
  dead: boolean;
}

export type PickupKind = "heal" | "chest" | "supply" | "magnet" | "red";

export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  z: number;
  dead: boolean;
}

export type EffectKind = "ring" | "arc" | "beam" | "strike" | "text" | "explosion" | "dashline" | "meme" | "puff" | "heal" | "burst";

export interface VisualEffect {
  id: number;
  kind: EffectKind;
  x: number;
  z: number;
  /** Height of the base; the ground when missing. */
  y?: number;
  x2: number;
  z2: number;
  radius: number;
  angle: number;
  arc: number;
  color: string;
  text: string;
  life: number;
  maxLife: number;
  big: boolean;
  /** Weapon that made it (for sprites). */
  weaponId?: string;
}

export interface Building {
  id: number;
  themeId: BuildingId;
  style: BuildingStyle;
  rect: Rect;
  /** Floor height the building stands on. */
  base: number;
  height: number;
  color: string;
  roof: string;
  /** Always on this map; not one of the stage's signature buildings. */
  extra?: boolean;
}

export interface MapEvent {
  id: number;
  def: EventDef;
  x: number;
  z: number;
  radius: number;
  used: boolean;
}

export type MissionKind = "killQuota" | "glowZone" | "elite";

export interface Mission {
  kind: MissionKind;
  /** Text in the current language. */
  title: () => string;
  timeLeft: number;
  progress: number;
  goal: number;
  // glow zone
  zoneX: number;
  zoneZ: number;
  zoneRadius: number;
  buildingId: number;
  eliteId: number;
}

export interface TimedBuff {
  stat: StatKey;
  v: number;
  t: number;
}

export interface UpgradeOption {
  kind: "newWeapon" | "upgradeWeapon" | "stat";
  id: string; // weapon id or stat key
  title: string;
  desc: string;
  level?: number;
  rarity?: Rarity;
  /** Stat amount for stat cards (already multiplied by the rarity tier). */
  v?: number;
}

/** The run's one red (mythic) power. */
export interface RedState {
  id: string;
  /** Time until it triggers again (ninelives: until it can save you again). */
  cd: number;
  /** Time left in its active phase (sweep, frenzy, time stop). */
  activeT: number;
  /** Cat God: where the blast is, seconds since, and the bosses it has already hit. */
  nuke?: { x: number; z: number; t: number; hit: number[] };
  /** Catnip: time until the next meme is thrown. */
  memeT?: number;
  /** Shiba beam angle. */
  angle: number;
  /** >0 during the cinematic freeze before the power lands. */
  windup: number;
  /** Seconds since it was last released. */
  castT?: number;
}

export type PendingChoice =
  | { kind: "levelup"; title: string; options: UpgradeOption[] }
  | { kind: "event"; eventId: number; title: string; text: string; options: string[] }
  /** `stat`: growth offered beside the items once the bag is full; its index is items.length. */
  | { kind: "chest"; title: string; items: string[]; stat?: UpgradeOption }
  | { kind: "swap"; title: string; newItem: string }
  /** A red power from a big stage's boss. 0 takes it, -1 keeps what the player has. */
  | { kind: "red"; title: string; id: string };

/** "cleared": the player went through the portal and the next level is waiting. "scene": a boss stops the fight for a quiz, an offer or a trick. */
export type Phase = "playing" | "choice" | "scene" | "gameover" | "cleared" | "victory";

export interface Toast {
  id: number;
  /** Game time when it was posted. */
  at: number;
  text: string;
  t: number;
  color: string;
}

export interface World {
  seed: number;
  /** "proto" is the visual test area: fixed layout, two enemies, no waves. */
  mode: "city" | "proto" | "random" | "stage";
  /** Which level of the campaign this is; null outside of it. */
  stage: StageRef | null;
  /** Seconds of difficulty this level starts with (see threatTime). */
  headStart: number;
  /** Seconds played in the earlier levels of this run. */
  pastTime: number;
  rng: Random;
  tick: number;
  time: number;
  phase: Phase;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  player: Player;
  baseStats: Stats;
  levelStats: Partial<Stats>;
  stats: Stats;
  weapons: OwnedWeapon[];
  items: string[];
  gear: GearState;
  buffs: TimedBuff[];
  enemies: Enemy[];
  shots: Shot[];
  enemyBullets: EnemyBullet[];
  zones: Zone[];
  /** Marked ground and shock waves of the bosses. */
  hazards: Hazard[];
  /** The boss moment being played while `phase` is "scene". */
  scene: BossScene | null;
  /** Took the Big Boss's offer: the run ends without a win. `promo`: the offer was a promotion. */
  soldOut: { promo: boolean } | null;
  /** A big hit shown in slow motion; GameHost counts `t` down in real seconds. */
  beat: { t: number; max: number; speed: number; x: number; z: number } | null;
  gems: Gem[];
  pickups: Pickup[];
  effects: VisualEffect[];
  terrain: Terrain;
  buildings: Building[];
  /** Street furniture, and the solid shape of everything standing on the map. */
  props: Prop[];
  solids: SolidMap;
  flow: FlowField;
  mapEvents: MapEvent[];
  mission: Mission | null;
  nextMissionT: number;
  spawnAcc: number;
  /** Outside of the campaign: seconds until the next elite. */
  nextEliteT: number;
  /** Campaign: how many elites of the level have come. */
  elitesSent: number;
  /** Adds up ITEM_SHARE; every whole one is a chest with an item. */
  itemShare: number;
  bossSpawned: boolean;
  bossId: number;
  /** Level time when it came. */
  bossAt: number;
  /** Seconds each boss beaten in this run took, earlier levels included. */
  bossTimes: number[];
  /** Seconds from the start of each cleared level until its boss fell; null = not known (older saves). */
  levelTimes: (number | null)[];
  /** Level time when the fever starts (see FEVER in stages.ts); null = the boss has not come yet. */
  feverAt: number | null;
  /** The fever is on. */
  fever: boolean;
  /** The way to the next level, open once the boss is down. */
  portal: { x: number; z: number; at: number } | null;
  /** Quiz questions already asked, oldest first; GameHost carries it over to the next run. */
  quizSeen: string[];
  /** Game time each crocodile and boat was last bounced on (see floats.ts). */
  floatHits: Record<number, number>;
  pendingLevelUps: number;
  pending: PendingChoice | null;
  /** Choices waiting behind the current one (e.g. chest after level-up). */
  queue: PendingChoice[];
  kills: number;
  /** Kills made in the earlier levels of this run. */
  pastKills: number;
  /** Kills of this run that pay nothing: the mobs of a fever. */
  unpaidKills: number;
  /** Earned this run, banked into the save file when the run ends. */
  rewards: { coins: number; affection: Record<string, number> };
  toasts: Toast[];
  /** One-shot screen effects for the UI (e.g. the giant Sigma stare). */
  screenFx: { id: number; kind: "sigma" | "red"; redId?: string }[];
  red: RedState | null;
  /** Talents this run was started with (see talents.ts), and whether One More Dance has been used. */
  talents: Talents;
  lifeUsed: boolean;
  /** Rerolls of level-up cards left on this level. */
  rerolls: number;
  /** Set only in the training ground. */
  training: TrainingState | null;
  /** Set only in the tutorial level. */
  tutorial: TutorialState | null;
  style: StyleState;
  /** Game time each weapon last fired (render-only pop-ups). */
  lastCast: Record<string, number>;
  grid: SpatialGrid;
  nextId: number;
  screenShake: number;
}
