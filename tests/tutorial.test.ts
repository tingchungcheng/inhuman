import { beforeEach, describe, expect, it } from "vitest";
import { BOSSES } from "../src/game/content/stages";
import { TUTORIAL_SPOTS, TUTORIAL_WEAPONS, TUTOR_BOSS } from "../src/game/content/tutorial";
import { setTheme } from "../src/game/content/theme";
import { BOSS_INTROS } from "../src/game/content/bossIntros";
import { hitEnemy, hurtPlayer } from "../src/game/simulation/combat";
import { resolveChoice } from "../src/game/simulation/progression";
import { TUTORIAL_STEPS, advanceTutorial, bossTip, nextCard, tutorialFoe, tutorialStep, tutorialWorld } from "../src/game/simulation/tutorial";
import type { InputState, World } from "../src/game/simulation/types";
import { step } from "../src/game/simulation/world";

const go = (w: World, x: number, z: number, more: Partial<InputState> = {}): InputState => {
  const d = Math.hypot(x - w.player.x, z - w.player.z) || 1;
  return { moveX: (x - w.player.x) / d, moveZ: (z - w.player.z) / d, dash: false, ...more };
};

/** Plays the whole tutorial the way the task texts say. Returns the seconds each step took. */
function play(seed: number, pick = 0) {
  const w = tutorialWorld(seed);
  const took: Record<string, number> = {};
  const moves = new Set<string>();
  let from = { x: 0, z: 0 };
  let stuck = false;
  const view = { paused: false, mapOpen: false, intro: false };
  for (let i = 0; i < 60 * 600; i++) {
    const s = tutorialStep(w)!;
    if (s.id === "end") return { w, took, moves };
    if (s.kind === "card") {
      view.paused = view.mapOpen = false;
      nextCard(w);
      continue;
    }
    took[s.id] = (took[s.id] ?? 0) + 1 / 60;
    if (s.id === "pause") view.paused = true;
    if (s.id === "map") view.mapOpen = true;
    if (w.pending) {
      if (s.on || took[s.id]! > 1) resolveChoice(w, pick);
    } else {
      const { goal } = w.tutorial!;
      const gem = w.gems[0];
      const foe = tutorialFoe(w) ?? w.enemies[0];
      if (foe?.ai?.move) moves.add(foe.ai.move);
      const to = goal ?? (s.id === "fight" && gem ? gem : foe);
      const at = to ?? w.player;
      const input = go(w, at.x, at.z, { skill: s.id === "reduse", dash: s.id === "dash", jump: i % 40 === 0 });
      if (!goal && foe && to === foe && Math.hypot(foe.x - w.player.x, foe.z - w.player.z) < 3 && i % 120 < 60) Object.assign(input, { moveX: -input.moveX, moveZ: -input.moveZ }); // in and out, so weapons that fire forwards hit too
      // walked into a wall: a few steps some other way
      if (i % 60 === 0) {
        stuck = Math.hypot(w.player.x - from.x, w.player.z - from.z) < 0.8 ? !stuck : false;
        from = { x: w.player.x, z: w.player.z };
      }
      if (goal && stuck) Object.assign(input, { moveX: Math.cos(Math.floor(i / 60) * 2.4), moveZ: Math.sin(Math.floor(i / 60) * 2.4) });
      step(w, input);
    }
    advanceTutorial(w, view);
  }
  throw new Error(`stuck at ${tutorialStep(w)?.id}`);
}

beforeEach(() => setTheme("cat"));

describe("tutorial", () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9])("can be finished by doing what it says (seed %i)", (seed) => {
    const { w, took, moves } = play(seed, seed % 3);
    expect(Object.values(took).reduce((a, b) => a + b, 0)).toBeLessThan(60 * 5);
    expect([...moves]).toEqual(expect.arrayContaining(["stomp", "rush", "wave"]));
    expect(w.phase).toBe("playing"); // no win, no loss: nothing is paid out
    expect(w.mapEvents.every((e) => e.used)).toBe(true);
  });

  it.each(TUTORIAL_WEAPONS.map((d) => d.id))("%s beats cucumbers for a beginner who stands still", (id) => {
    const w = tutorialWorld(5);
    Object.assign(w.player, TUTORIAL_SPOTS.plaza);
    w.tutorial!.step = TUTORIAL_STEPS.findIndex((s) => s.id === "fight");
    w.pending = { kind: "levelup", title: "", options: [{ kind: "newWeapon", id, title: "", desc: "", level: 1 }] };
    resolveChoice(w, 0);
    for (let i = 0; i < 60 * 25; i++) {
      step(w, { moveX: 0, moveZ: 0, dash: false });
      advanceTutorial(w, { paused: false, mapOpen: false, intro: false });
    }
    expect(w.kills).toBeGreaterThan(3);
  });

  it("the first level-up shows a new weapon, an upgrade and a growth card", () => {
    const w = tutorialWorld(3);
    for (let i = 0; i < 60 * 120 && tutorialStep(w)?.id !== "growth"; i++) {
      const s = tutorialStep(w)!;
      if (s.kind === "card") nextCard(w);
      else if (s.id === "fight") {
        w.player.xp = 99;
        w.gems.push({ id: w.nextId++, x: w.player.x, y: 0, z: w.player.z, value: 1, magnetized: false, dead: false });
        step(w, go(w, w.player.x, w.player.z));
      } else if (w.pending) resolveChoice(w, 0);
      else step(w, go(w, w.tutorial!.goal?.x ?? 0, w.tutorial!.goal?.z ?? 0, { dash: true, jump: i % 30 === 0 }));
      advanceTutorial(w, { paused: false, mapOpen: false, intro: false });
    }
    const c = w.pending;
    expect(c?.kind === "levelup" && c.options.map((o) => o.kind).sort()).toEqual(["newWeapon", "stat", "upgradeWeapon"]);
  });

  it("nobody can lose", () => {
    const w = tutorialWorld(1);
    hurtPlayer(w, 9999);
    expect(w.phase).toBe("playing");
    expect(w.player.hp).toBeGreaterThan(50);
  });

  it("even a huge hit lets the boss finish its lesson", () => {
    const w = tutorialWorld(1);
    w.tutorial!.step = TUTORIAL_STEPS.findIndex((s) => s.id === "bosscard");
    nextCard(w);
    step(w, go(w, w.player.x, w.player.z));
    const e = tutorialFoe(w)!;
    hitEnemy(w, e, 9999);
    expect(e.dead).toBe(false);
    expect(tutorialStep(w)?.id).toBe("boss");
    e.ai!.count = 4;
    hitEnemy(w, e, 9999);
    expect(e.hp).toBe(e.maxHp / 2); // the Cat God comes first
  });

  it("drops the Cat God at half HP and waits until the player calls it", () => {
    const w = tutorialWorld(1);
    const view = { paused: false, mapOpen: false, intro: false };
    const run = (n: number, more: Partial<InputState> = {}) => {
      for (let i = 0; i < n; i++) {
        step(w, go(w, w.tutorial!.goal?.x ?? w.player.x, w.tutorial!.goal?.z ?? w.player.z, more));
        advanceTutorial(w, view);
      }
    };
    w.tutorial!.step = TUTORIAL_STEPS.findIndex((s) => s.id === "bosscard");
    nextCard(w);
    run(1);
    const e = tutorialFoe(w)!;
    e.ai!.count = 4;
    hitEnemy(w, e, 9999);
    run(1);
    expect(tutorialStep(w)?.id).toBe("redget");
    run(60 * 8);
    expect(w.red?.id).toBe("catgod");
    expect(tutorialStep(w)?.id).toBe("redcard");
    nextCard(w);
    hitEnemy(w, e, 9999);
    run(60 * 3);
    expect(tutorialStep(w)?.id).toBe("reduse"); // no way past it
    run(1, { skill: true });
    run(60 * 14);
    expect(["finish", "end"]).toContain(tutorialStep(w)?.id);
    hitEnemy(w, e, 9999);
    expect(e.dead).toBe(true);
  });

  it("gives no real boss away, and explains each attack of its own", () => {
    expect(BOSSES).not.toContain(TUTOR_BOSS);
    expect(BOSS_INTROS[TUTOR_BOSS]).toBeDefined();
    const w = tutorialWorld(1);
    w.tutorial!.step = TUTORIAL_STEPS.findIndex((s) => s.id === "bosscard");
    nextCard(w);
    const tips = new Set<string>();
    for (let i = 0; i < 60 * 25; i++) {
      w.player.hp = 100;
      step(w, go(w, w.player.x, w.player.z));
      const tip = bossTip(w, false);
      if (tip) tips.add(tip);
    }
    expect(tips.size).toBe(3);
  });
});
