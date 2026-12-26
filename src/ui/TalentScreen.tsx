import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { TALENTS, TALENT_BY_ID, talentsOf, type TalentDef, type TalentId } from "../game/content/talents";
import { CAT_IDS, STAGE_NAMES, buyTalent, resetTalents, talentCoins, talentState, type CatId, type Meta } from "../game/meta";
import { iconUrl } from "../game/render/icons";
import { loadRun } from "../game/runSave";
import ball from "../assets/talents/ball.webp";
import fish from "../assets/talents/fish.webp";
import room from "../assets/talents/room.webp";
import nap from "../assets/talents/sleep.webp";
import { statEffectText } from "../i18n/content";
import { getLang, tr } from "../i18n/lang";
import { Btn, ConfirmBtn } from "./Button";
import { Ico, Rich } from "./Ico";
import { CAT_BY_ID } from "./mainCats";
import { sfx } from "./sfx";
import { Wallet } from "./Wallet";

const say = (x: { zh: string; en: string }) => tr(x.zh, x.en);
/** Slowly growing side effects such as "-9%" are worded for the total, not per rank. */
export function talentText(t: TalentDef, ranks: number): string {
  return t.stat ? statEffectText(t.stat.stat, t.stat.v * ranks) : say(t.text!(ranks));
}

/**
 * The room is one picture of 1672 x 941 (made from the person's design of 2026-12-26); every place below is a
 * spot in it. talents.css draws one of its pixels as --u, so buttons, lights and cats stay on the furniture.
 */
const TRUNK: Record<CatId, number> = { happy: 226, banana: 630, handshake: 1049, sigma: 1455 };
/** Left and right shelf of each tree. */
const SHELF: Record<CatId, [number, number]> = { happy: [108, 342], banana: [509, 751], handshake: [925, 1166], sigma: [1333, 1573] };
const ROW_Y = [644, 510, 386, 254];
/** The lights run along the middle of the shelves. */
const LINE_Y = [600, 550, 425, 300];
/** The cat's feet: on the floor, on the first and second shelf, up by the roof, and on top of the last talent. */
const PERCH: Record<CatId, [number, number][]> = {
  happy: [[132, 692], [226, 534], [226, 412], [326, 212], [226, 204]],
  banana: [[540, 716], [630, 536], [630, 414], [734, 238], [630, 192]],
  handshake: [[940, 716], [1049, 536], [1049, 408], [946, 238], [1046, 192]],
  sigma: [[1322, 716], [1455, 534], [1455, 412], [1352, 264], [1474, 188]],
};
const spot = (t: TalentDef): [number, number] => [t.side === "middle" ? (t.id === "refresh" ? 1474 : TRUNK[t.cat]) : SHELF[t.cat][t.side === "left" ? 0 : 1], ROW_Y[t.row]!];
const at = (x: number, y: number) => ({ "--x": x, "--y": y }) as CSSProperties;
/** The way from the trunk (or the talent below) to a talent. */
function lightPath(t: TalentDef): string {
  const [x] = spot(t);
  const [c, y] = [TRUNK[t.cat], LINE_Y[t.row]!];
  if (t.side === "middle") return t.row === 0 ? "" : `M${c} ${LINE_Y[2]! + 14}V${y}`;
  const d = Math.sign(x - c);
  return `M${c} ${LINE_Y[0]}V${y + 14}Q${c} ${y} ${c + d * 14} ${y}H${x - d * 40}`;
}
/** Learning a mechanic plays a cut-in first; the tree changes behind it. */
const CUT_MS = 1150;

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const climbed = (m: Meta, c: CatId): number => Math.max(0, ...talentsOf(c).filter((t) => m.talents[t.id]).map((t) => t.row + 1));

/** Coins hop from one thing on the screen to another. */
function flyCoins(from: Element | null, to: Element | null, n: number): void {
  if (!from || !to || calm()) return;
  const [a, b] = [from.getBoundingClientRect(), to.getBoundingClientRect()];
  const [ax, ay, bx, by] = [a.left + a.width / 2, a.top + a.height / 2, b.left + b.width / 2, b.top + b.height / 2];
  for (let i = 0; i < n; i++) {
    const el = document.createElement("img");
    el.src = iconUrl("coin") ?? "";
    el.className = "tt-coin";
    document.body.append(el);
    const [mx, my] = [(ax + bx) / 2 + (i - n / 2) * 26, Math.min(ay, by) - 40 - (i % 3) * 30];
    const at = (x: number, y: number, s: number) => `translate(${x}px, ${y}px) scale(${s})`;
    el.animate([{ transform: at(ax, ay, 0.5) }, { transform: at(mx, my, 1.25), offset: 0.45 }, { transform: at(bx, by, 0.6) }], { duration: 430, delay: i * 45, easing: "ease-in", fill: "both" }).onfinish = () => el.remove();
  }
}

/** The talent tree as four cat trees: every talent learnt lets that cat climb higher. */
export function TalentScreen(props: { meta: Meta; onMeta: (m: Meta) => void; onBack: () => void; onStart: () => void }) {
  const m = props.meta;
  const en = getLang() === "en";
  const [sel, setSel] = useState<TalentId>(() => TALENTS.find((t) => ready(m, t.id))?.id ?? "belly");
  const [cut, setCut] = useState<{ n: number; id: TalentId } | null>(null);
  const [boom, setBoom] = useState<{ n: number; id: TalentId } | null>(null);
  const saved = useMemo(() => loadRun() !== null, []);
  const root = useRef<HTMLDivElement>(null);
  const wallet = useRef<HTMLSpanElement>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const later = (ms: number, f: () => void) => void timers.current.push(window.setTimeout(f, ms));

  const t = TALENT_BY_ID[sel];
  const cat = CAT_BY_ID[t.cat];
  const rank = m.talents[sel] ?? 0;
  const st = talentState(m, sel);
  const node = (id: TalentId) => root.current?.querySelector(`[data-t="${id}"]`) ?? null;

  const buy = () => {
    const after = buyTalent(m, sel);
    if (!after) return sfx.wrong();
    const big = t.kind !== "number";
    flyCoins(wallet.current, node(sel), Math.min(9, 4 + Math.floor((m.coins - after.coins) / 80)));
    sfx.coins();
    props.onMeta(after); // saved at once; only the pictures take their time
    const n = Date.now();
    if (big) setCut({ n, id: sel });
    later(big && !calm() ? CUT_MS - 250 : 400, () => {
      setBoom({ n, id: sel });
      sfx.levelup();
      if (!calm()) {
        node(sel)?.animate([{ scale: 1.7, rotate: "-9deg" }, { scale: 0.86, rotate: "4deg", offset: 0.35 }, { scale: 1.1, rotate: "-2deg", offset: 0.65 }, { scale: 1, rotate: "0deg" }], { duration: 460, easing: "ease-out" });
        node(sel)?.closest(".tt-tree")?.animate([0, -5, 5, -3, 2, 0].map((x) => ({ translate: `${x}px ${Math.abs(x) / 2}px` })), { duration: 340 });
      }
    });
    later(big ? CUT_MS : 0, () => setCut((c) => (c?.n === n ? null : c)));
  };

  const reset = () => {
    CAT_IDS.forEach((c) => climbed(m, c) && flyCoins(root.current?.querySelector(`.tt-tree.${c} .tt-cat`) ?? null, wallet.current, 5));
    sfx.coins();
    setBoom(null);
    props.onMeta(resetTalents(m));
  };

  const pick = (id: TalentId) => {
    if (id !== sel) sfx.click();
    setSel(id);
  };
  /** Arrow keys: the nearest talent that way. */
  const move = (dx: number, dy: number) => {
    const cell = (x: TalentDef) => ({ x: CAT_IDS.indexOf(x.cat) * 3 + { left: 0, middle: 1, right: 2 }[x.side], y: x.row });
    const here = cell(t);
    const far = (x: TalentDef) => {
      const p = cell(x);
      const [ax, ay] = [p.x - here.x, p.y - here.y];
      const along = ax * dx + ay * dy;
      return along <= 0 ? Infinity : along + Math.abs(dx ? ay : ax) * 1.6;
    };
    const best = TALENTS.reduce((a, x) => (far(x) < far(a) ? x : a), t);
    if (far(best) < Infinity) pick(best.id);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const way = ({ ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1] } as Record<string, [number, number]>)[e.code];
      const focus = document.activeElement;
      if (e.code === "Escape") props.onBack();
      else if (way) move(...way);
      else if ((e.code === "Enter" || e.code === "Space") && !e.repeat && (!focus || focus === document.body || focus.hasAttribute("data-t"))) buy();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="tt" ref={root} style={{ "--cat": cat.color, "--look": TRUNK[t.cat] } as CSSProperties}>
      <header className="bond-top tt-top">
        <Btn sound="back" onClick={props.onBack}>‹ <span>{tr("返回", "Back")}</span></Btn>
        <h2><Ico n="cat_tree" s={30} /> {tr("天赋树", "Skill Tree")}</h2>
        <span ref={wallet}><Wallet meta={m} onMeta={props.onMeta} /></span>
        <ConfirmBtn sound="none" disabled={talentCoins(m) === 0} title={tr("重置天赋，金币全退", "Reset and get all your coins back")} ask={<><Ico n="coin" /> +{talentCoins(m)}?</>} onClick={reset}><Ico n="restart" /> <span>{tr("重置", "Reset")}</span></ConfirmBtn>
        <Btn sound="start" onClick={props.onStart}><Ico n="play" /> <span>{saved ? tr("继续游戏", "Continue") : tr("开始游戏", "Play")}</span></Btn>
      </header>

      <nav className="tt-tabs">
        {CAT_IDS.map((c) => (
          <Btn key={c} on={c === t.cat} sound="open" onClick={() => setSel(talentsOf(c).find((x) => ready(m, x.id))?.id ?? talentsOf(c)[0]!.id)} aria-label={CAT_BY_ID[c].name}>
            <img src={CAT_BY_ID[c].portrait} alt="" />
          </Btn>
        ))}
      </nav>

      <div className="tt-stage">
        <Room />
        {CAT_IDS.map((c) => {
          const up = climbed(m, c);
          const k = CAT_BY_ID[c];
          const list = talentsOf(c);
          return (
            <section key={c} className={`tt-tree ${c} ${c === t.cat ? "here" : ""} ${cut && TALENT_BY_ID[cut.id].cat === c ? "wait" : ""}`} style={{ "--cat": k.color } as CSSProperties} aria-label={k.name}>
              <svg className="tt-lights" viewBox="0 0 1672 941" aria-hidden>
                {list.filter((x) => x.row > 0).map((x) => {
                  const look = m.talents[x.id] ? "on" : ready(m, x.id) ? "next" : "";
                  return <g key={x.id} className={look}>{[0, 1, 2].map((i) => <path key={i} d={lightPath(x)} pathLength={1} />)}</g>;
                })}
              </svg>
              {list.map((x) => {
                const s = talentState(m, x.id);
                const own = m.talents[x.id] ?? 0;
                const look = s.kind === "max" ? "max" : s.kind !== "price" ? "shut" : s.enough ? "ready" : "poor";
                return (
                  <Btn
                    key={x.id}
                    data-t={x.id}
                    sound="none"
                    className={`tt-node ${x.kind} ${x.row === 0 ? "root" : ""} ${look} ${own ? "own" : ""} ${x.id === sel ? "sel" : ""}`}
                    style={at(...spot(x))}
                    aria-label={`${say(x.name)} ${own}/${x.costs.length}`}
                    aria-pressed={x.id === sel}
                    onClick={() => pick(x.id)}
                  >
                    {x.kind !== "number" && <i className="tt-ears" />}
                    {boom?.id === x.id && <i key={boom.n} className="tt-boom" />}
                    <Ico n={x.icon} s={60} />
                    {s.kind === "bond" && <Ico n="lock" className="tt-lock" />}
                    {x.costs.length > 1 && <span className="tt-pips">{x.costs.map((_, i) => <i key={i} className={i < own ? "on" : ""} />)}</span>}
                  </Btn>
                );
              })}
              <span className="tt-cat" style={at(...PERCH[c][up]!)}>
                <img key={up} src={k.src} alt="" />
                {up === 4 && <Joy />}
              </span>
            </section>
          );
        })}
      </div>

      <div className="tt-panel sheet" key={sel}>
        <div className="vn-name"><Ico n="paw" s={30} />{en ? cat.name : cat.zh}</div>
        <Ico n={t.icon} s={60} className="tt-pic" />
        <div className="tt-words">
          <b>{say(t.name)}{t.costs.length > 1 && <small>{rank}/{t.costs.length}</small>}</b>
          <p>
            {rank > 0 && <span className={rank < t.costs.length ? "was" : ""}>{talentText(t, rank)}</span>}
            {rank > 0 && rank < t.costs.length && <i>›</i>}
            {rank < t.costs.length && <span>{talentText(t, rank + 1)}</span>}
          </p>
          {st.kind === "needs" && <em><Ico n="lock" /> {tr("先学会", "Learn")} {st.ids.map((id) => tr(`「${TALENT_BY_ID[id].name.zh}」`, `“${TALENT_BY_ID[id].name.en}”`)).join(tr("或", " or "))}{tr("", " first")}</em>}
          {st.kind === "bond" && <em><Rich text={tr(`{paw} 先把${cat.zh}的亲密度养到「${STAGE_NAMES[st.stage]!.zh}」`, `{paw} Bond with ${cat.name} first: ${STAGE_NAMES[st.stage]!.en}`)} /></em>}
          {saved && <em>{tr("新学的天赋，下一局才有", "New skills kick in on your next run")}</em>}
        </div>
        {st.kind === "max" ? (
          <span className="tt-full"><Ico n="star" s={30} /> {tr("学满了", "Maxed out")}</span>
        ) : (
          <Btn variant="main" size="lg" sound="none" disabled={st.kind !== "price" || !st.enough} onClick={buy}>
            <Ico n="coin" s={30} /> {t.costs[rank]}
          </Btn>
        )}
      </div>

      {cut && !calm() && (
        <div key={cut.n} className="tt-cut" aria-hidden>
          <div className="tt-band">
            <img src={cat.portrait} alt="" />
            <b>{say(TALENT_BY_ID[cut.id].name)}</b>
          </div>
        </div>
      )}
    </div>
  );
}

const ready = (m: Meta, id: TalentId): boolean => {
  const s = talentState(m, id);
  return s.kind === "price" && s.enough;
};

/** The room behind the buttons, and the few things in it that move. */
function Room() {
  return (
    <div className="tt-room" aria-hidden>
      <img src={room} alt="" decoding="sync" draggable={false} />
      <img className="tt-toy" src={ball} alt="" style={{ ...at(474.5, 236), "--w": 35.5 } as CSSProperties} />
      <img className="tt-toy fish" src={fish} alt="" style={{ ...at(1174.5, 235), "--w": 58 } as CSSProperties} />
      <img className="tt-nap" src={nap} alt="" style={{ ...at(705, 628), "--w": 215 } as CSSProperties} />
      {[0, 1, 2].map((i) => <b key={i} className="tt-z" style={{ ...at(818, 622), animationDelay: `${i * -1.2}s` } as CSSProperties}>z</b>)}
      {[[430, 90], [1240, 130], [1580, 212], [560, 60], [1130, 60]].map(([x, y], i) => <u key={i} style={{ ...at(x!, y!), animationDelay: `${i * -0.9}s` }} />)}
    </div>
  );
}

/** Three yellow dashes next to a cat that made it to the top. */
const Joy = () => (
  <svg className="tt-joy" viewBox="0 0 46 52" aria-hidden>
    <path d="M6 20 12 2l6 3-5 17zM17 28 34 11l5 6-17 15zM21 38l22-4v9l-21 3z" fill="#ffdb14" stroke="#14123a" strokeWidth="2.5" strokeLinejoin="round" />
  </svg>
);
