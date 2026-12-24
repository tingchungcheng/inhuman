import { useEffect, useRef, type CSSProperties } from "react";
import { SHOT_LAND, shotFocus } from "../game/bossShot";
import { bossIntro } from "../game/content/bossIntros";
import { ENEMY_BY_ID } from "../game/content/enemies";
import { enemyColor, enemyName } from "../i18n/content";
import { tr } from "../i18n/lang";
import { textEms } from "./textEms";
import { useTouch } from "./touch";

const INK = "#1d1530";
/** The speed lines are redrawn this often, like the frames of a cartoon. */
const LINES_MS = 70;

/**
 * The entrance of a boss, on top of the close-up the game camera makes:
 * black bars, speed lines running at the boss, then nickname, name and a joke
 * slam in one after the other. A tap or a key skips it.
 */
export function BossIntro({ defId, leaving, onSkip }: { defId: string; leaving: boolean; onSkip: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const touch = useTouch();
  const def = ENEMY_BY_ID[defId]!;
  const color = enemyColor(def);
  const text = bossIntro(defId);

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
      drawSpeedLines(g, w, h, calm ? 9 : (now - start) / 1000 - SHOT_LAND, color);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [color]);

  if (!text) return null;
  const name = enemyName(def);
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

/** Wedges that run from the edges towards the boss. `since`: seconds after it landed. */
function drawSpeedLines(g: CanvasRenderingContext2D, w: number, h: number, since: number, color: string): void {
  const f = shotFocus(w, h);
  const [cx, cy] = [w * f.x, h * f.y];
  const far = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 1.05;
  // the lines close in while the boss falls, jump back when it lands, and settle around it
  const hit = since < 0 ? 0 : Math.exp(-since * 3.5);
  const clear = Math.min(w, h) * (since < 0 ? 0.62 : 0.4 - 0.12 * hit);
  g.clearRect(0, 0, w, h);

  const shade = g.createRadialGradient(cx, cy, clear * 0.9, cx, cy, far);
  shade.addColorStop(0, "rgba(29, 21, 48, 0)");
  shade.addColorStop(0.5, "rgba(29, 21, 48, 0.55)");
  shade.addColorStop(1, "rgba(29, 21, 48, 0.85)");
  g.fillStyle = shade;
  g.fillRect(0, 0, w, h);

  const n = since < 0 ? 80 : 130;
  for (let i = 0; i < n; i++) {
    const a = ((i + Math.random()) / n) * Math.PI * 2;
    const wide = ((0.25 + Math.random() ** 2) * (1 + hit * 1.2) * Math.PI) / n;
    const tip = clear * (1 + Math.random() * 0.75);
    g.fillStyle = i % 5 === 0 ? color : i % 5 < 3 ? "#ffffff" : INK;
    g.globalAlpha = i % 5 === 0 ? 0.85 : 0.75;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * tip, cy + Math.sin(a) * tip);
    g.lineTo(cx + Math.cos(a - wide) * far, cy + Math.sin(a - wide) * far);
    g.lineTo(cx + Math.cos(a + wide) * far, cy + Math.sin(a + wide) * far);
    g.fill();
  }
  g.globalAlpha = 1;
}
