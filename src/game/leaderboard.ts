/**
 * The game's side of the online leaderboard (api/scores.ts). Everything here
 * may fail without harm: runs that could not be sent wait in the browser and
 * go out with the next one, or when the leaderboard is opened.
 */
import { activeProfile, loadProfiles } from "./render/avatar";
import type { Board, Course, Ranks, RunRecord } from "./score";

const URL_PATH = "/api/scores";
const PLAYER_KEY = "inhuman.player.v1";
const WAITING_KEY = "inhuman.unsent.v1";
const MAX_WAITING = 30;

export interface BoardRow {
  rank: number;
  name: string;
  /** Kills, points, milliseconds, or a depth (see readDepth). */
  value: number;
  me: boolean;
}
export interface BoardPage {
  rows: BoardRow[];
  /** The player's own row, also when it is further down. */
  me: BoardRow | null;
}

/** Random id of this browser. Whoever knows it can write the player's row, so it is never shown. */
function playerId(): string {
  let id = localStorage.getItem(PLAYER_KEY);
  if (!id) {
    // randomUUID needs https; a phone testing over the local network has none
    const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    id = hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
    localStorage.setItem(PLAYER_KEY, id);
  }
  return id;
}

function waiting(): RunRecord[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(WAITING_KEY) ?? "[]");
    return Array.isArray(v) ? (v as RunRecord[]) : [];
  } catch {
    return [];
  }
}

const keep = (runs: RunRecord[]): void => localStorage.setItem(WAITING_KEY, JSON.stringify(runs.slice(-MAX_WAITING)));

/** Null when there is no server behind the page: it then answers with the page itself, or not at all. */
async function ask<T>(path: string, init: RequestInit): Promise<{ status: number; body: T } | null> {
  try {
    const res = await fetch(path, { ...init, signal: AbortSignal.timeout(8000) });
    if (!res.headers.get("content-type")?.includes("json")) return null;
    return { status: res.status, body: (await res.json()) as T };
  } catch {
    return null;
  }
}

async function sendWaiting(): Promise<Ranks | null> {
  let ranks: Ranks | null = null;
  try {
    for (let runs = waiting(); runs.length; runs = waiting()) {
      const name = activeProfile(loadProfiles())?.name.trim().slice(0, 16) || "???";
      const res = await ask<Ranks>(URL_PATH, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ player: playerId(), name, run: runs[0] }) });
      // 400: the server will never take this one
      if (!res || (res.status !== 200 && res.status !== 400)) return null;
      keep(waiting().slice(1));
      ranks = res.status === 200 ? res.body : null;
    }
  } catch {
    /* storage unavailable */
  }
  return ranks;
}

/** One at a time, so no run is sent twice at once. */
let sending: Promise<unknown> = Promise.resolve();
export function flushRuns(): Promise<Ranks | null> {
  const next = sending.then(sendWaiting);
  sending = next;
  return next;
}

/** Reports a run. Answers with the player's ranks, or null when the leaderboard cannot be reached. */
export function submitRun(run: RunRecord): Promise<Ranks | null> {
  try {
    keep([...waiting(), run]);
  } catch {
    return Promise.resolve(null);
  }
  return flushRuns();
}

export async function fetchBoard(board: Board | Course): Promise<BoardPage | null> {
  await flushRuns();
  let id = "";
  try {
    id = playerId();
  } catch {
    /* storage unavailable: the board still shows */
  }
  const res = await ask<BoardPage>(`${URL_PATH}?board=${board}`, { headers: { "x-player": id } });
  return res?.status === 200 && Array.isArray(res.body?.rows) ? res.body : null;
}
