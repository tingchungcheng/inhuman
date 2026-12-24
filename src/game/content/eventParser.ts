import { MINI_GAMES } from "../minigames";
import type { Effect, EventDef, EventOption, SceneLine, StatKey } from "./types";

/** Who can speak in a story scene (台词). */
export const SCENE_CATS = ["happy", "banana", "handshake", "sigma"] as const;
const SPEAKERS: Record<string, string> = { 旁白: "narrator", narrator: "narrator", 你: "you", you: "you", 我: "you" };
const speakerId = (raw: string): string | null => {
  const k = raw.trim();
  if ((SCENE_CATS as readonly string[]).includes(k.toLowerCase())) return k.toLowerCase();
  return SPEAKERS[k] ?? SPEAKERS[k.toLowerCase()] ?? null;
};

/**
 * Parses the designer-friendly events.txt format (see content/events.txt).
 * Returns the events plus human-readable errors with line numbers, so a bad
 * entry is reported instead of silently breaking the game.
 */

export interface ParseContext {
  itemIds: ReadonlySet<string>;
  enemyIds: ReadonlySet<string>;
  /** Theme ids (e.g. "catnip") that stand for a mechanic id ("milo_ice"). */
  itemAlias?: Readonly<Record<string, string>>;
  enemyAlias?: Readonly<Record<string, string>>;
}

export interface ParseResult {
  events: EventDef[];
  drafts: string[];
  errors: string[];
}

const STAT_NAMES: Record<string, StatKey> = {
  STR: "str",
  AGI: "agi",
  DEX: "dex",
  INT: "int",
  VIT: "vit",
  LUK: "luk",
  DEF: "def",
  REGEN: "regen",
};

/** Splits on separators that are not inside [...] brackets. */
function splitTopLevel(text: string, seps: string[]): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of text) {
    if (ch === "[" || ch === "［") depth++;
    if (ch === "]" || ch === "］") depth = Math.max(0, depth - 1);
    if (depth === 0 && seps.includes(ch)) {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out.map((s) => s.trim()).filter((s) => s.length > 0);
}

function parseEffect(raw: string, ctx: ParseContext, err: (m: string) => void): Effect | null {
  const text = raw.trim();
  const random = text.match(/^随机\s*[[［](.*)[\]］]$/s);
  if (random) {
    const body = random[1] ?? "";
    const options: Effect[][] = splitTopLevel(body, ["/", "／"]).map((alt) =>
      splitTopLevel(alt, ["&", "＆"])
        .map((e) => parseEffect(e, ctx, err))
        .filter((e): e is Effect => e !== null),
    );
    if (options.length === 0) {
      err(`随机[...] 里没有任何结果`);
      return null;
    }
    return { t: "random", options };
  }

  const [head = "", ...rest] = text.split(/\s+/);
  const num = (s: string | undefined): number | null => {
    if (s === undefined) return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  };

  switch (head) {
    case "回血": {
      const v = num(rest[0]?.replace(/[%％]$/, ""));
      if (v === null) {
        err(`「回血」写法：回血 30 或者 回血 30%`);
        return null;
      }
      return /[%％]$/.test(rest[0] ?? "") ? { t: "heal", v, pct: true } : { t: "heal", v };
    }
    case "受伤":
    case "经验": {
      const v = num(rest[0]);
      if (v === null) {
        err(`「${head}」后面需要一个数字`);
        return null;
      }
      return { t: head === "受伤" ? "damage" : "xp", v };
    }
    case "道具": {
      const raw = rest[0] ?? "";
      const id = ctx.itemAlias?.[raw] ?? raw;
      if (!ctx.itemIds.has(id)) {
        err(`未知道具 ID「${raw}」`);
        return null;
      }
      return { t: "item", id };
    }
    case "宝箱":
      return { t: "chest" };
    case "精英": {
      const enemy = ctx.enemyAlias?.[rest[0] ?? ""] ?? rest[0] ?? "";
      if (!ctx.enemyIds.has(enemy)) {
        err(`未知敌人 ID「${rest[0] ?? ""}」`);
        return null;
      }
      const [label, labelEn] = splitEn(rest.slice(1).join(" "));
      if (!label) return { t: "elite", enemy };
      return labelEn ? { t: "elite", enemy, label, labelEn } : { t: "elite", enemy, label };
    }
    case "怪群": {
      const enemy = ctx.enemyAlias?.[rest[0] ?? ""] ?? rest[0] ?? "";
      const count = num(rest[1]);
      if (!ctx.enemyIds.has(enemy)) {
        err(`未知敌人 ID「${enemy}」`);
        return null;
      }
      if (count === null || count <= 0) {
        err(`「怪群」需要数量，例如：怪群 mosquito 15`);
        return null;
      }
      return { t: "swarm", enemy, count: Math.min(60, Math.round(count)) };
    }
    case "增益": {
      const stat = STAT_NAMES[(rest[0] ?? "").toUpperCase()];
      const v = num(rest[1]);
      const dur = num((rest[2] ?? "").replace(/秒$/, ""));
      if (!stat || v === null || dur === null) {
        err(`「增益」写法：增益 AGI 3 60（属性 数值 秒数）`);
        return null;
      }
      return { t: "buff", stat, v, dur };
    }
    case "好感":
    case "亲密": {
      const cat = (rest[0] ?? "").toLowerCase();
      const v = num(rest[1]);
      if (!(SCENE_CATS as readonly string[]).includes(cat) || v === null) {
        err(`「亲密」写法：亲密 happy 2（猫：${SCENE_CATS.join(" / ")}）`);
        return null;
      }
      return { t: "affection", cat, v };
    }
    case "金币": {
      const v = num(rest[0]);
      if (v === null) {
        err(`「金币」后面需要一个数字`);
        return null;
      }
      return { t: "coins", v };
    }
    case "回应": {
      const sp = speakerId(rest[0] ?? "");
      if (!sp) {
        err(`「回应」写法：回应 happy 台词 || English`);
        return null;
      }
      const [zh, en] = splitEn(rest.slice(1).join(" "));
      return en ? { t: "reply", speaker: sp, text: zh, textEn: en } : { t: "reply", speaker: sp, text: zh };
    }
    case "提示": {
      const [zh, en] = splitEn(rest.join(" "));
      return en ? { t: "message", text: zh, textEn: en } : { t: "message", text: zh };
    }
    default:
      err(`看不懂的效果「${text}」`);
      return null;
  }
}

/** "中文 || English" → ["中文", "English"]. */
function splitEn(text: string): [string, string | undefined] {
  const i = text.indexOf("||");
  if (i < 0) return [text.trim(), undefined];
  return [text.slice(0, i).trim(), text.slice(i + 2).trim() || undefined];
}

export function parseEvents(source: string, ctx: ParseContext): ParseResult {
  const events: EventDef[] = [];
  const drafts: string[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();

  interface Draft {
    id: string;
    line: number;
    fields: Record<string, string>;
    options: { text: string; line: number }[];
    optionsEn: string[];
    lines: { text: string; line: number }[];
    /** 答对 / 答错: effects of a quiz event. */
    right: { text: string; line: number } | null;
    wrong: { text: string; line: number } | null;
    /** 过关 / 失败: effects of an event with a mini-game. */
    win: { text: string; line: number } | null;
    lose: { text: string; line: number } | null;
  }
  let cur: Draft | null = null;

  const finish = (d: Draft | null) => {
    if (!d) return;
    if (d.fields["状态"]?.includes("草稿")) {
      drafts.push(d.id);
      return;
    }
    const where = `事件「${d.id}」(第 ${d.line} 行)`;
    if (seen.has(d.id)) {
      errors.push(`${where}: ID 重复`);
      return;
    }
    const effectsOf = (text: string, line: number): Effect[] =>
      splitTopLevel(text, [",", "，"])
        .map((e) => parseEffect(e, ctx, (m) => errors.push(`${where} 第 ${line} 行: ${m}`)))
        .filter((e): e is Effect => e !== null);
    const isQuiz = d.right !== null || d.wrong !== null;
    if (isQuiz && (!d.right || !d.wrong || d.fields["立绘"] === undefined)) {
      errors.push(`${where}: 问答事件要同时写「答对:」「答错:」和「立绘:」`);
      return;
    }
    if (isQuiz && (d.fields["问题"] !== undefined || d.options.length > 0)) {
      errors.push(`${where}: 问答事件的题目来自 quiz_cat.txt，不用写「问题」和「选项」`);
    }
    const gameName = d.fields["小游戏"];
    const miniGame = gameName === undefined ? undefined : MINI_GAMES[gameName];
    if (gameName !== undefined && (!miniGame || !d.win || !d.lose || d.options.length > 0 || d.fields["立绘"] !== undefined)) {
      errors.push(`${where}: 小游戏事件写「小游戏: ${Object.keys(MINI_GAMES).join(" / ")}」「过关:」「失败:」，不写「选项」和「立绘」`);
      return;
    }
    const question = isQuiz ? "" : d.fields["问题"];
    if (question === undefined || (!isQuiz && !question)) {
      errors.push(`${where}: 缺少「问题:」`);
      return;
    }
    if (!isQuiz && !miniGame && d.options.length === 0) {
      errors.push(`${where}: 至少需要一个「选项:」（只有 idea 的话请加「状态: 草稿」）`);
      return;
    }
    const options: EventOption[] = [];
    for (const opt of isQuiz ? [] : d.options.slice(0, 4)) {
      const bar = opt.text.search(/[|｜]/);
      const label = (bar >= 0 ? opt.text.slice(0, bar) : opt.text).trim();
      const effectText = bar >= 0 ? opt.text.slice(bar + 1) : "";
      const effects = effectsOf(effectText, opt.line);
      const labelEn = d.optionsEn[options.length];
      options.push(labelEn ? { label, labelEn, effects } : { label, effects });
    }
    if (miniGame && d.win && d.lose) {
      options.push({ label: "过关", labelEn: "Passed", effects: effectsOf(d.win.text, d.win.line) }, { label: "失败", labelEn: "Failed", effects: effectsOf(d.lose.text, d.lose.line) });
    }
    if (d.options.length > 4) errors.push(`${where}: 最多 4 个选项，多出的被忽略`);
    seen.add(d.id);
    let scene: EventDef["scene"];
    const portrait = d.fields["立绘"];
    if (portrait !== undefined) {
      const cat = speakerId(portrait);
      if (!cat || cat === "you" || cat === "narrator") errors.push(`${where}: 「立绘」要写主角猫：${SCENE_CATS.join(" / ")}`);
      const lines: SceneLine[] = [];
      for (const l of d.lines) {
        const bar = l.text.search(/[|｜]/);
        const sp = bar >= 0 ? speakerId(l.text.slice(0, bar)) : null;
        if (!sp) {
          errors.push(`${where} 第 ${l.line} 行: 台词写法「台词: happy | 中文 || English」（说话的：猫 / 你 / 旁白）`);
          continue;
        }
        const [zh, en] = splitEn(l.text.slice(bar + 1));
        lines.push(en ? { speaker: sp, text: zh, textEn: en } : { speaker: sp, text: zh });
      }
      if (cat && cat !== "you" && cat !== "narrator") scene = { cat, lines };
    } else if (d.lines.length > 0) {
      errors.push(`${where}: 有「台词」就要写「立绘: 猫」`);
    }
    if (d.fields["关卡"] !== undefined && !/^[1-5]$/.test(d.fields["关卡"])) errors.push(`${where}: 「关卡」要写 1 到 5`);
    const name = d.fields["名称"] ?? d.id;
    events.push({
      id: d.id,
      name,
      mapLabel: d.fields["地图文字"] ?? name,
      color: d.fields["颜色"] ?? "#ffe066",
      question,
      options,
      ...(d.fields["保底"] ? { guaranteed: true as const } : {}),
      ...(d.fields["关卡"] ? { stage: Number(d.fields["关卡"]) } : {}),
      ...(d.fields["素材"] ? { prop: d.fields["素材"] } : {}),
      ...(d.fields["英文名称"] ? { nameEn: d.fields["英文名称"] } : {}),
      ...(d.fields["英文地图文字"] ? { mapLabelEn: d.fields["英文地图文字"] } : {}),
      ...(d.fields["英文问题"] ? { questionEn: d.fields["英文问题"] } : {}),
      ...(scene ? { scene } : {}),
      ...(miniGame ? { miniGame } : {}),
      ...(d.right && d.wrong ? { quiz: { right: effectsOf(d.right.text, d.right.line), wrong: effectsOf(d.wrong.text, d.wrong.line) } } : {}),
    });
  };

  source.split(/\r?\n/).forEach((rawLine, i) => {
    const line = rawLine.trim();
    const lineNo = i + 1;
    if (!line || line.startsWith("#")) return;
    const header = line.match(/^={3,}\s*(\S+)/);
    if (header) {
      finish(cur);
      cur = { id: header[1] ?? "", line: lineNo, fields: {}, options: [], optionsEn: [], lines: [], right: null, wrong: null, win: null, lose: null };
      return;
    }
    const kv = line.match(/^([^:：]+)[:：]\s*(.*)$/);
    if (!cur || !kv) {
      errors.push(`第 ${lineNo} 行: 看不懂「${line}」`);
      return;
    }
    const key = (kv[1] ?? "").trim();
    const value = (kv[2] ?? "").trim();
    if (key === "选项") cur.options.push({ text: value, line: lineNo });
    else if (key === "英文选项") cur.optionsEn.push(value);
    else if (key === "台词") cur.lines.push({ text: value, line: lineNo });
    else if (key === "答对") cur.right = { text: value, line: lineNo };
    else if (key === "答错") cur.wrong = { text: value, line: lineNo };
    else if (key === "过关") cur.win = { text: value, line: lineNo };
    else if (key === "失败") cur.lose = { text: value, line: lineNo };
    else cur.fields[key] = value;
  });
  finish(cur);

  return { events, drafts, errors };
}
