import { useEffect, useState } from "react";
import { CAT_IDS, MAX_LEVEL, SOULMATE_COINS, STAGE_AT, STAGE_NAMES, STAGE_REWARDS, stageOf, xpToNextLevel, type CatId, type Meta, type Reward } from "../game/meta";
import { getLang, tr } from "../i18n/lang";
import { CAT_BY_ID } from "./mainCats";
import { BOND_LINES } from "./bondLines";
import { decoLabel } from "./decoLabel";
import { sfx } from "./sfx";
import { statEffectText } from "../i18n/content";

function rewardText(r: Reward, stage: number): string {
  const extra = stage === 5 ? tr(` + 🪙${SOULMATE_COINS}`, ` + 🪙${SOULMATE_COINS}`) : "";
  if (r.kind === "coins") return `🪙 ${r.v}`;
  if (r.kind === "deco") return `${tr("限定装饰", "Exclusive")} ${decoLabel(r.id)}`;
  return tr(`每局开局：${statEffectText(r.stat, r.v)}`, `Every run: ${statEffectText(r.stat, r.v)}`) + extra;
}

/** Out-of-run "dating sim" screen for the four main cats. */
export function BondScreen(props: { meta: Meta; onBack: () => void }) {
  const m = props.meta;
  const [sel, setSel] = useState<CatId>("happy");
  const [line, setLine] = useState(0);
  const [shown, setShown] = useState(0);
  const cat = CAT_BY_ID[sel];
  const aff = m.affection[sel];
  const stage = stageOf(aff);
  const best = Math.max(stage, m.bestStage[sel]);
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
    sfx.open();
    setSel(c);
    setLine(BOND_LINES[c].slice(0, stageOf(m.affection[c]) + 1).flat().length - 1);
  };

  return (
    <div className="bond-scr" style={{ "--cat": cat.color } as React.CSSProperties}>
      <div className="bond-bg" aria-hidden>
        {Array.from({ length: 16 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 41) % 100}%`, animationDelay: `${(i * 0.6) % 6}s`, fontSize: `${14 + ((i * 7) % 18)}px` }}>{i % 4 === 0 ? "🧶" : "🐾"}</i>
        ))}
      </div>
      <header className="bond-top">
        <button className="cc-ghost" onClick={props.onBack}>‹ {tr("返回", "Back")}</button>
        <h2>🐾 {tr("猫猫小屋", "Cat Corner")}</h2>
        <div className="bond-wallet">
          <span>Lv <b>{m.level}</b></span>
          <span className="mini-xp"><i style={{ width: `${m.level >= MAX_LEVEL ? 100 : (m.xp / xpToNextLevel(m.level)) * 100}%` }} /></span>
          <span>🪙 <b>{m.coins}</b></span>
        </div>
      </header>

      <nav className="bond-tabs">
        {CAT_IDS.map((c) => {
          const k = CAT_BY_ID[c];
          const st = stageOf(m.affection[c]);
          return (
            <button key={c} className={c === sel ? "on" : ""} style={{ "--c": k.color } as React.CSSProperties} onClick={() => pick(c)} onMouseEnter={sfx.hover}>
              <img src={k.portrait} alt="" />
              <span>{en ? k.name : k.zh}</span>
              <small className="paws">{Array.from({ length: 5 }, (_, j) => <i key={j} className={j < st ? "on" : ""}>🐾</i>)}</small>
            </button>
          );
        })}
      </nav>

      <div className="bond-main">
        <img key={sel} className="bond-portrait" src={cat.portrait} alt={cat.name} onClick={() => setLine((l) => l + 1)} />
        <div className="bond-side" key={`s-${sel}`}>
          <div className="bond-name">
            <b>{en ? cat.name : cat.zh}</b>
            <small>{en ? cat.tagEn : cat.tagZh}</small>
          </div>
          <div className="bond-stage">
            <span className="st">{en ? STAGE_NAMES[stage]!.en : STAGE_NAMES[stage]!.zh}</span>
            <div className="heartbar"><i style={{ width: `${pct}%` }} /></div>
            <small>{next === undefined ? tr("亲密度已满！", "Max bond!") : tr(`亲密度 ${aff} / ${next}`, `Bond ${aff} / ${next}`)}</small>
          </div>
          <ol className="bond-ladder">
            {STAGE_REWARDS[sel].map((r, i) => {
              const st = i + 1;
              const got = best >= st;
              return (
                <li key={st} className={got ? "got" : ""}>
                  <span className="lv">{got ? "🐾" : "🔒"} {en ? STAGE_NAMES[st]!.en : STAGE_NAMES[st]!.zh}<small>{STAGE_AT[st]}</small></span>
                  <span className="rw">{rewardText(r, st)}</span>
                </li>
              );
            })}
          </ol>
          <p className="bond-how">{tr("💡 亲密度只能在局内提升：地图上的 🐾 剧情事件里做出它喜欢的选择。", "💡 Your bond only grows during runs: make choices it likes in 🐾 story events on the map.")}</p>
        </div>
      </div>

      <div className="vn-dlg bond-dlg" onClick={() => (shown < text.length ? setShown(text.length) : (sfx.click(), setLine((l) => l + 1)))}>
        <div className="vn-name">{cat.name}</div>
        <div className="vn-box">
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
