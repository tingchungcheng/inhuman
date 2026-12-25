/**
 * Rarity tiers (common → rarest): blue, purple, gold, red.
 * Red ("传说") is special: 5 unique powers, only one per run, released with Q (Nine
 * Lives is passive), each with a long cooldown and a cinematic when it triggers (see simulation/red.ts).
 */
export type Rarity = "blue" | "purple" | "gold" | "red";

export const RARITY_COLOR: Record<Rarity, string> = {
  blue: "#4aa8ff",
  purple: "#b46cff",
  gold: "#ffc531",
  red: "#ff3b3b",
};

export const RARITY_NAME: Record<Rarity, [string, string]> = {
  blue: ["稀有", "Rare"],
  purple: ["史诗", "Epic"],
  gold: ["传奇", "Legendary"],
  red: ["神话", "Mythic"],
};

/** Weapon rarity. The 4 main cats are gold. */
export const WEAPON_RARITY: Record<string, Rarity> = {
  chalk: "blue",
  nurse: "purple",
  slipper: "blue",
  goodmorning: "blue",
  rotan: "blue",
  belt: "blue",
  lottery: "purple",
  hanger: "purple",
  pua: "purple",
  sambal: "purple",
  aircond: "purple",
  horn: "purple",
  karaoke: "purple",
  walao: "purple",
  homework: "gold",
  chair: "gold",
  grab: "gold",
  boleh: "gold",
  durian: "gold",
  relatives: "gold",
  tehtarik: "gold",
};

/** Item rarity (anything not listed is blue). */
export const ITEM_RARITY: Record<string, Rarity> = {
  milo_ice: "purple",
  sambal_jar: "purple",
  aircond: "purple",
  ang_pao: "purple",
  ai_filter: "purple",
  tuition_book: "purple",
  teh_tarik: "purple",
  grab_helmet: "purple",
  nasi_lemak: "purple",
  spring_paws: "purple",
  lick_wounds: "purple",
  nine_landing: "purple",
  milo_dino: "gold",
  kopi_o: "gold",
  firecracker: "gold",
  double_sugar: "gold",
  "4d_ticket": "gold",
  sister_key: "gold",
  liquid_cat: "gold",
  box_wings: "gold",
  first_aid: "gold",
};

export const weaponRarity = (id: string): Rarity => WEAPON_RARITY[id] ?? "blue";
export const itemRarity = (id: string): Rarity => ITEM_RARITY[id] ?? "blue";

/** Rarest first, for lists. */
const ORDER: Rarity[] = ["red", "gold", "purple", "blue"];
export const byRarity = <T,>(list: readonly T[], of: (x: T) => Rarity): T[] => [...list].sort((a, b) => ORDER.indexOf(of(a)) - ORDER.indexOf(of(b)));

/** How often each tier shows up in level-up and chest rolls. */
export const RARITY_WEIGHT: Record<Rarity, number> = { blue: 1, purple: 0.55, gold: 0.25, red: 0 };

/** Stat level-up cards roll a tier; better tiers give more. */
export const STAT_TIERS: { rarity: Rarity; mult: number; weight: number }[] = [
  { rarity: "blue", mult: 1, weight: 60 },
  { rarity: "purple", mult: 1.5, weight: 28 },
  { rarity: "gold", mult: 2.5, weight: 12 },
];

export type RedKind = "weapon" | "buff" | "item";
export interface RedDef {
  id: string;
  kind: RedKind;
  name: [string, string];
  desc: [string, string];
  /** Seconds between triggers. */
  cooldown: number;
}

/** The five red (mythic) powers. Only one can be held per run. */
export const REDS: RedDef[] = [
  {
    id: "catgod",
    kind: "weapon",
    name: ["猫神降临", "Cat God Descends"],
    desc: ["按 Q：猫神垂直降临，一掌引爆核爆，清光全场小怪；Boss 直接打进下一阶段，没有阶段的扣 25% 血（冷却 45 秒）。", "Press Q: the Cat God comes straight down and sets off one nuclear blast that wipes out every mob. Bosses are thrown into their next phase, or lose 25% HP if they have none (45 s cooldown)."],
    cooldown: 45,
  },
  {
    id: "shiba",
    kind: "weapon",
    name: ["火箭柴犬炮", "Rocket Shiba Cannon"],
    desc: ["按 Q：两只火箭柴犬喷着红白条纹尾气绕你飞一整圈，贯穿所有敌人（冷却 20 秒）。", "Press Q: two rocket Shibas fly a full circle around you on red and white striped exhaust, piercing everything (20 s cooldown)."],
    cooldown: 20,
  },
  {
    id: "ninelives",
    kind: "buff",
    name: ["九条命", "Nine Lives"],
    desc: ["被动：快死的时候满血复活并震飞周围敌人（冷却 90 秒）。", "Passive: when you would die, revive at full HP and blast enemies away (90 s cooldown)."],
    cooldown: 90,
  },
  {
    id: "zawarudo",
    kind: "buff",
    name: ["盯——时间停止", "The Stare: Time Stop"],
    desc: ["按 Q：猫猫一盯，所有敌人和子弹停住 4 秒，期间受到伤害 +50%（冷却 30 秒）。", "Press Q: one stare freezes all enemies and bullets for 4 s; they take +50% damage meanwhile (30 s cooldown)."],
    cooldown: 30,
  },
  {
    id: "catnip",
    kind: "item",
    name: ["猫薄荷狂欢", "Catnip Frenzy"],
    desc: ["按 Q：猫猫发狂 6 秒，疯狂往敌人脸上甩表情包；武器冷却快一倍、移动更快，并回复 30% 生命（冷却 25 秒）。", "Press Q: 6 s frenzy. A cat spams memes in your enemies' faces, with weapons cooling twice as fast, faster movement and 30% HP restored (25 s cooldown)."],
    cooldown: 25,
  },
];
export const RED_BY_ID: Record<string, RedDef> = Object.fromEntries(REDS.map((r) => [r.id, r]));
