import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EVENTS_BY_THEME } from "../src/game/content/events";
import { QUIZ, QUIZ_ERRORS, drawQuiz, parseQuiz } from "../src/game/content/quiz";
import { placePlayer } from "../src/game/simulation/player";
import { resolveChoice } from "../src/game/simulation/progression";
import { createWorld, step } from "../src/game/simulation/world";

const idle = { moveX: 0, moveZ: 0, dash: false, jump: false };
const han = /[\u4e00-\u9fff]/;

/** Walks into one quiz event and returns the opened event. */
function openQuiz(seed: number) {
  const w = createWorld(seed, EVENTS_BY_THEME.cat, "city");
  const slot = w.mapEvents[0]!;
  slot.def = EVENTS_BY_THEME.cat.find((e) => e.id === "story_happy_dance")!;
  w.pending = null;
  w.phase = "playing";
  placePlayer(w, slot.x, slot.z);
  for (let i = 0; i < 5 && !w.pending; i++) step(w, idle);
  expect(w.pending).toMatchObject({ kind: "event", eventId: slot.id });
  return { w, def: slot.def };
}

describe("quiz_cat.txt", () => {
  it("has no mistakes, and every text in both languages", () => {
    expect(QUIZ_ERRORS).toEqual([]);
    expect(QUIZ.length).toBeGreaterThanOrEqual(35);
    for (const q of QUIZ) {
      for (const t of [q.question, q.headline, q.body, q.answer, ...q.wrong]) {
        expect(t.zh, q.id).toMatch(han);
        expect(t.en, q.id).not.toMatch(han);
      }
    }
  });

  it("every picture belongs to a question", () => {
    const ids = QUIZ.map((q) => q.id);
    for (const f of readdirSync(new URL("../src/assets/quiz", import.meta.url))) expect(ids, f).toContain(f.replace(/\.\w+$/, ""));
  });

  it("reports mistakes with line numbers", () => {
    expect(parseQuiz("=== a\n题: x || y\n").errors[0]).toMatch(/第 1 行/);
    expect(parseQuiz("=== a\n日期: 2026-13-40\n").errors[0]).toMatch(/第 2 行/);
    expect(parseQuiz("=== a\n来源: somewhere\n").errors[0]).toMatch(/第 2 行/);
  });

  it("asks every question once before any comes back", () => {
    let seen: string[] = [];
    const asked: string[] = [];
    for (let i = 0; i < QUIZ.length; i++) {
      const d = drawQuiz(QUIZ, seen, (xs) => xs[0]!);
      seen = d.seen;
      asked.push(d.item.id);
    }
    expect(new Set(asked).size).toBe(QUIZ.length);
    expect(asked.slice(-5)).not.toContain(drawQuiz(QUIZ, seen, (xs) => xs[0]!).item.id);
  });
});

describe("quiz events", () => {
  it("only a right answer raises the bond", () => {
    for (const e of EVENTS_BY_THEME.cat.filter((d) => d.scene)) {
      expect(e.quiz!.right.some((f) => f.t === "affection" && f.v > 0), e.id).toBe(true);
      expect(e.quiz!.wrong.some((f) => f.t === "affection"), e.id).toBe(false);
    }
    for (const right of [true, false]) {
      const { w, def } = openQuiz(9);
      expect(def.options.filter((o) => o.right).map((o) => o.label)).toEqual([def.quizItem!.answer.zh]);
      expect(w.quizSeen).toEqual([def.quizItem!.id]);
      resolveChoice(w, def.options.findIndex((o) => o.right === right));
      expect(w.rewards.affection.happy ?? 0).toBe(right ? 3 : 0);
    }
  });

  it("the correct answer is not always in the same place", () => {
    const at = new Set(Array.from({ length: 12 }, (_, i) => openQuiz(i + 1).def.options.findIndex((o) => o.right)));
    expect(at.size).toBe(3);
  });
});
