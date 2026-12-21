import { describe, expect, it } from "vitest";
import { Random } from "../src/game/core/Random";
import { pushCircleOutOfRect, segmentHitsRect } from "../src/game/core/math";

describe("Random", () => {
  it("is deterministic for a seed", () => {
    const a = new Random(42);
    const b = new Random(42);
    const xs = Array.from({ length: 20 }, () => a.next());
    const ys = Array.from({ length: 20 }, () => b.next());
    expect(xs).toEqual(ys);
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
  });

  it("samples distinct items", () => {
    const r = new Random(1);
    const s = r.sample([1, 2, 3, 4, 5], 3);
    expect(new Set(s).size).toBe(3);
  });
});

describe("collision", () => {
  const rect = { x: 0, z: 0, w: 4, d: 2 };
  it("pushes a circle out of a rect", () => {
    const fix = pushCircleOutOfRect(2.2, 0, 0.4, rect);
    expect(fix).not.toBeNull();
    expect(fix!.x).toBeCloseTo(2.4);
  });
  it("leaves a far circle alone", () => {
    expect(pushCircleOutOfRect(5, 5, 0.4, rect)).toBeNull();
  });
  it("handles centre inside the rect", () => {
    const fix = pushCircleOutOfRect(0.1, 0.9, 0.4, rect)!;
    expect(fix.z).toBeCloseTo(1.4);
  });
  it("detects segment hits", () => {
    expect(segmentHitsRect(-5, 0, 5, 0, rect)).toBe(true);
    expect(segmentHitsRect(-5, 3, 5, 3, rect)).toBe(false);
  });
});
