import { describe, expect, it } from "vitest";
import { codexEnemies } from "../src/ui/Codex";
import { BLUEPRINTS } from "../src/game/content/blueprints";
import { BOSS_INTROS } from "../src/game/content/bossIntros";
import { ENEMY_BY_ID } from "../src/game/content/enemies";
import { EVENTS_BY_THEME } from "../src/game/content/events";
import { BOSS_KITS, BUILDINGS_PER_LEVEL, CAMPAIGN, EVENTS_PER_LEVEL, FEVER, LEVELS, LEVEL_MAX_SECONDS, bossHp, bossKills, STAGES, STAGE_EVENTS_PER_LEVEL, buildOf, levelDef, parseStageRef, type StageRef } from "../src/game/content/stages";
import { rectsOverlap } from "../src/game/core/math";
import { CAT_ENEMY_MODELS } from "../src/game/render/enemyModels";
import { EVENT_PROPS } from "../src/game/render/eventProps";
import { packUp, startStage, unpack } from "../src/game/simulation/campaign";
import { PORTAL_OPENS } from "../src/game/simulation/director";
import { levelScale, spawnEnemy } from "../src/game/simulation/entities";
import { MAX_WEAPONS } from "../src/game/content/weapons";
import { bagSize, rarityShares, weaponCap, weaponSlots } from "../src/game/simulation/limits";
import { placePlayer } from "../src/game/simulation/player";
import { hitEnemy } from "../src/game/simulation/combat";
import { earnsItem, resolveChoice } from "../src/game/simulation/progression";
import { signatureBuilding } from "../src/game/simulation/stageMaps";
import { Ground, canStep, heightAt, kindAt } from "../src/game/simulation/terrain";
import type { World } from "../src/game/simulation/types";
import { step } from "../src/game/simulation/world";
import { buildingName } from "../src/i18n/mapText";
import { setLang } from "../src/i18n/lang";

const EVENTS = EVENTS_BY_THEME.cat;
const REFS: StageRef[] = STAGES.filter((s) => s.build).flatMap((s) => LEVELS.map((level) => ({ stage: s.id, level })));
const SEEDS = Array.from({ length: 25 }, (_, i) => 1000 + i * 7919);
const NONE = { moveX: 0, moveZ: 0, dash: false };

/** Cells a walking player can reach from the start. */
function reach(w: World): Set<number> {
  const t = w.terrain;
  const id = (x: number, z: number) => (Math.floor(z) + t.half) * t.size + Math.floor(x) + t.half;
  const start: [number, number] = [Math.floor(w.player.x) + 0.5, Math.floor(w.player.z) + 0.5];
  const seen = new Set([id(...start)]);
  const queue = [start];
  while (queue.length) {
    const [x, z] = queue.pop()!;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const [nx, nz] = [x + dx, z + dz];
      if (seen.has(id(nx, nz)) || !canStep(t, x, z, nx, nz)) continue;
      const g = heightAt(t, nx, nz);
      if (w.solids.list.some((s) => s.y1 > g + 0.4 && s.y0 < g + 1.2 && Math.abs(s.x - nx) < s.hw + 0.35 && Math.abs(s.z - nz) < s.hd + 0.35)) continue;
      seen.add(id(nx, nz));
      queue.push([nx, nz]);
    }
  }
  return seen;
}

describe("campaign tables", () => {
  it("has five stages, three of them built, with ten buildings and three levels each", () => {
    expect(STAGES).toHaveLength(5);
    expect(STAGES.filter((s) => s.build).map((s) => s.id)).toEqual([1, 2, 4]);
    for (const s of STAGES) if (s.build) {
      expect(new Set(s.build.buildings).size).toBe(10);
      expect(s.build.levels).toHaveLength(3);
    }
  });

  it("levels point to real enemies, bosses have lines, and everyone has a picture", () => {
    for (const r of REFS) {
      const l = levelDef(r);
      expect(l.mobs.some((m) => m.from === 0)).toBe(true);
      for (const id of [...l.mobs.map((m) => m.id), l.swarm, ...l.elites, l.boss]) {
        expect(ENEMY_BY_ID[id], id).toBeDefined();
        expect(CAT_ENEMY_MODELS[id], id).toBeDefined();
      }
      expect(ENEMY_BY_ID[l.boss]!.behavior).toBe("boss");
      expect(ENEMY_BY_ID[BOSS_KITS[l.boss]!.minion], l.boss).toBeDefined();
      const intro = BOSS_INTROS[l.boss];
      for (const text of [intro?.title, intro?.line]) {
        expect(text?.zh, l.boss).toMatch(/[\u4e00-\u9fff]/);
        expect(text?.en, l.boss).toMatch(/^[\x20-\x7e]+$/);
      }
    }
  });

  it("the codex lists every enemy exactly once", () => {
    const all = STAGES.flatMap((s) => codexEnemies(s.id).map((e) => e.id));
    expect(new Set(all).size).toBe(all.length);
    expect(all.length).toBe(Object.keys(ENEMY_BY_ID).length);
  });

  it("signature buildings have names in both languages, and blueprints stay on their plot", () => {
    for (const s of STAGES) for (const id of s.build?.buildings ?? []) {
      setLang("en");
      expect(buildingName(id)).not.toMatch(/[\u4e00-\u9fff]/);
      setLang("zh");
      expect(buildingName(id)).toMatch(/[\u4e00-\u9fffK]/);
      expect(signatureBuilding(id, () => 1).themeId).toBe(id);
      const bp = BLUEPRINTS[id];
      for (const b of bp?.blocks ?? []) {
        if (b.soft) continue;
        expect(Math.abs(b.x) + b.w / 2, id).toBeLessThanOrEqual(bp!.w / 2 + 0.35);
        expect(Math.abs(b.z) + b.d / 2, id).toBeLessThanOrEqual(bp!.d / 2 + 2.3);
      }
    }
  });

  it("stage events exist for every built stage, each with its own prop", () => {
    for (const s of STAGES) {
      const own = EVENTS.filter((e) => e.stage === s.id);
      expect(own.length).toBeGreaterThanOrEqual(s.build ? STAGE_EVENTS_PER_LEVEL : 0);
      for (const e of own) expect(EVENT_PROPS[e.id], e.id).toBeDefined();
    }
  });

  it("reads level names", () => {
    expect(parseStageRef("2-1")).toEqual({ stage: 2, level: 1 });
    for (const bad of ["3-1", "5-2", "1-4", "", null]) expect(parseStageRef(bad)).toBeNull();
  });
});

describe.each(REFS)("map of level $stage-$level", (ref) => {
  const worlds = SEEDS.map((s) => startStage(s, EVENTS, ref));

  it("places 6 to 8 different signature buildings, apart from each other and on level ground", () => {
    const counts = new Set<number>();
    for (const w of worlds) {
      const sig = w.buildings.filter((b) => !b.extra);
      counts.add(sig.length);
      expect(sig.length).toBeGreaterThanOrEqual(BUILDINGS_PER_LEVEL[0]);
      expect(sig.length).toBeLessThanOrEqual(BUILDINGS_PER_LEVEL[1]);
      expect(new Set(sig.map((b) => b.themeId)).size).toBe(sig.length);
      for (const b of sig) {
        expect(buildOf(ref.stage).buildings).toContain(b.themeId);
        expect(w.buildings.some((o) => o !== b && rectsOverlap(o.rect, b.rect))).toBe(false);
        for (const sx of [-0.49, 0, 0.49]) for (const sz of [-0.49, 0, 0.49]) {
          const [x, z] = [b.rect.x + b.rect.w * sx, b.rect.z + b.rect.d * sz];
          expect(Math.abs(heightAt(w.terrain, x, z) - b.base), `${b.themeId} at ${x},${z}`).toBeLessThan(0.2);
          expect([Ground.Water, Ground.Stairs]).not.toContain(kindAt(w.terrain, x, z));
        }
      }
    }
    expect(counts.size).toBeGreaterThan(1);
  });

  it("always has the same number of ordinary events, one that heals, and at most two affection events", () => {
    for (const w of worlds) {
      const defs = w.mapEvents.map((e) => e.def);
      expect(new Set(defs.map((d) => d.id)).size).toBe(defs.length);
      const cats = defs.filter((d) => d.scene);
      expect(cats.length).toBeGreaterThanOrEqual(1);
      expect(cats.length).toBeLessThanOrEqual(2);
      expect(defs.length - cats.length).toBe(EVENTS_PER_LEVEL);
      expect(defs.some((d) => d.guaranteed)).toBe(true);
      expect(defs.filter((d) => d.stage === ref.stage)).toHaveLength(STAGE_EVENTS_PER_LEVEL);
      expect(defs.every((d) => d.stage === undefined || d.stage === ref.stage)).toBe(true);
    }
  });

  it("every event and every area can be walked to, and nothing stands on an event or in a building", () => {
    for (const w of worlds.slice(0, 12)) {
      const seen = reach(w);
      const t = w.terrain;
      const near = (x: number, z: number, r: number) => {
        for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) if (seen.has((Math.floor(z + dz) + t.half) * t.size + Math.floor(x + dx) + t.half)) return true;
        return false;
      };
      for (const e of w.mapEvents) {
        expect(near(e.x, e.z, 1), `${e.def.id} at ${e.x},${e.z} seed ${w.seed}`).toBe(true);
        for (const s of w.solids.list) if (s.y0 < heightAt(t, e.x, e.z) + 2) expect(Math.abs(s.x - e.x) < s.hw + 0.9 && Math.abs(s.z - e.z) < s.hd + 0.9, `${e.def.id} at ${e.x},${e.z} touches something at ${s.x.toFixed(1)},${s.z.toFixed(1)}`).toBe(false);
        for (const b of w.buildings) expect(rectsOverlap({ x: e.x, z: e.z, w: 2, d: 2 }, b.rect), `${e.def.id} in ${b.themeId}`).toBe(false);
      }
      for (const p of t.plateaus) for (const r of p.ramps) expect(near(r.tx, r.tz, 1), `${p.area} stairs at ${r.tx},${r.tz} seed ${w.seed}`).toBe(true);
      for (const p of w.props) {
        expect(kindAt(t, p.x, p.z), p.kind).not.toBe(Ground.Stairs);
        for (const b of w.buildings) if (p.kind !== "climb" && p.kind !== "rail") expect(Math.abs(p.x - b.rect.x) < b.rect.w / 2 && Math.abs(p.z - b.rect.z) < b.rect.d / 2, `${p.kind} in ${b.themeId}`).toBe(false);
      }
    }
  });
});

describe("playing the campaign", () => {
  const settle = (w: World) => {
    for (let i = 0; i < 60 && w.pending; i++) resolveChoice(w, w.pending.kind === "swap" ? -1 : 0);
  };
  const run = (w: World, seconds: number, until = () => false) => {
    for (let i = 0; i < seconds * 60 && !until(); i++) {
      settle(w);
      w.player.hp = 1e6;
      step(w, NONE);
    }
  };
  /** Makes the kills that bring the boss, with an immortal player. */
  const toBoss = (w: World) => {
    w.kills = w.pastKills + bossKills(w.stage!);
    run(w, 2, () => w.bossSpawned);
    return w.enemies.find((e) => e.id === w.bossId)!;
  };

  it("is one run from 1-1 to the last level, with the same build", () => {
    let w = startStage(5, EVENTS, { stage: 1, level: 1 });
    settle(w);
    w.items.push("milo_ice");
    w.levelStats.str = 4;
    let bag = 0;
    let cap = 0;
    for (const [i, ref] of CAMPAIGN.entries()) {
      expect(w.stage).toEqual(ref);
      expect(bagSize(w)).toBeGreaterThanOrEqual(bag);
      expect(weaponCap(w)).toBeGreaterThanOrEqual(cap);
      [bag, cap] = [bagSize(w), weaponCap(w)];
      const boss = toBoss(w);
      expect(boss.def.id).toBe(levelDef(ref).boss);
      expect(boss.maxHp / bossHp(ref)).toBeCloseTo(levelScale(w));
      settle(w);
      boss.ai!.gate = 9; // its scenes are tested in bosses.test.ts
      hitEnemy(w, boss, 1e9, { raw: true });
      if (i === CAMPAIGN.length - 1) {
        expect(w.phase).toBe("victory");
        break;
      }
      // nothing happens until the player walks into the portal
      const gate = w.portal!;
      expect(w.phase).toBe("playing");
      run(w, PORTAL_OPENS + 1);
      expect(w.phase).not.toBe("cleared");
      settle(w);
      placePlayer(w, gate.x, gate.z);
      run(w, 1, () => w.phase === "cleared");
      expect(w.phase).toBe("cleared");
      const before = w;
      w.player.hp = 1;
      w = unpack(JSON.parse(JSON.stringify(packUp(before, 9 + i))), EVENTS); // as a save does
      expect(w.weapons.map((x) => [x.id, x.level])).toEqual(before.weapons.map((x) => [x.id, x.level]));
      expect(w.items).toEqual(before.items);
      expect(w.levelStats).toEqual(before.levelStats);
      expect(w.kills).toBe(before.kills);
      expect(w.player.level).toBe(before.player.level);
      expect(w.player.hp).toBeGreaterThan(30);
      expect(w.pastTime).toBeCloseTo(before.pastTime + before.time);
      settle(w);
      expect(w.phase).toBe("playing");
    }
    expect([bag, cap]).toEqual([14, 16]);
  }, 30000);

  it("the clock brings the boss at the latest, and nobody is pulled into the portal", () => {
    const w = startStage(8, EVENTS, { stage: 2, level: 1 });
    run(w, 3);
    expect(w.bossSpawned).toBe(false);
    w.time = LEVEL_MAX_SECONDS;
    run(w, 1, () => w.bossSpawned);
    expect(w.bossSpawned).toBe(true);
    run(w, 3);
    expect(w.phase).not.toBe("cleared");
    settle(w);
    const boss = w.enemies.find((e) => e.id === w.bossId)!;
    boss.ai!.gate = 9;
    w.scene = null; // it may have started one on its own
    w.phase = "playing";
    hitEnemy(w, boss, 1e9, { raw: true });
    // a moment to pick things up, then the fever, which only the portal ends
    expect(w.feverAt! - w.time).toBeCloseTo(FEVER.rest);
    placePlayer(w, w.portal!.x + 4, w.portal!.z);
    w.time = w.feverAt! + 60;
    run(w, 5);
    expect(w.fever).toBe(true);
    expect(w.phase).toBe("playing");
    settle(w);
    placePlayer(w, w.portal!.x, w.portal!.z);
    run(w, 1, () => w.phase === "cleared");
    expect(w.phase).toBe("cleared");
  });

  it("starts with little and opens up", () => {
    const at = CAMPAIGN.map((stage) => ({ stage, training: null }));
    const gold = at.map((w) => rarityShares(w).gold);
    const slots = at.map(weaponSlots);
    for (let i = 1; i < at.length; i++) {
      expect(gold[i]!).toBeGreaterThanOrEqual(gold[i - 1]!);
      expect(slots[i]!).toBeGreaterThanOrEqual(slots[i - 1]!);
    }
    expect(gold[0]).toBe(0);
    expect(slots.at(-1)).toBe(MAX_WEAPONS);
    const w = startStage(3, EVENTS, { stage: 1, level: 1 });
    expect(Array.from({ length: 10 }, () => earnsItem(w)).filter(Boolean).length).toBeLessThan(6);
  });

  it("enemy HP follows the player's level, partly and within limits", () => {
    const w = startStage(3, EVENTS, { stage: 1, level: 2 });
    const hpAt = (level: number) => {
      w.player.level = level;
      const e = spawnEnemy(w, "basic", 0, 0);
      return [e.maxHp, e.damage] as const;
    };
    const [low, mid, high] = [hpAt(18), hpAt(30), hpAt(500)];
    expect(mid[0]).toBeGreaterThan(low[0] * 1.2);
    expect(mid[0]).toBeLessThan(low[0] * 1.6);
    expect(high[0] / low[0]).toBeLessThan(2.4);
    expect(high[1]).toBe(low[1]);
  });

  it("only the last boss of a big stage leaves a red power, and nobody leaves without it", () => {
    for (const level of [2, 3] as const) {
      const w = startStage(5, EVENTS, { stage: 1, level });
      const boss = toBoss(w);
      settle(w);
      boss.ai!.gate = 9;
      hitEnemy(w, boss, 1e9, { raw: true });
      expect(w.pickups.some((k) => k.kind === "red")).toBe(level === 3);
      if (level === 2) continue;
      run(w, PORTAL_OPENS + 1);
      settle(w);
      placePlayer(w, w.portal!.x, w.portal!.z);
      run(w, 2, () => w.pending?.kind === "red");
      expect(w.pending?.kind).toBe("red");
      resolveChoice(w, 0);
      expect(w.red).not.toBeNull();
      run(w, 1, () => w.phase === "cleared");
      expect(w.phase).toBe("cleared");
    }
  });

  it("a boss left alive past the limit brings a fever, which pays no XP and rests when it falls", () => {
    const w = startStage(8, EVENTS, { stage: 1, level: 2 });
    const boss = toBoss(w);
    run(w, 20);
    expect(w.fever).toBe(false);
    const calm = w.enemies.find((e) => !e.boss && !e.elite)!;
    const [hp, damage] = [calm.maxHp, calm.damage];
    w.weapons = []; // nobody dies while we count
    boss.ai!.gate = 9;
    run(w, 20, () => !w.scene && !boss.ai!.due); // a drill that has just begun plays to its end first
    w.time = LEVEL_MAX_SECONDS;
    run(w, 1, () => w.fever);
    expect(w.fever).toBe(true);
    expect(calm.maxHp).toBeCloseTo(hp * FEVER.hp);
    expect(calm.damage).toBeCloseTo(damage * FEVER.damage);
    const before = new Set(w.enemies.map((e) => e.id));
    run(w, 10);
    const sent = w.enemies.filter((e) => !before.has(e.id) && e.fever);
    expect(sent.length).toBeGreaterThan(20);
    const [gems, unpaid] = [w.gems.length, w.unpaidKills];
    hitEnemy(w, sent[0]!, 1e9, { raw: true });
    expect(w.gems.length).toBe(gems);
    expect(w.unpaidKills).toBe(unpaid + 1);
    // the longer it goes on, the worse
    w.time = w.feverAt! + FEVER.every * 3 + 1;
    const seen = new Set(w.enemies.map((e) => e.id));
    run(w, 3);
    const late = w.enemies.find((e) => !seen.has(e.id) && e.fever)!;
    expect(late.fever).toBeCloseTo(FEVER.damage * (1 + 3 * FEVER.more));
    hitEnemy(w, boss, 1e9, { raw: true });
    expect(w.fever).toBe(false);
    expect(w.portal).not.toBeNull();
    // the second one makes no mob harder twice
    const old = w.enemies.find((e) => e.fever)!;
    const { maxHp } = old;
    w.time = w.feverAt!;
    run(w, 1, () => w.fever);
    expect(w.fever).toBe(true);
    expect(old.maxHp).toBe(maxHp);
    expect(old.fever).toBeCloseTo(FEVER.damage);
  });

  it("the fever comes at the limit too when the boss is long down", () => {
    const w = startStage(8, EVENTS, { stage: 1, level: 1 });
    const boss = toBoss(w);
    settle(w);
    boss.ai!.gate = 9;
    hitEnemy(w, boss, 1e9, { raw: true });
    expect(w.feverAt).toBe(LEVEL_MAX_SECONDS);
    run(w, 1);
    expect(w.fever).toBe(false);
    w.time = LEVEL_MAX_SECONDS;
    w.weapons = [];
    const before = new Set(w.enemies.map((e) => e.id));
    run(w, 5);
    expect(w.fever).toBe(true);
    const sent = w.enemies.filter((e) => !before.has(e.id));
    expect(sent.length).toBeGreaterThan(5);
    expect(sent.every((e) => e.xp === 0)).toBe(true);
  });

  it("a player with few kills meets the boss first, then the fever", () => {
    const w = startStage(8, EVENTS, { stage: 1, level: 2 });
    w.time = LEVEL_MAX_SECONDS;
    run(w, 1, () => w.bossSpawned);
    expect(w.fever).toBe(false);
    expect(w.feverAt! - w.time).toBeGreaterThan(FEVER.grace - 1);
  });

  it("the portal always opens where the player can walk to", () => {
    for (const ref of CAMPAIGN.slice(0, -1)) for (const seed of SEEDS.slice(0, 4)) {
      const w = startStage(seed, EVENTS, ref);
      const boss = toBoss(w);
      settle(w);
      const seen = reach(w);
      boss.ai!.gate = 9; // its scenes are tested in bosses.test.ts
      hitEnemy(w, boss, 1e9, { raw: true });
      const t = w.terrain;
      expect(seen.has((Math.floor(w.portal!.z) + t.half) * t.size + Math.floor(w.portal!.x) + t.half), `${ref.stage}-${ref.level} seed ${seed}`).toBe(true);
    }
  }, 30000);

  it("only sends this level's mobs", () => {
    for (const ref of REFS) {
      const w = startStage(77, EVENTS, ref);
      const l = levelDef(ref);
      const allowed = new Set([...l.mobs.map((m) => m.id), l.swarm, ...l.elites, "seen", "rocketcat", "helicat"]);
      w.mapEvents.forEach((e) => (e.used = true));
      for (let i = 0; i < 60 * 75; i++) {
        settle(w);
        w.player.hp = 1e6;
        step(w, NONE);
      }
      expect(w.enemies.length + w.kills).toBeGreaterThan(20);
      for (const e of w.enemies) expect(allowed.has(e.def.id), `${e.def.id} in ${ref.stage}-${ref.level}`).toBe(true);
    }
  }, 30000);

  it("a test start at a later level gets a build to match", () => {
    const w = startStage(3, EVENTS, { stage: 2, level: 3 });
    expect(w.pending).toBeNull();
    expect(w.player.level).toBeGreaterThan(40);
    expect(w.items).toHaveLength(bagSize(w));
    expect(w.weapons.reduce((n, x) => n + x.level, 0)).toBeGreaterThan(10);
  });
});
