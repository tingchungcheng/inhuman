import { useEffect, useRef, type CSSProperties } from "react";
import { SHOT_LAND, shotFocus } from "../game/bossShot";
import { bossIntro } from "../game/content/bossIntros";
import { ENEMY_BY_ID } from "../game/content/enemies";
import { enemyColor, enemyName } from "../i18n/content";
import { tr } from "../i18n/lang";
import { drawSpeedLines } from "./speedLines";
import { textEms } from "./textEms";
import { useTouch } from "./touch";

/** The speed lines are redrawn this often, like the frames of a cartoon. */
const LINES_MS = 70;

/** The fever starts: the same close-up of the boss, or of the portal when the boss is down, with these words. */
const FEVER_COLOR = "#e5202e";
const FEVER_TEXT = { title: { zh: "时间到！", en: "Time's up!" }, name: { zh: "狂潮", en: "Rampage" }, line: { zh: "怪更多、更硬、更痛，打倒 Boss 才有出路", en: "More, tougher, meaner. The boss is your only way out" } };
const FEVER_LEAVE = { ...FEVER_TEXT, line: { zh: "怪更多、更硬、更痛，快进传送门", en: "More, tougher, meaner. Run for the portal" } };

/**
 * The entrance of a boss, on top of the close-up the game camera makes:
 * black bars, speed lines running at the boss, then nickname, name and a joke
 * slam in one after the other. A tap or a key skips it.
 */
export function BossIntro({ defId, fever, leaving, onSkip }: { defId: string | null; fever: boolean; leaving: boolean; onSkip: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const touch = useTouch();
  const def = defId === null ? null : ENEMY_BY_ID[defId]!;
  const color = fever || !def ? FEVER_COLOR : enemyColor(def);
  const text = !def ? FEVER_LEAVE : fever ? FEVER_TEXT : bossIntro(def.id);

  const skip = useRef(onSkip);
  skip.current = onSkip;
  useEffect(() => {
    // Escape comes through the game's own pause key
    const key = (e: KeyboardEvent) => {
      if (!e.repeat && (e.code === "Space" || e.code === "Enter")) skip.current();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  useEffect(() => {
    const el = canvas.current;
    const g = el?.getContext("2d");
    if (!el || !g) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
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
      drawSpeedLines(g, w, h, shotFocus(w, h), calm ? 9 : (now - start) / 1000 - SHOT_LAND, color);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [color]);

  if (!text) return null;
  const name = fever || !def ? tr(FEVER_TEXT.name.zh, FEVER_TEXT.name.en) : enemyName(def);
  const line = tr(text.line.zh, text.line.en);
  return (
    <div
      className={`bossintro ${leaving ? "leaving" : ""}`}
      style={{ "--boss": color, "--em": textEms(name, 0.62), "--lem": textEms(line, 0.56), "--land": `${SHOT_LAND}s` } as CSSProperties}
      onPointerDown={onSkip}
    >
      <canvas ref={canvas} className="bi-lines" aria-hidden />
      <div className="bi-bar top" />
      <div className="bi-bar bottom" />
      <div className="bi-text">
        <div className="bi-title">{tr(text.title.zh, text.title.en)}</div>
        <div className="bi-name"><span>{name}</span></div>
        <div className="bi-line">{line}</div>
      </div>
      <div className="bi-flash" />
      <div className="bi-skip">{touch ? tr("点一下跳过", "Tap to skip") : tr("空格跳过", "Space to skip")}</div>
    </div>
  );
}
