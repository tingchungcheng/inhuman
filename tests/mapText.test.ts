import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { EVENTS_BY_THEME } from "../src/game/content/events";
import { spawnEnemy } from "../src/game/simulation/entities";
import { createWorld } from "../src/game/simulation/world";
import { areaName, buildingName, propText, signText } from "../src/i18n/mapText";
import { setLang } from "../src/i18n/lang";

const HAN = /[\u4e00-\u9fff]/;
afterEach(() => setLang("zh"));

describe("writing on the map", () => {
  it("is Chinese in Chinese and English in English, in every map mode", () => {
    for (const mode of ["city", "random", "proto"] as const) {
      const w = createWorld(5, EVENTS_BY_THEME.cat, mode);
      const all = () => [
        ...w.buildings.map((b) => buildingName(b.themeId)),
        ...w.terrain.plateaus.map((p) => areaName(p.area)),
        ...(["parking", "exit", "entrance", "street", "coffee"] as const).map(signText),
        ...(["deal", "free"] as const).map(propText),
      ];
      setLang("zh");
      for (const s of all()) expect(s).toMatch(HAN);
      setLang("en");
      for (const s of all()) expect(s).not.toMatch(HAN);
    }
  });

  it("enemies already on the map change name with the language", () => {
    const w = createWorld(5, EVENTS_BY_THEME.cat);
    const e = spawnEnemy(w, "basic", 0, 20, { elite: true });
    expect(e.label()).toMatch(HAN);
    setLang("en");
    expect(e.label()).not.toMatch(HAN);
  });

  it("signs in the city never hold text in one fixed language", () => {
    const src = readFileSync(new URL("../src/game/render/city.ts", import.meta.url), "utf8");
    const fixed = [...src.matchAll(/makeSign\("([^"]*)"/g)].map((m) => m[1]);
    expect(fixed).toEqual(["50"]);
  });
});
