import { useEffect, useRef, useState, type CSSProperties } from "react";
import { STAGE_NAMES, type CatId, type GiftId } from "../game/meta";
import { tr } from "../i18n/lang";
import { CatFigure } from "./CatFigure";
import { CAT_ROOM, GIFT_NAME, type Face, type Fx } from "./catRoom";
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

/** The third picture: each cat has its own way of being happy. */
const GLAD: Record<CatId, Face> = {
  happy: { eyes: "joy", mouth: "own", blush: true },
  banana: { eyes: "joy", mouth: "open", blush: true },
  handshake: { eyes: "joy", mouth: "own", blush: true },
  sigma: { eyes: "shut", mouth: "smile", blush: true },
};
/** Sigma would never look surprised. */
const STUNNED: Record<CatId, Face> = {
  happy: { eyes: "wide", mouth: "o" },
  banana: { eyes: "wide", mouth: "o" },
  handshake: { eyes: "wide", mouth: "own" },
  sigma: { eyes: "open", mouth: "flat" },
};
const BEATS = [0, 900, 2000, 3300];

/** A present, told as a comic of four pictures. A tap shows the rest, the next one closes it. */
export function GiftComic(props: { cat: CatId; gift: GiftId; bond: number; stage: number; up: boolean; onDone: () => void }) {
  const { cat, gift } = props;
  const [at, setAt] = useState(1);
  const born = useRef(performance.now());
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
  const go = () => {
    if (performance.now() - born.current < 350) return;
    if (at < BEATS.length) setAt(BEATS.length);
    else props.onDone();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["Escape", "Enter", "Space"].includes(e.code) && !e.repeat) (e.preventDefault(), go());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const big = props.bond > 1;
  return (
    <div className={`cz-comic ${cat}`} style={{ "--cat": CAT_BY_ID[cat].color } as CSSProperties} role="dialog" aria-label={tr("送礼", "Gift")} onClick={go}>
      <div className="cz-strip">
        <div className="pn p1">
          <span className="box"><Ico n="gift" s={60} /></span>
          <CatFigure cat={cat} face={CAT_ROOM[cat].mood[0]} close />
          <span className="bub"><Ico n={gift} s={60} /></span>
        </div>
        {at > 1 && (
          <div className="pn p2">
            <CatFigure cat={cat} face={STUNNED[cat]} close />
            <span className="ray" />
            <Ico n={gift} s={60} className="it" />
            <b className="huh">{cat === "sigma" ? "..." : "!?"}</b>
          </div>
        )}
        {at > 2 && (
          <div className="pn p3">
            <CatFigure cat={cat} face={GLAD[cat]} close />
            <Ico n={gift} s={60} className="it" />
            <CatFx kind="heart" loop />
            <p>{tr(...CAT_ROOM[cat].gifts[gift])}</p>
          </div>
        )}
        {at > 3 && (
          <div className="pn p4">
            <span className="hs">{Array.from({ length: props.bond }, (_, i) => <Ico key={i} n="heart" s={60} style={{ animationDelay: `${0.15 + i * 0.15}s` }} />)}</span>
            <b>{tr("亲密度", "Bond")} +{props.bond}!</b>
            {props.up ? <em>Lv {props.stage} · {tr(STAGE_NAMES[props.stage]!.zh, STAGE_NAMES[props.stage]!.en)}</em> : big && gift !== "tuna" ? <em>{tr("最爱！", "Favourite!")} {tr(...GIFT_NAME[gift])}</em> : null}
          </div>
        )}
      </div>
    </div>
  );
}
