import { describe, expect, it } from "vitest";
import { Random } from "../src/game/core/Random";
import { ConeGame, CONE_SECONDS, coneTarget, GateGame, GATE_REVEAL, GATE_TOTAL, GATE_ZONE, TeaGame, type MiniGame } from "../src/game/minigames";
import { EVENTS_BY_THEME } from "../src/game/content/events";
import { resolveChoice } from "../src/game/simulation/progression";
import { startStage } from "../src/game/simulation/campaign";

const DT = 1 / 60;
function play<G extends MiniGame>(g: G, act: (g: G) => void): G {
  for (let i = 0; i < 60 * 90 && g.won === null; i++) {
    act(g);
    g.update(DT);
  }
  expect(g.won).not.toBeNull();
  return g;
}
const wins = (n: number, run: (seed: number) => MiniGame) => Array.from({ length: n }, (_, i) => run(i + 1)).filter((g) => g.won).length;

describe("gate", () => {
  it("rewards telling people apart, not mashing or doing nothing", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const perfect = play(new GateGame(new Random(seed), 3), (g) => g.inZone && g.visitor.human && g.press());
      expect(perfect.marks).toEqual(Array(GATE_TOTAL).fill(true));
      expect(play(new GateGame(new Random(seed)), () => {}).won).toBe(false);
      expect(play(new GateGame(new Random(seed)), (g) => g.inZone && g.press()).won).toBe(false);
      expect(play(new GateGame(new Random(seed)), (g) => g.press()).won).toBe(false);
    }
  });
  it("leaves time to react to a shadow, even on the last level", () => {
    for (let seed = 1; seed <= 30; seed++)
      for (const v of new GateGame(new Random(seed), 3).visitors) expect(v.time * (GATE_ZONE[1] - GATE_REVEAL)).toBeGreaterThan(0.48);
  });
});

describe("tea", () => {
  /** Follows the stream the way a person does: sees it a moment late, guesses where it is by now, and is never quite on it. */
  const follow = (seed: number, late: number, level = 1) => {
    const seen: number[] = [];
    return play(new TeaGame(new Random(seed), level), (g) => {
      seen.push(g.stream);
      const n = seen.length - 1 - Math.round(late / DT);
      const was = seen[Math.max(0, n)]!;
      const speed = (was - seen[Math.max(0, n - 4)]!) / (4 * DT);
      g.aim = was + speed * late * 0.85 + Math.sin(g.t * 7 + seed) * 0.02;
    });
  };
  it("rewards quick hands; a slow or idle cup fails, and later levels are harder", () => {
    expect(wins(40, (s) => play(new TeaGame(new Random(s)), () => {}))).toBe(0);
    expect(wins(40, (s) => follow(s, 0.16))).toBeGreaterThan(36);
    expect(wins(40, (s) => follow(s, 0.35))).toBeLessThan(10);
    const average = [1, 2, 3].map((level) => wins(40, (s) => follow(s, 0.28, level)));
    expect(average[0]).toBeGreaterThan(28);
    expect(average[2]).toBeLessThan(average[0]!);
    expect(average[2]).toBeGreaterThan(5);
  });
  it("can be played with the keys", () => {
    expect(wins(20, (s) => play(new TeaGame(new Random(s)), (g) => (g.steer = Math.abs(g.stream - g.cup) < 0.03 ? 0 : Math.sign(g.stream - g.cup))))).toBeGreaterThan(17);
  });
});

describe("cone", () => {
  const clicker = (cps: number, level = 1) => {
    let next = 0;
    return play(new ConeGame(level), (g) => {
      if (g.t < next) return;
      next += 1 / cps;
      g.press();
    });
  };
  it("needs more than an average hand", () => {
    expect(coneTarget(1, false) / CONE_SECONDS).toBeGreaterThan(6.7);
    expect(clicker(6.5).won).toBe(false);
    expect(clicker(8).won).toBe(true);
  });
});

describe("events with a mini-game", () => {
  it("city events have one, and pay out by result", () => {
    const own = EVENTS_BY_THEME.cat.filter((e) => e.stage === 1);
    expect(own.map((e) => e.miniGame).sort()).toEqual(["cone", "gate", "tea"]);
    const w = startStage(7, EVENTS_BY_THEME.cat, { stage: 1, level: 1 });
    const ev = w.mapEvents.find((e) => e.def.miniGame === "tea")!;
    const open = () => (w.pending = { kind: "event", eventId: ev.id, title: "", text: "", options: ["", ""] });
    w.player.hp = 10;
    open();
    resolveChoice(w, -1); // walked away
    expect(w.player.hp).toBe(10);
    open();
    resolveChoice(w, 0);
    expect(w.player.hp).toBeGreaterThan(40);
  });
});
