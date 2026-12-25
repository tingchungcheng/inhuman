import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import type { GameHost } from "../game/GameHost";
import { DRILL, MANAGER_ASKS, MORPH_NAME, OFFERS } from "../game/content/bossLines";
import { ENEMY_BY_ID } from "../game/content/enemies";
import { sceneShot } from "../game/sceneShot";
import { HUG_TIME, MORPH_ON, QTE_COST, SCENE_IN, sceneLine, type BossScene, type QteKey } from "../game/simulation/bossScenes";
import { enemyColor, enemyName } from "../i18n/content";
import { tr } from "../i18n/lang";
import { Btn, OptionList } from "./Button";
import { Ico } from "./Ico";
import { sfx } from "./sfx";
import { drawSpeedLines } from "./speedLines";
import { textEms } from "./textEms";
import { useTouch } from "./touch";

/** Voice of each boss under the text. */
const VOICE: Record<string, number> = { b_manager: 0.85, b_ceo: 0.6, b_shiba: 0.75, b_owner: 1.4, boss: 1.1, b_croc: 0.5, b_printer: 1.8 };
const LINES_MS = 70;

/**
 * Text, buttons and black bars of a boss moment, on top of the close-up the
 * game camera makes. The rules live in simulation/bossScenes.ts; this reads the
 * scene every frame and only sends back key presses and answers.
 */
export function BossSceneView({ host, paused }: { host: GameHost; paused: boolean }) {
  const first = useRef<BossScene | null>(host.world.scene);
  const [, redraw] = useState(0);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      redraw((n) => n + 1);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const s = first.current;
  if (!s) return null;
  const def = ENEMY_BY_ID[s.defId]!;
  const color = enemyColor(def);
  const talk = s.kind === "talk" || s.kind === "offer";
  return (
    <div className={`bscene bs-${s.kind} ${s.out !== null ? "leaving" : ""}`} style={{ "--boss": color, "--cat": color } as CSSProperties}>
      {!talk && s.kind !== "scan" && s.kind !== "bind" && <Lines s={s} color={color} />}
      <div className="bi-bar top" />
      <div className="bi-bar bottom" />
      {s.out === null && s.t > SCENE_IN * 0.7 && (
        <>
          {talk && <Talk key={`${s.id}-${s.step}`} s={s} host={host} name={enemyName(def)} paused={paused} />}
          {s.kind === "qte" && <Drill s={s} host={host} />}
          {s.kind === "hug" && <Hug s={s} host={host} />}
          {!talk && s.kind !== "qte" && s.kind !== "hug" && <Watch s={s} host={host} />}
        </>
      )}
    </div>
  );
}

/** Cartoon speed lines around the subject; they jump back with every hit. */
function Lines({ s, color }: { s: BossScene; color: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current;
    const g = el?.getContext("2d");
    if (!el || !g) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let last = -LINES_MS;
    let raf = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < LINES_MS || (calm && last > 0)) return;
      last = now;
      const { clientWidth: w, clientHeight: h } = el;
      if (el.width !== w || el.height !== h) {
        el.width = w;
        el.height = h;
      }
      const since = s.kind === "morph" ? s.t - MORPH_ON : s.stepT;
      drawSpeedLines(g, w, h, sceneShot(s, w, h).focus, calm ? 9 : since, color);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [s, color]);
  return <canvas ref={canvas} className="bi-lines" aria-hidden />;
}

// ------------------------------------------------------------------ quiz and offers

function Talk({ s, host, name, paused }: { s: BossScene; host: GameHost; name: string; paused: boolean }) {
  const touch = useTouch();
  const line = sceneLine(s)!;
  const text = tr(line.zh, line.en);
  const [shown, setShown] = useState(0);
  const typing = shown < text.length;
  useEffect(() => {
    if (!typing || paused) return;
    sfx.blip(VOICE[s.defId] ?? 1);
    const t = window.setTimeout(() => setShown((n) => Math.min(text.length, n + 2)), 28);
    return () => window.clearTimeout(t);
  }, [shown, typing, paused, text.length, s.defId]);

  const asking = s.step === 1;
  const choosing = asking && !typing && s.picked === null;
  const go = () => {
    if (paused) return;
    if (typing) setShown(text.length);
    else if (!asking) {
      sfx.click();
      host.sceneNext();
    }
  };
  const pick = (i: number) => choosing && !paused && i < s.options.length && host.sceneAnswer(i);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        go();
      } else if (/^[1-3]$/.test(e.key)) pick(Number(e.key) - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const quiz = s.kind === "talk";
  const offer = OFFERS[Math.min(s.round, OFFERS.length - 1)]!;
  const right = s.picked === s.right;
  return (
    <div className="bs-talk" onClick={go}>
      <div className="bs-kicker">
        {quiz ? tr(`绩效面谈 ${s.round + 1}/${MANAGER_ASKS.length}`, `Performance review ${s.round + 1}/${MANAGER_ASKS.length}`) : tr(`私下谈谈 ${s.round + 1}/${OFFERS.length}`, `A private word ${s.round + 1}/${OFFERS.length}`)}
      </div>
      {quiz && asking && (
        <div className={`bs-clock ${s.left < 6 ? "low" : ""}`}>
          <Ico n="stat_time" /> <b>{Math.ceil(s.left)}</b>
          <i style={{ width: `${(s.left / s.limit) * 100}%` }} />
        </div>
      )}
      {!quiz && s.step >= 1 && !(s.step === 2 && s.picked === 1) && (
        <div className="bs-price">{offer.promo ? <><Ico n="crown" /> {tr("升职", "Promotion")}</> : <><Ico n="coin" /> {offer.coins}</>}</div>
      )}
      <div className="bs-low">
        {choosing && (
          <div className="bs-choices">
            <OptionList options={s.options.map((o) => tr(o.zh, o.en))} sound="none" onChoose={pick} />
          </div>
        )}
        {s.step === 2 && quiz && (
          <div className="bs-verdict">
            <div className={`vn-stamp ${right ? "right" : "down"}`}><Ico n={right ? "right" : "wrong"} s={30} /> {right ? tr("答对了！", "Correct!") : tr("答错啦！", "Wrong!")}</div>
            {!right && s.lost > 0 && <div className="vn-stamp down"><Ico n="coin" s={30} /> -{s.lost}</div>}
            <div className="bs-why">{tr(`答案：${s.item!.answer.zh}。${s.item!.why.zh}`, `Answer: ${s.item!.answer.en}. ${s.item!.why.en}`)}</div>
          </div>
        )}
        <div className="bs-say">
          <div className="vn-name">{name}</div>
          <div className="vn-box sheet">
            <p>
              {text.slice(0, shown)}
              <span className="ghost">{text.slice(shown)}</span>
            </p>
            {!typing && !asking && <span className="vn-next">▼</span>}
          </div>
        </div>
      </div>
      <div className="bs-hint">{asking ? (touch ? tr("选一个", "Choose one") : tr(`按 1-${s.options.length} 或点选`, `Press 1-${s.options.length} or click`)) : touch ? tr("点屏幕继续", "Tap to continue") : tr("空格继续", "Space to continue")}</div>
    </div>
  );
}

// ------------------------------------------------------------------ the drill

const CAP: Record<QteKey, { key: string; zh: string; en: string }> = {
  dash: { key: "Shift", zh: "冲刺", en: "Dash" },
  jump: { key: "Space", zh: "跳跃", en: "Jump" },
  skill: { key: "Q", zh: "大招", en: "Power" },
};
const Glyph = ({ k }: { k: QteKey }) => (k === "skill" ? <b>Q</b> : <svg viewBox="0 0 32 32" aria-hidden><path d={k === "dash" ? "M5 6l10 10L5 26M16 6l10 10-10 10" : "M6 17L16 7l10 10M16 8v18"} /></svg>);

/** The three buttons under the thumbs. `only`: the one that counts, the others fade. */
function Pads({ host, only }: { host: GameHost; only?: QteKey }) {
  const press = (k: QteKey) => (e: ReactPointerEvent) => {
    e.preventDefault();
    host.press(k);
  };
  return (
    <div className="bs-pads">
      {(["dash", "jump", "skill"] as const).map((k) => (
        <Btn key={k} sound="none" variant={(only ?? "jump") === k ? "main" : "plain"} className={`bs-pad k-${k} ${only && only !== k ? "off" : ""}`} aria-label={tr(CAP[k].zh, CAP[k].en)} onPointerDown={press(k)}>
          <Glyph k={k} />
          <span>{tr(CAP[k].zh, CAP[k].en)}</span>
        </Btn>
      ))}
    </div>
  );
}

function Drill({ s, host }: { s: BossScene; host: GameHost }) {
  const touch = useTouch();
  const line = sceneLine(s)!;
  const now = s.hits.length;
  return (
    <>
      <div className="bs-shout" key={s.step === 2 ? "end" : "go"}><span><b>{tr(`第 ${s.round + 1}/${DRILL.length} 组`, `Set ${s.round + 1}/${DRILL.length}`)}</b>{tr(line.zh, line.en)}</span></div>
      <div className={`bs-keys ${s.step === 0 ? "wait" : ""}`}>
        {s.keys.map((k, i) => {
          const state = i < now ? (s.hits[i] ? "ok" : "bad") : i === now && s.step === 1 ? "now" : "";
          return (
            <div key={i} className={`bs-key k-${k} ${state}`} style={{ "--left": `${(s.left / (s.limit || 1)) * 360}deg` } as CSSProperties}>
              <div className="face">
                <Glyph k={k} />
                {(touch || k !== "skill") && <small>{touch ? tr(CAP[k].zh, CAP[k].en) : CAP[k].key}</small>}
              </div>
              {i < now && <em><Ico n={s.hits[i] ? "right" : "wrong"} s={30} /></em>}
              {i < now && !s.hits[i] && <u>-{Math.round(QTE_COST[s.hits.slice(0, i).filter((h) => !h).length]! * 100)}%</u>}
            </div>
          );
        })}
      </div>
      {touch && s.step < 2 && <Pads host={host} />}
    </>
  );
}

// ------------------------------------------------------------------ the hug

function Hug({ s, host }: { s: BossScene; host: GameHost }) {
  const touch = useTouch();
  const line = sceneLine(s)!;
  const key = s.keys[0]!;
  return (
    <div className="bs-hug">
      <div className="bs-shout" key={s.step === 2 ? "end" : "go"}><span>{tr(line.zh, line.en)}</span></div>
      {s.step < 2 && (
        <div className="bs-mash">
          <b>{touch ? tr(`狂点「${CAP[key].zh}」挣脱！`, `Mash ${CAP[key].en}!`) : tr(`狂按 ${CAP[key].key} 挣脱！`, `Mash ${CAP[key].key}!`)}</b>
          <div className={`bs-key now k-${key}`} style={{ "--left": `${s.step === 1 ? (s.left / HUG_TIME) * 360 : 360}deg` } as CSSProperties}><div className="face"><Glyph k={key} /></div></div>
          <div className="bs-meter"><i style={{ width: `${s.meter * 100}%` }} /></div>
        </div>
      )}
      {touch && s.step < 2 && <Pads host={host} only={key} />}
    </div>
  );
}

// ------------------------------------------------------------------ scenes to watch

function Watch({ s, host }: { s: BossScene; host: GameHost }) {
  const touch = useTouch();
  const skip = useRef(() => host.sceneSkip());
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!e.repeat && (e.code === "Space" || e.code === "Enter")) skip.current();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const line = sceneLine(s)!;
  const big = s.kind === "morph" && s.t >= MORPH_ON;
  const name = tr(MORPH_NAME.zh, MORPH_NAME.en);
  return (
    <div className="bs-watch" onPointerDown={() => host.sceneSkip()}>
      {s.kind === "scan" && <div className="bs-scan" />}
      {big ? (
        <>
          <div className="bi-flash go" />
          <div className="bs-title" style={{ "--em": textEms(name, 0.62) } as CSSProperties}><span>{name}</span></div>
        </>
      ) : (
        <div className="bs-shout low"><span>{tr(line.zh, line.en)}</span></div>
      )}
      <div className="bi-skip">{touch ? tr("点一下跳过", "Tap to skip") : tr("空格跳过", "Space to skip")}</div>
    </div>
  );
}

/** The world seen from inside the vet's cone: a bright circle around the player, the rest is plastic. */
export function ConeView({ host }: { host: GameHost }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const at = host.playerOnScreen();
      el.current?.style.setProperty("--x", `${at.x}px`);
      el.current?.style.setProperty("--y", `${at.y}px`);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [host]);
  return <div ref={el} className="coneview" aria-hidden />;
}
