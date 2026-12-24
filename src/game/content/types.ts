import type { MiniGameId } from "../minigames";
import type { BuildingId } from "../../i18n/mapText";
// Content definitions. Pure data: no rendering or simulation logic lives here.

export type StatKey =
  | "str" // 物理攻击: damage multiplier
  | "agi" // 敏捷: move speed
  | "dex" // 灵巧: attack speed (cooldown)
  | "int" // 智力: area / size
  | "vit" // 体质: max HP + regen
  | "luk" // 幸运: crit chance
  | "def" // 防御: flat damage reduction
  | "magnet" // 拾取范围
  | "amount" // 额外弹数
  | "xpGain" // 经验加成 (%)
  | "dashCd" // 冲刺冷却 (%)
  | "dashLen" // 冲刺距离 (%)
  | "jumps" // 空中额外跳跃次数
  | "jumpH" // 跳跃高度 (%)
  | "regen" // 呼吸回血: HP per second
  | "atkHeal" // 攻击回血: HP per hit (see heal.ts for the limit per second)
  | "killHeal" // 击杀回血: HP per kill (same limit)
  | "healPlus" // 每次回血额外多回
  | "dashes" // 额外冲刺次数
  | "fly"; // 按住跳跃可以飞的秒数

/**
 * What items may change: counts of things you can do, never growth. Growth
 * (damage, speed, HP, healing...) comes from level-ups and has no limit.
 */
export type GearKey = "amount" | "jumps" | "jumpH" | "dashLen" | "dashes" | "fly";

export type Stats = Record<StatKey, number>;

export const STAT_LABELS: Record<StatKey, string> = {
  str: "STR 攻击",
  agi: "AGI 移速",
  dex: "DEX 攻速",
  int: "INT 范围",
  vit: "VIT 体质",
  luk: "LUK 幸运",
  def: "DEF 防御",
  magnet: "拾取范围",
  amount: "弹数",
  xpGain: "经验%",
  dashCd: "冲刺冷却%",
  dashLen: "冲刺距离%",
  jumps: "空中跳跃",
  jumpH: "跳跃高度%",
  regen: "每秒回血",
  atkHeal: "攻击回血",
  killHeal: "击杀回血",
  healPlus: "每次回血",
  dashes: "冲刺次数",
  fly: "飞行秒数",
};

/** Qualitative changes ("质变") granted by items. */
export type ItemFlag =
  | "burn" // hits set enemies on fire
  | "chill" // hits slow enemies
  | "explodeOnKill" // enemies explode on death
  | "thorns" // contact damage is reflected
  | "lifesteal" // heal on kill
  | "calmHeal" // heals while not being hit
  | "firstAid" // one big heal when HP runs low
  | "snackDrops" // enemies drop healing snacks more often
  | "critExplode" // critical hits explode
  | "dashNova" // dashing releases a damaging shockwave
  | "landNova" // landing from a height releases a damaging shockwave
  | "shield" // blocks one hit every so often
  | "zoomies" // a kill streak speeds everything up for a while
  | "standFire" // weapons fire faster while standing still
  | "standHeal" // heals while standing still
  | "doubleCast" // weapons sometimes fire again at once
  | "stomp" // landing on enemies hurts them and bounces you up
  | "slip" // untouchable for a moment after a dash
  | "ram" // dashing into enemies hurts them and sends them flying
  | "moreChoice" // one more card in level-ups and chests
  | "overheal" // healing can go above the maximum
  | "charm" // enemies nearby stop to stare
  | "puddle" // leaves puddles that hurt enemies, and you
  | "gemPull" // pulls in all XP every so often
  | "gemNova" // picking up XP releases shockwaves
  | "tiny"; // smaller body

export interface ItemDef {
  id: string;
  name: string;
  /** Says everything the item does; there is no separate line of numbers. */
  desc: string;
  gear?: Partial<Record<GearKey, number>>;
  flags?: ItemFlag[];
  /** Cursed items can still be discarded, but only when swapping in something new. */
  cursed?: boolean;
}

export type WeaponArchetype =
  | "projectile" // shots aimed by `aim`
  | "orbit" // things spinning around the player
  | "aura" // damaging field around the player
  | "arc" // melee swing in facing direction
  | "strike" // instant hits on random enemies
  | "lob" // lobbed bomb that explodes (and may leave a zone)
  | "boomerang"
  | "beam" // instant piercing line
  | "rain" // delayed explosions around the player
  | "nova" // expanding ring from the player
  | "dashby" // huge piercing thing that crosses the screen
  | "cone" // cone in facing direction
  | "zone" // damaging puddles
  | "heal"; // no damage: restores the player's HP

export type AimMode = "nearest" | "facing" | "random" | "radial";

export interface WeaponParams {
  damage: number;
  cooldown: number;
  count: number;
  speed: number;
  area: number; // radius / range in world units
  duration: number;
  pierce: number;
  knockback: number;
  slow: number; // 0..1
  heal: number; // % of max HP per cast
}

export interface WeaponDef {
  id: string;
  name: string;
  desc: string;
  glyph: string; // text used for its projectiles
  color: string;
  archetype: WeaponArchetype;
  aim?: AimMode;
  arcDeg?: number; // arc / cone width
  homing?: boolean;
  bounce?: number;
  burn?: boolean;
  /** Damage is multiplied by a random lottery factor (1x..4x). */
  lottery?: boolean;
  /** Explosion radius when a projectile hits. */
  explodeRadius?: number;
  base: WeaponParams;
  perLevel: Partial<WeaponParams>;
  awakenDesc: string;
}

export type EnemyBehavior =
  | "chase"
  | "swarm" // fast, wiggly
  | "tank"
  | "charger" // winds up then dashes
  | "shooter" // keeps distance and fires aimed fans
  | "caster" // fires radial bursts
  | "splitter" // splits on death
  | "diver" // flies: hovers, then rams the player
  | "strafer" // flies: circles at a distance and shoots
  | "bomber" // flies: hangs above the player and drops bombs
  | "boss";

export interface EnemyDef {
  id: string;
  label: string;
  color: string;
  behavior: EnemyBehavior;
  hp: number;
  speed: number;
  damage: number;
  radius: number;
  xp: number;
  /** Text used for the enemy's bullets. */
  bulletGlyph?: string;
  splitInto?: string;
  /** Hover height above whatever is below. Only mobs with this can fly; the rest stay on the ground. */
  hover?: number;
  /** Only appears in the cat stage. */
  catOnly?: boolean;
  /** Minute this enemy starts appearing in the normal spawn mix. */
  fromMinute: number;
  weight: number;
}

export type Effect =
  /** pct: v is a percentage of max HP. */
  | { t: "heal"; v: number; pct?: true }
  | { t: "damage"; v: number }
  | { t: "xp"; v: number }
  | { t: "item"; id: string }
  | { t: "chest" }
  | { t: "elite"; enemy: string; label?: string; labelEn?: string }
  | { t: "swarm"; enemy: string; count: number }
  | { t: "buff"; stat: StatKey; v: number; dur: number }
  | { t: "message"; text: string; textEn?: string }
  | { t: "random"; options: Effect[][] }
  /** Story scenes: raise a main cat's affection (kept after the run). */
  | { t: "affection"; cat: string; v: number }
  | { t: "coins"; v: number }
  /** Story scenes: a line said after the player picks this option. */
  | { t: "reply"; speaker: string; text: string; textEn?: string };

/** One line of a visual-novel scene. speaker = main cat id, "you" or "narrator". */
export interface SceneLine {
  speaker: string;
  text: string;
  textEn?: string;
}

export interface EventOption {
  label: string;
  labelEn?: string;
  effects: Effect[];
  /** Quiz only: whether this is the correct answer. */
  right?: boolean;
}

export interface Bilingual {
  zh: string;
  en: string;
}

/** One meme quiz question with its fact check (content/quiz_cat.txt). */
export interface QuizItem {
  id: string;
  question: Bilingual;
  answer: Bilingual;
  wrong: Bilingual[];
  /** ISO day of the event or the report. */
  date: string;
  place: Bilingual;
  headline: Bilingual;
  body: Bilingual;
  caption?: Bilingual;
  source: { name: string; url: string };
}

export interface EventDef {
  id: string;
  name: string;
  mapLabel: string;
  color: string;
  question: string;
  options: EventOption[];
  /** 保底: every run has at least one event marked like this. */
  guaranteed?: true;
  /** 关卡: only appears in this stage of the campaign. */
  stage?: number;
  /** 素材: borrow the map prop of another event id (see render/eventProps.ts). */
  prop?: string;
  /** Optional English text (英文名称 / 英文地图文字 / 英文问题 / 英文选项 in events.txt). */
  nameEn?: string;
  mapLabelEn?: string;
  questionEn?: string;
  /** Present when the event is a visual-novel story scene (立绘 / 台词 in events txt). */
  scene?: { cat: string; lines: SceneLine[] };
  /**
   * The cat asks a meme quiz question (答对 / 答错 in events txt). Question and
   * options stay empty until the event opens and one is drawn (see quiz.ts).
   */
  quiz?: { right: Effect[]; wrong: Effect[] };
  /** 小游戏: opens a mini-game instead of a question. Option 0 is 过关, option 1 is 失败. */
  miniGame?: MiniGameId;
  /** The question that was drawn; its facts fill the newspaper after the answer. */
  quizItem?: QuizItem;
}

export type BuildingStyle = "tower" | "condo" | "mall" | "shoplot" | "stall" | "construction" | "temple" | "university" | "kopitiam" | "fountain"
  /** Described box by box in blueprints.ts. */
  | "blueprint";

export interface BuildingTheme {
  id: BuildingId;
  style: BuildingStyle;
  color: string;
  roof: string;
  minW: number;
  maxW: number;
  minD: number;
  maxD: number;
  height: [number, number];
}
