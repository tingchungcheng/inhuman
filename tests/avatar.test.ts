import { describe, expect, it } from "vitest";
import { COLORS, EXTRAS, EYES, HATS, OUTFITS, SPECIES, buildAvatar, defaultProfile } from "../src/game/render/avatar";

describe("character creator avatars", () => {
  it("every combination of species and option builds a model", () => {
    for (const s of SPECIES) {
      expect(COLORS[s.id].length).toBeGreaterThan(0);
      for (const list of [HATS, EYES, OUTFITS, EXTRAS]) {
        for (const c of list) {
          const key = list === HATS ? "hat" : list === EYES ? "eyes" : list === OUTFITS ? "outfit" : "extra";
          const m = buildAvatar({ ...defaultProfile(), species: s.id, [key]: c.id });
          expect(m.parts.length).toBeGreaterThan(10);
          for (const p of m.parts) expect(m.joints[p.role], `${s.id}/${c.id}`).toBeDefined();
        }
      }
    }
  });
});

describe("removed hats", () => {
  it("a saved character with a removed hat loads bare-headed", async () => {
    const { loadProfiles } = await import("../src/game/render/avatar");
    const saved = JSON.stringify({ active: "a", list: [{ id: "a", name: "Milo", species: "cat", hat: "songkok" }] });
    const g = globalThis as { localStorage?: unknown };
    const before = g.localStorage;
    g.localStorage = { getItem: () => saved };
    try {
      expect(loadProfiles().list[0]).toMatchObject({ name: "Milo", hat: "none" });
    } finally {
      g.localStorage = before;
    }
  });
});
