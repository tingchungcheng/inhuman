import type { CatId } from "../meta";
import type { Bilingual, StatKey } from "./types";

/**
 * The talent tree: what coins buy between runs. One tree per main cat, every
 * tree with the same shape, bottom to top:
 *
 *   row 3          capstone         needs either talent of row 2 and a cat that trusts you
 *   row 2   numbers      mechanic   each needs the talent below it
 *   row 1   numbers      mechanic   both need the root
 *   row 0            root
 *
 * Numbers have several ranks, mechanics one. What they do is in
 * simulation/talents.ts; buying and resetting is in game/meta.ts.
 */
export const TALENT_IDS = [
  "belly", "fur", "rest", "guard", "snack", "life",
  "claws", "tempo", "hunter", "head", "leap", "slot",
  "thrift", "shine", "clever", "reroll", "chest", "gift",
  "reflex", "sprint", "recharge", "dash", "ult", "refresh",
] as const;
export type TalentId = (typeof TALENT_IDS)[number];
export type Talents = Partial<Record<TalentId, number>>;

/** Every number of the tree that is not a plain stat. */
export const TALENT = {
  /** More of max HP back at the portal, per rank. */
  rest: 0.1,
  /** Hits blocked at the start of every level. */
  guard: 3,
  /** Share of max HP back when a boss arrives, and after being saved from death. */
  snack: 0.3,
  life: 0.3,
  /** More damage to elites and bosses, per rank. */
  hunter: 0.1,
  /** Level of the first weapon. */
  head: 3,
  /** Chance that a weapon upgrade gives two levels. */
  leap: 0.25,
  /** More coins for kills, time and winning, per rank. */
  thrift: 0.1,
  /** Share of blue cards that turn purple, per rank, as points of the whole. */
  shine: 0.05,
  /** Rerolls of level-up cards per level. */
  reroll: 2,
  /** Shorter cooldown of the ultimate, per rank. */
  recharge: 0.08,
} as const;

export interface TalentDef {
  id: TalentId;
  cat: CatId;
  /** 0 at the bottom. */
  row: 0 | 1 | 2 | 3;
  side: "left" | "right" | "middle";
  /** Mechanics look and arrive bigger than numbers. */
  kind: "number" | "mechanic" | "capstone";
  icon: string;
  name: Bilingual;
  /** Coins for each rank; the length is the highest rank. */
  costs: number[];
  /** One of these is enough. */
  needs: TalentId[];
  /** Plain growth: added to the stats a run starts with, per rank. */
  stat?: { stat: StatKey; v: number };
  /** Anything else, in words, for a number of ranks. */
  text?: (ranks: number) => Bilingual;
}

/** Player level (the lasting one) that opens the tree. */
export const TREE_LEVEL = 10;
/** Bond stage (ever reached) that a cat's capstone needs. */
export const CAPSTONE_STAGE = 2;

const pct = (share: number) => `${Math.round(share * 100)}%`;
const b = (zh: string, en: string): Bilingual => ({ zh, en });

const ROOT = [40, 70, 100, 140, 190];
const LOW = [80, 130, 200];
const HIGH = [120, 190, 280];
const [MECH1, MECH2, CAP] = [[200], [350], [600]];

export const TALENTS: TalentDef[] = [
  // ---- Happy Cat: stay alive
  { id: "belly", cat: "happy", row: 0, side: "middle", kind: "number", icon: "chonk", name: b("肥肥的肚子", "Chonky Belly"), costs: ROOT, needs: [], stat: { stat: "vit", v: 5 } },
  { id: "fur", cat: "happy", row: 1, side: "left", kind: "number", icon: "shield", name: b("厚毛", "Winter Coat"), costs: LOW, needs: ["belly"], stat: { stat: "def", v: 1 } },
  { id: "guard", cat: "happy", row: 1, side: "right", kind: "mechanic", icon: "can", name: b("罐头护体", "Tin Can Armour"), costs: MECH1, needs: ["belly"], text: () => b(`每一关开始时，挡掉前 ${TALENT.guard} 次伤害`, `Blocks the first ${TALENT.guard} hits of every level`) },
  { id: "rest", cat: "happy", row: 2, side: "left", kind: "number", icon: "milk", name: b("传送门牛奶", "Portal Milk"), costs: HIGH, needs: ["fur"], text: (n) => b(`走进传送门多回 ${pct(TALENT.rest * n)} 生命`, `${pct(TALENT.rest * n)} more HP back at the portal`) },
  { id: "snack", cat: "happy", row: 2, side: "right", kind: "mechanic", icon: "fish", name: b("开打前先吃", "Eat First, Fight Later"), costs: MECH2, needs: ["guard"], text: () => b(`Boss 出场时，回复 ${pct(TALENT.snack)} 生命`, `Get ${pct(TALENT.snack)} HP back when a boss arrives`) },
  { id: "life", cat: "happy", row: 3, side: "middle", kind: "capstone", icon: "heart", name: b("还能再跳一支舞", "One More Dance"), costs: CAP, needs: ["rest", "snack"], text: () => b(`每局一次：倒下时马上站起来，回复 ${pct(TALENT.life)} 生命`, `Once per run: get right back up with ${pct(TALENT.life)} HP`) },
  // ---- Banana Cat: hit hard
  { id: "claws", cat: "banana", row: 0, side: "middle", kind: "number", icon: "sword", name: b("磨爪子", "Sharpened Claws"), costs: ROOT, needs: [], stat: { stat: "str", v: 1 } },
  { id: "tempo", cat: "banana", row: 1, side: "left", kind: "number", icon: "bolt", name: b("越哭越快", "Panic Mode"), costs: LOW, needs: ["claws"], stat: { stat: "dex", v: 2 } },
  { id: "head", cat: "banana", row: 1, side: "right", kind: "mechanic", icon: "banana", name: b("熟透的香蕉", "Perfectly Ripe"), costs: MECH1, needs: ["claws"], text: () => b(`第一把武器直接 Lv${TALENT.head}`, `Your first weapon starts at Lv${TALENT.head}`) },
  { id: "hunter", cat: "banana", row: 2, side: "left", kind: "number", icon: "skull", name: b("专挑大只的", "Pick on the Big Ones"), costs: HIGH, needs: ["tempo"], text: (n) => b(`对精英和 Boss 的伤害 +${pct(TALENT.hunter * n)}`, `Damage to elites and bosses +${pct(TALENT.hunter * n)}`) },
  { id: "leap", cat: "banana", row: 2, side: "right", kind: "mechanic", icon: "star", name: b("买一送一", "Buy One, Get One Free"), costs: MECH2, needs: ["head"], text: () => b(`升级武器时，${pct(TALENT.leap)} 机会直接升 2 级`, `Weapon upgrades have a ${pct(TALENT.leap)} chance to give 2 levels`) },
  { id: "slot", cat: "banana", row: 3, side: "middle", kind: "capstone", icon: "plus", name: b("多长一只手", "Third Paw"), costs: CAP, needs: ["hunter", "leap"], text: () => b("从 1-1 开始就多一格武器（最多还是 5 把）", "One more weapon slot from 1-1 on (still 5 at most)") },
  // ---- Handshake Cat: deals and luck
  { id: "thrift", cat: "handshake", row: 0, side: "middle", kind: "number", icon: "coin", name: b("合作愉快", "Pleasure Doing Business"), costs: ROOT, needs: [], text: (n) => b(`击杀和存活的金币 +${pct(TALENT.thrift * n)}`, `Coins for kills and time +${pct(TALENT.thrift * n)}`) },
  { id: "clever", cat: "handshake", row: 1, side: "left", kind: "number", icon: "book", name: b("嘴碎也是学问", "Chatterbox Scholar"), costs: LOW, needs: ["thrift"], stat: { stat: "xpGain", v: 8 } },
  { id: "reroll", cat: "handshake", row: 1, side: "right", kind: "mechanic", icon: "dice", name: b("再谈谈", "Let's Renegotiate"), costs: MECH1, needs: ["thrift"], text: () => b(`每一关可以重抽 ${TALENT.reroll} 次升级卡`, `Reroll your level-up cards ${TALENT.reroll} times per level`) },
  { id: "shine", cat: "handshake", row: 2, side: "left", kind: "number", icon: "spark", name: b("识货", "Eye for Quality"), costs: HIGH, needs: ["clever"], text: (n) => b(`出现紫色的机会多 ${pct(TALENT.shine * n)}`, `+${pct(TALENT.shine * n)} chance of Epic cards and items`) },
  { id: "chest", cat: "handshake", row: 2, side: "right", kind: "mechanic", icon: "gift", name: b("翻到底", "Dig Deeper"), costs: MECH2, needs: ["reroll"], text: () => b("宝箱多一个选择", "One more choice in every chest") },
  { id: "gift", cat: "handshake", row: 3, side: "middle", kind: "capstone", icon: "lucky_cat", name: b("见面礼", "Welcome Gift"), costs: CAP, needs: ["shine", "chest"], text: () => b("每局开局，先选一个紫色道具", "Pick an Epic item at the start of every run") },
  // ---- Sigma Cat: dash and ultimate
  { id: "reflex", cat: "sigma", row: 0, side: "middle", kind: "number", icon: "shoe", name: b("凌晨五点起床", "Up at 5 AM"), costs: ROOT, needs: [], stat: { stat: "dashCd", v: -6 } },
  { id: "sprint", cat: "sigma", row: 1, side: "left", kind: "number", icon: "mouse", name: b("路过而已", "Just Passing By"), costs: LOW, needs: ["reflex"], stat: { stat: "agi", v: 1 } },
  { id: "dash", cat: "sigma", row: 1, side: "right", kind: "mechanic", icon: "landing", name: b("第二步", "Double Step"), costs: MECH1, needs: ["reflex"], text: () => b("冲刺可以多连冲一次", "Dash one more time in a row") },
  { id: "recharge", cat: "sigma", row: 2, side: "left", kind: "number", icon: "clock", name: b("不浪费时间", "No Time Wasted"), costs: HIGH, needs: ["sprint"], text: (n) => b(`大招冷却 -${pct(TALENT.recharge * n)}`, `Ult cooldown -${pct(TALENT.recharge * n)}`) },
  { id: "ult", cat: "sigma", row: 2, side: "right", kind: "mechanic", icon: "crown", name: b("天生的王", "Born With It"), costs: MECH2, needs: ["dash"], text: () => b("开局就带一个随机大招", "Every run starts with a random Ult") },
  { id: "refresh", cat: "sigma", row: 3, side: "middle", kind: "capstone", icon: "flame", name: b("还没完", "Not Done Yet"), costs: CAP, needs: ["recharge", "ult"], text: () => b("击败精英或 Boss，大招马上冷却好", "Beating an elite or a boss recharges your Ult instantly") },
];

export const TALENT_BY_ID = Object.fromEntries(TALENTS.map((t) => [t.id, t])) as Record<TalentId, TalentDef>;
export const talentsOf = (cat: CatId): TalentDef[] => TALENTS.filter((t) => t.cat === cat);
