import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("interface kit", () => {
  it("every button goes through the shared Btn component", () => {
    const raw = readdirSync("src/ui")
      .filter((f) => f.endsWith(".tsx") && f !== "Button.tsx")
      .filter((f) => readFileSync(`src/ui/${f}`, "utf8").includes("<button"));
    expect(raw).toEqual([]);
  });
});
