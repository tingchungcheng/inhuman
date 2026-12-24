import { beforeEach, describe, expect, it } from "vitest";
import { ENEMIES, ENEMY_BY_ID } from "../src/game/content/enemies";
import { setTheme } from "../src/game/content/theme";
import { fireBullet } from "../src/game/simulation/enemies";
import { makeShot, spawnEnemy } from "../src/game/simulation/entities";
import { updateFlow } from "../src/game/simulation/flow";
import { placePlayer } from "../src/game/simulation/player";
import { spawnPool } from "../src/game/simulation/director";
import { recomputeStats } from "../src/game/simulation/stats";
import { Ground, heightAt, kindAt } from "../src/game/simulation/terrain";
import { DEFAULT_TRAINING, startTraining } from "../src/game/simulation/training";
import { EMPTY_LOADOUT } from "../src/game/simulation/loadout";
import { createWorld, step } from "../src/game/simulation/world";
import type { InputState, World } from "../src/game/simulation/types";

const still: InputState = { moveX: 0, moveZ: 0, dash: false };

/** A quiet city: nothing spawns, no weapons, no events. */
function city(seed = 5, items: string[] = []): World {
  const w = createWorld(seed, []);
  startTraining(w, EMPTY_LOADOUT, { ...DEFAULT_TRAINING, foe: "boss", invincible: false });
  w.training!.respawnT = 1e9;
  w.items = items;
  recomputeStats(w);
  return w;
}
const run = (w: World, seconds: number, input: InputState = still, each?: () => void) => {
  for (let i = 0; i < seconds * 60; i++) {
    step(w, input);
    each?.();
  }
};
/** Jump once and report the highest point above the start. */
function hop(w: World, again = 0): number {
  const from = w.player.y;
  let top = 0;
  step(w, { ...still, jump: true });
  for (let i = 0; i < 180; i++) {
    const jump = again > 0 && w.player.vy < 0 && !w.player.grounded;
    if (jump) again--;
    step(w, { ...still, jump });
    top = Math.max(top, w.player.y - from);
  }
  return top;
}
const aCar = (w: World) => w.props.find((p) => p.kind === "car" && Math.abs(p.rot) < 0.1 && p.y < 0.5 && Math.abs(p.z) < 34)!;

beforeEach(() => setTheme("cat"));

describe("jumping", () => {
  it("goes up and comes back down; holding on the ground does nothing in the air", () => {
    const w = city();
    placePlayer(w, 0.5, 30);
    const top = hop(w, 5);
    expect(top).toBeGreaterThan(1.4);
    expect(top).toBeLessThan(1.8);
    expect(w.player.grounded).toBe(true);
    expect(w.player.y).toBeCloseTo(0);
  });

  it("items add air jumps and height", () => {
    const base = hop(city(), 3);
    expect(hop(city(5, ["spring_paws"]), 3)).toBeGreaterThan(base + 1);
    expect(hop(city(5, ["cat_tree"]))).toBeGreaterThan(base * 1.35);
  });

  it("Cardboard Wings fly while jump is held, for a second per pair", () => {
    const air = (items: string[], held: boolean) => {
      const w = city(5, items);
      placePlayer(w, 0.5, 30);
      step(w, { ...still, jump: true, jumpHeld: held });
      let t = 0;
      while (!w.player.grounded && t < 900) (step(w, { ...still, jumpHeld: held }), t++);
      return t / 60;
    };
    const plain = air([], true);
    expect(air(["box_wings"], false)).toBeCloseTo(plain);
    expect(air(["box_wings"], true) - plain).toBeGreaterThan(0.95);
    expect(air(["box_wings", "box_wings"], true) - plain).toBeGreaterThan(1.95);
  });

  it("3 AM Energy allows a second dash right away, and dashes come back one by one", () => {
    const w = city(5, ["kopi_o"]);
    placePlayer(w, 0.5, 30);
    run(w, 0.1);
    const dash = () => {
      step(w, { moveX: 0, moveZ: -1, dash: true });
      const went = w.player.dashT > 0;
      run(w, 0.3);
      return went;
    };
    expect([dash(), dash(), dash()]).toEqual([true, true, false]);
    run(w, 1.8);
    expect(w.player.dashes).toBe(1);
    run(w, 2.4);
    expect(w.player.dashes).toBe(2);
  });

  it("no speed carries the player through a wall", () => {
    const w = city(5, ["turbo_slide"]);
    w.levelStats.agi = 500;
    recomputeStats(w);
    const mall = w.buildings.find((b) => b.style === "mall")!.rect;
    placePlayer(w, mall.x + mall.w / 2 + 2, mall.z + 3.5);
    step(w, { moveX: -1, moveZ: 0, dash: true });
    run(w, 1, { ...still, moveX: -1 });
    expect(w.player.x).toBeGreaterThan(mall.x + mall.w / 2 - 1);
  });

  it("dash distance items make the dash longer, and the dash keeps its cooldown", () => {
    const dist = (items: string[]) => {
      const w = city(5, items);
      placePlayer(w, 0.5, 30);
      step(w, { moveX: 0, moveZ: -1, dash: true });
      run(w, 0.5);
      const d = 30 - w.player.z;
      step(w, { moveX: 0, moveZ: -1, dash: true });
      expect(w.player.dashT).toBeLessThanOrEqual(0);
      return d;
    };
    expect(dist(["turbo_slide"])).toBeGreaterThan(dist([]) * 1.4);
  });

  it("landing from a height with Always Lands on Its Feet hurts mobs around", () => {
    const w = city(5, ["nine_landing"]);
    placePlayer(w, 0.5, 30);
    const e = spawnEnemy(w, "aunty", 2, 30);
    hop(w);
    expect(e.hp).toBeLessThan(e.maxHp);
  });
});

describe("solid objects", () => {
  it("cars stop you on foot, and you can jump onto them", () => {
    const w = city();
    const car = aCar(w);
    placePlayer(w, car.x, car.z + 2.4);
    run(w, 1, { ...still, moveZ: -1 });
    expect(w.player.z).toBeGreaterThan(car.z + 1.3);
    expect(w.player.y).toBeLessThan(0.3);
    step(w, { moveX: 0, moveZ: -1, dash: false, jump: true });
    for (let i = 0; i < 60 && !w.player.grounded; i++) step(w, { ...still, moveZ: w.player.z > car.z + 0.2 ? -1 : 0 });
    expect(w.player.y).toBeCloseTo(0.95);
  });

  it("every roof can be reached by jumping, without items", () => {
    const w = city();
    const roofs = { kopitiam: 0, mall: 0, university: 0, construction: 0 } as Record<string, number>;
    const blocks = w.props.filter((p) => p.kind === "climb");
    for (const b of w.buildings.filter((x) => x.style in roofs)) {
      const steps = blocks.filter((p) => Math.abs(p.x - b.rect.x) < b.rect.w / 2 + 2 && Math.abs(p.z - b.rect.z) < b.rect.d / 2 + 1).sort((a, c) => a.size - c.size);
      const first = steps[0]!;
      placePlayer(w, first.x, first.z + 1.3);
      for (const to of [...steps.map((s) => ({ x: s.x, z: s.z })), { x: steps.at(-1)!.x - 2, z: steps.at(-1)!.z }]) {
        step(w, { ...still, jump: true });
        for (let i = 0; i < 70; i++) {
          const dx = to.x - w.player.x;
          const dz = to.z - w.player.z;
          const d = Math.hypot(dx, dz);
          step(w, d > 0.12 ? { moveX: dx / d, moveZ: dz / d, dash: false } : still);
        }
      }
      expect(w.player.y, b.style).toBeGreaterThan(b.base + b.height - 0.7);
    }
  });

  it("enemy bullets are stopped by a car, fly past without one, and miss a jumping player", () => {
    const w = city();
    const car = aCar(w);
    const hpAfter = (z: number, jump = false) => {
      placePlayer(w, car.x, z);
      w.player.hp = 80;
      w.player.invulnT = 0;
      w.enemyBullets = [];
      const e = spawnEnemy(w, "matchmaker", car.x, z - 5);
      fireBullet(w, e, Math.PI / 2, 8);
      w.enemies = [];
      for (let i = 0; i < 70; i++) step(w, { ...still, jump: jump && i === 24 });
      return w.player.hp;
    };
    expect(hpAfter(car.z + 2.2)).toBeGreaterThanOrEqual(80);
    const open = city();
    void open;
    const free = [30, 26, 22, 34].find((z) => w.solids.clear(0.5, 0.5, z - 5, 0.5, 0.5, z))!;
    car.x = 0.5;
    expect(hpAfter(free)).toBeLessThan(80);
    expect(hpAfter(free, true)).toBeGreaterThanOrEqual(80);
  });

  it("straight shots stop at a wall, sound waves do not", () => {
    const w = city();
    const mall = w.buildings.find((b) => b.style === "mall")!.rect;
    const x = mall.x + mall.w / 2 + 1;
    const shot = (pierce: number) => makeShot(w, { weaponId: "chalk", x, z: mall.z + 3.5, y: 0.7, vx: -10, life: 2, pierce });
    const a = shot(0);
    const b = shot(999);
    run(w, 0.5);
    expect(a.dead).toBe(true);
    expect(b.dead).toBe(false);
  });

  it("falling into the river puts you back on land with a scratch", () => {
    const w = city();
    placePlayer(w, -30, 30.5);
    const hp = w.player.hp;
    step(w, { moveX: 0, moveZ: 1, dash: false, jump: true });
    run(w, 1.2, { ...still, moveZ: 1 });
    run(w, 0.5);
    expect(w.player.hp).toBeLessThan(hp);
    expect(kindAt(w.terrain, w.player.x, w.player.z)).not.toBe(Ground.Water);
  });

  it("no prop blocks a staircase, whatever the seed", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const w = createWorld(seed, []);
      updateFlow(w);
      w.terrain.kind.forEach((k, i) => k === Ground.Stairs && expect(w.flow.dist[i], `seed ${seed} cell ${i}`).toBeLessThan(1e6));
      for (const p of w.props.filter((q) => q.kind === "crates" || q.kind === "tree")) expect(kindAt(w.terrain, p.x, p.z)).not.toBe(Ground.Stairs);
    }
  });

  it("nothing blocks the start", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const w = createWorld(seed, []);
      const p = w.player;
      expect(w.solids.floorAt(p.x, p.z, 0.4, 0)).toBe(p.y);
      const m = { x: p.x, z: p.z };
      expect(w.solids.pushOut(m, 0.4, p.y)).toBe(false);
    }
  });
});

describe("ground and flying mobs", () => {
  it("only the flying cats fly, and only in the cat stage", () => {
    expect(spawnPool(99).filter((e) => e.hover).map((e) => e.id).sort()).toEqual(["helicat", "pilotcat", "rocketcat"]);
    setTheme("kl");
    expect(spawnPool(99).some((e) => e.hover)).toBe(false);
  });

  it("ground mobs walk around the mall and never leave the ground", () => {
    const w = city();
    placePlayer(w, -33, 0);
    const e = spawnEnemy(w, "basic", -33, -16);
    let onGround = true;
    run(w, 25, still, () => {
      w.player.hp = 100;
      onGround &&= e.y <= heightAt(w.terrain, e.x, e.z) + 0.4;
    });
    expect(Math.hypot(e.x - w.player.x, e.z - w.player.z)).toBeLessThan(1.5);
    expect(onGround).toBe(true);
  });

  describe("jumping over mobs", () => {
    /** Jumps towards a mob standing `gap` away; true if it cost HP before landing. */
    const hurtBy = (id: string, gap: number) => {
      const w = city();
      placePlayer(w, 0.5, 30);
      w.player.invulnT = 0;
      const e = spawnEnemy(w, id, 0.5, 30 - gap);
      e.shootT = 99;
      const hp = w.player.hp;
      step(w, { ...still, moveZ: -1, jump: true });
      while (!w.player.grounded && w.player.hp >= hp) step(w, { ...still, moveZ: -1 });
      return w.player.hp < hp;
    };
    const ground = ENEMIES.filter((e) => !e.hover && e.behavior !== "boss").map((e) => e.id);

    it.each(ground)("a normal jump clears %s from a comfortable range of distances", (id) => {
      const safe = Array.from({ length: 21 }, (_, i) => 1 + i * 0.1).filter((gap) => !hurtBy(id, gap));
      expect(safe.length).toBeGreaterThanOrEqual(9);
    });

    it("running into one, or landing on it, still hurts", () => {
      const w = city();
      placePlayer(w, 0.5, 30);
      spawnEnemy(w, "aunty", 0.5, 28);
      const hp = w.player.hp;
      run(w, 0.6, { ...still, moveZ: -1 });
      expect(w.player.hp).toBeLessThan(hp);
      const v = city();
      placePlayer(v, 0.5, 30);
      v.player.y = v.player.py = 3;
      v.player.grounded = false;
      spawnEnemy(v, "aunty", 0.5, 30);
      run(v, 1);
      expect(v.player.hp).toBeLessThan(hp);
    });

    it("jumping up into a hovering shooter does not hurt", () => {
      const w = city();
      placePlayer(w, 0.5, 30);
      const e = spawnEnemy(w, "helicat", 0.5, 30);
      e.shootT = 99;
      const hp = w.player.hp;
      hop(w);
      expect(w.player.hp).toBe(hp);
    });
  });

  it("on a roof ground mobs cannot hurt you, a rocket cat can", () => {
    const w = city();
    const k = w.buildings.find((b) => b.style === "kopitiam")!;
    placePlayer(w, k.rect.x, k.rect.z);
    w.player.y = w.player.py = w.solids.surfaceAt(k.rect.x, k.rect.z);
    run(w, 0.1);
    expect(w.player.y).toBeGreaterThan(3.5);
    const hp = w.player.hp;
    for (let i = 0; i < 5; i++) spawnEnemy(w, "basic", k.rect.x + i, k.rect.z + 6);
    run(w, 6);
    expect(w.player.hp).toBeGreaterThanOrEqual(hp);
    spawnEnemy(w, "rocketcat", k.rect.x + 6, k.rect.z + 6);
    let low = hp;
    run(w, 10, still, () => (low = Math.min(low, w.player.hp)));
    expect(low).toBeLessThan(hp);
  });

  it.each(["helicat", "pilotcat"])("%s attacks from the air without touching you", (id) => {
    const w = city();
    placePlayer(w, 0.5, 30);
    const e = spawnEnemy(w, id, 6, 30);
    let bullets = 0;
    let lowest = 99;
    run(w, 10, still, () => {
      bullets = Math.max(bullets, w.enemyBullets.length);
      if (w.time > 1) lowest = Math.min(lowest, e.y - heightAt(w.terrain, e.x, e.z));
    });
    expect(bullets).toBeGreaterThan(0);
    expect(lowest).toBeGreaterThan(1.3);
    expect(w.player.hp).toBeLessThan(100);
    expect(ENEMY_BY_ID[id]!.hover).toBeDefined();
  });
});
