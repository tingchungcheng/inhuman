import { describe, expect, it } from "vitest";
import { CatBody, type Bounds, type CatEvent } from "../src/ui/logoCat";

const WINDOW: Bounds = { l: -150, t: -60, r: 1300, b: 640 };
const DT = 1 / 60;

/** Seconds until it sits on the title again. */
function untilHome(cat: CatBody, max = 12): number {
  let t = 0;
  while (cat.mode !== "home" && t < max) {
    cat.step(DT, WINDOW);
    t += DT;
  }
  return t;
}

describe("the cat on the title", () => {
  it("comes home from every throw, upright", () => {
    for (let i = 0; i < 300; i++) {
      const cat = new CatBody(120);
      cat.grab(10, 10);
      for (let k = 0; k < 20; k++) {
        cat.pull(((i * 97) % 1200) - 100, ((i * 53) % 600) - 40);
        cat.step(DT, WINDOW);
      }
      const a = i * 0.7;
      cat.release(Math.cos(a) * i * 25, Math.sin(a) * i * 25);
      expect(untilHome(cat)).toBeLessThan(7);
      expect([cat.x, cat.y, cat.r]).toEqual([0, 0, 0]);
    }
  });

  it("stays inside the window while it is carried or flies", () => {
    const cat = new CatBody(120);
    cat.grab(0, 0);
    cat.pull(5000, -5000);
    for (let k = 0; k < 60; k++) cat.step(DT, WINDOW);
    cat.release(9000, 9000);
    for (let k = 0; k < 200 && cat.mode === "fly"; k++) {
      cat.step(DT, WINDOW);
      expect(cat.x).toBeLessThanOrEqual(WINDOW.r);
      expect(cat.y).toBeLessThanOrEqual(WINDOW.b);
      expect(cat.y).toBeGreaterThanOrEqual(WINDOW.t);
    }
  });

  it("gets dizzy only from a real throw", () => {
    const run = (vx: number) => {
      const seen: CatEvent[] = [];
      const cat = new CatBody(120, (e) => seen.push(e));
      cat.grab(0, 0);
      cat.release(vx, 0);
      untilHome(cat);
      return seen;
    };
    expect(run(100)).not.toContain("dizzy");
    expect(run(1500)).toContain("dizzy");
    expect(run(1500).at(-1)).toBe("land");
  });

  it("can be caught in the air", () => {
    const cat = new CatBody(120);
    cat.launch(800, -900);
    for (let k = 0; k < 20; k++) cat.step(DT, WINDOW);
    cat.grab(cat.x, cat.y);
    expect(cat.mode).toBe("held");
    cat.release(0, 0);
    untilHome(cat);
    expect(cat.mode).toBe("home");
  });

  it("jumps on the spot and ducks without leaving", () => {
    const cat = new CatBody(120);
    cat.jump(90, 1);
    untilHome(cat);
    cat.duck();
    expect(untilHome(cat)).toBeLessThan(2);
    expect(cat.y).toBe(0);
  });
});
