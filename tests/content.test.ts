import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseEvents } from "../src/game/content/eventParser";
import { ITEMS } from "../src/game/content/items";
import { ENEMIES } from "../src/game/content/enemies";
import { WEAPONS, weaponParamsAt } from "../src/game/content/weapons";

const ctx = {
  itemIds: new Set(ITEMS.map((i) => i.id)),
  enemyIds: new Set(ENEMIES.map((e) => e.id)),
};

describe("content/events.txt", () => {
  const source = readFileSync(new URL("../content/events.txt", import.meta.url), "utf8");
  const result = parseEvents(source, ctx);

  it("parses without errors", () => {
    expect(result.errors).toEqual([]);
    expect(result.events.length).toBeGreaterThanOrEqual(8);
  });

  it("skips drafts", () => {
    expect(result.drafts).toContain("jam_ldp");
    expect(result.events.find((e) => e.id === "jam_ldp")).toBeUndefined();
  });

  it("parses the sister car event", () => {
    const ev = result.events.find((e) => e.id === "sister_car")!;
    expect(ev.question).toContain("姐姐的车");
    expect(ev.options).toHaveLength(3);
    expect(ev.options[1]!.effects[0]).toEqual({ t: "elite", enemy: "sister" });
  });

  it("parses random effects", () => {
    const ev = result.events.find((e) => e.id === "food_stall")!;
    const eff = ev.options[2]!.effects[0]!;
    expect(eff.t).toBe("random");
    if (eff.t === "random") expect(eff.options).toHaveLength(2);
  });
});

describe("event parser errors", () => {
  it("reports unknown ids with line numbers", () => {
    const r = parseEvents("=== x\n问题: q\n选项: a | 道具 nope\n", ctx);
    expect(r.errors[0]).toMatch(/未知道具/);
    expect(r.errors[0]).toMatch(/第 3 行/);
  });
  it("requires options unless draft", () => {
    expect(parseEvents("=== x\n问题: q\n", ctx).errors).toHaveLength(1);
    expect(parseEvents("=== x\n问题: q\n状态: 草稿\n", ctx).errors).toHaveLength(0);
  });
  it("parses buffs and swarms", () => {
    const r = parseEvents("=== x\n问题: q\n选项: a | 增益 AGI -4 30, 怪群 mosquito 12, 精英 rempit 生气的司机\n", ctx);
    expect(r.errors).toEqual([]);
    expect(r.events[0]!.options[0]!.effects).toEqual([
      { t: "buff", stat: "agi", v: -4, dur: 30 },
      { t: "swarm", enemy: "mosquito", count: 12 },
      { t: "elite", enemy: "rempit", label: "生气的司机" },
    ]);
  });
});

describe("weapons", () => {
  it("has 21 unique weapons", () => {
    expect(WEAPONS).toHaveLength(21);
    expect(new Set(WEAPONS.map((w) => w.id)).size).toBe(21);
  });
  it("scales with level", () => {
    for (const w of WEAPONS) {
      const power = w.archetype === "heal" ? "heal" : "damage";
      expect(weaponParamsAt(w, 8)[power]).toBeGreaterThan(weaponParamsAt(w, 1)[power]);
      expect(weaponParamsAt(w, 8).cooldown).toBeGreaterThan(0);
    }
  });
});
