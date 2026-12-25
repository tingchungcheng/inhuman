import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { REDS } from "../src/game/content/rarity";

it("every red power has a sticker", () => {
  expect(REDS.filter((r) => !["webp", "svg"].some((x) => existsSync(`src/assets/red/${r.id}.${x}`))).map((r) => r.id)).toEqual([]);
});
