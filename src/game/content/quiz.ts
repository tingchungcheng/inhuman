import source from "../../../content/quiz_cat.txt?raw";
import type { Effect, EventDef, EventOption, Bilingual, QuizItem } from "./types";

const TEXT_KEYS = { 题: "question", 地点: "place", 标题: "headline", 内文: "body", 图说: "caption" } as const;

const bilingual = (raw: string): Bilingual => {
  const i = raw.indexOf("||");
  return i < 0 ? { zh: raw.trim(), en: raw.trim() } : { zh: raw.slice(0, i).trim(), en: raw.slice(i + 2).trim() };
};

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

/** Parses content/quiz_cat.txt; mistakes come back as readable errors with line numbers. */
export function parseQuiz(text: string): { items: QuizItem[]; errors: string[] } {
  const items: QuizItem[] = [];
  const errors: string[] = [];
  let cur: { line: number; item: Partial<QuizItem> & { id: string; wrong: Bilingual[] } } | null = null;

  const finish = () => {
    if (!cur) return;
    const { line, item } = cur;
    cur = null;
    const where = `第 ${line} 行「${item.id}」`;
    const { question, answer, date, place, headline, body, source: src } = item;
    if (!question || !answer || !date || !place || !headline || !body || !src || item.wrong.length !== 2) {
      errors.push(`${where}: 每题都要有 题、对、两个错、日期、地点、标题、内文、来源`);
    } else if (new Set([answer, ...item.wrong].map((o) => o.zh)).size !== 3) {
      errors.push(`${where}: 有选项重复`);
    } else if (items.some((o) => o.id === item.id)) {
      errors.push(`${where}: ID 重复`);
    } else {
      items.push({ ...item, question, answer, date, place, headline, body, source: src });
    }
  };

  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    const header = line.match(/^={3,}\s*(\S+)/);
    if (header) {
      finish();
      cur = { line: i + 1, item: { id: header[1]!, wrong: [] } };
      return;
    }
    const kv = line.match(/^([^:：]+)[:：]\s*(.+)$/);
    if (!cur || !kv) {
      errors.push(`第 ${i + 1} 行: 看不懂「${line}」`);
      return;
    }
    const key = kv[1]!.trim();
    const value = kv[2]!.trim();
    const { item } = cur;
    if (key in TEXT_KEYS) item[TEXT_KEYS[key as keyof typeof TEXT_KEYS]] = bilingual(value);
    else if (key === "对") item.answer = bilingual(value);
    else if (key === "错") item.wrong.push(bilingual(value));
    else if (key === "日期") {
      if (isDate(value)) item.date = value;
      else errors.push(`第 ${i + 1} 行: 日期要写成 2026-08-21`);
    } else if (key === "来源") {
      const [name = "", url = ""] = value.split("|").map((s) => s.trim());
      if (name && /^https:\/\//.test(url)) item.source = { name, url };
      else errors.push(`第 ${i + 1} 行: 来源写法「来源: 媒体名字 | https://...」`);
    } else errors.push(`第 ${i + 1} 行: 看不懂「${key}」`);
  });
  finish();
  return { items, errors };
}

const parsed = parseQuiz(source);
for (const e of parsed.errors) console.warn(`[quiz_cat.txt] ${e}`);
export const QUIZ: QuizItem[] = parsed.items;
export const QUIZ_ERRORS: string[] = parsed.errors;

/** Once every question was asked, this many of the latest ones still stay away. */
const KEEP_AWAY = 5;

/** Draws a question that is not in `seen` (ids, oldest first) and returns the updated list. */
export function drawQuiz(bank: readonly QuizItem[], seen: readonly string[], pick: <T>(xs: readonly T[]) => T): { item: QuizItem; seen: string[] } {
  let list = seen.filter((id) => bank.some((q) => q.id === id));
  if (list.length >= bank.length) list = list.slice(-Math.min(KEEP_AWAY, bank.length - 1));
  const item = pick(bank.filter((q) => !list.includes(q.id)));
  return { item, seen: [...list, item.id] };
}

/** Turns a quiz event into an ordinary story event; the correct answer goes to position `at` (0-2). */
export function withQuiz(def: EventDef, item: QuizItem, at: number): EventDef {
  if (!def.quiz) return def;
  const { right, wrong } = def.quiz;
  const option = (label: Bilingual, effects: Effect[], isRight: boolean): EventOption => ({ label: label.zh, labelEn: label.en, effects, right: isRight });
  const options = item.wrong.map((w) => option(w, wrong, false));
  options.splice(at, 0, option(item.answer, right, true));
  return { ...def, question: item.question.zh, questionEn: item.question.en, options, quizItem: item };
}
