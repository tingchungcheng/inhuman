import { useEffect, useState } from "react";
import { fetchBoard, type BoardPage, type BoardRow } from "../game/leaderboard";
import { CAMPAIGN, STAGE_BY_ID, levelTag, type StageId } from "../game/content/stages";
import { readDepth, type Board, type Course } from "../game/score";
import { tr } from "../i18n/lang";
import { Btn, Seg } from "./Button";
import { Ico } from "./Ico";

export const BOARD_NAMES = (): { v: Board; label: string }[] => [
  { v: "kills", label: tr("击杀", "Kills") },
  { v: "level", label: tr("关卡", "Level") },
  { v: "time", label: tr("最快通关", "Fastest clear") },
  { v: "score", label: tr("评分", "Score") },
];

export function boardValue(board: Board, v: number): string {
  if (board === "level") {
    const { level, won } = readDepth(v);
    return won ? tr("通关", "All clear") : level;
  }
  if (board !== "time") return v.toLocaleString("en");
  const s = Math.floor(v / 1000);
  const two = (n: number) => String(n).padStart(2, "0");
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}

function Row({ row, board, apart }: { row: BoardRow; board: Board; apart?: boolean }) {
  return (
    <div className={`rk info ${row.rank <= 3 ? `p${row.rank}` : ""} ${row.me ? "me" : ""} ${apart ? "apart" : ""}`}>
      <i>{row.rank}</i>
      <span>{row.name}</span>
      <b>{boardValue(board, row.value)}</b>
    </div>
  );
}

const STAGES_PLAYED: StageId[] = [...new Set(CAMPAIGN.map((r) => r.stage))];
const stageLabel = (id: StageId) => tr(STAGE_BY_ID[id].name.zh, STAGE_BY_ID[id].name.en);

/** Which race against the clock: a level or all of a big stage, or the whole game. */
function CoursePick({ value, onChange }: { value: Course; onChange: (c: Course) => void }) {
  const stage = STAGES_PLAYED.find((s) => value.startsWith(String(s)));
  return (
    <>
      <Seg
        value={stage ?? 0}
        label={tr("大关", "Stage")}
        options={[...STAGES_PLAYED.map((s) => ({ v: s as number, label: stageLabel(s) })), { v: 0, label: tr("全部通关", "Whole game") }]}
        onChange={(s) => onChange(s === 0 ? "time" : `${s}-1`)}
      />
      {stage && (
        <Seg
          value={value}
          label={tr("关卡", "Level")}
          options={[...CAMPAIGN.filter((r) => r.stage === stage).map((r) => ({ v: levelTag(r), label: levelTag(r) })), { v: String(stage), label: tr("整个大关", "Whole stage") }]}
          onChange={onChange}
        />
      )}
    </>
  );
}

export function Leaderboard() {
  const [board, setBoard] = useState<Board>("kills");
  const [course, setCourse] = useState<Course>(levelTag(CAMPAIGN[0]!));
  const shown = board === "time" ? course : board;
  /** undefined = on its way, null = cannot be reached. */
  const [page, setPage] = useState<BoardPage | null | undefined>(undefined);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let live = true;
    setPage(undefined);
    void fetchBoard(shown).then((p) => live && setPage(p));
    return () => {
      live = false;
    };
  }, [shown, tries]);

  return (
    <div className="ranks">
      <Seg value={board} label={tr("排行榜", "Leaderboard")} options={BOARD_NAMES()} onChange={setBoard} />
      {board === "time" && <CoursePick value={course} onChange={setCourse} />}
      {page === undefined ? (
        <div className="rk-note">{tr("读取中…", "Loading…")}</div>
      ) : page === null ? (
        <div className="rk-note">
          <Ico n="warn" s={40} />
          {tr("连不上排行榜", "Can't reach the leaderboard")}
          <Btn onClick={() => setTries((n) => n + 1)}>{tr("再试一次", "Try again")}</Btn>
        </div>
      ) : page.rows.length === 0 ? (
        <div className="rk-note">
          <Ico n="trophy" s={40} />
          {tr("还没有人上榜", "Nobody here yet. Be the first!")}
        </div>
      ) : (
        <div className="rk-list">
          {page.rows.map((r, i) => (
            <Row key={i} row={r} board={board} />
          ))}
          {page.me && !page.rows.some((r) => r.me) && <Row row={page.me} board={board} apart />}
        </div>
      )}
    </div>
  );
}
