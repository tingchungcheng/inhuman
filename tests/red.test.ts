import { describe, expect, it } from "vitest";
import { EVENTS_BY_THEME } from "../src/game/content/events";
import { createWorld, step } from "../src/game/simulation/world";
import { makeLevelUp, resolveChoice, openChoice } from "../src/game/simulation/progression";
import { GOD_TOTAL } from "../src/game/descent";
import { filmTime, giveRed, MEMES, NUKE_TIME } from "../src/game/simulation/red";
import { hurtPlayer } from "../src/game/simulation/combat";
import { spawnEnemy } from "../src/game/simulation/entities";
import { GOD_LINES, nextGodLine } from "../src/game/content/godLines";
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

  it("the Cat God's blast wipes out every mob on the map, once", () => {
    const w = release("catgod");
    const mobs = [[5, 0], [-9, 3], [30, 30], [-35, 40]].map(([x, z]) => spawnEnemy(w, "basic", x!, z!));
    for (const e of mobs) e.hp = e.maxHp = 1e6;
    w.weapons = [];
    step(w, { ...(idle as object), skill: true } as never);
    seconds(w, GOD_TOTAL + 0.1);
    expect(mobs.every((e) => e.dead)).toBe(false);
    seconds(w, 1.5);
    expect(mobs.every((e) => e.dead)).toBe(true);
    seconds(w, NUKE_TIME);
    expect(w.red!.nuke).toBeUndefined();
    const late = spawnEnemy(w, "basic", 9, 9);
    late.hp = late.maxHp = 1e6;
    seconds(w, 3);
    expect(late.dead).toBe(false);
  });

  it("the blast throws a boss into its next phase, or takes a quarter of its HP", () => {
    for (const [id, left] of [["b_shiba", 0.75], ["b_croc", 0.5], ["b_cucumber", 0.75]] as const) {
      const w = release("catgod");
      const e = spawnEnemy(w, id, w.player.x + 6, w.player.z);
      w.bossSpawned = true;
      w.weapons = [];
      step(w, { ...(idle as object), skill: true } as never);
      while (filmTime(w) !== null) step(w, idle);
      let scene = "";
      for (let i = 0; i < 60 * (NUKE_TIME - 0.5); i++) {
        w.player.hp = 100;
        step(w, idle);
        expect(w.phase, id).not.toBe("scene"); // the cloud is seen first
      }
      expect(e.hp / e.maxHp, id).toBeCloseTo(left, 2);
      for (let i = 0; i < 120 && !scene; i++) {
        w.player.hp = 100;
        step(w, idle);
        scene = w.scene?.kind ?? "";
      }
      expect(scene, id).toBe({ b_shiba: "qte", b_croc: "morph", b_cucumber: "" }[id]);
    }
  });

  it("the Cat God says something else every time", () => {
    let was = nextGodLine();
    const seen = new Set([was.zh]);
    for (let i = 0; i < 200; i++) {
      const now = nextGodLine();
      expect(now).not.toBe(was);
      seen.add((was = now).zh);
    }
    expect(seen.size).toBe(GOD_LINES.length);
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
