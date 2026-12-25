/**
 * The online leaderboard, run by Vercel at /api/scores.
 *   GET  ?board=kills|level|time|score   the best players; also a level (2-1) or stage (2): its fastest clears
 *   POST { player, name, run }           a finished run; answers with the player's ranks
 * The x-player header says who is asking. Player ids work like passwords, so
 * they are never sent back out.
 * Needs SUPABASE_URL and SUPABASE_SECRET_KEY, and the tables of supabase/leaderboard.sql.
 */
import { CAMPAIGN } from "../src/game/content/stages.js";
import { BOARDS, COURSES, checkRecord, clearTime, courseTimes, depthOf, scoreOf } from "../src/game/score.js";

const TOP = 50;
const MAX_BODY = 4000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const answer = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Calls one of the database functions of supabase/leaderboard.sql. */
async function call(fn: string, args: Record<string, unknown>): Promise<Response> {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !key) {
    console.error("SUPABASE_URL or SUPABASE_SECRET_KEY is not set");
    return answer({ error: "not set up" }, 503);
  }
  try {
    const headers: Record<string, string> = { apikey: key, "Content-Type": "application/json" };
    if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`; // the older kind of key
    const res = await fetch(`${new URL(url).origin}/rest/v1/rpc/${fn}`, { method: "POST", headers, body: JSON.stringify(args), signal: AbortSignal.timeout(6000) });
    if (res.ok) return answer(await res.json());
    console.error(fn, res.status, await res.text());
  } catch (e) {
    console.error(fn, e);
  }
  return answer({ error: "database unavailable" }, 502);
}

export async function GET(req: Request): Promise<Response> {
  const board = new URL(req.url, "http://localhost").searchParams.get("board") ?? "";
  if (!(BOARDS as readonly string[]).includes(board) && !COURSES.includes(board)) return answer({ error: "unknown board" }, 400);
  const player = req.headers.get("x-player") ?? "";
  return call("leaderboard_top", { p_board: board, p_player: UUID.test(player) ? player : null, p_limit: TOP });
}

export async function POST(req: Request): Promise<Response> {
  let body: { player?: unknown; name?: unknown; run?: unknown } | null = null;
  try {
    const text = await req.text();
    if (text.length <= MAX_BODY) body = JSON.parse(text);
  } catch {
    /* not JSON: refused below */
  }
  const run = checkRecord(body?.run);
  const name = typeof body?.name === "string" ? body.name.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, "").trim() : "";
  if (!run || !name || name.length > 16 || typeof body?.player !== "string" || !UUID.test(body.player)) return answer({ error: "bad run" }, 400);
  const clear = clearTime(run);
  return call("leaderboard_submit", {
    p_player: body.player,
    p_name: name,
    p_kills: run.kills,
    p_depth: depthOf(run),
    p_score: scoreOf(run).total,
    p_clear_ms: clear === null ? null : Math.round(clear * 1000),
    p_clear_levels: run.won ? CAMPAIGN.length : 0,
    p_times: Object.fromEntries(Object.entries(courseTimes(run)).map(([course, t]) => [course, Math.round(t * 1000)])),
  });
}
