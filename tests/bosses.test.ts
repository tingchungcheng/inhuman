import { beforeEach, describe, expect, it } from "vitest";
import { IQ, parseIq } from "../src/game/content/iq";
import { BOSSES, CAMPAIGN, levelDef } from "../src/game/content/stages";
import { WEAPONS } from "../src/game/content/weapons";
import { OFFERS } from "../src/game/content/bossLines";
import { setTheme } from "../src/game/content/theme";
import { PLANS } from "../src/game/simulation/bosses";
import { COPY_HP, COPY_LOOK, makeCopy } from "../src/game/simulation/bosses/copies";
import { GATES, STUN_DAMAGE, newAi, stunBoss } from "../src/game/simulation/bosses/kit";
import { BONDS, answerScene, coinsEarned, nextLine, type SceneKind } from "../src/game/simulation/bossScenes";
import { maxHpOf } from "../src/game/simulation/stats";
import { startStage } from "../src/game/simulation/campaign";
import { hitEnemy } from "../src/game/simulation/combat";
import { spawnEnemy } from "../src/game/simulation/entities";
import { addHazard } from "../src/game/simulation/hazards";
import type { InputState, World } from "../src/game/simulation/types";
import { step } from "../src/game/simulation/world";

const idle: InputState = { moveX: 0, moveZ: 0, dash: false };

/** A fight against one boss: no weapons, no crowd, plenty of HP. */
function fight(id: string) {
  const ref = CAMPAIGN.find((r) => levelDef(r).boss === id)!;
  const w = startStage(5, [], ref);
  Object.assign(w, { pending: null, phase: "playing", weapons: [], items: [], headStart: 0 });
  w.bossSpawned = true;
  const p = w.player;
  const e = spawnEnemy(w, id, p.x + 5, p.z);
  w.bossId = e.id;
  return { w, e, p };
}
const run = (w: World, seconds: number, each: () => void = () => {}, input = idle) => {
  for (let i = 0; i < seconds * 60; i++) {
    each();
    step(w, input);
  }
};
const hurt = (w: World, e: ReturnType<typeof fight>["e"], share: number) => hitEnemy(w, e, e.maxHp * share, { raw: true });
/** Hits the boss down to its next gate and waits for the scene. */
function toScene(w: World, e: ReturnType<typeof fight>["e"], kind: SceneKind) {
  for (let i = 0; i < 60 * 8 && w.phase !== "scene"; i++) {
    w.player.hp = 100;
    if (!e.ai?.due) hurt(w, e, 0.05);
    step(w, idle);
  }
  expect(w.scene?.kind).toBe(kind);
  return w.scene!;
}
const finish = (w: World) => {
  for (let i = 0; i < 60 * 40 && w.phase === "scene"; i++) step(w, idle);
};

beforeEach(() => setTheme("cat"));

describe("boss plans", () => {
  it("every boss has its own plan, and no two share a move's name", () => {
    const names: string[] = [];
    for (const id of BOSSES) {
      const plan = PLANS[id];
      expect(plan, id).toBeDefined();
      expect(plan!.gates).toEqual(GATES[id]);
      names.push(...Object.values(plan!.moves).map((m) => m.name.zh));
    }
    expect(new Set(names).size).toBe(names.length);
  });

  it.each(BOSSES)("%s uses all of its moves in a long fight, and nothing breaks", (id) => {
    const { w, e, p } = fight(id);
    const seen = new Set<string>();
    run(w, 170, () => {
      p.hp = 100;
      w.time = 5; // no waves, no portal
      if (w.enemies.length > 12) w.enemies = w.enemies.filter((x) => x.boss);
      if (e.ai?.move) seen.add(e.ai.move);
      if (w.phase !== "scene") w.phase = "playing";
      w.pending = null;
    });
    const free = Object.entries(PLANS[id]!.moves).filter(([, m]) => m.weight > 0).map(([k]) => k);
    for (const m of free) expect([...seen], id).toContain(m);
    expect(Number.isFinite(e.x + e.z + p.x + p.z + p.y)).toBe(true);
    expect(w.hazards.length).toBeLessThan(80);
  });

  it("touching the cucumber throws the player far away", () => {
    const { w, e, p } = fight("b_cucumber");
    step(w, idle);
    e.x = p.x + 1;
    e.z = p.z;
    const from = { x: p.x, z: p.z };
    let high = 0;
    run(w, 1.5, () => (high = Math.max(high, p.y - p.floorY)));
    expect(high).toBeGreaterThan(1.5);
    expect(Math.hypot(p.x - from.x, p.z - from.z)).toBeGreaterThan(5);
    expect(p.flung).toBeNull();
  });

  it("the cucumber hurries only while nobody looks", () => {
    const speed = (look: number) => {
      const { w, e, p } = fight("b_cucumber");
      step(w, idle);
      e.ai!.rest = 9;
      p.facing = Math.atan2(e.z - p.z, e.x - p.x) + look;
      const x = e.x;
      const z = e.z;
      run(w, 0.4);
      return Math.hypot(e.x - x, e.z - z);
    };
    expect(speed(Math.PI)).toBeGreaterThan(speed(0) * 3);
  });
});

describe("gates", () => {
  it("one huge hit cannot skip a scene, and nothing gets through before it has played", () => {
    const { w, e } = fight("b_manager");
    step(w, idle);
    hurt(w, e, 5);
    expect(e.hp).toBeCloseTo(e.maxHp * 0.75);
    hurt(w, e, 5);
    expect(e.hp).toBeCloseTo(e.maxHp * 0.75);
    run(w, 0.1);
    expect(w.phase).toBe("scene");
  });

  it("a dazed boss takes more", () => {
    const { w, e } = fight("b_boar");
    step(w, idle);
    const before = e.hp;
    hurt(w, e, 0.1);
    const plain = before - e.hp;
    stunBoss(w, e, 3);
    hurt(w, e, 0.1);
    expect(before - plain - e.hp).toBeCloseTo(plain * STUN_DAMAGE);
  });
});

describe("the Shiba's drill", () => {
  const play = (good: boolean, wrong = 5) => {
    const { w, e, p } = fight("b_shiba");
    const s = toScene(w, e, "qte");
    expect(s.keys).toHaveLength(5);
    const hp = p.hp;
    for (let i = 0; i < 60 * 20 && w.phase === "scene"; i++) {
      const want = s.keys[s.hits.length];
      const press = good || s.hits.length >= wrong ? want : want === "dash" ? "jump" : "dash";
      step(w, s.step === 1 && want ? { ...idle, [press!]: true } : idle);
    }
    return { w, e, p, s, hp };
  };
  it("all five right: he is dazed", () => {
    const { e, s } = play(true);
    expect(s.hits).toEqual([true, true, true, true, true]);
    expect(e.ai!.stun).toBeGreaterThan(3);
  });
  it("all wrong costs HP and throws the player, but never kills", () => {
    const { w, p, hp } = play(false);
    expect(p.hp).toBeLessThan(hp);
    expect(p.flung).not.toBeNull();
    expect(w.phase).toBe("playing");
  });
  it("costs more HP with every wrong key, and each one hurts more than the last", () => {
    const cost = [1, 2, 3, 4, 5].map((n) => {
      const { w, p, hp } = play(false, n);
      return (hp - p.hp) / maxHpOf(w.stats);
    });
    [0.05, 0.13, 0.24, 0.38, 0.55].forEach((want, i) => expect(cost[i]).toBeCloseTo(want, 1));
    cost.slice(1).forEach((c, i) => expect(c - cost[i]!).toBeGreaterThan(i ? cost[i]! - cost[i - 1]! : cost[0]!));
  });
  it("comes three times in one fight, five keys each, however hard he is hit", () => {
    const { w, e } = fight("b_shiba");
    const sets: number[] = [];
    for (let i = 0; i < 3; i++) {
      hurt(w, e, 1);
      const s = toScene(w, e, "qte");
      expect(s.keys).toHaveLength(5);
      sets.push(s.round);
      finish(w);
    }
    expect(sets).toEqual([0, 1, 2]);
  });
});

describe("charges reach the player", () => {
  /** How near the attacker comes to the spot where the player stood when it took aim. */
  const nearest = (w: World, e: ReturnType<typeof fight>["e"], x: number, z: number) => {
    let near = Infinity;
    run(w, 3, () => {
      w.player.hp = 100;
      // only while it charges: walking up afterwards does not count
      if (e.state === 2) near = Math.min(near, Math.hypot(e.x - x, e.z - z));
      else if (near < Infinity) x = Infinity; // one charge is enough
    });
    return near;
  };
  const open = () => {
    const { w, e, p } = fight("b_shiba");
    w.terrain.walls = [];
    return { w, e, p };
  };
  const CHARGES = [["b_shiba", "rush"], ["b_owner", "hug"], ["b_boar", "charge"], ["b_croc", "roll"], ["b_tutor", "rush"]] as const;
  it.each(CHARGES)("%s: %s, from any distance it may start at", (id, move) => {
    for (const d of [4, 9, 13, 17]) {
      const { w, p } = open();
      const e = spawnEnemy(w, id, p.x + d, p.z);
      w.enemies = [e];
      w.bossId = e.id;
      Object.assign(e.ai ??= newAi(0), { move, t: 0, was: 0 });
      const { x, z } = p;
      let near = Infinity;
      let over = false;
      run(w, id === "b_boar" ? 9 : 4, () => {
        Object.assign(p, { hp: 100, x, z, invulnT: 1 }); // stands still, not caught by the hug
        if (e.ai!.move === move) near = Math.min(near, Math.hypot(e.x - x, e.z - z));
        else over = true;
      });
      expect(near, `from ${d}`).toBeLessThan(1);
      expect(over, "it ends").toBe(true);
    }
  });
  it("the owner's hug catches a player who only walks, but not one who jumps or dashes in time", () => {
    const hug = (from: number, turn: number, way: "walk" | "jump" | "dash") => {
      const { w, p } = open();
      const e = spawnEnemy(w, "b_owner", p.x + Math.cos(turn) * from, p.z + Math.sin(turn) * from);
      w.enemies = [e];
      w.bossId = e.id;
      Object.assign(e.ai ??= newAi(0), { move: "hug", t: 0, was: 0 });
      let used = false;
      for (let i = 0; i < 60 * 4 && w.phase === "playing" && e.ai!.move === "hug"; i++) {
        const now: boolean = way !== "walk" && !used && e.ai!.t > 0.7 && Math.hypot(e.x - p.x, e.z - p.z) < 3;
        used ||= now;
        // round the owner in a circle; the dash and the jump come when it is almost there
        const a = Math.atan2(p.z - e.z, p.x - e.x);
        step(w, { ...idle, moveX: -Math.sin(a), moveZ: Math.cos(a), dash: now && way === "dash", jump: now && way === "jump" });
      }
      return w.scene?.kind === "hug";
    };
    const tries = [4, 8, 12, 15].flatMap((d) => [0, 1.5, 3, 4.5].map((a) => [d, a] as const));
    const share = (way: "walk" | "jump" | "dash") => tries.filter(([d, a]) => hug(d, a, way)).length / tries.length;
    expect(share("walk")).toBeGreaterThan(0.8);
    expect(share("jump")).toBeLessThan(0.1);
    expect(share("dash")).toBeLessThan(0.25);
  });
  it("the small Shiba, from the edge of its range too", () => {
    let charged = 0;
    for (const d of [3, 6, 9.5]) {
      const { w, e: boss, p } = open();
      boss.dead = true;
      const e = spawnEnemy(w, "rempit", p.x + d, p.z);
      Object.assign(e, { state: 0, stateT: 0 });
      step(w, idle);
      if (e.state !== 1) continue; // something stands between them: no charge
      charged++;
      expect(nearest(w, e, p.x, p.z), `from ${d}`).toBeLessThan(1);
    }
    expect(charged).toBe(3);
  });
});

describe("the crocodile", () => {
  it("turns into a car at half HP, then only rams: no shots, no marks on the ground", () => {
    const { w, e } = fight("b_croc");
    toScene(w, e, "morph");
    expect(e.hp).toBeCloseTo(e.maxHp / 2);
    finish(w);
    expect(e.form).toBe("car");
    let top = 0;
    const moves = new Set<string>();
    run(w, 30, () => {
      w.player.hp = 100;
      w.time = 5;
      expect(w.enemyBullets.filter((b) => b.look)).toHaveLength(0);
      expect(w.hazards.filter((h) => h.look !== "shock")).toHaveLength(0);
      top = Math.max(top, e.ai!.speed);
      if (e.ai!.move) moves.add(e.ai!.move);
    });
    expect(top).toBeGreaterThan(12);
    expect([...moves].filter((m) => m !== "leap")).toEqual(["drive"]);
  });
});

describe("the Manager's quiz", () => {
  it("asks four different questions, the last one at the very end", () => {
    const { w, e } = fight("b_manager");
    w.rewards.coins = 400;
    const asked: string[] = [];
    for (let n = 0; n < 4; n++) {
      const s = toScene(w, e, "talk");
      expect(e.hp).toBeCloseTo(Math.max(1, e.maxHp * [0.75, 0.5, 0.25, 0][n]!), 0);
      asked.push(s.item!.id);
      nextLine(w);
      const had = coinsEarned(w);
      const right = n % 2 === 0;
      answerScene(w, right ? s.right : (s.right + 1) % 3);
      expect(s.options[s.right]).toBe(s.item!.answer);
      if (right) expect(coinsEarned(w)).toBe(had);
      else expect(coinsEarned(w)).toBe(had - Math.round(had / 4));
      nextLine(w);
      finish(w);
    }
    expect(new Set(asked).size).toBe(4);
    expect(e.dead).toBe(true);
    expect(w.portal).not.toBeNull();
  });
  it("silence counts as wrong, and the coins never go below zero", () => {
    const { w, e } = fight("b_manager");
    const s = toScene(w, e, "talk");
    nextLine(w);
    run(w, 26);
    expect(s.picked).toBe(-1);
    expect(coinsEarned(w)).toBeGreaterThanOrEqual(0);
  });
  it("the question file is in order", () => {
    expect(IQ.length).toBeGreaterThanOrEqual(12);
    expect(parseIq("=== a\n题: x || x\n对: 1 || 1").errors).toHaveLength(1);
    expect(parseIq("hello").errors).toHaveLength(1);
  });
});

describe("the Big Boss's offers", () => {
  it("offers three times, more each time; refusing all of them wins the run", () => {
    expect(OFFERS.map((o) => [o.coins, o.promo])).toEqual([[100, false], [500, false], [0, true]]);
    const { w, e } = fight("b_ceo");
    for (let n = 0; n < 3; n++) {
      toScene(w, e, "offer");
      nextLine(w);
      answerScene(w, 1);
      nextLine(w);
      finish(w);
    }
    expect(w.phase).toBe("victory");
    expect(w.soldOut).toBeNull();
  });
  it("taking one ends the run on the spot, and it is no win", () => {
    const { w, e } = fight("b_ceo");
    toScene(w, e, "offer");
    nextLine(w);
    answerScene(w, 0);
    nextLine(w);
    finish(w);
    expect(w.phase).toBe("victory");
    expect(w.soldOut).toEqual({ promo: false });
    expect(w.rewards.coins).toBe(100);
    expect(e.dead).toBe(false);
  });
});

describe("other scenes", () => {
  it("the vet adds one bond per phase, and they stay until the vet is beaten", () => {
    const { w, e, p } = fight("boss");
    const ran = (input: InputState) => {
      const x = p.x;
      p.hp = 100;
      p.invulnT = 1;
      e.ai!.rest = 9;
      step(w, input);
      return p.x - x;
    };
    step(w, idle);
    const free = ran({ ...idle, moveX: 1 });
    for (let i = 0; i < BONDS.length; i++) {
      toScene(w, e, "bind");
      finish(w);
      expect(p.bonds).toEqual(BONDS.slice(0, i + 1));
      run(w, 12, () => { p.hp = 100; w.time = 5; e.ai!.rest = 9; });
      expect(p.bonds).toHaveLength(i + 1);
    }
    // every way leads somewhere else, and it keeps changing
    const turns = new Set<number>();
    run(w, 30, () => {
      Object.assign(p, { hp: 100, flung: null, slowT: 0, slowAmt: 0 });
      w.time = 5;
      e.ai!.rest = 9;
      turns.add(p.numb.turn);
    });
    expect(turns.size).toBeGreaterThan(3);
    expect(turns.has(0)).toBe(false);
    p.numb = { turn: Math.PI, t: 9 };
    expect(ran({ ...idle, moveX: 1 }) / free).toBeCloseTo(-0.82, 1);
    ran({ ...idle, dash: true });
    expect(p.dashT).toBeLessThanOrEqual(0);
    hurt(w, e, 1);
    step(w, idle);
    step(w, idle);
    expect(p.bonds).toEqual([]);
  });

  it("the printer copies the player", () => {
    const b = fight("b_printer");
    toScene(b.w, b.e, "scan");
    finish(b.w);
    const copies = b.w.enemies.filter((x) => x.form === "copy");
    expect(copies).toHaveLength(3);
    expect(copies[0]!.maxHp).toBeCloseTo(b.e.maxHp * COPY_HP);
  });

  it("copies of the player use the player's weapons, and go with the printer", () => {
    for (const def of WEAPONS) {
      const { w, e, p } = fight("b_printer");
      step(w, idle);
      w.weapons = [{ id: def.id, level: 1, cooldownT: 99, extraT: 0 }];
      const c = spawnEnemy(w, "ox", p.x + 3, p.z, { label: () => "" });
      makeCopy(w, e, c, 0);
      c.hp /= 2;
      const hp = c.hp;
      let used = false;
      run(w, 3, () => {
        p.hp = 100;
        w.weapons[0]!.cooldownT = 99;
        e.ai!.rest = 9;
        used ||= [...w.hazards, ...w.enemyBullets].some((x) => x.look === COPY_LOOK + def.id) || (def.archetype === "heal" && c.hp > hp);
      });
      expect(used, def.id).toBe(true);
      e.dead = true;
      step(w, idle);
      step(w, idle);
      expect(c.dead, def.id).toBe(true);
    }
  });

  it("a hug: mashing its key gets you free, other keys or waiting cost HP", () => {
    const hug = (mash: "right" | "wrong" | "none") => {
      const { w, e, p } = fight("b_owner");
      step(w, idle);
      for (let i = 0; i < 60 * 30 && w.phase !== "scene"; i++) {
        p.hp = 100;
        Object.assign(e.ai!, e.ai!.move === "hug" ? {} : { last: null, rest: 0 });
        step(w, idle);
      }
      expect(w.scene?.kind).toBe("hug");
      const hp = p.hp;
      let n = 0;
      while (w.phase === "scene" && n < 600) {
        const key = w.scene!.keys[0]!;
        const press = mash === "right" ? key : key === "jump" ? "dash" : "jump";
        step(w, { ...idle, [press]: mash !== "none" && n++ % 9 === 0 });
      }
      return { lost: hp - p.hp, stun: e.ai!.stun };
    };
    expect(hug("right")).toMatchObject({ lost: 0 });
    expect(hug("wrong").lost).toBeGreaterThan(5);
    expect(hug("none").lost).toBeGreaterThan(5);
    expect(hug("right").stun).toBeGreaterThan(1);
  });
});

describe("marked ground", () => {
  it("warns first, then strikes; a wave can be jumped", () => {
    const { w, e, p } = fight("b_boar");
    w.enemies = w.enemies.filter((x) => x !== e);
    p.hp = 100;
    p.invulnT = 0;
    addHazard(w, { look: "pie", shape: "circle", x: p.x, z: p.z, radius: 1, delay: 0.5, damage: 20 });
    run(w, 0.4);
    expect(p.hp).toBeGreaterThanOrEqual(100);
    run(w, 0.2);
    expect(p.hp).toBeLessThan(100);
    const wave = (jump: boolean) => {
      p.invulnT = 0;
      p.hp = 100;
      addHazard(w, { look: "shock", shape: "wave", x: p.x + 4, z: p.z, radius: 1, speed: 8, reach: 9, damage: 20 });
      for (let i = 0; i < 80; i++) step(w, { ...idle, jump: jump && i === 10 });
      return 100 - p.hp;
    };
    expect(wave(false)).toBeGreaterThan(5);
    expect(wave(true)).toBeLessThanOrEqual(0);
  });
});
