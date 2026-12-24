import { afterEach, describe, expect, it } from "vitest";
import { EVENTS_BY_THEME } from "../src/game/content/events";
import { RIDDLES, RIDDLE_ERRORS, drawRiddle, parseRiddles } from "../src/game/content/riddles";
import { placePlayer } from "../src/game/simulation/player";
import { resolveChoice } from "../src/game/simulation/progression";
import { createWorld, step } from "../src/game/simulation/world";
import { setLang } from "../src/i18n/lang";

afterEach(() => setLang("zh"));

const idle = { moveX: 0, moveZ: 0, dash: false, jump: false };

/** Walks into one riddle event and returns the opened event. */
function openRiddle(seed: number) {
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

describe("riddle banks", () => {
  it("the file has no mistakes and both languages have plenty", () => {
    expect(RIDDLE_ERRORS).toEqual([]);
    expect(RIDDLES.zh.length).toBeGreaterThanOrEqual(30);
    expect(RIDDLES.en.length).toBeGreaterThanOrEqual(30);
    for (const r of RIDDLES.en) expect(JSON.stringify(r)).not.toMatch(/[\u4e00-\u9fff]/);
    for (const r of RIDDLES.zh) expect(r.question).toMatch(/[\u4e00-\u9fff]/);
  });

  it("reports mistakes with line numbers", () => {
    expect(parseRiddles("[中文]\n题: a\n对: b\n错: c\n").errors[0]).toMatch(/第 2 行/);
    expect(parseRiddles("[中文]\nhello\n").errors[0]).toMatch(/第 2 行/);
  });

  it("asks every riddle once before any comes back", () => {
    let seen: string[] = [];
    const asked: string[] = [];
    for (let i = 0; i < RIDDLES.zh.length; i++) {
      const d = drawRiddle(RIDDLES.zh, seen, (xs) => xs[0]!);
      seen = d.seen;
      asked.push(d.riddle.question);
    }
    expect(new Set(asked).size).toBe(RIDDLES.zh.length);
    const again = drawRiddle(RIDDLES.zh, seen, (xs) => xs[0]!);
    expect(asked.slice(-10)).not.toContain(again.riddle.question);
  });
});

describe("riddle events", () => {
  it("all main-cat events ask riddles and only a right answer raises the bond", () => {
    const cats = EVENTS_BY_THEME.cat.filter((e) => e.scene);
    for (const e of cats) {
      expect(e.riddle!.right.some((f) => f.t === "affection" && f.v > 0), e.id).toBe(true);
      expect(e.riddle!.wrong.some((f) => f.t === "affection"), e.id).toBe(false);
    }
  });

  it("draws from the bank of the current language, with one right answer", () => {
    for (const lang of ["zh", "en"] as const) {
      setLang(lang);
      const { w, def } = openRiddle(5);
      const r = RIDDLES[lang].find((x) => x.question === def.question)!;
      expect(r).toBeDefined();
      expect(def.options).toHaveLength(3);
      expect(def.options.filter((o) => o.right).map((o) => o.label)).toEqual([r.answer]);
      expect(w.riddlesSeen).toEqual([r.question]);
    }
  });

  it("right answers raise the bond, wrong ones do not", () => {
    for (const right of [true, false]) {
      const { w, def } = openRiddle(9);
      resolveChoice(w, def.options.findIndex((o) => o.right === right));
      expect(w.rewards.affection.happy ?? 0).toBe(right ? 3 : 0);
    }
  });

  it("the correct answer is not always in the same place", () => {
    const at = new Set(Array.from({ length: 12 }, (_, i) => openRiddle(i + 1).def.options.findIndex((o) => o.right)));
    expect(at.size).toBe(3);
  });
});
