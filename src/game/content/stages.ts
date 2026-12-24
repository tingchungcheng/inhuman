import type { BuildingId } from "../../i18n/mapText";
import type { Bilingual } from "./types";

/**
 * The campaign: 5 big stages with 3 levels each. Everything a designer may want
 * to change is in this file: how long a level lasts, how many buildings and
 * events it has, which enemies come, and who the boss is.
 */

/** The boss of a level arrives after this many seconds. */
export const LEVEL_SECONDS = 4 * 60;
/** Elites arrive at these moments of a level, in the order of the level's `elites` list. */
export const ELITE_AT = [60, 120, 180];
/** Signature buildings per level: a random number in this range out of the stage's ten. */
export const BUILDINGS_PER_LEVEL = [6, 8] as const;
/** Ordinary events per level; always this many. One of them always heals. */
export const EVENTS_PER_LEVEL = 5;
/** ...of which this many (at most) come from the stage's own events. */
export const STAGE_EVENTS_PER_LEVEL = 3;
/** Affection events per level: a random number in this range, never more than two. */
export const CAT_EVENTS_PER_LEVEL = [1, 2] as const;
/** Every level after the first starts this many seconds further along the difficulty curve. */
export const HEAD_START = 120;
/** Going on to the next level of a stage keeps weapons, items and level, and restores this share of max HP. */
export const NEXT_LEVEL_HEAL = 0.5;
/** Starting straight at x-2 or x-3 gives this many level-ups per level skipped, to catch up. */
export const CATCH_UP_LEVELS = 8;

export type StageId = 1 | 2 | 3 | 4 | 5;
export type LevelNo = 1 | 2 | 3;
export type Biome = "city" | "forest" | "office";

export interface MobEntry {
  id: string;
  weight: number;
  /** Seconds into the level when it starts to show up. */
  from: number;
}

export interface LevelDef {
  mobs: MobEntry[];
  /** Surrounds the player at every full minute. */
  swarm: string;
  elites: string[];
  boss: string;
  bossHp: number;
}

export interface StageDef {
  id: StageId;
  name: Bilingual;
  /** Missing = coming soon. */
  build?: {
    biome: Biome;
    /** The ten signature buildings. */
    buildings: BuildingId[];
    levels: [LevelDef, LevelDef, LevelDef];
    /** Enemy HP multiplier of the whole stage. */
    toughness: number;
  };
}

const m = (id: string, weight: number, from = 0): MobEntry => ({ id, weight, from });

export const STAGES: StageDef[] = [
  {
    id: 1,
    name: { zh: "西马都市", en: "West Malaysia City" },
    build: {
      biome: "city",
      toughness: 1,
      buildings: ["twintowers", "skytower", "mall", "university", "kopitiam", "mamak", "shoplot", "condo", "lrt", "construction"],
      levels: [
        { mobs: [m("basic", 10), m("mosquito", 6, 25)], swarm: "mosquito", elites: ["mosquito"], boss: "b_cucumber", bossHp: 3500 },
        { mobs: [m("basic", 9), m("mosquito", 6), m("rempit", 4, 30)], swarm: "mosquito", elites: ["mosquito", "basic"], boss: "b_shiba", bossHp: 9000 },
        {
          mobs: [m("basic", 6), m("mosquito", 5), m("rempit", 4), m("aunty", 3), m("matchmaker", 3, 30), m("tutor", 2.5, 60), m("helicat", 1.6, 90), m("groupchat", 2, 120), m("pilotcat", 1.2, 120), m("ahlong", 1, 150)],
          swarm: "basic",
          elites: ["aunty", "rempit", "tutor"],
          boss: "boss",
          bossHp: 15000,
        },
      ],
    },
  },
  {
    id: 2,
    name: { zh: "东马森林", en: "East Malaysia Rainforest" },
    build: {
      biome: "forest",
      toughness: 1.1,
      buildings: ["ranger", "watchtower", "stilthouse", "canopy", "batcave", "pinnacles", "rafflesia", "gianttree", "boathouse", "treehouse"],
      levels: [
        { mobs: [m("human", 10), m("headteacher", 1.6, 45)], swarm: "human", elites: ["headteacher", "human"], boss: "b_owner", bossHp: 4000 },
        { mobs: [m("human", 8), m("headteacher", 1.2), m("leech", 6), m("monkey", 3, 40)], swarm: "leech", elites: ["human", "monkey"], boss: "b_boar", bossHp: 10000 },
        { mobs: [m("human", 6), m("leech", 6), m("monkey", 3.5), m("boar", 3, 20), m("hornbill", 2, 60)], swarm: "leech", elites: ["monkey", "boar"], boss: "b_croc", bossHp: 17000 },
      ],
    },
  },
  { id: 3, name: { zh: "阳光沙滩", en: "Sunny Beach" } },
  {
    id: 4,
    name: { zh: "牛马办公室", en: "Workhorse Office" },
    build: {
      biome: "office",
      toughness: 1.2,
      buildings: ["cubicles", "meetingroom", "pantry", "copier", "servers", "ceo", "punchclock", "vending", "lift", "kpiboard"],
      levels: [
        { mobs: [m("ox", 10), m("clock", 6, 25)], swarm: "clock", elites: ["clock", "ox"], boss: "b_printer", bossHp: 4500 },
        { mobs: [m("ox", 8), m("clock", 5), m("horse", 4, 20), m("email", 2, 60)], swarm: "clock", elites: ["ox", "horse"], boss: "b_manager", bossHp: 11500 },
        { mobs: [m("ox", 6), m("clock", 5), m("horse", 4), m("email", 2), m("laptop", 2.5, 30), m("printer", 2.5, 60)], swarm: "ox", elites: ["horse", "laptop", "printer"], boss: "b_ceo", bossHp: 19500 },
      ],
    },
  },
  { id: 5, name: { zh: "空岛", en: "Sky Island" } },
];

export const LEVELS: LevelNo[] = [1, 2, 3];
export const STAGE_BY_ID = Object.fromEntries(STAGES.map((s) => [s.id, s])) as Record<StageId, StageDef>;

export interface StageRef {
  stage: StageId;
  level: LevelNo;
}

export const levelTag = (r: StageRef): string => `${r.stage}-${r.level}`;

/** The parts of a built stage; throws for one that is still coming soon. */
export function buildOf(id: StageId): NonNullable<StageDef["build"]> {
  const b = STAGE_BY_ID[id].build;
  if (!b) throw new Error(`Stage ${id} is not built yet`);
  return b;
}
export const levelDef = (r: StageRef): LevelDef => buildOf(r.stage).levels[r.level - 1]!;

/** Reads "2-1"; null when there is no such level (yet). */
export function parseStageRef(text: string | null): StageRef | null {
  const x = text?.match(/^([1-5])-([1-3])$/);
  if (!x) return null;
  const ref = { stage: Number(x[1]) as StageId, level: Number(x[2]) as LevelNo };
  return STAGE_BY_ID[ref.stage].build ? ref : null;
}

/** Enemies met in a stage, in the order they first appear; bosses come last. */
export function stageEnemies(id: StageId): string[] {
  const b = STAGE_BY_ID[id].build;
  if (!b) return [];
  const mobs = b.levels.flatMap((l) => [...l.mobs.map((x) => x.id), l.swarm, ...l.elites]);
  return [...new Set([...mobs, ...b.levels.map((l) => l.boss)])];
}

/** The boss of every built level, in order. */
export const BOSSES: string[] = STAGES.flatMap((s) => s.build?.levels.map((l) => l.boss) ?? []);

/** What a boss says and does. The four attacks are: ring of shots, fan, spiral, and calling helpers. */
export interface BossKit {
  arrive: Bilingual;
  attacks: [Bilingual, Bilingual, Bilingual, Bilingual];
  minion: string;
  minionName?: Bilingual;
}
const t = (zh: string, en: string): Bilingual => ({ zh, en });

export const BOSS_KITS: Record<string, BossKit> = {
  boss: {
    arrive: t("{warn} 动物医院院长来了：“该打针了哦～”", "{warn} The Chief Vet arrives: “Time for your shots~”"),
    attacks: [t("打针！", "Shots!"), t("疫苗扇形攻击！", "Vaccine fan!"), t("洗澡漩涡！", "Bath whirlpool!"), t("召唤护士！", "Call the nurses!")],
    minion: "basic",
    minionName: t("实习生", "Intern"),
  },
  b_cucumber: {
    arrive: t("{warn} 黄瓜大王从你背后冒出来了！", "{warn} The Cucumber King popped up right behind you!"),
    attacks: [t("黄瓜切片！", "Cucumber slices!"), t("拍黄瓜！", "Smashed cucumber!"), t("榨汁漩涡！", "Juicer spiral!"), t("小黄瓜集合！", "Gherkins, assemble!")],
    minion: "basic",
    minionName: t("小黄瓜", "Gherkin"),
  },
  b_shiba: {
    arrive: t("{warn} 肌肉柴犬来了：“今天练你。”", "{warn} Swole Shiba arrives: “Today I train on you.”"),
    attacks: [t("蛋白粉爆炸！", "Protein powder blast!"), t("哑铃连投！", "Dumbbell toss!"), t("甩毛大风车！", "Shake-off spiral!"), t("叫上健身搭子！", "Calling the gym bros!")],
    minion: "rempit",
  },
  b_owner: {
    arrive: t("{warn} 终极铲屎官来了：“宝贝～亲一个！”", "{warn} The Ultimate Human arrives: “Baby! Kissies!”"),
    attacks: [t("乱撒猫砂！", "Litter everywhere!"), t("指甲刀连发！", "Nail clipper volley!"), t("洗澡漩涡！", "Bath whirlpool!"), t("叫全家来看猫！", "The whole family wants to see!")],
    minion: "human",
    minionName: t("亲戚", "Relative"),
  },
  b_boar: {
    arrive: t("{warn} 野猪王来了：“谁踩了我的泥坑？”", "{warn} The Boar King arrives: “Who stepped in my mud?”"),
    attacks: [t("泥巴四溅！", "Mud splash!"), t("獠牙冲击！", "Tusk barrage!"), t("泥坑打滚！", "Mud roll!"), t("小弟们上！", "Piglets, charge!")],
    minion: "boar",
    minionName: t("小野猪", "Piglet"),
  },
  b_croc: {
    arrive: t("{warn} 鳄鱼大哥浮上来了：“我只是来晒太阳的。”", "{warn} Big Croc surfaces: “I only came to sunbathe.”"),
    attacks: [t("拍水！", "Belly flop!"), t("牙齿喷射！", "Tooth volley!"), t("死亡翻滚！", "Death roll!"), t("水蛭快来！", "Leeches, come!")],
    minion: "leech",
  },
  b_printer: {
    arrive: t("{warn} 卡纸打印机醒了：“PC LOAD LETTER”", "{warn} The Jammed Printer wakes up: “PC LOAD LETTER”"),
    attacks: [t("双面打印！", "Double-sided!"), t("彩色墨水喷射！", "Colour ink jet!"), t("无限复印！", "Infinite copies!"), t("呼叫 IT！", "Calling IT!")],
    minion: "clock",
    minionName: t("还没修好的闹钟", "Unfixed Clock"),
  },
  b_manager: {
    arrive: t("{warn} 主管来了：“有空吗？五分钟就好。”", "{warn} The Manager arrives: “Got five minutes?”"),
    attacks: [t("需求又改了！", "Requirements changed!"), t("@所有人！", "@everyone!"), t("开会开到死！", "Meeting spiral!"), t("找人加班！", "Overtime volunteers!")],
    minion: "ox",
    minionName: t("被抓来加班的牛", "Overtime Ox"),
  },
  b_ceo: {
    arrive: t("{warn} 大老板来了：“公司就像一个家。”", "{warn} The Big Boss arrives: “We are a family here.”"),
    attacks: [t("画大饼！", "Empty promises!"), t("KPI 扇形攻击！", "KPI fan!"), t("加班螺旋！", "Overtime spiral!"), t("拉你进群！", "Added you to the group!")],
    minion: "horse",
    minionName: t("赶死线的马", "Deadline Horse"),
  },
};
