import { TREE_LEVEL } from "../game/content/talents";
import { STYLE_RANKS } from "../game/simulation/style";
import { useEffect, useRef, useState } from "react";
import { MAX_LEVEL, STAGE_NAMES, xpToNextLevel, type RunResult } from "../game/meta";
import { tr, getLang } from "../i18n/lang";
import { CAT_BY_ID, CAT_GIF } from "./mainCats";
import { decoLabel } from "./decoLabel";
import { Ico, Rich } from "./Ico";
import { sfx } from "./sfx";
import { scoreOf, type Ranks, type RunRecord } from "../game/score";
import { BOARD_NAMES } from "./Leaderboard";
import { Btn, RedDot } from "./Button";

const fmtTime = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

/** Where the XP bar is after `gained` of this run's XP. */
function xpAt(levelBefore: number, xpBefore: number, gained: number): { level: number; xp: number } {
  let lv = levelBefore;
  let xp = xpBefore + gained;
  while (lv < MAX_LEVEL && xp >= xpToNextLevel(lv)) {
    xp -= xpToNextLevel(lv);
    lv++;
  }
  return { level: lv, xp: lv >= MAX_LEVEL ? 0 : xp };
}

/** Cute end-of-run screen: rewards count up one after another. Click skips. */
export function Results(props: {
  victory: boolean;
  /** What was won, for the campaign. */
  headline?: string;
  catTheme: boolean;
  time: number;
  kills: number;
  runLevel: number;
  /** Best combo rank reached (-1 = none). */
  bestStyle?: number;
  weapons: string;
  result: RunResult | null;
  /** Campaign runs have a score; `ranks` is null until the leaderboard answers. */
  record: RunRecord | null;
  ranks: Ranks | null;
  onAgain: () => void;
  onSameSeed: () => void;
  onMenu: () => void;
  onTalents: () => void;
}) {
  const r = props.result;
  /** This run reached the level that opens the talent tree. */
  const newTree = props.catTheme && !!r && r.levelBefore < TREE_LEVEL && r.levelAfter >= TREE_LEVEL;
  const sold = r?.soldOut ? CAT_BY_ID[r.soldOut.cat] : null;
  const [step, setStep] = useState(0);
  const [coins, setCoins] = useState(0);
  const [xpShown, setXpShown] = useState(0);
  const [bursts, setBursts] = useState<number[]>([]);
  const skip = useRef(false);
  const coinTotal = r ? r.coinsFromRun + r.coinsFromEvents + (r.coinsFromStyle ?? 0) : 0;
  const lastStep = 5;

  // step timeline
  useEffect(() => {
    if (step >= lastStep) return;
    const wait = [500, 600, 1300, 1900, 1100][step] ?? 600;
    const t = window.setTimeout(() => setStep((s) => s + 1), skip.current ? 0 : wait);
    return () => window.clearTimeout(t);
  }, [step]);

  // coin counter
  useEffect(() => {
    if (step < 2 || !r) return;
    if (skip.current) return setCoins(coinTotal);
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / 1000);
      setCoins(Math.round(coinTotal * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    if (coinTotal > 0) sfx.coins();
    return () => cancelAnimationFrame(raf);
  }, [step >= 2]); // eslint-disable-line react-hooks/exhaustive-deps

  // xp bar
  useEffect(() => {
    if (step < 3 || !r) return;
    if (skip.current) return setXpShown(r.xpGained);
    const t0 = performance.now();
    let raf = 0;
    let lastLv = r.levelBefore;
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / 1600);
      const g = Math.round(r.xpGained * (1 - (1 - k) ** 2));
      setXpShown(g);
      const lv = xpAt(r.levelBefore, r.xpBefore, g).level;
      if (lv > lastLv) {
        lastLv = lv;
        setBursts((b) => (b.includes(lv) ? b : [...b, lv]));
        sfx.levelup();
      }
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [step >= 3]); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = () => {
    if (step >= lastStep) return;
    skip.current = true;
    setStep(lastStep);
    if (r) {
      setCoins(coinTotal);
      setXpShown(r.xpGained);
      setBursts(r.levelUps.map((l) => l.level));
    }
  };

  const bar = r ? xpAt(r.levelBefore, r.xpBefore, xpShown) : null;
  const pct = bar ? (bar.level >= MAX_LEVEL ? 100 : (bar.xp / xpToNextLevel(bar.level)) * 100) : 0;
  const levelCoins = r ? r.levelUps.filter((l) => bursts.includes(l.level)).reduce((a, l) => a + l.coins, 0) : 0;
  const en = getLang() === "en";

  return (
    <div className={`res ${sold ? "lose sold" : props.victory ? "win" : "lose"}`} onClick={finish}>
      <div className="res-paws" aria-hidden>
        {Array.from({ length: 14 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i * 0.37) % 4}s` }}>
            <Ico n={sold ? "coin" : ["paw", "spark", "heart"][i % 3]!} />
          </i>
        ))}
      </div>
      <div className="res-card sheet">
        <div className="res-head">
          {props.catTheme && <img className="res-gif" src={sold ? sold.portrait : props.victory ? CAT_GIF.sigma : CAT_GIF.bananaCry} alt="" />}
          <div>
            <div className="kicker">{sold ? tr("你被收买了", "BOUGHT OUT") : props.victory ? tr("胜利！", "VICTORY!") : tr("本局结束", "RUN OVER")}</div>
            <h2>
              {sold
                ? tr(`你拿钱走人了。${sold.zh}全程看在眼里`, `You took the money. ${sold.name} saw everything`)
                : props.victory
                ? props.headline ? props.headline : props.catTheme
                  ? tr("你打倒了院长！今天不用打针！", "You beat the Chief Vet! No shots today!")
                  : tr("你打倒了大老板！准时下班！", "You beat the Big Boss! You get to go home on time!")
                : tr("你倒下了……但是猫猫们记住你了", "You're down... but the cats will remember you")}
            </h2>
          </div>
        </div>

        {step >= 1 && (
          <div className={`res-stats ${(props.bestStyle ?? -1) >= 0 ? "four" : ""}`}>
            <div className="info"><Ico n="stat_time" s={48} /><b>{fmtTime(props.time)}</b><small>{tr("存活", "Survived")}</small></div>
            <div className="info"><Ico n="stat_kills" s={48} /><b>{props.kills}</b><small>{tr("击杀", "Kills")}</small></div>
            <div className="info"><Ico n="stat_level" s={48} /><b>{props.runLevel}</b><small>{tr("局内等级", "Run level")}</small></div>
            {(props.bestStyle ?? -1) >= 0 && (
              <div className={`info res-style r${props.bestStyle}`}><Ico n="stat_style" s={48} /><b>{STYLE_RANKS[props.bestStyle!]}</b><small>{tr("最高连击", "Best style")}</small></div>
            )}
          </div>
        )}
        {step >= 1 && props.record && <Score run={props.record} ranks={props.ranks} />}
        {step >= 1 && <p className="res-weapons">{props.weapons}</p>}

        {r && step >= 2 && (
          <div className="res-row info coins">
            <Ico n="coin" s={40} className="coin-ico" />
            <div>
              <b className="count">+{coins}</b>
              <small>
                {tr(`击杀和存活 ${r.coinsFromRun}`, `Kills & time ${r.coinsFromRun}`)}
                {r.coinsFromEvents ? tr(`　剧情 ${r.coinsFromEvents > 0 ? "+" : ""}${r.coinsFromEvents}`, `  Story ${r.coinsFromEvents > 0 ? "+" : ""}${r.coinsFromEvents}`) : ""}
                {r.coinsFromStyle ? tr(`　连击 +${r.coinsFromStyle}`, `  Style +${r.coinsFromStyle}`) : ""}
                {levelCoins ? tr(`　升级奖励 +${levelCoins}`, `  Level bonus +${levelCoins}`) : ""}
              </small>
            </div>
            <div className="res-total">{tr("持有", "Total")} <b>{step >= lastStep ? r.totalCoins : "…"}</b></div>
          </div>
        )}

        {r && bar && step >= 3 && (
          <div className="res-row info xp">
            <div className="lvbadge" key={bar.level}>Lv {bar.level}</div>
            <div className="xpwrap">
              <div className="xpbar">
                <div className="fill" style={{ width: `${pct}%` }} />
              </div>
              <small>
                {tr(`经验 +${xpShown}（1 击杀 = 1 经验${props.victory ? "，胜利 +100" : ""}）`, `XP +${xpShown} (1 kill = 1 XP${props.victory ? ", win +100" : ""})`)}
              </small>
            </div>
            <div className="bursts">
              {bursts.slice(-3).map((lv) => (
                <span key={lv} className="burst">
                  LEVEL UP! Lv{lv} <Ico n="coin" />+{r.levelUps.find((l) => l.level === lv)?.coins ?? 0}
                </span>
              ))}
            </div>
          </div>
        )}

        {r && step >= 4 && r.affection.length > 0 && (
          <div className="res-row info bonds">
            {r.affection.map((a, i) => {
              const c = CAT_BY_ID[a.cat];
              const up = a.stageAfter > a.stageBefore;
              return (
                <div key={a.cat} className="bond info" style={{ animationDelay: `${i * 0.18}s`, borderColor: c.color }}>
                  <img src={c.portrait} alt="" />
                  <div>
                    <b>{en ? c.name : c.zh}</b>
                    <span className={a.gained > 0 ? "hearts" : "hearts down"}>
                      <Rich text={a.gained > 0 ? "{paw}".repeat(Math.min(5, a.gained)) : "{angry}"} /> {a.gained > 0 ? `+${a.gained}` : a.gained}
                    </span>
                    {sold && sold.id === a.cat && <em className="stageup shame">{a.after === 0 ? tr("不认识你了", "Pretends not to know you") : tr("看到你收钱了", "Saw you take the money")}</em>}
                    {up && <em className="stageup">{tr("现在它会：", "Bond level: ")}{en ? STAGE_NAMES[a.stageAfter]!.en : STAGE_NAMES[a.stageAfter]!.zh}</em>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {r && step >= 4 && r.affection.length === 0 && props.catTheme && (
          <p className="res-tip"><Rich text={tr("{bulb} 答对地图上 {paw} 主角猫的梗知识问答，可以提升亲密度", "{bulb} Find a {paw} on the map and ace the cat's meme quiz to raise your bond")} /></p>
        )}

        {r && step >= 5 && (r.unlocked.length > 0 || newTree) && (
          <div className="res-row info unlocks">
            <div className="kick"><Ico n="gift" /> {tr("新解锁", "Unlocked")}</div>
            {newTree && <span className="chip"><Ico n="cat_tree" /> {tr("天赋树", "Skill Tree")}</span>}
            {r.unlocked.map((id) => (
              <span key={id} className="chip"><Rich text={decoLabel(id)} /></span>
            ))}
          </div>
        )}
        {r && step >= 5 && r.stageRewards.length > 0 && (
          <div className="res-row info waiting">
            <b><Ico n="gift" /> {tr(`${r.stageRewards.length} 份亲密度奖励等你领`, `Bond rewards to claim: ${r.stageRewards.length}`)}</b>
            <small>{tr("在主菜单的猫猫小屋", "Waiting in the Cat Corner, on the main menu")}</small>
            <RedDot />
          </div>
        )}

        <div className={`res-btns ${step >= lastStep ? "on" : ""}`} onClick={(e) => e.stopPropagation()}>
          <Btn variant="main" size="lg" sound="start" onClick={props.onAgain}>{tr("再来一局", "Play again")}</Btn>
          {props.catTheme && r && r.levelAfter >= TREE_LEVEL && <Btn size="lg" sound="open" onClick={props.onTalents}><Ico n="cat_tree" s={30} /> {tr("天赋树", "Skill Tree")}</Btn>}
          <Btn sound="start" onClick={props.onSameSeed}>{tr("同样的种子", "Same seed")}</Btn>
          <Btn sound="back" onClick={props.onMenu}>{tr("回主菜单", "Main menu")}</Btn>
        </div>
        {step < lastStep && <div className="res-skip">{tr("点击跳过", "Click to skip")}</div>}
      </div>
    </div>
  );
}

function Score({ run, ranks }: { run: RunRecord; ranks: Ranks | null }) {
  const s = scoreOf(run);
  const parts: [string, number][] = [
    [tr("击杀", "Kills"), s.kills],
    [tr("过关", "Levels"), s.levels],
    [tr("Boss 速度", "Boss speed"), s.boss],
    [tr("连击", "Style"), s.style],
  ];
  return (
    <div className="res-row info score">
      <Ico n="trophy" s={40} />
      <div>
        <b className="count">{s.total.toLocaleString("en")}</b> <b>{tr("评分", "Score")}</b>
        <small>{parts.filter(([, v]) => v > 0).map(([k, v]) => <span key={k}>{k} {v.toLocaleString("en")}</span>)}</small>
      </div>
      {ranks && (
        <div className="res-ranks">
          {BOARD_NAMES().filter((b) => ranks[b.v] !== null).map((b) => (
            <span key={b.v} className="chip">{b.label} <b>#{ranks[b.v]}</b></span>
          ))}
        </div>
      )}
    </div>
  );
}
