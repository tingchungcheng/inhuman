import { useEffect, useState } from "react";
import { CAT_IDS, claim, waitingCats, waitingStages, SOULMATE_COINS, STAGE_AT, STAGE_NAMES, STAGE_REWARDS, stageOf, type CatId, type Meta, type Reward } from "../game/meta";
import { getLang, tr } from "../i18n/lang";
import { CAT_BY_ID } from "./mainCats";
import { BOND_LINES } from "./bondLines";
import { decoLabel } from "./decoLabel";
import { Btn, RedDot } from "./Button";
import { Ico, Rich } from "./Ico";
import { Wallet } from "./Wallet";
import { sfx } from "./sfx";
import { statEffectText } from "../i18n/content";

function rewardText(r: Reward, stage: number): string {
  const extra = stage === 5 ? tr(` + {coin}${SOULMATE_COINS}`, ` + {coin}${SOULMATE_COINS}`) : "";
  if (r.kind === "coins") return `{coin} ${r.v}`;
  if (r.kind === "deco") return `${tr("限定装饰", "Exclusive")} ${decoLabel(r.id)}`;
  return tr(`每局开局：${statEffectText(r.stat, r.v)}`, `Every run: ${statEffectText(r.stat, r.v)}`) + extra;
}

/** Out-of-run pet room for the four main cats. */
export function BondScreen(props: { meta: Meta; onMeta: (m: Meta) => void; onBack: () => void }) {
  const m = props.meta;
  const [sel, setSel] = useState<CatId>(() => waitingCats(m)[0] ?? "happy");
  const [line, setLine] = useState(0);
  const [shown, setShown] = useState(0);
  const cat = CAT_BY_ID[sel];
  const aff = m.affection[sel];
  const stage = stageOf(aff);
  const waiting = waitingStages(m, sel);
  const next = STAGE_AT[stage + 1];
  const pct = next === undefined ? 100 : ((aff - STAGE_AT[stage]!) / (next - STAGE_AT[stage]!)) * 100;
  const pool = BOND_LINES[sel].slice(0, stage + 1).flat();
  const say = pool[line % pool.length] ?? ["", ""];
  const text = getLang() === "en" ? say[1] : say[0];
  const en = getLang() === "en";

  useEffect(() => {
    setShown(0);
  }, [sel, line]);
  useEffect(() => {
    if (shown >= text.length) return;
    const t = window.setTimeout(() => setShown((n) => n + 1), 30);
    return () => window.clearTimeout(t);
  }, [shown, text.length]);

  const pick = (c: CatId) => {
    setSel(c);
    setLine(BOND_LINES[c].slice(0, stageOf(m.affection[c]) + 1).flat().length - 1);
  };

  const take = (st: number) => {
    const after = claim(m, sel, st);
    if (!after) return;
    if (after.coins > m.coins) sfx.coins();
    else sfx.levelup();
    props.onMeta(after);
  };

  return (
    <div className="bond-scr" style={{ "--cat": cat.color } as React.CSSProperties}>
      <div className="bond-bg" aria-hidden>
        {Array.from({ length: 16 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 41) % 100}%`, animationDelay: `${(i * 0.6) % 6}s` }}><Ico n={i % 4 === 0 ? "yarn" : "paw"} s={i % 3 ? 20 : 40} /></i>
        ))}
      </div>
      <header className="bond-top">
        <Btn sound="back" onClick={props.onBack}>‹ {tr("返回", "Back")}</Btn>
        <h2><Ico n="paw" s={30} /> {tr("猫猫小屋", "Cat Corner")}</h2>
        <Wallet meta={m} />
      </header>

      <nav className="bond-tabs">
        {CAT_IDS.map((c) => {
          const k = CAT_BY_ID[c];
          const st = stageOf(m.affection[c]);
          return (
            <Btn key={c} tile on={c === sel} sound="open" onClick={() => pick(c)}>
              <img src={k.portrait} alt="" />
              {waitingStages(m, c).length > 0 && <RedDot />}
              <span className="nm">
                {en ? k.name : k.zh}
                <small className="paws">{Array.from({ length: 5 }, (_, j) => <Ico key={j} n="paw" className={j < st ? "on" : ""} />)}</small>
              </span>
            </Btn>
          );
        })}
      </nav>

      <div className="bond-main">
        <img key={sel} className="bond-portrait" src={cat.portrait} alt={cat.name} onClick={() => setLine((l) => l + 1)} />
        <div className="bond-side sheet" key={`s-${sel}`}>
          <div className="bond-name">
            <b>{en ? cat.name : cat.zh}</b>
            <small>{en ? cat.tagEn : cat.tagZh}</small>
          </div>
          <div className="bond-stage">
            <span className="st">{en ? STAGE_NAMES[stage]!.en : STAGE_NAMES[stage]!.zh}</span>
            <div className="heartbar"><i style={{ width: `${pct}%` }} /></div>
            <small>{next === undefined ? tr("亲密度已满！", "Best friends, maxed out!") : tr(`亲密度 ${aff} / ${next}`, `Bond ${aff} / ${next}`)}</small>
          </div>
          <ol className="bond-ladder">
            {STAGE_REWARDS[sel].map((r, i) => {
              const st = i + 1;
              const got = m.claimed[sel].includes(st);
              const ready = waiting.includes(st);
              return (
                <li key={st} className={`info ${got ? "got" : ready ? "ready" : ""}`}>
                  <span className="lv"><Ico n={got ? "paw" : ready ? "gift" : "lock"} /> {en ? STAGE_NAMES[st]!.en : STAGE_NAMES[st]!.zh}<small>{STAGE_AT[st]}</small></span>
                  <span className="rw"><Rich text={rewardText(r, st)} /></span>
                  {ready && (
                    <Btn variant="main" size="sm" sound="none" onClick={() => take(st)}>
                      {tr("领取", "Claim")}
                      <RedDot />
                    </Btn>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="bond-how"><Rich text={tr("{bulb} 亲密度只能在局内提升：地图上的 {paw} 事件里，答对它的梗知识问答。", "{bulb} Bonds only grow during runs. Find a {paw} on the map and ace the cat's meme quiz.")} /></p>
        </div>
      </div>

      <div className="vn-dlg bond-dlg" onClick={() => (shown < text.length ? setShown(text.length) : (sfx.click(), setLine((l) => l + 1)))}>
        <div className="vn-name">{cat.name}</div>
        <div className="vn-box sheet">
          <p>
            {text.slice(0, shown)}
            <span className="ghost">{text.slice(shown)}</span>
          </p>
          {shown >= text.length && <span className="vn-next">▼</span>}
        </div>
      </div>
    </div>
  );
}
