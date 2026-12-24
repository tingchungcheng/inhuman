import { describe, expect, it } from "vitest";
import { ENEMIES } from "../src/game/content/enemies";
import { WEAPONS } from "../src/game/content/weapons";
import { CAT_ENEMY_MODELS } from "../src/game/render/enemyModels";
import { mobGif, weaponGif } from "../src/game/render/weaponSprites";

describe("codex pictures", () => {
  it("every enemy has a GIF or a 3D model to photograph", () => {
    expect(ENEMIES.filter((e) => !mobGif(e.id) && !CAT_ENEMY_MODELS[e.id]).map((e) => e.id)).toEqual([]);
  });
  it("every weapon has a GIF", () => {
    expect(WEAPONS.filter((w) => !weaponGif(w.id)).map((w) => w.id)).toEqual([]);
  });
});
