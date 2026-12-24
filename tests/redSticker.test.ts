import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { REDS } from "../src/game/content/rarity";

it("every red power has a sticker", () => {
  expect(REDS.filter((r) => !existsSync(`src/assets/red/${r.id}.webp`)).map((r) => r.id)).toEqual([]);
});
