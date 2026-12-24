import source from "../../../content/iq_manager.txt?raw";
import type { Bilingual } from "./types";

/** One of the Manager's questions. */
export interface IqItem {
  id: string;
  question: Bilingual;
  answer: Bilingual;
  wrong: [Bilingual, Bilingual];
  why: Bilingual;
}

/** Parses content/iq_manager.txt; mistakes come back as readable errors with line numbers. */
export function parseIq(text: string): { items: IqItem[]; errors: string[] } {
  const items: IqItem[] = [];
  const errors: string[] = [];
  let cur: { id: string; line: number; got: Record<string, Bilingual[]> } | null = null;

  const finish = () => {
    if (!cur) return;
    const { id, line, got } = cur;
    cur = null;
    const [question, answer, why] = [got.题?.[0], got.对?.[0], got.解?.[0]];
    const [a, b] = got.错 ?? [];
    if (!question || !answer || !why || !a || !b || got.错!.length !== 2) errors.push(`第 ${line} 行「${id}」: 每题都要有 题、对、两个错、解`);
    else if (new Set([answer.zh, a.zh, b.zh]).size !== 3) errors.push(`第 ${line} 行「${id}」: 有选项重复`);
    else if (items.some((o) => o.id === id)) errors.push(`第 ${line} 行「${id}」: ID 重复`);
    else items.push({ id, question, answer, wrong: [a, b], why });
  };

  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    const header = line.match(/^={3,}\s*(\S+)/);
    if (header) {
      finish();
      cur = { id: header[1]!, line: i + 1, got: {} };
      return;
    }
    const kv = line.match(/^(题|对|错|解)\s*[:：]\s*(.+)$/);
    if (!cur || !kv) {
      errors.push(`第 ${i + 1} 行: 看不懂「${line}」`);
      return;
    }
    const [zh, en] = kv[2]!.split("||").map((s) => s.trim());
    if (!zh || !en) errors.push(`第 ${i + 1} 行: 要有中文和英文，用 || 隔开`);
    else (cur.got[kv[1]!] ??= []).push({ zh, en });
  });
  finish();
  return { items, errors };
}

const parsed = parseIq(source);
for (const e of parsed.errors) console.warn(`content/iq_manager.txt ${e}`);
export const IQ: readonly IqItem[] = parsed.items;
