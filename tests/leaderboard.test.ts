import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "../api/scores";
import { CAMPAIGN, LEVEL_MAX_SECONDS } from "../src/game/content/stages";
import { fetchBoard, submitRun } from "../src/game/leaderboard";
import { COURSES, checkRecord, clearTime, courseTimes, depthOf, readDepth, scoreOf, type RunRecord } from "../src/game/score";
import { packUp, recordOf, startStage, unpack } from "../src/game/simulation/campaign";
import { killEnemy } from "../src/game/simulation/combat";
import { spawnEnemy } from "../src/game/simulation/entities";

const PLAYER = "0b1f8f0e-3c56-4c1b-9d8e-2f1f1b0f8a11";
const run: RunRecord = { level: "1-3", won: false, kills: 900, feverKills: 100, time: 500, style: 4, bossTimes: [40, 140], levelTimes: [150, 300] };
const clear: RunRecord = { level: "4-3", won: true, kills: 9000, feverKills: 0, time: 1800, style: 6, bossTimes: CAMPAIGN.map(() => 60), levelTimes: CAMPAIGN.map(() => 180) };

describe("score of a run", () => {
  it("adds kills, levels, boss speed and combo", () => {
    // fever kills give nothing, and neither does a boss that took over two minutes
    expect(scoreOf(run)).toEqual({ kills: 4000, levels: 3000, boss: 2000, style: 5000, total: 14000 });
  });

  it("a full clear is further than dying in the last level", () => {
    expect(depthOf(clear)).toBeGreaterThan(depthOf({ ...clear, won: false }));
    expect(readDepth(depthOf(clear))).toEqual({ level: "4-3", won: true });
    expect(readDepth(depthOf(run))).toEqual({ level: "1-3", won: false });
  });

  it("turns away runs that cannot be true", () => {
    expect(checkRecord(run)).toEqual(run);
    expect(checkRecord(clear)).toEqual(clear);
    const bad: unknown[] = [null, "x", { ...run, level: "3-1" }, { ...run, level: "9-9" }, { ...run, kills: 1e6 }, { ...run, kills: -1 }, { ...run, kills: 1.5 }, { ...run, feverKills: 901 }, { ...run, style: 7 }, { ...run, time: NaN }, { ...run, bossTimes: [] }, { ...run, bossTimes: [1, 2, 3, 4] }, { ...run, bossTimes: ["1", 2] }, { ...run, won: true }, { ...run, levelTimes: [150] }, { ...run, levelTimes: [150, 100] }, { ...run, levelTimes: [150, 400] }, { ...run, levelTimes: [150, "300"] }, { ...clear, time: 60, kills: 10 }];
    for (const b of bad) expect(checkRecord(b), JSON.stringify(b)).toBeNull();
  });
});

describe("fastest clears", () => {
  it("every level and every whole stage has a board", () => {
    expect(COURSES).toEqual(expect.arrayContaining(["1-1", "1", "4-3", "4"]));
    expect(courseTimes(run)).toEqual({ "1-1": 150, "1-2": 300 });
    expect(courseTimes(clear)).toMatchObject({ "2-2": 180, "1": 540, "4": 540 });
  });

  it("a full clear is its levels added up", () => {
    expect(clearTime(run)).toBeNull();
    expect(clearTime(clear)).toBe(180 * CAMPAIGN.length);
    // a run begun before levels were timed counts whole, and gives no time for its stage
    const old = { ...clear, levelTimes: [null, ...clear.levelTimes.slice(1)] };
    expect(clearTime(old)).toBe(clear.time);
    expect(courseTimes(old)["1"]).toBeUndefined();
    const { levelTimes: _, ...older } = clear;
    expect(checkRecord(older)?.levelTimes).toEqual(CAMPAIGN.map(() => null));
  });
});

describe("a run in the game", () => {
  it("times its bosses and keeps the times through the portal", () => {
    const w = startStage(5, [], CAMPAIGN[0]!);
    w.time = 200;
    w.bossAt = 150;
    killEnemy(w, spawnEnemy(w, "b_cucumber", 0, 0));
    expect(w.bossTimes).toEqual([50]);
    w.phase = "cleared";
    expect(recordOf(w)).toMatchObject({ level: "1-2", won: false, time: 200, bossTimes: [50], levelTimes: [200] });
    expect(checkRecord(recordOf(w))).not.toBeNull();
    const c = packUp(w, 6);
    expect(unpack(c, [])).toMatchObject({ bossTimes: [50], levelTimes: [200] });
    // a save from before: no speed points, but the run still counts
    delete c.bossTimes;
    delete c.levelTimes;
    expect(unpack(c, []).bossTimes).toEqual([LEVEL_MAX_SECONDS]);
    expect(unpack(c, []).levelTimes).toEqual([null]);
  });

  it("selling out in the last level is no clear", () => {
    const w = startStage(5, [], CAMPAIGN.at(-1)!);
    w.phase = "victory";
    expect(recordOf(w)?.won).toBe(true);
    w.soldOut = { promo: false };
    expect(recordOf(w)?.won).toBe(false);
  });
});

describe("the server", () => {
  const db = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ kills: 1, level: 1, time: null, score: 1 }));
  const post = (body: unknown) => POST(new Request("http://x/api/scores", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));
  const sent = () => JSON.parse(String(db.mock.calls[0]![1].body)) as Record<string, unknown>;

  beforeEach(() => {
    db.mockClear();
    vi.stubGlobal("fetch", db);
    vi.stubEnv("SUPABASE_URL", "https://abc.supabase.co/rest/v1/");
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_test");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("works out the score itself", async () => {
    const res = await post({ player: PLAYER, name: " 咪咪\u0000 ", run: { ...run, total: 999999 } });
    expect(res.status).toBe(200);
    expect(db.mock.calls[0]![0]).toBe("https://abc.supabase.co/rest/v1/rpc/leaderboard_submit");
    expect(sent()).toEqual({ p_player: PLAYER, p_name: "咪咪", p_kills: 900, p_depth: 130, p_score: 14000, p_clear_ms: null, p_clear_levels: 0, p_times: { "1-1": 150000, "1-2": 300000 } });
  });

  it("refuses broken requests without asking the database", async () => {
    for (const b of ["{", {}, { player: "x", name: "a", run }, { player: PLAYER, name: " ", run }, { player: PLAYER, name: "a".repeat(17), run }, { player: PLAYER, name: "a", run: { ...run, kills: -5 } }]) expect((await post(b)).status).toBe(400);
    expect((await GET(new Request("http://x/api/scores?board=drop"))).status).toBe(400);
    expect(db).not.toHaveBeenCalled();
  });

  it("says so when it is not set up or the database is paused", async () => {
    db.mockRejectedValueOnce(new Error("paused"));
    expect((await GET(new Request("http://x/api/scores?board=kills"))).status).toBe(502);
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    expect((await GET(new Request("http://x/api/scores?board=kills"))).status).toBe(503);
  });
});

describe("the game without a leaderboard", () => {
  const store = new Map<string, string>();
  const waiting = () => (JSON.parse(store.get("inhuman.unsent.v1") ?? "[]") as unknown[]).length;
  beforeEach(() => {
    store.clear();
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("keeps runs until they can be sent, then sends each once", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<!doctype html>", { headers: { "content-type": "text/html" } })));
    expect(await submitRun(run)).toBeNull();
    expect(await fetchBoard("kills")).toBeNull();
    expect(waiting()).toBe(1);

    const ranks = { kills: 2, level: 1, time: null, score: 1 };
    const up = vi.fn(async () => Response.json(ranks));
    vi.stubGlobal("fetch", up);
    expect(await submitRun(clear)).toEqual(ranks);
    expect(up).toHaveBeenCalledTimes(2);
    expect(waiting()).toBe(0);
  });

  it("drops a run the server refuses", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: "bad run" }, { status: 400 })));
    expect(await submitRun(run)).toBeNull();
    expect(waiting()).toBe(0);
  });
});
