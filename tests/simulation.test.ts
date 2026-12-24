import { describe, expect, it } from "vitest";
import { createWorld, step } from "../src/game/simulation/world";
import { resolveChoice, addItem, makeLevelUp } from "../src/game/simulation/progression";
import { rectsOverlap } from "../src/game/core/math";
import { MAX_ITEMS, ITEMS } from "../src/game/content/items";
import { MAX_WEAPONS } from "../src/game/content/weapons";
import { EVENTS } from "../src/game/content/events";
import type { InputState, World } from "../src/game/simulation/types";

const idle: InputState = { moveX: 0, moveZ: 0, dash: false };

/** Simple kiting bot: runs away from the nearest enemies, picks the first option. */
function botInput(world: World): InputState {
  const p = world.player;
  let fx = 0;
  let fz = 0;
  for (const e of world.enemies) {
    const dx = p.x - e.x;
    const dz = p.z - e.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < 64) {
      fx += dx / (d2 + 0.1);
      fz += dz / (d2 + 0.1);
    }
  }
  // Collect gems: head to the nearest one.
  let best = 1e9;
  let gx = 0;
  let gz = 0;
  for (const g of world.gems) {
    const d = Math.hypot(g.x - p.x, g.z - p.z);
    if (d < best) {
      best = d;
      gx = (g.x - p.x) / (d || 1);
      gz = (g.z - p.z) / (d || 1);
    }
  }
  if (best < 12) {
    fx += gx * 0.6;
    fz += gz * 0.6;
  }
  // Drift back toward the centre so it does not hug walls.
  fx += -p.x * 0.004;
  fz += -p.z * 0.004;
  const m = Math.hypot(fx, fz) || 1;
  return { moveX: fx / m, moveZ: fz / m, dash: world.tick % 150 === 0, jump: m > 0.4 && world.tick % 50 === 0 };
}

function run(seed: number, seconds: number): World {
  const w = createWorld(seed, EVENTS);
  const steps = seconds * 60;
  for (let i = 0; i < steps && w.phase !== "gameover" && w.phase !== "victory"; i++) {
    if (w.pending) {
      resolveChoice(w, 0);
      continue;
    }
    step(w, botInput(w));
  }
  return w;
}

describe("map generation", () => {
  it("places non-overlapping buildings with a clear centre", () => {
    const w = createWorld(7, EVENTS, "random");
    expect(w.buildings.length).toBeGreaterThan(10);
    for (const a of w.buildings) {
      expect(rectsOverlap(a.rect, { x: 0, z: 0, w: 12, d: 12 })).toBe(false);
      for (const b of w.buildings) if (a !== b) expect(rectsOverlap(a.rect, b.rect)).toBe(false);
    }
    expect(w.mapEvents.length).toBeGreaterThanOrEqual(5);
  });

  it("is random per seed and reproducible", () => {
    const a = createWorld(1, EVENTS, "random");
    const b = createWorld(1, EVENTS, "random");
    const c = createWorld(2, EVENTS, "random");
    expect(a.buildings.map((x) => x.rect)).toEqual(b.buildings.map((x) => x.rect));
    expect(a.buildings.map((x) => x.rect)).not.toEqual(c.buildings.map((x) => x.rect));
  });
});

describe("progression rules", () => {
  it("starts with a weapon choice and never exceeds 5 weapons", () => {
    const w = createWorld(3, EVENTS);
    expect(w.pending?.kind).toBe("levelup");
    resolveChoice(w, 0);
    expect(w.weapons).toHaveLength(1);
    for (let i = 0; i < 80; i++) {
      w.pending = makeLevelUp(w);
      w.phase = "choice";
      // pick a new weapon whenever offered
      const c = w.pending;
      if (c?.kind === "levelup") {
        const idx = c.options.findIndex((o) => o.kind === "newWeapon");
        resolveChoice(w, idx >= 0 ? idx : 0);
      }
    }
    expect(w.weapons.length).toBeLessThanOrEqual(MAX_WEAPONS);
    expect(w.weapons.length).toBe(MAX_WEAPONS);
  });

  it("forces a trade-off when 10 items are held", () => {
    const w = createWorld(4, EVENTS);
    resolveChoice(w, 0);
    const ids = ITEMS.filter((i) => !i.cursed).map((i) => i.id);
    for (const id of ids.slice(0, MAX_ITEMS)) addItem(w, id);
    expect(w.items).toHaveLength(MAX_ITEMS);
    addItem(w, ids[MAX_ITEMS]!);
    expect(w.items).toHaveLength(MAX_ITEMS);
    expect(w.pending?.kind).toBe("swap");
    resolveChoice(w, 0);
    expect(w.items).toHaveLength(MAX_ITEMS);
    expect(w.items).toContain(ids[MAX_ITEMS]);
    expect(w.items).not.toContain(ids[0]);
  });

  it("pauses the simulation while a choice is open", () => {
    const w = createWorld(5, EVENTS);
    const t = w.time;
    step(w, idle);
    expect(w.time).toBe(t);
  });
});

describe("full run smoke", () => {
  it("survives a few minutes with a bot and stays bounded", () => {
    const w = run(11, 150);
    expect(w.time).toBeGreaterThan(60);
    expect(w.kills).toBeGreaterThan(80);
    expect(w.enemies.length).toBeLessThan(400);
    expect(w.player.level).toBeGreaterThan(3);
    expect(Number.isFinite(w.player.x)).toBe(true);
  });

  it("is deterministic for the same seed and inputs", () => {
    const a = run(21, 40);
    const b = run(21, 40);
    expect(a.kills).toBe(b.kills);
    expect(a.player.x).toBe(b.player.x);
  });
});
