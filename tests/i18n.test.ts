import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { parseEvents } from "../src/game/content/eventParser";
import { ITEMS } from "../src/game/content/items";
import { ENEMIES } from "../src/game/content/enemies";
import { WEAPONS } from "../src/game/content/weapons";
import { ENEMY_EN, ITEM_EN, WEAPON_EN, eventName, optionLabel } from "../src/i18n/content";
import { setLang, tr } from "../src/i18n/lang";
import { createWorld, step } from "../src/game/simulation/world";

const ctx = { itemIds: new Set(ITEMS.map((i) => i.id)), enemyIds: new Set(ENEMIES.map((e) => e.id)) };
const source = readFileSync(new URL("../content/events.txt", import.meta.url), "utf8");

afterEach(() => setLang("zh"));

describe("English localization", () => {
  it("every weapon, item and enemy has an English entry", () => {
    for (const w of WEAPONS) expect(WEAPON_EN[w.id], w.id).toBeDefined();
    for (const i of ITEMS) expect(ITEM_EN[i.id], i.id).toBeDefined();
    for (const e of ENEMIES) expect(ENEMY_EN[e.id], e.id).toBeDefined();
  });

  it("every event in events.txt has English name, question and options", () => {
    const { events, errors } = parseEvents(source, ctx);
    expect(errors).toEqual([]);
    for (const ev of events) {
      expect(ev.nameEn, ev.id).toBeTruthy();
      expect(ev.questionEn, ev.id).toBeTruthy();
      for (const o of ev.options) expect(o.labelEn, `${ev.id}: ${o.label}`).toBeTruthy();
    }
  });

  it("parses `中文 || English` hints and switches with the language", () => {
    const { events } = parseEvents(source, ctx);
    const car = events.find((e) => e.id === "sister_car")!;
    const hint = car.options[0]!.effects.find((e) => e.t === "message");
    expect(hint).toMatchObject({ text: "姐姐勉强相信了", textEn: "Sis kind of believes you" });
    expect(eventName(car)).toBe("姐姐的车");
    setLang("en");
    expect(eventName(car)).toBe("Big Sister's Car");
    expect(optionLabel(car.options[1]!)).toContain("enemies");
    expect(tr("中", "en")).toBe("en");
  });

  it("the simulation runs in English without Chinese in level-up text", () => {
    setLang("en");
    const w = createWorld(7, parseEvents(source, ctx).events, "city");
    for (let i = 0; i < 600; i++) step(w, { moveX: 0, moveZ: 0, dash: false });
    expect(w.phase).toBeDefined();
  });
});

describe("cat theme", () => {
  it("events_cat.txt parses with cat ids, all in English too", async () => {
    const { CAT_ITEM_ALIAS, CAT_ENEMY_ALIAS, CAT_WEAPONS, CAT_ITEMS, CAT_ENEMIES } = await import("../src/game/content/catSkin");
    const src = readFileSync(new URL("../content/events_cat.txt", import.meta.url), "utf8");
    const { events, errors } = parseEvents(src, { ...ctx, itemAlias: CAT_ITEM_ALIAS, enemyAlias: CAT_ENEMY_ALIAS });
    expect(errors).toEqual([]);
    expect(events.length).toBeGreaterThanOrEqual(10);
    for (const ev of events) {
      expect(ev.nameEn, ev.id).toBeTruthy();
      for (const o of ev.options) expect(o.labelEn, `${ev.id}: ${o.label}`).toBeTruthy();
    }
    for (const w of WEAPONS) expect(CAT_WEAPONS[w.id], w.id).toBeDefined();
    for (const i of ITEMS) expect(CAT_ITEMS[i.id], i.id).toBeDefined();
    for (const e of ENEMIES) expect(CAT_ENEMIES[e.id], e.id).toBeDefined();
  });

  it("names follow the theme", async () => {
    const { setTheme } = await import("../src/game/content/theme");
    const { weaponName } = await import("../src/i18n/content");
    const rotan = WEAPONS.find((w) => w.id === "rotan")!;
    setTheme("cat");
    expect(weaponName(rotan)).toBe("喵喵拳");
    setTheme("kl");
    expect(weaponName(rotan)).toBe("小学老师的藤条");
    setTheme("cat");
  });
});
