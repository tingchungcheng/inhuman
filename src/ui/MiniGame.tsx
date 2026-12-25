import { useEffect, useMemo, useReducer, useRef } from "react";
import { audio } from "../audio/engine";
import { Random } from "../game/core/Random";
import type { EventDef } from "../game/content/types";
import { CONE_SECONDS, createMiniGame, GATE_NEED, GATE_TOTAL, GateGame, TEA_NEED, TEA_SECONDS, TeaGame, ConeGame, type MiniGame } from "../game/minigames";
import { eventName, eventQuestion } from "../i18n/content";
import { tr } from "../i18n/lang";
import { Btn } from "./Button";
import { Ico, useLook } from "./Ico";
import { drawMiniGame, H, loadArt, W } from "./miniGameArt";
import { sfx } from "./sfx";
import { useTouch } from "./touch";

/** Kept per pending event, so the pause window does not restart a running game. */
interface Session {
  stage: "intro" | "play" | "result";
  game: MiniGame;
}
const sessions = new WeakMap<object, Session>();

/** Fast tapping must not close the result by accident. */
const RESULT_LOCK_MS = 900;

function howTo(id: MiniGame["id"], touch: boolean, target: number): string {
  if (id === "gate")
    return touch
      ? tr(`有人走进黄格时点一下，不是人就别点。${GATE_TOTAL} 个里对 ${GATE_NEED} 个过关。`, `Tap when a person is on the yellow spot. Leave the others. ${GATE_NEED} of ${GATE_TOTAL} right to pass.`)
      : tr(`有人走进黄格时按空格或点击，不是人就别按。${GATE_TOTAL} 个里对 ${GATE_NEED} 个过关。`, `Press Space or click when a person is on the yellow spot. Leave the others. ${GATE_NEED} of ${GATE_TOTAL} right to pass.`);
  if (id === "tea")
    return touch ? tr("手指左右滑，杯子跟着走。", "Slide your finger and the cup follows.") : tr("用鼠标或 A / D 移动杯子。", "Move the cup with the mouse or A / D.");
  return touch
    ? tr(`${CONE_SECONDS} 秒内点 ${target} 下，两只手一起上。`, `Tap ${target} times in ${CONE_SECONDS} seconds. Use both hands.`)
    : tr(`${CONE_SECONDS} 秒内点击或按空格 ${target} 下。`, `Click or press Space ${target} times in ${CONE_SECONDS} seconds.`);
}

export function MiniGameModal(props: { subject: object; def: EventDef; level: number; onDone: (option: number) => void }) {
  const { def, subject } = props;
  const touch = useTouch();
  const look = useLook();
  const id = def.miniGame!;
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const session = useMemo(() => {
    const old = sessions.get(subject);
    if (old) return old;
    const s: Session = { stage: "intro", game: createMiniGame(id, new Random(Math.floor(Math.random() * 1e9)), props.level, touch) };
    sessions.set(subject, s);
    return s;
  }, [subject]);
  const game = session.game;
  const canvas = useRef<HTMLCanvasElement>(null);
  const art = useMemo(() => loadArt(id, look), [id, look]);
  const pressedAt = useRef(-1e9);
  const resultAt = useRef(0);

  const start = () => {
    if (session.stage !== "intro") return;
    // the way of playing is only certain now: set the cone's target for it
    session.game = createMiniGame(id, new Random(Math.floor(Math.random() * 1e9)), props.level, touch);
    session.stage = "play";
    sfx.start();
    redraw();
  };
  const finish = () => {
    if (session.stage !== "result" || performance.now() - resultAt.current < RESULT_LOCK_MS) return;
    props.onDone(game.won ? 0 : 1);
  };
  const press = () => {
    if (session.stage !== "play" || session.game.won !== null || session.game.t < 0) return;
    pressedAt.current = performance.now();
    session.game.press();
    if (id === "cone") audio.play("hit", { vary: true });
  };

  // one loop for the clock, the picture and the sounds
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let heard = "";
    let shown = "";
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const g = session.game;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (session.stage === "play") g.update(dt);

      const c = canvas.current;
      const ctx = c?.getContext("2d");
      if (c && ctx) {
        const k = look === "pixel" ? 1 : Math.max(1, Math.min(4, (c.clientWidth * window.devicePixelRatio) / W));
        const w = Math.round(W * k);
        const h = Math.round(H * k);
        if (c.width !== w || c.height !== h) [c.width, c.height] = [w, h];
        ctx.setTransform(k, 0, 0, k, 0, 0);
        drawMiniGame(ctx, art, g, (now - pressedAt.current) / 1000);
      }

      if (session.stage !== "play") return;
      const cue = cueOf(g);
      if (cue !== heard) {
        playCue(g, cue);
        heard = cue;
      }
      if (g.won !== null) {
        session.stage = "result";
        resultAt.current = now;
        if (g.won) sfx.right();
        else sfx.wrong();
        window.setTimeout(redraw, RESULT_LOCK_MS);
      }
      const face = `${session.stage} ${cue} ${status(g)}`;
      if (face !== shown) {
        shown = face;
        redraw();
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [session, art, look]);

  // keys; the newest handlers, without listening again on every frame
  const keys = useRef({ press, start, finish });
  keys.current = { press, start, finish };
  useEffect(() => {
    const held = new Set<string>();
    const steer = () => {
      const g = session.game;
      if (g instanceof TeaGame) g.steer = (held.has("KeyD") || held.has("ArrowRight") ? 1 : 0) - (held.has("KeyA") || held.has("ArrowLeft") ? 1 : 0);
    };
    const down = (e: KeyboardEvent) => {
      if (e.code === "Space") e.preventDefault(); // would also click a focused button
      if (e.repeat) return;
      held.add(e.code);
      steer();
      if (e.code === "Space" || e.code === "Enter") {
        keys.current.press();
        if (e.code === "Enter") {
          e.preventDefault();
          keys.current.start();
          keys.current.finish();
        }
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") e.preventDefault();
      held.delete(e.code);
      steer();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [session]);

  /** The cup goes where the pointer is, measured on the table's width. */
  const aim = (e: React.PointerEvent) => {
    const g = session.game;
    const r = canvas.current?.getBoundingClientRect();
    if (g instanceof TeaGame && r) g.aim = (((e.clientX - r.left) / r.width) * W - 20) / (W - 40);
  };

  const { stage } = session;
  const g = session.game;
  const locked = performance.now() - resultAt.current < RESULT_LOCK_MS;
  return (
    <div
      className="overlay"
      onPointerMove={aim}
      onPointerDown={(e) => {
        if (stage !== "play") return;
        e.preventDefault();
        aim(e);
        press();
      }}
    >
      <div className={`modal sheet mg ${stage}`}>
        <h2>{eventName(def)}</h2>
        <div className="mg-view">
          <canvas ref={canvas} className={look} width={W} height={H} />
          {stage === "play" && g.t < 0 && g.t >= -3 && <b key={Math.ceil(-g.t)} className="mg-count">{Math.ceil(-g.t)}</b>}
          {stage === "result" && <b className={`mg-stamp ${g.won ? "ok" : ""}`}>{g.won ? tr("过关！", "PASSED!") : tr("失败", "FAILED")}</b>}
        </div>
        {stage === "intro" ? (
          <p className="mg-how">
            {eventQuestion(def)}
            <br />
            <span>{howTo(id, touch, g instanceof ConeGame ? g.target : 0)}</span>
          </p>
        ) : (
          <Meter g={g} />
        )}
        {stage === "intro" && (
          <div className="mg-btns">
            <Btn variant="main" size="lg" sound="none" hint={touch ? undefined : "Enter"} onClick={start}>{tr("开始", "Start")}</Btn>
            <Btn size="lg" sound="back" onClick={() => props.onDone(-1)}>{tr("走开", "Walk away")}</Btn>
          </div>
        )}
        {stage === "result" && (
          <Btn variant="main" size="lg" hint={touch ? undefined : "Enter"} disabled={locked} onClick={finish}>{tr("继续", "Continue")}</Btn>
        )}
      </div>
    </div>
  );
}

/** Score line under the picture. */
function Meter({ g }: { g: MiniGame }) {
  if (g instanceof GateGame)
    return (
      <div className="mg-pips">
        {Array.from({ length: GATE_TOTAL }, (_, i) => (
          <i key={i} className={i === g.at && g.won === null ? "now" : ""}>{g.marks[i] !== undefined && <Ico n={g.marks[i] ? "right" : "wrong"} />}</i>
        ))}
      </div>
    );
  if (g instanceof TeaGame)
    return <Bars value={g.fill} goal={TEA_NEED} left={`${Math.floor(g.fill * 100)}% / ${TEA_NEED * 100}%`} time={1 - g.t / TEA_SECONDS} seconds={TEA_SECONDS} />;
  if (g instanceof ConeGame) return <Bars value={g.clicks / g.target} left={`${g.clicks} / ${g.target}`} time={1 - g.t / CONE_SECONDS} seconds={CONE_SECONDS} />;
  return null;
}

function Bars(p: { value: number; goal?: number; left: string; time: number; seconds: number }) {
  const time = Math.max(0, Math.min(1, p.time));
  return (
    <div className="mg-bars">
      <b>{p.left}</b>
      <div className="mg-bar"><i style={{ width: `${p.value * 100}%` }} />{p.goal && <u style={{ left: `${p.goal * 100}%` }} />}</div>
      <b><Ico n="stat_time" /> {(time * p.seconds).toFixed(1)}</b>
      <div className="mg-bar time"><i style={{ width: `${time * 100}%` }} /></div>
    </div>
  );
}

/** What the score line shows; the window redraws when it changes. */
const status = (g: MiniGame): string =>
  g instanceof GateGame ? `${g.at} ${g.marks.length}` : g instanceof TeaGame ? `${Math.floor(g.fill * 200)} ${Math.floor(g.t * 10)}` : `${(g as ConeGame).clicks} ${Math.floor(g.t * 10)}`;

/** Names the moment, so its sound plays once. */
function cueOf(g: MiniGame): string {
  if (g.t < -3) return "lift";
  if (g.t < 0) return `count${Math.ceil(-g.t)}`;
  if (g instanceof GateGame) return `gate${g.marks.length}`;
  if (g instanceof TeaGame) return g.catching ? `catch${Math.floor(g.t * 2)}` : "spill";
  return "go";
}
function playCue(g: MiniGame, cue: string): void {
  if (cue === "lift") audio.play("launch");
  else if (cue.startsWith("count")) sfx.blip(1);
  else if (cue === "go" || cue === "gate0") audio.play("open");
  else if (cue.startsWith("gate")) audio.play((g as GateGame).marks.at(-1) ? "pick" : "rankdown");
  else if (cue.startsWith("catch")) audio.play("plop", { rate: 0.8 + (g as TeaGame).fill * 0.7, gain: 0.5 });
  else if (cue === "spill") audio.play("hiss", { gain: 0.6 });
}
