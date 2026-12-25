import { useEffect, useRef, type CSSProperties } from "react";
import type { GameHost, UiState } from "../game/GameHost";
import { loadRun } from "../game/runSave";
import { TUTORIAL_STEPS, bossTip, tutorialFoe, type TutorialStep } from "../game/simulation/tutorial";
import { tr } from "../i18n/lang";
import { Btn } from "./Button";
import { Ico } from "./Ico";
import { CAT_GIF } from "./mainCats";
import { useTouch } from "./touch";
import { wipeTo } from "./wipe";

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
const PAD = 8;
const GAP = 16;

/** Where the light falls, in pixels of the game screen. Null = nowhere (yet). */
function spotOf(step: TutorialStep, host: GameHost, root: HTMLElement): Box | null {
  if (step.spot === "foe") {
    const e = tutorialFoe(host.world);
    if (!e) return null;
    const feet = host.onScreen(e.x, e.y, e.z);
    const top = host.onScreen(e.x, e.y + 3, e.z);
    const h = feet.y - top.y + 24;
    return { x: feet.x - h * 0.45, y: top.y - 12, w: h * 0.9, h };
  }
  const el = step.spot ? root.parentElement?.querySelector(step.spot) : null;
  if (!el) return null;
  const o = root.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  // a window taller than the screen scrolls: light up the part that shows
  const x = Math.max(PAD, r.left - o.left);
  const y = Math.max(PAD, r.top - o.top);
  return { x, y, w: Math.min(o.width - PAD, r.right - o.left) - x, h: Math.min(o.height - PAD, r.bottom - o.top) - y };
}

/** Puts the card beside the lit box, on the first side with room; otherwise over its bottom edge. */
function place(card: { w: number; h: number }, spot: Box | null, W: number, H: number): { x: number; y: number } {
  const midX = (W - card.w) / 2;
  if (!spot) return { x: midX, y: (H - card.h) / 2 };
  const keep = (v: number, max: number) => Math.max(PAD, Math.min(max - PAD, v));
  const x = keep(spot.x + spot.w / 2 - card.w / 2, W - card.w);
  const y = keep(spot.y + spot.h / 2 - card.h / 2, H - card.h);
  if (spot.y + spot.h + GAP + PAD + card.h <= H) return { x, y: spot.y + spot.h + GAP + PAD };
  if (spot.y - GAP - PAD - card.h >= 0) return { x, y: spot.y - GAP - PAD - card.h };
  if (spot.x + spot.w + GAP + card.w <= W) return { x: spot.x + spot.w + GAP, y };
  if (spot.x - GAP - card.w >= 0) return { x: spot.x - GAP - card.w, y };
  return { x: midX, y: H - card.h - PAD };
}

/** What the "random" card lists. */
const randomThings = (): [string, string][] => [
  ["home", tr("街上的建筑", "Buildings")],
  ["excl", tr("地图事件", "Map events")],
  ["star", tr("升级卡片", "Level-up cards")],
  ["gift", tr("宝箱道具", "Chest items")],
  ["clock", tr("限时任务", "Timed missions")],
  ["bolt", tr("稀有的红色大招", "Rare red powers")],
];

/**
 * The guide on top of the tutorial level: a spotlight with a card that waits,
 * or a small task while the player is moving, with an arrow to the goal.
 * What is taught, and when, is in game/simulation/tutorial.ts.
 */
export function Tutorial({ ui, host, onPlay, onQuit }: { ui: UiState; host: GameHost; onPlay: () => void; onQuit: () => void }) {
  const touch = useTouch();
  const root = useRef<HTMLDivElement>(null);
  const hole = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const arrow = useRef<HTMLDivElement>(null);
  const step = TUTORIAL_STEPS[ui.tutorial ?? 0]!;
  const isCard = step.kind === "card";
  // a hint beside level-up, chest and event cards; the player picks right there
  const choosing = !isCard && !!step.on;
  const hidden = !isCard && (choosing ? ui.pending?.kind !== step.on || ui.paused : ui.phase !== "playing" || ui.paused || ui.mapOpen || !!ui.bossIntro);
  const lit = isCard || choosing;
  const last = step.id === "end";

  useEffect(() => {
    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const el = root.current;
      if (!el) return;
      const W = el.clientWidth;
      const H = el.clientHeight;
      const spot = spotOf(step, host, el);
      const h = hole.current;
      if (h) {
        // without a target the hole is a dot outside the screen, and everything is dim
        const b = spot ?? { x: W / 2, y: -80, w: 0, h: 0 };
        h.style.transform = `translate(${b.x - PAD}px, ${b.y - PAD}px)`;
        h.style.width = `${b.w + PAD * 2}px`;
        h.style.height = `${b.h + PAD * 2}px`;
        h.style.visibility = lit || spot ? "" : "hidden";
      }
      const c = card.current;
      if (c && lit) {
        const at = place({ w: c.offsetWidth, h: c.offsetHeight }, spot, W, H);
        c.style.translate = `${Math.round(at.x)}px ${Math.round(at.y)}px`;
      }
      const a = arrow.current;
      if (a) {
        const goal = host.world.tutorial?.goal;
        a.style.visibility = goal ? "" : "hidden";
        if (goal) {
          const p = host.onScreen(goal.x, goal.y + 0.6, goal.z);
          const m = 64;
          const x = Math.max(m, Math.min(W - m, p.x));
          const y = Math.max(m + 70, Math.min(H - m - 50, p.y));
          const off = Math.hypot(x - p.x, y - p.y) > 2;
          // on screen it hangs above the goal and points down; at the edge it points the way
          const turn = off ? Math.atan2(p.y - H / 2, p.x - W / 2) - Math.PI / 2 : 0;
          a.style.transform = `translate(${x}px, ${y}px) rotate(${turn}rad)`;
        }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [host, step, lit]);

  // Space or Enter turns the page; a moment's wait, because the player may still be pressing jump
  useEffect(() => {
    if (!isCard || last) return;
    const from = performance.now();
    const key = (e: KeyboardEvent) => {
      if (e.repeat || (e.code !== "Space" && e.code !== "Enter") || performance.now() - from < 700) return;
      e.preventDefault(); // a focused button would be clicked as well
      host.tutorialNext();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [host, isCard, last, step]);

  const text = step.text(touch);
  const tip = step.id === "boss" ? bossTip(host.world, touch) : null;
  return (
    <div className={`tut ${isCard ? "block" : ""}`} ref={root}>
      {!hidden && (lit || step.spot) && <div className={`tut-hole ${lit ? "dim" : ""} ${step.spot ? "" : "none"}`} ref={hole} />}
      {!hidden && !lit && <div className="tut-arrow" ref={arrow}><svg width="54" height="54" viewBox="-27 -27 54 54" aria-hidden><path d="M0 20 L-18 -2 L-7 -2 L-7 -20 L7 -20 L7 -2 L18 -2 Z" /></svg></div>}
      {!hidden && lit && (
        <div key={step.id} className={`tut-card sheet ${choosing ? "hint" : ""}`} ref={card} role="dialog" aria-label={step.title()}>
          <img src={CAT_GIF.happy} alt="" />
          <div className="tut-words">
            <h2>{step.title()}</h2>
            <p>{text}</p>
            {step.id === "random" && (
              <div className="tut-chips">
                {randomThings().map(([icon, name]) => <span key={icon} className="info"><Ico n={icon} /> {name}</span>)}
              </div>
            )}
            {isCard && !last && (
              <div className="tut-btns">
                {step.id === "hello" && <Btn sound="back" onClick={onQuit}>{tr("不用了", "No thanks")}</Btn>}
                <Btn variant="main" onClick={() => host.tutorialNext()}>{step.id === "hello" ? tr("出发", "Let's go") : step.id === "bosscard" ? tr("来吧", "Bring it on") : tr("知道了", "Got it")}</Btn>
              </div>
            )}
            {last && (
              <div className="tut-btns">
                <Btn variant="main" sound="start" onClick={onPlay}><Ico n="play" /> {loadRun() ? tr("继续游戏", "Continue my run") : tr("开始游戏", "Start game")}</Btn>
                <Btn onClick={() => wipeTo(() => host.restart())}><Ico n="restart" /> {tr("再学一遍", "Again")}</Btn>
                <Btn sound="back" onClick={onQuit}><Ico n="home" /> {tr("主菜单", "Main menu")}</Btn>
              </div>
            )}
          </div>
        </div>
      )}
      {!hidden && !lit && (
        <div key={step.id} className={`tut-task sheet ${ui.boss ? "low" : ""} ${tip ? "alert" : ""}`} style={{ "--p": `${((ui.tutorial ?? 0) / (TUTORIAL_STEPS.length - 1)) * 100}%` } as CSSProperties}>
          <b>{step.title()}</b>
          <span>{tip ?? text}</span>
          <i />
        </div>
      )}
    </div>
  );
}
