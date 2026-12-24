import type { BuildingId } from "../../i18n/mapText";
import type { Bilingual } from "./types";

/**
 * The campaign: 5 big stages with 3 levels each, played as one run with one
 * build. Everything a designer may want to change is in this file: what brings
 * the boss, how many buildings and events a level has, which enemies come, and
 * how hard it gets.
 */

/**
 * The boss comes after enough kills, or at this many seconds at the latest.
 * When it is down a portal opens; at this time it pulls in a player who stayed.
 */
export const LEVEL_MAX_SECONDS = 7 * 60;
/** ...but whoever beats the boss late still gets this many seconds to pick things up. */
export const PORTAL_MIN_SECONDS = 20;
/** Kills that bring the boss: in the first level of a run, how many more in every later one, and the most. */
export const BOSS_KILLS = { first: 500, more: 200, most: 2000 };
/** Elites arrive after this share of those kills, in the order of the level's `elites` list. */
export const ELITE_AT = [0.25, 0.5, 0.75];
/** Signature buildings per level: a random number in this range out of the stage's ten. */
export const BUILDINGS_PER_LEVEL = [6, 8] as const;
/** Ordinary events per level; always this many. One of them always heals. */
export const EVENTS_PER_LEVEL = 5;
/** ...of which this many (at most) come from the stage's own events. */
export const STAGE_EVENTS_PER_LEVEL = 3;
/** Affection events per level: a random number in this range, never more than two. */
export const CAT_EVENTS_PER_LEVEL = [1, 2] as const;
/** Every level of a run starts this many seconds further along the difficulty curve than the one before. */
export const HEAD_START = 140;
/** Boss HP by place in the run, not by level: building stage 3 moves stage 4 further down the list. */
export const BOSS_HP = [3500, 9000, 16000, 26000, 40000, 58000, 80000, 108000, 142000, 184000, 236000, 300000, 380000, 480000, 600000];
/** Going through the portal keeps the whole build and restores this share of max HP. */
export const NEXT_LEVEL_HEAL = 0.5;
/** Every big stage reached makes the bag this much bigger... */
export const BAG_PER_STAGE = 2;
/** ...and raises the level limit of weapons by this much. */
export const WEAPON_LEVELS_PER_STAGE = 4;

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
  };
}

const m = (id: string, weight: number, from = 0): MobEntry => ({ id, weight, from });

export const STAGES: StageDef[] = [
  {
    id: 1,
    name: { zh: "西马都市", en: "West Malaysia City" },
    build: {
      biome: "city",
      buildings: ["twintowers", "skytower", "mall", "university", "kopitiam", "mamak", "shoplot", "condo", "lrt", "construction"],
      levels: [
        { mobs: [m("basic", 10), m("mosquito", 6, 25)], swarm: "mosquito", elites: ["mosquito"], boss: "b_cucumber" },
        { mobs: [m("basic", 9), m("mosquito", 6), m("rempit", 4, 30)], swarm: "mosquito", elites: ["mosquito", "basic"], boss: "b_shiba" },
        {
          mobs: [m("basic", 6), m("mosquito", 5), m("rempit", 4), m("aunty", 3), m("matchmaker", 3, 30), m("tutor", 2.5, 60), m("helicat", 1.6, 90), m("groupchat", 2, 120), m("pilotcat", 1.2, 120), m("ahlong", 1, 150)],
          swarm: "basic",
          elites: ["aunty", "rempit", "tutor"],
          boss: "boss",
        },
      ],
    },
  },
  {
    id: 2,
    name: { zh: "东马森林", en: "East Malaysia Rainforest" },
    build: {
      biome: "forest",
      buildings: ["ranger", "watchtower", "stilthouse", "canopy", "batcave", "pinnacles", "rafflesia", "gianttree", "boathouse", "treehouse"],
      levels: [
        { mobs: [m("human", 10), m("headteacher", 1.6, 45)], swarm: "human", elites: ["headteacher", "human"], boss: "b_owner" },
        { mobs: [m("human", 8), m("headteacher", 1.2), m("leech", 6), m("monkey", 3, 40)], swarm: "leech", elites: ["human", "monkey"], boss: "b_boar" },
        { mobs: [m("human", 6), m("leech", 6), m("monkey", 3.5), m("boar", 3, 20), m("hornbill", 2, 60)], swarm: "leech", elites: ["monkey", "boar"], boss: "b_croc" },
      ],
    },
  },
  { id: 3, name: { zh: "阳光沙滩", en: "Sunny Beach" } },
  {
    id: 4,
    name: { zh: "牛马办公室", en: "Workhorse Office" },
    build: {
      biome: "office",
      buildings: ["cubicles", "meetingroom", "pantry", "copier", "servers", "ceo", "punchclock", "vending", "lift", "kpiboard"],
      levels: [
        { mobs: [m("ox", 10), m("clock", 6, 25)], swarm: "clock", elites: ["clock", "ox"], boss: "b_printer" },
        { mobs: [m("ox", 8), m("clock", 5), m("horse", 4, 20), m("email", 2, 60)], swarm: "clock", elites: ["ox", "horse"], boss: "b_manager" },
        { mobs: [m("ox", 6), m("clock", 5), m("horse", 4), m("email", 2), m("laptop", 2.5, 30), m("printer", 2.5, 60)], swarm: "ox", elites: ["horse", "laptop", "printer"], boss: "b_ceo" },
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

/** Every level that can be played, in the order of a run. */
export const CAMPAIGN: StageRef[] = STAGES.filter((s) => s.build).flatMap((s) => LEVELS.map((level) => ({ stage: s.id, level })));

/** Place of a level in the run, from 0. */
export const orderOf = (r: StageRef): number => CAMPAIGN.findIndex((x) => levelTag(x) === levelTag(r));
/** The level behind the portal, also across stages: after 1-3 comes 2-1. Null after the last. */
export const nextLevel = (r: StageRef): StageRef | null => CAMPAIGN[orderOf(r) + 1] ?? null;
export const bossKills = (r: StageRef): number => Math.min(BOSS_KILLS.most, BOSS_KILLS.first + BOSS_KILLS.more * orderOf(r));
export const bossHp = (r: StageRef): number => BOSS_HP[orderOf(r)]!;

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
