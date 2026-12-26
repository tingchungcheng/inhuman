import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { STAGE_AT, STAGE_NAMES, type CatId, type GiftId } from "../game/meta";
import { tr } from "../i18n/lang";
import { CatFigure } from "./CatFigure";
import { iconUrl } from "../game/render/icons";
import type { Expr } from "./catFaces";
import { CAT_ROOM, GIFT_NAME, type Fx, type L } from "./catRoom";
import { Ico } from "./Ico";
import { CAT_BY_ID } from "./mainCats";
import { sfx } from "./sfx";

const DROP = "M12 2C16 9 20 13 20 18A8 8 0 0 1 4 18C4 13 8 9 12 2Z";
/** Little signs that jump off a cat. */
export function CatFx({ kind, loop }: { kind: Fx; loop?: boolean }) {
  const n = kind === "dots" || kind === "bang" ? 1 : kind === "zzz" ? 3 : 6;
  return (
    <span className={`cz-fx ${kind} ${loop ? "loop" : ""}`} aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} style={{ "--i": i } as CSSProperties}>
          {kind === "heart" || kind === "note" || kind === "star" || kind === "paw" ? <Ico n={kind} s={48} /> : null}
          {(kind === "tear" || kind === "sweat") && <svg viewBox="0 0 24 28"><path d={DROP} fill="#8fe6ff" stroke="#14123a" strokeWidth="2.5" /></svg>}
          {kind === "crumb" && <svg viewBox="0 0 24 24"><path d="M5 5h13v11H9z" fill="#ffd9a0" stroke="#14123a" strokeWidth="3" /></svg>}
          {kind === "dots" && <b>…</b>}
          {kind === "bang" && <b>!?</b>}
          {kind === "zzz" && <b>z</b>}
        </i>
      ))}
    </span>
  );
}

/** How each cat takes a present: noticing it, finding out what it is, and having it (any present, or one it loves). */
const TELL: Record<CatId, { see: Expr; hum: L; stun: Expr; cry: L; glad: [Expr, Expr] }> = {
  happy: { see: "curious", hum: ["嗯？嗯嗯？", "Hm? Hmm?"], stun: "excited", cry: ["给我的?!", "FOR ME?!"], glad: ["happy", "excited"] },
  banana: { see: "curious", hum: ["那、那是……", "Is, is that..."], stun: "surprised", cry: ["诶?!", "Eh?!"], glad: ["embarrassed", "happy"] },
  handshake: { see: "curious", hum: ["有生意？", "Business?"], stun: "surprised", cry: ["哦?!", "Oh?!"], glad: ["happy", "excited"] },
  sigma: { see: "annoyed", hum: ["……", "..."], stun: "curious", cry: ["……哼。", "...Hmph."], glad: ["embarrassed", "affectionate"] },
};
export const gladOf = (cat: CatId, bond: number): Expr => TELL[cat].glad[bond > 1 ? 1 : 0];

type P = [number, number];
/** The page in percent, cut by slanted gutters like a manga page: wide, and upright on a phone. */
const PAGE: Record<"wide" | "tall", [P[], P[], P[], P[]]> = {
  wide: [
    [[1, 2], [41, 2], [35, 50], [1, 46]],
    [[42.4, 2], [99, 2], [99, 57.5], [36.4, 50.2]],
    [[1, 48.8], [64, 56.2], [58, 98], [1, 98]],
    [[65.4, 56.4], [99, 60.3], [99, 98], [59.4, 98]],
  ],
  tall: [
    [[2, 1], [98, 1], [98, 20], [2, 24]],
    [[2, 25.4], [98, 21.4], [98, 49], [2, 45]],
    [[2, 46.4], [98, 50.4], [98, 77], [2, 80]],
    [[2, 81.4], [98, 78.4], [98, 99], [2, 99]],
  ],
};
const upright = () => window.matchMedia("(orientation: portrait)");

/** One picture: what is in it fills the box around its slanted frame. */
function Panel({ at, n, children }: { at: P[]; n: number; children: ReactNode }) {
  const [xs, ys] = [at.map((p) => p[0]), at.map((p) => p[1])];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  const [w, h] = [Math.max(...xs) - x, Math.max(...ys) - y];
  return (
    <div className={`pn p${n}`} style={{ transformOrigin: `${x + w / 2}% ${y + h / 2}%` }}>
      <div className="cut" style={{ clipPath: `polygon(${at.map((p) => `${p[0]}% ${p[1]}%`).join(",")})` }}>
        <div className="in" style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}>{children}</div>
      </div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden><polygon points={at.join(" ")} vectorEffect="non-scaling-stroke" /></svg>
    </div>
  );
}

/** Speed lines drawn towards the middle, thick at the edge. Uneven, but the same every time. */
const RAYS = Array.from({ length: 84 }, (_, i) => {
  const r = (k: number) => ((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
  const a = ((i + r(1) * 0.8) / 84) * Math.PI * 2;
  const [near, half] = [62 + r(2) * 42, 0.006 + r(3) * 0.017];
  const at = (d: number, t: number) => `${(Math.cos(t) * d * 1.35).toFixed(1)} ${(Math.sin(t) * d).toFixed(1)}`;
  return `M${at(near, a)}L${at(320, a - half)}L${at(320, a + half)}Z`;
}).join("");
const Rays = () => <svg className="rays" viewBox="-160 -100 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden><path d={RAYS} /></svg>;

const STAR = "M0 -30Q4 -5 24 0Q4 5 0 30Q-4 5 -24 0Q-4 -5 0 -30Z";
const HEART = "M0 26C-40 -2 -28 -32 -9 -26Q-2 -23 0 -15Q2 -23 9 -26C28 -32 40 -2 0 26Z";
/** Sparkles or hearts scattered over a picture. */
function Bits({ d, at, kind }: { d: string; at: [x: number, y: number, size: number][]; kind: string }) {
  return <>{at.map(([x, y, s], i) => <svg key={i} className={`bit ${kind}`} viewBox="-34 -34 68 68" style={{ left: `${x}%`, top: `${y}%`, width: `${s}%`, animationDelay: `${i * 0.17}s` }} aria-hidden><path d={d} /></svg>)}</>;
}
function Bubble({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div className={`bub ${className}`}>
      <svg viewBox="0 0 40 40" aria-hidden><path d="M30 2Q22 24 2 36Q26 34 38 10" /></svg>
      <p>{children}</p>
    </div>
  );
}

const BEATS = [0, 1500, 3000, 5000];
const LEAVE_MS = 320;

/** A present, told as a manga page of four pictures. A tap shows the rest, the next one closes it. */
export function GiftComic(props: { cat: CatId; gift: GiftId; bond: number; aff: number; stage: number; up: boolean; onDone: () => void }) {
  const { cat, gift, stage, up } = props;
  const [at, setAt] = useState(1);
  const [leaving, setLeaving] = useState(false);
  const [tall, setTall] = useState(() => upright().matches);
  const born = useRef(performance.now());
  useEffect(() => {
    const q = upright();
    const on = () => setTall(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  useEffect(() => {
    if (at >= BEATS.length) return;
    const t = window.setTimeout(() => setAt(at + 1), BEATS[at]! - BEATS[at - 1]!);
    return () => window.clearTimeout(t);
  }, [at]);
  useEffect(() => {
    if (at === 1) sfx.open();
    if (at === 2) sfx.start();
    if (at === 3) sfx.right();
    if (at === 4) sfx.levelup();
  }, [at]);
  const done = useRef(props.onDone);
  done.current = props.onDone;
  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(() => done.current(), LEAVE_MS);
    return () => window.clearTimeout(t);
  }, [leaving]);
  const go = () => {
    if (performance.now() - born.current < 350) return;
    if (at < BEATS.length) setAt(BEATS.length);
    else setLeaving(true);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["Escape", "Enter", "Space"].includes(e.code) && !e.repeat) (e.preventDefault(), go());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const tell = TELL[cat];
  const page = PAGE[tall ? "tall" : "wide"];
  const [from, to] = [STAGE_AT[stage]!, STAGE_AT[stage + 1]];
  const full = to === undefined || up ? 1 : (props.aff - from) / (to - from);
  const before = to === undefined || up ? 0 : Math.max(0, (props.aff - props.bond - from) / (to - from));
  return (
    <div className={`cz-comic ${cat} ${leaving ? "leaving" : ""}`} style={{ "--cat": CAT_BY_ID[cat].color } as CSSProperties} role="dialog" aria-label={tr("送礼", "Gift")} onClick={go}>
      <div className={`cz-page ${tall ? "tall" : ""}`}>
        <Panel at={page[0]} n={1}>
          <i className="tone" />
          <CatFigure cat={cat} mood={tell.see} view="face" signs={tell.see === "curious"} />
          <span className="box"><Ico n="gift" s={60} /></span>
          <Bubble className="hum">{tr(...tell.hum)}</Bubble>
        </Panel>
        {at > 1 && (
          <Panel at={page[1]} n={2}>
            <Rays />
            <CatFigure cat={cat} mood={tell.stun} view="face" />
            <Bits d={STAR} kind="star" at={[[8, 16, 9], [3, 66, 5], [88, 48, 6]]} />
            <Ico n={gift} s={60} className="it" />
            <b className="huh">{tr(...tell.cry)}</b>
          </Panel>
        )}
        {at > 2 && (
          <Panel at={page[2]} n={3}>
            <i className="tone" />
            <CatFigure cat={cat} mood={gladOf(cat, props.bond)} view="bust" hold={<image href={iconUrl(gift)} x="-85" y="-130" width="170" height="170" transform="rotate(-8)" />} />
            <Bits d={HEART} kind="heart" at={[[1, 6, 6], [50, 12, 5], [58, 74, 6], [82, 68, 7]]} />
            <Bits d={STAR} kind="star" at={[[0, 76, 4], [74, 82, 4]]} />
            <Bubble className="talk">{tr(...CAT_ROOM[cat].gifts[gift])}</Bubble>
          </Panel>
        )}
        {at > 3 && (
          <Panel at={page[3]} n={4}>
            <i className="tone" />
            <Bits d={HEART} kind="heart" at={[[10, 60, 9], [84, 14, 8], [88, 62, 11]]} />
            <div className="gain">
              <span className="big"><svg viewBox="-36 -36 72 72" aria-hidden><path d={HEART} /></svg><b>+{props.bond}</b></span>
              <span className="how">
                <small>{tr("亲密度", "Bond")} Lv {stage}</small>
                <span className="bar"><i style={{ "--from": before, "--to": full } as CSSProperties} /></span>
                {up ? <em>{tr("升级！", "Level up!")} {tr(STAGE_NAMES[stage]!.zh, STAGE_NAMES[stage]!.en)}</em> : props.bond > 1 && gift !== "tuna" ? <em>{tr("最爱！", "Favourite!")} {tr(...GIFT_NAME[gift])}</em> : null}
                {up && <small>{tr("新故事和奖励已解锁", "New story and reward unlocked")}</small>}
              </span>
            </div>
          </Panel>
        )}
      </div>
    </div>
  );
}
