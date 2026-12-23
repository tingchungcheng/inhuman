/**
 * Rarity tiers (common → rarest): blue, purple, gold, red.
 * Red ("传说") is special: 5 unique powers, only one per run, each with a long
 * cooldown and a cinematic when it triggers (see simulation/red.ts).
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
  milo_dino: "purple",
  kopi_o: "purple",
  sister_key: "purple",
  sambal_jar: "purple",
  aircond: "purple",
  ang_pao: "purple",
  ai_filter: "purple",
  tuition_book: "purple",
  firecracker: "gold",
  durian_shell: "gold",
  double_sugar: "gold",
  chicken_rice: "gold",
  "4d_ticket": "gold",
  grab_helmet: "gold",
};

export const weaponRarity = (id: string): Rarity => WEAPON_RARITY[id] ?? "blue";
export const itemRarity = (id: string): Rarity => ITEM_RARITY[id] ?? "blue";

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
  icon: string;
}

/** The five red (mythic) powers. Only one can be held per run. */
export const REDS: RedDef[] = [
  {
    id: "catgod",
    kind: "weapon",
    name: ["猫神降临", "Cat God Descends"],
    desc: ["每 18 秒，一只巨大的猫爪从天而降，拍扁附近所有敌人。", "Every 18 s a giant paw falls from the sky and flattens every enemy nearby."],
    cooldown: 18,
    icon: "🐾",
  },
  {
    id: "nyan",
    kind: "weapon",
    name: ["彩虹喵喵炮", "Rainbow Nyan Cannon"],
    desc: ["每 20 秒，彩虹光炮绕你扫一整圈，贯穿所有敌人。", "Every 20 s a rainbow beam sweeps a full circle around you, piercing everything."],
    cooldown: 20,
    icon: "🌈",
  },
  {
    id: "ninelives",
    kind: "buff",
    name: ["九条命", "Nine Lives"],
    desc: ["快死的时候满血复活并震飞周围敌人（冷却 90 秒）。", "When you would die, revive at full HP and blast enemies away (90 s cooldown)."],
    cooldown: 90,
    icon: "😼",
  },
  {
    id: "zawarudo",
    kind: "buff",
    name: ["盯——时间停止", "The Stare: Time Stop"],
    desc: ["每 30 秒，猫猫一盯，所有敌人和子弹停住 4 秒，期间受到伤害 +50%。", "Every 30 s one stare freezes all enemies and bullets for 4 s; they take +50% damage meanwhile."],
    cooldown: 30,
    icon: "👁️",
  },
  {
    id: "catnip",
    kind: "item",
    name: ["猫薄荷狂欢", "Catnip Frenzy"],
    desc: ["每 25 秒进入 6 秒狂欢：武器冷却快一倍、移动更快，并回复 30% 生命。", "Every 25 s: 6 s frenzy with weapons cooling twice as fast, faster movement and 30% HP restored."],
    cooldown: 25,
    icon: "🌿",
  },
];
export const RED_BY_ID: Record<string, RedDef> = Object.fromEntries(REDS.map((r) => [r.id, r]));
