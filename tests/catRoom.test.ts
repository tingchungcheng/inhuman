import { describe, expect, it } from "vitest";
import { CAT_IDS, GIFTS, claim, giftBond, giftsLeft, giveGift, markRead, newMeta, storyOpen, talentState, waitingStages } from "../src/game/meta";
import { ACT_MS, actSteps, type Act } from "../src/ui/catActs";
import { CAT_ROOM, GIFT_NAME, TOYS, dayPart, type L, type Reaction } from "../src/ui/catRoom";
import { EXPRS, poseOf } from "../src/ui/catFaces";
import { STORIES } from "../src/ui/catStories";

const D = "2026-12-26";

describe("presents", () => {
  it("cost coins, raise the bond and come once a day per cat", () => {
    const m = { ...newMeta(), coins: 200 };
    const a = giveGift(m, "banana", "lick_treat", D)!;
    expect([a.coins, a.affection.banana, giftsLeft(a, "banana", D)]).toEqual([160, 2, 0]);
    expect(giveGift(a, "banana", "yarn", D)).toBeNull();
    expect(giveGift(a, "sigma", "yarn", D)!.affection.sigma).toBe(1);
    expect(giftsLeft(a, "banana", "2026-12-27")).toBe(1);
    expect(giveGift(newMeta(), "banana", "yarn", D)).toBeNull();
    expect(m.affection.banana).toBe(0);
  });
  it("open the same rewards, talents and chapters as runs do", () => {
    const m = { ...newMeta(), coins: 500, level: 20, affection: { ...newMeta().affection, happy: 7 }, bestStage: { ...newMeta().bestStage, happy: 1 } };
    const a = giveGift(m, "happy", "yarn", D)!;
    expect(a.bestStage.happy).toBe(2);
    expect(waitingStages(a, "happy")).toEqual([1, 2]);
    expect(claim(a, "happy", 1)!.coins).toBe(a.coins + 100);
    expect(storyOpen(a, "happy", 2)).toBe(true);
    expect(storyOpen(a, "happy", 3)).toBe(false);
    expect(talentState(a, "belly").kind).toBe("price");
    expect(markRead(a, "happy", 2).read.happy).toEqual([2]);
  });
  it("each cat has exactly one favourite", () => {
    for (const c of CAT_IDS) expect(GIFTS.filter((g) => g.id !== "tuna" && giftBond(c, g.id) === 2)).toHaveLength(1);
  });
});

describe("room", () => {
  it("every cat reacts to every toy in its room in its own way, in both languages", () => {
    const both = (l: L) => expect(l[0] && l[1]).toBeTruthy();
    const ok = (r: Reaction) => (expect(r.lines.length).toBeGreaterThan(0), [...r.lines, ...(r.warm ?? [])].forEach(both));
    for (const c of CAT_IDS) {
      const room = CAT_ROOM[c];
      for (const id of [room.own, "banana", "yarn", "fish"] as const) {
        expect(room.toys[id], `${c} ${id}`).toBeTruthy();
        ok(room.toys[id]!);
      }
      [...room.poke.shy, ...room.poke.pet, ...Object.values(room.idle)].forEach(ok);
      Object.values(room.gifts).forEach(both);
      expect(STORIES[c]).toHaveLength(6);
      STORIES[c].forEach((s) => [s.title, ...s.text].forEach(both));
    }
    for (const id of ["banana", "yarn"] as const) expect(new Set(CAT_IDS.map((c) => CAT_ROOM[c].toys[id]!.act)).size).toBe(4);
    Object.values(TOYS).forEach((t) => both(t.name));
    Object.values(GIFT_NAME).forEach(both);
  });
  it("toys always come back to where they were, in order of time", () => {
    const at = { chest: [535, 500], mouth: [535, 340], head: [535, 200], paw: [400, 400], paw2: [650, 400], feet: [535, 706] } as const;
    for (const act of Object.keys(ACT_MS) as Act[]) {
      const s = actSteps(act, [772, 690], at as never);
      expect([s[0]!.x, s[0]!.y, s[0]!.t], act).toEqual([772, 690, 0]);
      expect([s.at(-1)!.x, s.at(-1)!.y, s.at(-1)!.t], act).toEqual([772, 690, 1]);
      expect(s.every((p, i) => i === 0 || p.t >= s[i - 1]!.t), act).toBe(true);
    }
  });
  it("knows the time of day", () => expect([3, 8, 14, 20, 23].map(dayPart)).toEqual(["night", "morning", "day", "evening", "night"]));
});

describe("faces", () => {
  it("every mood looks different on a cat, and no two cats share the same set", () => {
    const set = (c: (typeof CAT_IDS)[number]) => EXPRS.map((e) => JSON.stringify(poseOf(c, e)));
    for (const c of CAT_IDS) expect(new Set(set(c)).size, c).toBe(EXPRS.length);
    expect(new Set(CAT_IDS.map((c) => set(c).join())).size).toBe(CAT_IDS.length);
  });
  it("only a sad cat cries, and Sigma never opens its mouth", () => {
    for (const c of CAT_IDS) for (const e of EXPRS) if (e !== "sad") expect(poseOf(c, e).tears, `${c} ${e}`).toBe(0);
    for (const e of EXPRS) expect([poseOf("sigma", e).mo, poseOf("sigma", e).oh], e).toEqual([0, 0]);
  });
});
