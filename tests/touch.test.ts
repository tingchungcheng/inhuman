import { describe, expect, it } from "vitest";
import { STICK_RADIUS, dragCentre, stickVector } from "../src/game/input/stick";
import { REDS } from "../src/game/content/rarity";

describe("virtual joystick", () => {
  it("ignores a resting thumb and tops out at full speed", () => {
    expect(stickVector(3, -2)).toEqual({ x: 0, y: 0 });
    const full = stickVector(STICK_RADIUS * 3, 0);
    expect(full.x).toBeCloseTo(1);
    expect(full.y).toBeCloseTo(0);
  });

  it("keeps the direction and walks slower on a small tilt", () => {
    const v = stickVector(12, 12);
    expect(v.x).toBeCloseTo(v.y);
    expect(Math.hypot(v.x, v.y)).toBeGreaterThan(0.3);
    expect(Math.hypot(v.x, v.y)).toBeLessThan(0.7);
  });

  it("follows a finger past the rim, so turning back is immediate", () => {
    const c = dragCentre({ x: 100, y: 100 }, { x: 300, y: 100 });
    expect(c).toEqual({ x: 300 - STICK_RADIUS, y: 100 });
    expect(dragCentre({ x: 100, y: 100 }, { x: 130, y: 100 })).toEqual({ x: 100, y: 100 });
    expect(stickVector(290 - 20 - c.x, 0).x).toBeGreaterThan(0);
  });
});

describe("red power texts on a touch screen", () => {
  it("every released power starts with the key, so it can be reworded", () => {
    for (const r of REDS.filter((x) => x.id !== "ninelives")) {
      expect(r.desc[0]).toMatch(/^按 Q：/);
      expect(r.desc[1]).toMatch(/^Press Q:/);
    }
  });
});
