/**
 * Progress kept between runs: coins, player level (from kills), the four main
 * cats' affection, and unlocked decorations. Pure functions plus a tiny
 * localStorage wrapper, so the rules are easy to test.
 */
import type { StatKey } from "./content/types";
import { CAPSTONE_STAGE, TALENT, TALENTS, TALENT_BY_ID, TREE_LEVEL, type TalentId, type Talents } from "./content/talents";

export type CatId = "happy" | "banana" | "handshake" | "sigma";
export const CAT_IDS: CatId[] = ["happy", "banana", "handshake", "sigma"];

export const MAX_LEVEL = 99;
/** XP from one level to the next. */
export const xpToNextLevel = (lv: number): number => 30 + lv * 10;
/** Coins for reaching a level. */
export const levelUpCoins = (lv: number): number => 20 + lv * 2;

export interface Meta {
  coins: number;
  level: number;
  /** XP into the current level. */
  xp: number;
  affection: Record<CatId, number>;
  /** Decoration ids bought with coins. */
  bought: string[];
  /** Highest stage ever reached per cat: its rewards can be claimed, even if affection drops later. */
  bestStage: Record<CatId, number>;
  /** Stages (1..5) whose reward the player has collected, per cat. */
  claimed: Record<CatId, number[]>;
  /** Ranks bought in the talent tree. */
  talents: Talents;
  /** Presents: the day of the last one, who got one that day, and what each cat has ever been given. */
  gifts: { day: string; to: CatId[]; tried: Record<CatId, GiftId[]> };
  /** Story chapters read, per cat. */
  read: Record<CatId, number[]>;
  runs: number;
  totalKills: number;
}

export const newMeta = (): Meta => ({ coins: 0, level: 1, xp: 0, affection: { happy: 0, banana: 0, handshake: 0, sigma: 0 }, bought: [], bestStage: { happy: 0, banana: 0, handshake: 0, sigma: 0 }, claimed: { happy: [], banana: [], handshake: [], sigma: [] }, talents: {}, gifts: { day: "", to: [], tried: { happy: [], banana: [], handshake: [], sigma: [] } }, read: { happy: [], banana: [], handshake: [], sigma: [] }, runs: 0, totalKills: 0 });

// ------------------------------------------------------------ affection

/** Affection needed for each stage (index = stage). */
export const STAGE_AT = [0, 3, 8, 15, 25, 40];
export const STAGE_NAMES: { zh: string; en: string }[] = [
  { zh: "警惕", en: "Wary" },
  { zh: "愿意靠近", en: "Curious" },
  { zh: "让你摸头", en: "Lets you pet it" },
  { zh: "蹭你的腿", en: "Rubs your legs" },
  { zh: "睡你腿上", en: "Naps on your lap" },
  { zh: "认定你是主人", en: "Chose you as its human" },
];
export const stageOf = (aff: number): number => {
  let s = 0;
  for (let i = 0; i < STAGE_AT.length; i++) if (aff >= STAGE_AT[i]!) s = i;
  return s;
};

export type Reward =
  | { kind: "coins"; v: number }
  | { kind: "deco"; id: string }
  /** Every run starts with this stat bonus. */
  | { kind: "perk"; stat: StatKey; v: number };

/** What each affection stage (1..5) gives, per cat. */
export const STAGE_REWARDS: Record<CatId, Reward[]> = {
  happy: [{ kind: "coins", v: 100 }, { kind: "deco", id: "eyes:happy" }, { kind: "perk", stat: "agi", v: 2 }, { kind: "deco", id: "extra:heart" }, { kind: "perk", stat: "agi", v: 3 }],
  banana: [{ kind: "coins", v: 100 }, { kind: "deco", id: "hat:banana" }, { kind: "perk", stat: "vit", v: 2 }, { kind: "deco", id: "outfit:bananasuit" }, { kind: "perk", stat: "vit", v: 3 }],
  handshake: [{ kind: "coins", v: 100 }, { kind: "deco", id: "extra:paw" }, { kind: "perk", stat: "luk", v: 2 }, { kind: "deco", id: "outfit:tux" }, { kind: "perk", stat: "luk", v: 3 }],
  sigma: [{ kind: "coins", v: 100 }, { kind: "deco", id: "eyes:sigma" }, { kind: "perk", stat: "str", v: 2 }, { kind: "deco", id: "outfit:jacket" }, { kind: "perk", stat: "str", v: 3 }],
};
/** Stage 5 also pays out coins on top of its perk. */
export const SOULMATE_COINS = 500;

/** Stages whose reward is waiting to be claimed. */
export const waitingStages = (m: Meta, c: CatId): number[] => STAGE_REWARDS[c].map((_, i) => i + 1).filter((st) => st <= m.bestStage[c] && !m.claimed[c].includes(st));
export const waitingCats = (m: Meta): CatId[] => CAT_IDS.filter((c) => waitingStages(m, c).length > 0);

/** Collect one stage's reward. Null if it is not waiting. */
export function claim(m: Meta, c: CatId, stage: number): Meta | null {
  if (!waitingStages(m, c).includes(stage)) return null;
  const r = STAGE_REWARDS[c][stage - 1]!;
  const coins = (r.kind === "coins" ? r.v : 0) + (stage === 5 ? SOULMATE_COINS : 0);
  return { ...m, coins: m.coins + coins, claimed: { ...m.claimed, [c]: [...m.claimed[c], stage] } };
}

/** Stat bonuses every run starts with: claimed perks of the stages each cat is at now. */
export function runPerks(m: Meta): Partial<Record<StatKey, number>> {
  const out: Partial<Record<StatKey, number>> = {};
  for (const c of CAT_IDS) {
    const st = stageOf(m.affection[c]);
    STAGE_REWARDS[c].slice(0, st).forEach((r, i) => {
      if (r.kind === "perk" && m.claimed[c].includes(i + 1)) out[r.stat] = (out[r.stat] ?? 0) + r.v;
    });
  }
  return out;
}

// ------------------------------------------------------------ presents

export type GiftId = "yarn" | "lick_treat" | "mouse" | "coffee" | "tuna";
/** Every cat likes one of the small presents best; the feast works on all of them. */
export const GIFTS: { id: GiftId; price: number; loves?: CatId }[] = [
  { id: "yarn", price: 40, loves: "happy" },
  { id: "lick_treat", price: 40, loves: "banana" },
  { id: "mouse", price: 40, loves: "handshake" },
  { id: "coffee", price: 40, loves: "sigma" },
  { id: "tuna", price: 120 },
];
/** Presents each cat takes in a day. */
export const GIFTS_A_DAY = 1;

export const today = (d = new Date()): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const giftsLeft = (m: Meta, c: CatId, day = today()): number => GIFTS_A_DAY - (m.gifts.day === day ? m.gifts.to.filter((x) => x === c).length : 0);
export const giftBond = (c: CatId, id: GiftId): number => (id === "tuna" ? 3 : GIFTS.find((g) => g.id === id)!.loves === c ? 2 : 1);

/** Pay for a present and hand it over. Null if it cannot be given now. */
export function giveGift(m: Meta, c: CatId, id: GiftId, day = today()): Meta | null {
  const g = GIFTS.find((x) => x.id === id);
  if (!g || m.coins < g.price || giftsLeft(m, c, day) <= 0) return null;
  const bond = m.affection[c] + giftBond(c, id);
  return {
    ...m,
    coins: m.coins - g.price,
    affection: { ...m.affection, [c]: bond },
    bestStage: { ...m.bestStage, [c]: Math.max(m.bestStage[c], stageOf(bond)) },
    gifts: { day, to: [...(m.gifts.day === day ? m.gifts.to : []), c], tried: { ...m.gifts.tried, [c]: [...new Set([...m.gifts.tried[c], id])] } },
  };
}

// ------------------------------------------------------------ stories

/** A chapter opens with each bond stage, and stays open. */
export const storyOpen = (m: Meta, c: CatId, chapter: number): boolean => chapter <= m.bestStage[c];
export const markRead = (m: Meta, c: CatId, chapter: number): Meta => (m.read[c].includes(chapter) ? m : { ...m, read: { ...m.read, [c]: [...m.read[c], chapter] } });

// ------------------------------------------------------------ decorations

/** Decorations that unlock at a player level. */
export const LEVEL_REWARDS: { level: number; id: string }[] = [
  { level: 5, id: "eyes:anime" },
  { level: 10, id: "hat:tiara" },
  { level: 20, id: "outfit:kimono" },
  { level: 35, id: "extra:aura" },
  { level: 50, id: "outfit:astronaut" },
  { level: 75, id: "eyes:galaxy" },
  { level: 99, id: "hat:godcrown" },
];

/** Decorations sold for coins. */
export const SHOP: Record<string, number> = {
  "hat:halo": 120,
  "hat:viking": 200,
  "hat:catears": 80,
  "eyes:starry": 80,
  "outfit:hoodie": 150,
  "extra:chain": 250,
};

/** The Manager's outfit, one piece per slot. The Big Boss hands out one with his last offer. */
export const PROMO: string[] = ["hat:manager", "eyes:manager", "outfit:manager", "extra:manager"];
/** Paid instead when the outfit is complete. */
export const PROMO_COINS = 800;
/** What the shame of selling out costs with one of the main cats. */
export const SHAME = 5;

export type Lock = { kind: "level"; level: number } | { kind: "cat"; cat: CatId; stage: number } | { kind: "coins"; price: number } | { kind: "promo" };

/** How a decoration is unlocked, or null if it is free for everyone. */
export function lockOf(id: string): Lock | null {
  const lv = LEVEL_REWARDS.find((r) => r.id === id);
  if (lv) return { kind: "level", level: lv.level };
  for (const c of CAT_IDS) {
    const i = STAGE_REWARDS[c].findIndex((r) => r.kind === "deco" && r.id === id);
    if (i >= 0) return { kind: "cat", cat: c, stage: i + 1 };
  }
  if (PROMO.includes(id)) return { kind: "promo" };
  const price = SHOP[id];
  return price !== undefined ? { kind: "coins", price } : null;
}

export function isUnlocked(m: Meta, id: string): boolean {
  const l = lockOf(id);
  if (!l) return true;
  if (l.kind === "level") return m.level >= l.level;
  if (l.kind === "cat") return m.claimed[l.cat].includes(l.stage);
  return m.bought.includes(id);
}

export function buy(m: Meta, id: string): Meta | null {
  const l = lockOf(id);
  if (!l || l.kind !== "coins" || m.bought.includes(id) || m.coins < l.price) return null;
  return { ...m, coins: m.coins - l.price, bought: [...m.bought, id] };
}

// ------------------------------------------------------------ talents

export const treeOpen = (m: Pick<Meta, "level">): boolean => m.level >= TREE_LEVEL;

/** Why a talent cannot be bought right now, or its price when only coins are the question. */
export type TalentState = { kind: "max" } | { kind: "needs"; ids: TalentId[] } | { kind: "bond"; stage: number } | { kind: "price"; coins: number; enough: boolean };

export function talentState(m: Meta, id: TalentId): TalentState {
  const t = TALENT_BY_ID[id];
  const cost = t.costs[m.talents[id] ?? 0];
  if (cost === undefined) return { kind: "max" };
  if (t.needs.length && !t.needs.some((n) => m.talents[n])) return { kind: "needs", ids: t.needs };
  if (t.kind === "capstone" && m.bestStage[t.cat] < CAPSTONE_STAGE) return { kind: "bond", stage: CAPSTONE_STAGE };
  return { kind: "price", coins: cost, enough: m.coins >= cost };
}

export function buyTalent(m: Meta, id: TalentId): Meta | null {
  const s = talentState(m, id);
  if (!treeOpen(m)) return null;
  if (s.kind !== "price" || !s.enough) return null;
  return { ...m, coins: m.coins - s.coins, talents: { ...m.talents, [id]: (m.talents[id] ?? 0) + 1 } };
}

/** Coins that sit in the tree. */
export const talentCoins = (m: Meta): number => TALENTS.reduce((sum, t) => sum + t.costs.slice(0, m.talents[t.id] ?? 0).reduce((a, c) => a + c, 0), 0);
/** Forget everything and get every coin back, as often as the player likes. */
export const resetTalents = (m: Meta): Meta => ({ ...m, coins: m.coins + talentCoins(m), talents: {} });

/** Only talents that still exist, with ranks they can have: an update may have changed the tree. */
function cleanTalents(raw: unknown): Talents {
  const out: Talents = {};
  for (const t of TALENTS) {
    const n = Math.min(t.costs.length, Math.floor(Number((raw as Talents | undefined)?.[t.id] ?? 0)));
    if (n > 0) out[t.id] = n;
  }
  return out;
}

// ------------------------------------------------------------ end of run

export interface RunSummary {
  kills: number;
  time: number;
  victory: boolean;
  /** Coins from story choices. */
  eventCoins: number;
  /** Bonus for the best combo rank. */
  styleCoins?: number;
  affection: Record<string, number>;
  /** Rank of the coin talent the run was played with. */
  thrift?: number;
  /** Ended by taking the Big Boss's offer; `promo` = the one that comes with a piece of the outfit. */
  soldOut?: { promo: boolean } | null;
}

export interface RunResult {
  coinsFromRun: number;
  coinsFromEvents: number;
  coinsFromStyle: number;
  xpGained: number;
  levelBefore: number;
  xpBefore: number;
  levelAfter: number;
  /** Each level reached, with its coin bonus. */
  levelUps: { level: number; coins: number }[];
  affection: { cat: CatId; gained: number; before: number; after: number; stageBefore: number; stageAfter: number }[];
  /** Rewards for affection stages first reached this run, to be claimed in the cat corner. */
  stageRewards: { cat: CatId; stage: number; reward: Reward }[];
  /** Decorations unlocked this run by player level. */
  unlocked: string[];
  totalCoins: number;
  /** The run was sold: which cat saw it. */
  soldOut?: { cat: CatId } | null;
}

export const runCoins = (s: RunSummary): number => Math.floor((Math.floor(s.kills / 5) + Math.floor(s.time / 20) + (s.victory ? 150 : 0)) * (1 + TALENT.thrift * (s.thrift ?? 0)));
export const runXp = (s: RunSummary): number => s.kills + (s.victory ? 100 : 0);

/** What was already paid out earlier in the same run, and what that gave. */
export interface Banked {
  sum: RunSummary;
  result: RunResult;
}

/** One result for the whole run, out of the parts paid after each level. */
function joinResults(a: RunResult, b: RunResult): RunResult {
  const cats = [...new Set([...a.affection, ...b.affection].map((x) => x.cat))];
  return {
    ...b,
    coinsFromRun: a.coinsFromRun + b.coinsFromRun,
    coinsFromEvents: a.coinsFromEvents + b.coinsFromEvents,
    coinsFromStyle: a.coinsFromStyle + b.coinsFromStyle,
    xpGained: a.xpGained + b.xpGained,
    levelBefore: a.levelBefore,
    xpBefore: a.xpBefore,
    levelUps: [...a.levelUps, ...b.levelUps],
    affection: cats.map((cat) => {
      const x = a.affection.find((y) => y.cat === cat);
      const y = b.affection.find((z) => z.cat === cat);
      return x && y ? { ...y, gained: x.gained + y.gained, before: x.before, stageBefore: x.stageBefore } : (x ?? y)!;
    }),
    stageRewards: [...a.stageRewards, ...b.stageRewards],
    unlocked: [...a.unlocked, ...b.unlocked],
  };
}

/** What a run earned since the last payout. */
const since = (s: RunSummary, was: RunSummary | undefined): { coins: number; xp: number; events: number; style: number; kills: number; affection: Record<string, number> } => ({
  coins: runCoins(s) - (was ? runCoins(was) : 0),
  xp: runXp(s) - (was ? runXp(was) : 0),
  events: Math.round(s.eventCoins) - Math.round(was?.eventCoins ?? 0),
  style: Math.round(s.styleCoins ?? 0) - Math.round(was?.styleCoins ?? 0),
  kills: s.kills - (was?.kills ?? 0),
  affection: Object.fromEntries(Object.entries(s.affection).map(([c, v]) => [c, v - (was?.affection[c] ?? 0)])),
});

/**
 * Pays out a run. `s` is always the total so far; what `banked` holds is not
 * paid twice. `over` = false after a level, when the run goes on.
 */
export function applyRun(m0: Meta, s: RunSummary, banked: Banked | null = null, over = true, rnd: () => number = Math.random): { meta: Meta; result: RunResult } {
  const part = since(s, banked?.sum);
  let shamed: CatId | null = null;
  if (s.soldOut) {
    // one of the cats that trusted the player saw it all
    const fond = CAT_IDS.filter((c) => m0.affection[c] + (part.affection[c] ?? 0) > 0);
    const from = fond.length ? fond : CAT_IDS;
    shamed = from[Math.floor(rnd() * from.length)]!;
    part.affection[shamed] = (part.affection[shamed] ?? 0) - SHAME;
  }
  const m: Meta = { ...m0, affection: { ...m0.affection }, bestStage: { ...m0.bestStage }, bought: [...m0.bought] };
  const before = { ...m0 };
  const coinsFromRun = part.coins;
  const coinsFromEvents = part.events;
  const coinsFromStyle = part.style;
  m.coins = Math.max(0, m.coins + coinsFromRun + coinsFromEvents + coinsFromStyle);
  if (over) m.runs += 1;
  m.totalKills += part.kills;

  const xpGained = part.xp;
  const levelUps: RunResult["levelUps"] = [];
  let xp = m.xp + xpGained;
  while (m.level < MAX_LEVEL && xp >= xpToNextLevel(m.level)) {
    xp -= xpToNextLevel(m.level);
    m.level++;
    const c = levelUpCoins(m.level);
    m.coins += c;
    levelUps.push({ level: m.level, coins: c });
  }
  m.xp = m.level >= MAX_LEVEL ? 0 : xp;

  const affection: RunResult["affection"] = [];
  const stageRewards: RunResult["stageRewards"] = [];
  for (const c of CAT_IDS) {
    const g = Math.round(part.affection[c] ?? 0);
    if (!g) continue;
    const b = m.affection[c];
    m.affection[c] = Math.max(0, b + g);
    const sb = stageOf(b);
    const sa = stageOf(m.affection[c]);
    affection.push({ cat: c, gained: Math.max(g, -b), before: b, after: m.affection[c], stageBefore: sb, stageAfter: sa });
    const best = m.bestStage[c];
    if (sa > best) m.bestStage[c] = sa;
    for (let st = best + 1; st <= sa; st++) {
      stageRewards.push({ cat: c, stage: st, reward: STAGE_REWARDS[c][st - 1]! });
    }
  }

  const unlocked = LEVEL_REWARDS.filter((r) => r.level > before.level && r.level <= m.level).map((r) => r.id);
  let promoCoins = 0;
  if (s.soldOut?.promo) {
    const left = PROMO.filter((id) => !m.bought.includes(id));
    const piece = left[Math.floor(rnd() * left.length)];
    if (piece) {
      m.bought.push(piece);
      unlocked.push(piece);
    } else {
      promoCoins = PROMO_COINS;
      m.coins += promoCoins;
    }
  }

  const paid: RunResult = {
    coinsFromRun,
    coinsFromEvents: coinsFromEvents + promoCoins,
    coinsFromStyle,
    xpGained,
    levelBefore: before.level,
    xpBefore: before.xp,
    levelAfter: m.level,
    levelUps,
    affection,
    stageRewards,
    unlocked,
    totalCoins: m.coins,
    soldOut: shamed && { cat: shamed },
  };
  return { meta: m, result: banked ? joinResults(banked.result, paid) : paid };
}

// ------------------------------------------------------------ storage

const KEY = "inhuman.meta.v1";

export function loadMeta(): Meta {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<Meta>;
      const d = newMeta();
      const m: Meta = { ...d, ...p, affection: { ...d.affection, ...(p.affection ?? {}) }, bestStage: { ...d.bestStage, ...(p.bestStage ?? {}) }, claimed: { ...d.claimed, ...(p.claimed ?? {}) }, bought: p.bought ?? [], talents: cleanTalents(p.talents), gifts: { ...d.gifts, ...(p.gifts ?? {}), tried: { ...d.gifts.tried, ...(p.gifts?.tried ?? {}) } }, read: { ...d.read, ...(p.read ?? {}) } };
      // saves from before claiming existed were paid automatically
      if (!p.claimed) for (const c of CAT_IDS) m.claimed[c] = STAGE_REWARDS[c].map((_, i) => i + 1).filter((st) => st <= m.bestStage[c]);
      // talents learnt before the tree had a level: the coins come back
      return treeOpen(m) ? m : resetTalents(m);
    }
  } catch {
    /* corrupted save: start over */
  }
  return newMeta();
}

export function saveMeta(m: Meta): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch {
    /* private mode */
  }
}
