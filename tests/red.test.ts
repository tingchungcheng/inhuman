import { describe, expect, it } from "vitest";
import { EVENTS_BY_THEME } from "../src/game/content/events";
import { createWorld, step } from "../src/game/simulation/world";
import { makeLevelUp, resolveChoice, openChoice } from "../src/game/simulation/progression";
import { GOD_TOTAL } from "../src/game/descent";
import { filmTime, giveRed, MEMES } from "../src/game/simulation/red";
import { hurtPlayer } from "../src/game/simulation/combat";
import { spawnEnemy } from "../src/game/simulation/entities";
import { REDS } from "../src/game/content/rarity";

const idle = { moveX: 0, moveZ: 0, dash: false } as never;

describe("rarity and red powers", () => {
  it("level-up cards carry a rarity, and only one red can be held", () => {
    const w = createWorld(3, EVENTS_BY_THEME.cat, "city");
    w.player.level = 20;
    let sawRed = false;
    for (let i = 0; i < 200; i++) {
      const c = makeLevelUp(w);
      if (c.kind !== "levelup") continue;
      for (const o of c.options) {
        expect(o.rarity).toBeTruthy();
        if (o.kind === "red") sawRed = true;
      }
    }
    expect(sawRed).toBe(true);
    giveRed(w, "catgod");
    giveRed(w, "shiba");
    expect(w.red?.id).toBe("catgod");
    for (let i = 0; i < 200; i++) {
      const c = makeLevelUp(w);
      if (c.kind === "levelup") expect(c.options.some((o) => o.kind === "red")).toBe(false);
    }
  });

  it("Q does nothing until the red is ready, then starts its cooldown", () => {
    const w = createWorld(8, EVENTS_BY_THEME.cat, "city");
    w.phase = "playing";
    w.pending = null;
    giveRed(w, "catgod");
    step(w, { ...(idle as object), skill: true } as never);
    expect(w.red!.cd).toBeGreaterThan(17);
    for (let i = 0; i < 100; i++) step(w, idle);
    const cd = w.red!.cd;
    step(w, { ...(idle as object), skill: true } as never);
    expect(w.red!.cd).toBeLessThan(cd);
  });

  const release = (id: string) => {
    const w = createWorld(8, EVENTS_BY_THEME.cat, "city");
    w.phase = "playing";
    w.pending = null;
    giveRed(w, id);
    return w;
  };
  const seconds = (w: ReturnType<typeof release>, s: number, each: () => void = () => {}) => {
    for (let i = 0; i < s * 60; i++) {
      w.player.hp = 100;
      if (w.phase !== "playing") Object.assign(w, { phase: "playing", pending: null });
      step(w, idle);
      each();
    }
  };

  it("the Cat God's film plays to the end before anything is hit, and can be skipped", () => {
    for (const skip of [false, true]) {
      const w = release("catgod");
      const e = spawnEnemy(w, "basic", w.player.x + 5, w.player.z);
      e.hp = e.maxHp = 1e6;
      w.weapons = [];
      step(w, { ...(idle as object), skill: true } as never);
      let film = 0;
      while (filmTime(w) !== null) {
        expect(e.hp).toBe(1e6);
        step(w, { ...(idle as object), jump: skip } as never);
        film++;
      }
      if (skip) expect(film / 60).toBeLessThan(1.1);
      else expect(film / 60).toBeCloseTo(GOD_TOTAL, 1);
      seconds(w, 6);
      expect(e.hp).toBeLessThan(1e6);
    }
  });

  it("the giant paws come down in many places and hurts what it lands on", () => {
    const w = release("catgod");
    for (const [x, z] of [[5, 0], [-5, 0], [0, 5]]) spawnEnemy(w, "basic", w.player.x + x!, w.player.z + z!);
    const kills = w.kills;
    step(w, { ...(idle as object), skill: true } as never);
    const spots = new Set<string>();
    let landed = 0;
    let left = 99;
    seconds(w, 11, () => {
      const s = w.red!.stomp;
      if (!s || s.left === left) return;
      if (left !== 99) landed++;
      left = s.left;
      spots.add(`${s.fromX.toFixed(1)},${s.fromZ.toFixed(1)}`);
    });
    expect(landed).toBeGreaterThanOrEqual(8);
    expect(spots.size).toBeGreaterThanOrEqual(6);
    expect(w.kills).toBeGreaterThan(kills);
    expect(w.red!.activeT).toBeLessThanOrEqual(0);
  });

  it("catnip spams memes, never on top of the player", () => {
    const w = release("catnip");
    step(w, { ...(idle as object), skill: true } as never);
    const seen = new Set<object>();
    let closest = 99;
    seconds(w, 7, () => {
      for (const fx of w.effects) {
        if (fx.kind !== "meme" || seen.has(fx)) continue;
        seen.add(fx);
        closest = Math.min(closest, Math.hypot(fx.x - w.player.x, fx.z - w.player.z));
      }
    });
    expect(seen.size).toBeGreaterThan(60);
    expect(closest).toBeGreaterThan(2.5);
  });

  it("every meme and red sprite has its picture", () => {
    const files = Object.keys(import.meta.glob("../src/assets/red/sprites/*.png"));
    for (const id of ["shiba", "scuba", ...Array.from({ length: MEMES }, (_, i) => `meme${i}`)]) {
      expect(files.some((f) => f.endsWith(`/${id}.png`)), id).toBe(true);
    }
  });

  it("picking a red card gives it", () => {
    const w = createWorld(4, EVENTS_BY_THEME.cat, "city");
    w.phase = "playing";
    w.pending = null;
    openChoice(w, { kind: "levelup", title: "", options: [{ kind: "red", id: REDS[0]!.id, title: "", desc: "", rarity: "red" }] });
    resolveChoice(w, 0);
    expect(w.red?.id).toBe(REDS[0]!.id);
  });

  it("nine lives saves you once, then you can die", () => {
    const w = createWorld(5, EVENTS_BY_THEME.cat, "city");
    w.phase = "playing";
    giveRed(w, "ninelives");
    w.player.hp = 1;
    hurtPlayer(w, 999);
    expect(w.phase).toBe("playing");
    expect(w.player.hp).toBeGreaterThan(1);
    expect(w.screenFx.some((f) => f.kind === "red")).toBe(true);
    w.player.invulnT = 0;
    w.player.hp = 1;
    hurtPlayer(w, 999);
    expect(w.phase).toBe("gameover");
  });

  it("time stop freezes enemies", () => {
    const w = createWorld(6, EVENTS_BY_THEME.cat, "city");
    w.phase = "playing";
    w.pending = null;
    giveRed(w, "zawarudo");
    w.red!.cd = 0;
    const e = spawnEnemy(w, "basic", w.player.x + 6, w.player.z);
    step(w, idle);
    expect(w.red!.activeT).toBe(0); // not automatic any more
    step(w, { ...(idle as object), skill: true } as never);
    expect(w.red!.windup).toBeGreaterThan(0);
    for (let i = 0; i < 100 && w.red!.windup > 0; i++) step(w, idle);
    expect(w.red!.activeT).toBeGreaterThan(3);
    const x = e.x;
    for (let i = 0; i < 30; i++) step(w, idle);
    expect(e.x).toBe(x);
  });
});

describe("combo rank", () => {
  it("kills raise the rank, getting hit or idling drops it", async () => {
    const { addStyle, styleHit, updateStyle } = await import("../src/game/simulation/style");
    const w = createWorld(7, EVENTS_BY_THEME.cat, "city");
    expect(w.style.rank).toBe(-1);
    for (let i = 0; i < 200; i++) addStyle(w, 7);
    expect(w.style.rank).toBe(6);
    w.style.gauge = 30;
    styleHit(w);
    expect(w.style.rank).toBe(5);
    const g = w.style.gauge;
    styleHit(w); // within the grace window: ignored
    expect(w.style.gauge).toBe(g);
    w.time += 2;
    w.style.gauge = 90;
    styleHit(w);
    expect(w.style.rank).toBe(5);
    expect(w.style.gauge).toBe(50);
    for (let i = 0; i < 600; i++) updateStyle(w, 1 / 30);
    expect(w.style.rank).toBeLessThan(5);
    expect(w.style.best).toBe(6);
  });
});
