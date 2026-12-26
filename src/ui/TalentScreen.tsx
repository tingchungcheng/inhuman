import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { TALENTS, TALENT_BY_ID, talentsOf, type TalentDef, type TalentId } from "../game/content/talents";
import { CAT_IDS, STAGE_NAMES, buyTalent, resetTalents, talentCoins, talentState, type CatId, type Meta } from "../game/meta";
import { iconUrl } from "../game/render/icons";
import { loadRun } from "../game/runSave";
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

/** Where things sit in a tree: x in % of its width, y in storeys from the floor. */
const SIDE_X = { left: 19, middle: 50, right: 81 };
/** The cat: beside the tree, on the trunk, on the last shelf, and on top once the capstone is learnt. */
const PERCH = [{ x: 17, y: 0 }, { x: 50, y: 1.13 }, { x: 50, y: 2.13 }, { x: 19, y: 3.2 }, { x: 50, y: 3.83 }];
/** How far the rope is wound up the trunk by then. */
const ROPE = [0, 1.13, 2.13, 3.2, 3.5];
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
    const spot = (x: TalentDef) => ({ x: CAT_IDS.indexOf(x.cat) * 3 + { left: 0, middle: 1, right: 2 }[x.side], y: x.row });
    const here = spot(t);
    const far = (x: TalentDef) => {
      const p = spot(x);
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
    <div className="tt" ref={root} style={{ "--cat": cat.color } as CSSProperties}>
      <Sky />
      <header className="bond-top tt-top">
        <Btn sound="back" onClick={props.onBack}>‹ <span>{tr("返回", "Back")}</span></Btn>
        <h2><Ico n="cat_tree" s={30} /> {tr("天赋树", "Talent Tree")}</h2>
        <span ref={wallet}><Wallet meta={m} /></span>
        <ConfirmBtn sound="none" disabled={talentCoins(m) === 0} title={tr("重置天赋，金币全退", "Reset, all coins back")} ask={<><Ico n="coin" /> +{talentCoins(m)}?</>} onClick={reset}><Ico n="restart" /> <span>{tr("重置", "Reset")}</span></ConfirmBtn>
        <Btn sound="start" onClick={props.onStart}><Ico n="play" /> <span>{saved ? tr("继续游戏", "Continue") : tr("开始游戏", "Play")}</span></Btn>
      </header>

      <nav className="tt-tabs">
        {CAT_IDS.map((c) => (
          <Btn key={c} on={c === t.cat} sound="open" onClick={() => setSel(talentsOf(c).find((x) => ready(m, x.id))?.id ?? talentsOf(c)[0]!.id)} aria-label={CAT_BY_ID[c].name}>
            <img src={CAT_BY_ID[c].portrait} alt="" />
          </Btn>
        ))}
      </nav>

      <div className="tt-trees">
        {CAT_IDS.map((c) => {
          const up = climbed(m, c);
          const k = CAT_BY_ID[c];
          const pos = PERCH[up]!;
          const list = talentsOf(c);
          return (
            <section key={c} className={`tt-tree ${c} ${c === t.cat ? "here" : ""} ${cut && TALENT_BY_ID[cut.id].cat === c ? "wait" : ""}`} style={{ "--cat": k.color } as CSSProperties} aria-label={k.name}>
              <i className="tt-base" />
              <i className="tt-trunk"><i style={{ height: `calc(var(--t) * ${ROPE[up]})` }} /></i>
              <i className={`tt-ledge ${up >= 3 ? "on" : ""}`} />
              {(["left", "right"] as const).map((side) => (
                <i key={side} className={`tt-link ${side} ${list.some((x) => x.side === side && x.row === 2 && m.talents[x.id]) ? "on" : ""}`} />
              ))}
              {list.filter((x) => x.side !== "middle").map((x) => (
                <i key={x.id} className={`tt-arm ${x.side} ${m.talents[x.id] ? "on" : ""}`} style={{ "--y": x.row } as CSSProperties} />
              ))}
              {list.map((x) => {
                const s = talentState(m, x.id);
                const own = m.talents[x.id] ?? 0;
                const look = s.kind === "max" ? "max" : s.kind !== "price" ? "shut" : s.enough ? "ready" : "poor";
                return (
                  <Btn
                    key={x.id}
                    data-t={x.id}
                    sound="none"
                    className={`tt-node ${x.kind} ${look} ${own ? "own" : ""} ${x.id === sel ? "sel" : ""}`}
                    style={{ "--x": `${SIDE_X[x.side]}%`, "--y": x.row } as CSSProperties}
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
              <span className="tt-cat" style={{ left: `${pos.x}%`, bottom: `calc(var(--t) * ${pos.y})` }}>
                <img key={up} src={k.src} alt="" />
              </span>
            </section>
          );
        })}
      </div>

      <div className="tt-panel sheet" key={sel}>
        <div className="vn-name">{en ? cat.name : cat.zh}</div>
        <Ico n={t.icon} s={60} className="tt-pic" />
        <div className="tt-words">
          <b>{say(t.name)}{t.costs.length > 1 && <small>{rank}/{t.costs.length}</small>}</b>
          <p>
            {rank > 0 && <span className={rank < t.costs.length ? "was" : ""}>{talentText(t, rank)}</span>}
            {rank > 0 && rank < t.costs.length && <i>›</i>}
            {rank < t.costs.length && <span>{talentText(t, rank + 1)}</span>}
          </p>
          {st.kind === "needs" && <em><Ico n="lock" /> {tr("先学会", "Learn")} {st.ids.map((id) => tr(`「${TALENT_BY_ID[id].name.zh}」`, TALENT_BY_ID[id].name.en)).join(tr("或", " or "))}{tr("", " first")}</em>}
          {st.kind === "bond" && <em><Rich text={tr(`{paw} 先把${cat.zh}的亲密度养到「${STAGE_NAMES[st.stage]!.zh}」`, `{paw} Bond with ${cat.name} first: ${STAGE_NAMES[st.stage]!.en}`)} /></em>}
          {saved && <em>{tr("新学的天赋，下一局才有", "New talents count from your next run")}</em>}
        </div>
        {st.kind === "max" ? (
          <span className="tt-full"><Ico n="star" s={30} /> {tr("学满了", "Mastered")}</span>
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

/** Three rows of pixel clouds for the trees to stand on, and a few loose pixels. */
function Sky() {
  const step = 16;
  const row = (base: number, tall: number, shift: number) => {
    let d = "M0 236";
    for (let x = 0; x < 1920; x += step) {
      const puff = Math.abs(Math.sin(x / 97 + shift)) * 0.65 + Math.abs(Math.sin(x / 41 + shift * 2.3)) * 0.35;
      d += `V${236 - base - Math.round((puff * tall) / step) * step}H${x + step}`;
    }
    return `${d}V236Z`;
  };
  return (
    <div className="tt-rays" aria-hidden>
      <i />
      {["#62e2f5", "#ff5fa2", "#ffd23f", "#b18cff", "#62e2f5", "#fff"].flatMap((c, i) => [0, 1].map((k) => (
        <u key={`${i}${k}`} style={{ background: c, left: `${(i * 17 + k * 47 + 4) % 98}%`, top: `${(i * 23 + k * 31 + 9) % 66}%`, animationDelay: `${-(i + k * 2.4)}s` }} />
      )))}
      <svg viewBox="0 0 1920 236" preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges">
        <path d={row(130, 90, 0.4)} fill="#3f8fe0" />
        <path d={row(94, 72, 1.7)} fill="#7fcdfb" />
        <path d={row(48, 64, 3.1)} fill="#dff4ff" />
      </svg>
    </div>
  );
}
