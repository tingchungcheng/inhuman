import source from "../../../content/riddles_cat.txt?raw";
import type { Lang } from "../../i18n/lang";
import type { Effect, EventDef, EventOption } from "./types";

/** One brain teaser. Each language has its own bank; they are not translations of each other. */
export interface Riddle {
  question: string;
  answer: string;
  wrong: string[];
  /** The punchline, said by the cat after either answer. */
  why: string;
}

const KEYS: Record<string, "q" | "a" | "x" | "why"> = { 题: "q", 对: "a", 错: "x", 解释: "why", Q: "q", A: "a", X: "x", Why: "why" };
const SECTIONS: Record<string, Lang> = { 中文: "zh", English: "en" };

/** Parses content/riddles_cat.txt; mistakes come back as readable errors with line numbers. */
export function parseRiddles(source: string): { banks: Record<Lang, Riddle[]>; errors: string[] } {
  const banks: Record<Lang, Riddle[]> = { zh: [], en: [] };
  const errors: string[] = [];
  let lang: Lang | null = null;
  let cur: (Riddle & { line: number }) | null = null;

  const finish = () => {
    if (!cur || !lang) return;
    const { line, ...r } = cur;
    cur = null;
    if (!r.answer || !r.why || r.wrong.length !== 2) {
      errors.push(`第 ${line} 行「${r.question}」: 每题要有一个「对」、两个「错」和一个「解释」`);
    } else if (new Set([r.answer, ...r.wrong]).size !== 3) {
      errors.push(`第 ${line} 行「${r.question}」: 有选项重复`);
    } else if (banks[lang].some((o) => o.question === r.question)) {
      errors.push(`第 ${line} 行「${r.question}」: 题目重复`);
    } else {
      banks[lang].push(r);
    }
  };

  source.split(/\r?\n/).forEach((raw, i) => {
    const text = raw.trim();
    if (!text || text.startsWith("#")) return;
    const section = text.match(/^\[(.+)\]$/);
    if (section) {
      finish();
      lang = SECTIONS[section[1]!.trim()] ?? null;
      if (!lang) errors.push(`第 ${i + 1} 行: 分类只能是 [中文] 或 [English]`);
      return;
    }
    const kv = text.match(/^([^:：]+)[:：]\s*(.+)$/);
    const key = kv && KEYS[kv[1]!.trim()];
    if (!kv || !key) {
      errors.push(`第 ${i + 1} 行: 看不懂「${text}」`);
      return;
    }
    const value = kv[2]!.trim();
    if (key === "q") {
      finish();
      cur = { question: value, answer: "", wrong: [], why: "", line: i + 1 };
    } else if (!cur) {
      errors.push(`第 ${i + 1} 行: 要先写「题」`);
    } else if (key === "x") cur.wrong.push(value);
    else if (key === "a") cur.answer = value;
    else cur.why = value;
  });
  finish();
  return { banks, errors };
}

const parsed = parseRiddles(source);
for (const e of parsed.errors) console.warn(`[riddles_cat.txt] ${e}`);
export const RIDDLES: Record<Lang, Riddle[]> = parsed.banks;
export const RIDDLE_ERRORS: string[] = parsed.errors;

/** When a bank runs out, this many of its latest riddles still stay away. */
const KEEP_AWAY = 10;

/**
 * Draws a riddle that is not in `seen` (questions, oldest first) and returns
 * the updated list. Once every riddle was asked, the oldest ones come back.
 */
export function drawRiddle(bank: readonly Riddle[], seen: readonly string[], pick: <T>(xs: readonly T[]) => T): { riddle: Riddle; seen: string[] } {
  let list = [...seen];
  let fresh = bank.filter((r) => !list.includes(r.question));
  if (fresh.length === 0) {
    const mine = list.filter((q) => bank.some((r) => r.question === q));
    const forget = new Set(mine.slice(0, Math.max(1, mine.length - KEEP_AWAY)));
    list = list.filter((q) => !forget.has(q));
    fresh = bank.filter((r) => !list.includes(r.question));
  }
  const riddle = pick(fresh);
  return { riddle, seen: [...list, riddle.question] };
}

/** Turns a riddle event into an ordinary story event; the correct answer goes to position `at` (0-2). */
export function withRiddle(def: EventDef, riddle: Riddle, lang: Lang, at: number): EventDef {
  if (!def.riddle || !def.scene) return def;
  const cat = def.scene.cat;
  const gap = lang === "en" ? " " : "";
  const option = (label: string, right: boolean) => {
    const effects = right ? def.riddle!.right : def.riddle!.wrong;
    const own = effects.find((e): e is Extract<Effect, { t: "reply" }> => e.t === "reply");
    const lead = own ? (lang === "en" ? (own.textEn ?? own.text) : own.text) : "";
    const reveal = right ? "" : lang === "en" ? `The answer: "${riddle.answer}".` : `答案是「${riddle.answer}」。`;
    const text = [lead, reveal, riddle.why].filter(Boolean).join(gap);
    return { label, right, effects: [...effects.filter((e) => e.t !== "reply"), { t: "reply" as const, speaker: cat, text }] };
  };
  const options: EventOption[] = riddle.wrong.map((w) => option(w, false));
  options.splice(at, 0, option(riddle.answer, true));
  return {
    ...def,
    question: riddle.question,
    questionEn: riddle.question,
    options,
  };
}
