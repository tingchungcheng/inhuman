import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { CatId } from "../game/meta";
import type { Spots } from "./catActs";
import { BOXES, LOOK, MARK, poseOf, type Expr, type Eye, type Look, type Mark, type Part, type Pose, type Pt } from "./catFaces";

/**
 * A main cat that can move: its portrait taken apart (tail, body, head, two ears), and its eyes and mouth drawn
 * from numbers (catFaces.ts). Everything is in pixels of the portrait, which is 900 high.
 */
const PICS = import.meta.glob<string>("../assets/cozy/cat_*.webp", { eager: true, query: "?url", import: "default" });

/** The cat stands here in the room, this tall (room units). */
export const CAT_AT = { x: 600, y: 706, h: 545 };
const K = CAT_AT.h / 900;
const inRoom = (c: CatId, [x, y]: Pt): Pt => [CAT_AT.x + (x - LOOK[c].w / 2) * K, CAT_AT.y - (900 - y) * K];
export const spotsOf = (c: CatId): Spots => {
  const l = LOOK[c];
  return { chest: inRoom(c, l.chest), mouth: inRoom(c, l.mouth.at), head: inRoom(c, l.crown), paw: inRoom(c, l.paws[0]), paw2: inRoom(c, l.paws[1]), feet: [CAT_AT.x, CAT_AT.y] };
};
export const catBox = (c: CatId): CSSProperties => ({ "--x": CAT_AT.x - (LOOK[c].w / 2) * K, "--y": CAT_AT.y - CAT_AT.h, "--w": LOOK[c].w * K, "--h": CAT_AT.h }) as CSSProperties;

function Pic({ cat, part }: { cat: CatId; part: Part }) {
  const b = BOXES[cat][part];
  return b ? <image href={PICS[`../assets/cozy/cat_${cat}_${part}.webp`]} x={b[0]} y={b[1]} width={b[2]} height={b[3]} {...{ decoding: "sync" }} /> : null;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const n = (v: number) => Math.round(v * 10) / 10;

/** The two lids of an eye as curves; `th` moves the upper one out, for the thickness of the lashes. */
function lids(e: Eye, p: Pose, open: number, th = 0) {
  const shut = p.arc * (e.up + e.down) * (p.arc < 0 ? 0.42 : 0.3);
  const o = Math.min(open, 1);
  const lean = p.slant * e.out * Math.min(1, open * 2);
  const up = mix(shut, (-4 / 3) * e.up * Math.max(1, open), o) - (th * 4) / 3;
  const low = mix(shut, (4 / 3) * e.down * p.low, o);
  const x = e.w * e.k;
  // the outer end goes down when sad and up when cross
  return { up: [`${n(-x)} ${n(up - lean)}`, `${n(x)} ${n(up + lean)}`] as const, low: [`${n(-x)} ${n(low)}`, `${n(x)} ${n(low)}`] as const };
}

function Iris({ l, e, p, id }: { l: Look; e: Eye; p: Pose; id: string }) {
  const [ix, iy, rx, ry] = e.iris;
  const x = ix + p.lookX * e.w * 0.3;
  const y = iy + p.lookY * e.up * (l.kind === "cool" ? 0.6 : 0.2);
  // light falls from the same side on both eyes, whatever way they are turned
  const glint = (gx: number, gy: number, r: number, o = 1) => <ellipse cx={gx} cy={gy} rx={r} ry={r * 1.1} fill="#fff" opacity={o} />;
  if (l.kind === "slit") {
    const w = rx * p.pupil;
    return (
      <>
        <rect x="-60" y="-60" width="120" height="120" fill="#ffdb63" />
        <path d={`M-60 -60H60V${-e.up * 0.35}Q0 ${-e.up * 0.75} -60 ${-e.up * 0.2}Z`} fill="#dc8c2c" />
        <g transform={`translate(${n(x)} ${n(y)}) rotate(${-e.tilt * 0.6 - 10}) scale(${p.iris})`}>
          <path d={`M0 ${-ry}C${n(w * 1.5)} ${-ry * 0.4} ${n(w * 1.5)} ${ry * 0.4} 0 ${ry}C${n(-w * 1.5)} ${ry * 0.4} ${n(-w * 1.5)} ${-ry * 0.4} 0 ${-ry}Z`} fill="#050508" />
          {glint(6, -ry * 0.42, 5)}
          {p.shine > 0.02 && glint(-7, ry * 0.3, 3 * p.shine, p.shine)}
        </g>
      </>
    );
  }
  if (l.kind === "cool")
    return (
      <>
        <rect x="-60" y="-60" width="120" height="120" fill="#ffe9ae" />
        <path d="M-60 -60H60V-4Q0 -9 -60 -2Z" fill="#e0ae5c" opacity="0.75" />
        <g transform={`translate(${n(x)} ${n(y)}) scale(${p.iris})`}>
          <ellipse rx={rx} ry={ry} fill="#e3a53c" />
          <ellipse rx={rx * 0.62 * Math.min(1.35, p.pupil)} ry={ry * 0.78} fill="#0a0a0c" />
          {glint(-rx * 0.35, -ry * 0.18, 3.1)}
          {glint(rx * 0.42, -ry * 0.12, 1.9, 0.8)}
        </g>
      </>
    );
  const c = l.lash.flick > 5 ? { edge: "#0b2b26", top: "#0c3f38", mid: "#1c8f74", low: "#66e0ae", pupil: "#06231f", ray: "#3cc296" } : { edge: "#1c0d07", top: "#3a1a0c", mid: "#b1661c", low: "#ffc557", pupil: "#100907", ray: "#e39a38" };
  const mid = l.lash.flick > 5;
  return (
    <>
      <rect x="-70" y="-70" width="140" height="140" fill="#fff" />
      <path d={`M-70 -70H70V${-e.up * 0.3}Q0 ${-e.up * 1.15} -70 ${-e.up * 0.3}Z`} fill="#d6cfd8" />
      <g transform={`translate(${n(x)} ${n(y)}) rotate(${-e.tilt}) scale(${p.iris})`}>
        <clipPath id={id}><ellipse rx={rx} ry={ry} /></clipPath>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1"><stop offset="0.12" stopColor={c.top} /><stop offset="0.52" stopColor={c.mid} /><stop offset="0.95" stopColor={c.low} /></linearGradient>
        <g clipPath={`url(#${id})`}>
          <rect x={-rx} y={-ry} width={rx * 2} height={ry * 2} fill={`url(#${id}g)`} />
          {[-62, -38, -14, 14, 38, 62].map((a) => <path key={a} d={`M-2.4 ${ry * 0.5}L0 ${ry * 0.98}L2.4 ${ry * 0.5}Z`} transform={`rotate(${a})`} fill={c.ray} opacity="0.75" />)}
          <ellipse cy={ry * 0.98} rx={rx * 0.7} ry={ry * 0.32} fill={c.low} opacity="0.8" />
          <ellipse rx={rx * 0.44} ry={ry * 0.46} fill={c.pupil} />
          {p.wet > 0.02 && <path d={`M-50 50V${ry * 0.6}Q${-rx * 0.5} ${ry * 0.38} 0 ${ry * 0.6}T50 ${ry * 0.54}V50Z`} fill="#e4fff8" opacity={0.6 * p.wet} />}
        </g>
        <ellipse rx={rx} ry={ry} fill="none" stroke={c.edge} strokeWidth="2.6" />
        {p.shine > 0.02 && <path d="M0 -21Q3 -4 17 0Q3 4 0 21Q-3 4 -17 0Q-3 -4 0 -21Z" transform={`translate(0 5) scale(${n(p.shine * 10) / 10})`} fill="#ffdf33" stroke="#fff6bd" strokeWidth="1.2" />}
        {glint(mid ? 1 : rx * 0.4, -ry * 0.54, mid ? 9.4 : 9)}
        {glint(mid ? rx * 0.34 : rx * 0.05, -ry * 0.2, 2.8)}
        {glint(-rx * 0.58, ry * 0.44, 3.4 + p.wet * 2, 0.85)}
        {glint(rx * 0.52, ry * 0.5, 2.4 + p.wet, 0.7)}
      </g>
    </>
  );
}

function EyeOf({ l, e, p, open, id }: { l: Look; e: Eye; p: Pose; open: number; id: string }) {
  const { up, low } = lids(e, p, open);
  const back = lids(e, p, open, l.lash.t * mix(0.75, 1, Math.min(1, open))).up;
  const shade = lids(e, p, open, -8).up;
  const w = e.w;
  const tip = l.lash.flick * (open < 0.1 && p.arc < 0 ? 0.4 : 1);
  // lashes: thick over the middle, thin at the inner corner, a little wing at the outer one
  const L = e.out < 0 ? `${-w - tip} ${n(tip * 0.1 - 1)}` : `${-w - 1} 0`;
  const R = e.out < 0 ? `${w + 1} 0` : `${w + tip} ${n(tip * 0.1 - 1)}`;
  const lash = `M${L}C${back[0]} ${back[1]} ${R}C${up[1]} ${up[0]} ${L}Z`;
  const dark = open < 0.12 ? l.shut : l.lash.c;
  return (
    <g transform={`translate(${e.at[0]} ${e.at[1]}) rotate(${e.tilt})`}>
      {open > 0.04 && (
        <>
          <clipPath id={id}><path d={`M${-w} 0C${up[0]} ${up[1]} ${w} 0C${low[1]} ${low[0]} ${-w} 0Z`} /></clipPath>
          <g clipPath={`url(#${id})`}>
            <Iris l={l} e={e} p={p} id={`${id}i`} />
            {/* the lid throws a soft shadow on the eye */}
            <path d={`M${-w} 0C${up[0]} ${up[1]} ${w} 0C${shade[1]} ${shade[0]} ${-w} 0Z`} fill="#1a1030" opacity="0.2" />
          </g>
          <path d={`M${-w} 0C${low[0]} ${low[1]} ${w} 0`} fill="none" stroke={l.lash.c} strokeWidth="2.6" opacity={Math.min(1, l.lash.low + (1 - p.low))} />
        </>
      )}
      <path d={lash} fill={dark} stroke={dark} strokeWidth="1.6" strokeLinejoin="round" />
      {l.lash.flick > 5 && l.kind === "round" && [0.12, 0.24].map((t, k) => {
        // two more lashes near the outer corner, wherever the lid is now
        const [a, b] = [back[0], back[1]].map((q) => q.split(" ").map(Number) as Pt) as [Pt, Pt];
        const s = e.out < 0 ? t : 1 - t;
        const at = (i: 0 | 1, s: number) => (1 - s) ** 3 * (i ? 0 : -w) + 3 * (1 - s) ** 2 * s * a[i] + 3 * (1 - s) * s * s * b[i] + s ** 3 * (i ? 0 : w);
        const [x, y] = [at(0, s), at(1, s)];
        const [x1, y1, x2, y2] = [at(0, s - 0.05), at(1, s - 0.05) + 1, at(0, s + 0.05), at(1, s + 0.05) + 1];
        const long = k ? 9 : 12;
        const down = open < 0.1 ? 0.35 : k ? -0.75 : -0.35;
        return <path key={t} d={`M${n(x1)} ${n(y1)}Q${n(x + e.out * long * 0.5)} ${n(y + down * long * 0.3)} ${n(x + e.out * long)} ${n(y + down * long)}Q${n(x + e.out * long * 0.4)} ${n(y + down * long * 0.2)} ${n(x2)} ${n(y2)}Z`} fill={dark} />;
      })}
    </g>
  );
}

function MouthOf({ l, p, id }: { l: Look; p: Pose; id: string }) {
  const m = l.mouth;
  if (p.oh > 0.5)
    return (
      <g transform={`translate(${m.at[0]} ${n(m.at[1] + p.oh * 0.75)}) rotate(${m.tilt})`}>
        <path d={`M0 ${n(-p.oh * 0.75)}V${n(-m.nose - p.oh * 0.6)}`} stroke={m.c} strokeWidth={m.t * 0.6} strokeLinecap="round" />
        <path d={`M0 ${-p.oh}C${n(p.oh * 0.75)} ${-p.oh} ${n(p.oh * 0.95)} ${p.oh} 0 ${p.oh}C${n(-p.oh * 0.95)} ${p.oh} ${n(-p.oh * 0.75)} ${-p.oh} 0 ${-p.oh}Z`} fill="#b8433f" stroke={m.c} strokeWidth={m.t} />
        <ellipse cy={n(p.oh * 0.45)} rx={n(p.oh * 0.4)} ry={n(p.oh * 0.35)} fill="#ff8f8c" />
      </g>
    );
  if (p.mw < 0.05) return null;
  const wl = m.l * p.mw;
  const wr = m.r * p.mw;
  const side = (w: number) => `C${n(w * 0.3)} ${n(p.ms)} ${n(w * 0.72)} ${n(p.ms * 0.95 - p.mc * 0.3)} ${n(w)} ${n(-p.mc)}`;
  const line = `M0 0${side(-wl)}M0 0${side(wr)}`;
  const s = Math.min(1, (m.l + m.r) / 60);
  const jaw = `M${n(-wl * 0.86)} ${n(p.ms * 0.45 - p.mc * 0.5)}C${n(-wl * 0.72)} ${n(p.ms * 0.95)} ${n(-wl * 0.3)} ${n(p.ms)} 0 0C${n(wr * 0.3)} ${n(p.ms)} ${n(wr * 0.72)} ${n(p.ms * 0.95)} ${n(wr * 0.86)} ${n(p.ms * 0.45 - p.mc * 0.5)}C${n(wr * 0.8)} ${n(p.mo * 0.95 + p.ms)} ${n(wr * 0.35)} ${n(p.mo * 1.2 + p.ms)} ${n((wr - wl) * 0.1)} ${n(p.mo * 1.2 + p.ms)}C${n(-wl * 0.4)} ${n(p.mo * 1.2 + p.ms)} ${n(-wl * 0.8)} ${n(p.mo * 0.95 + p.ms)} ${n(-wl * 0.86)} ${n(p.ms * 0.45 - p.mc * 0.5)}Z`;
  return (
    <g transform={`translate(${m.at[0]} ${m.at[1]}) rotate(${m.tilt})`} stroke={m.c} strokeWidth={m.t} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d={`M0 0V${-m.nose}`} strokeWidth={m.t * 0.6} />
      {p.mo > 1 && (
        <>
          <clipPath id={id}><path d={jaw} /></clipPath>
          <path d={jaw} fill="#b03f47" stroke="none" />
          <g clipPath={`url(#${id})`} stroke="none">
            <ellipse cx={n((wr - wl) * 0.1)} cy={n(p.mo * 1.35 + p.ms)} rx={n((wl + wr) * 0.34)} ry={n(p.mo * 0.8)} fill="#ff8f8c" />
            {p.mo > 20 && s === 1 && <path d={`M${n(-wl * 0.6)} ${n(p.ms * 0.7)}l5 12l7 -10zM${n(wr * 0.5)} ${n(p.ms * 0.7)}l7 11l5 -11z`} fill="#fff" />}
          </g>
          <path d={jaw} strokeWidth={m.t * 0.8} />
        </>
      )}
      <path d={line} />
    </g>
  );
}

/** An ear folded down: the back of it on top, a little of the inside below. `f` = 0 standing, 1 flat. */
/** The figure is drawn three times: a white sticker edge, a thick ink outline, and the art. */
type Layer = "edge" | "ink" | "art";
const layered = (part: "tail" | "body" | "head" | "earl" | "earr", layer: Layer): Part => (layer === "art" ? part : `${part}${layer}`);

function FoldedEar({ l, i, f, layer }: { l: Look; i: 0 | 1; f: number; layer: Layer }) {
  const { a, b, up, tip } = l.flat!.ears[i];
  const t: Pt = [mix(up[0], tip[0], f), mix(up[1], tip[1], f)];
  const side = i ? 1 : -1;
  const at = (p: Pt, q: Pt, k: number, off: number): Pt => {
    const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
    return [n(p[0] + dx * k + dy * off * side), n(p[1] + dy * k - dx * off * side)];
  };
  const m = at(a, b, 0.52, -0.02);
  const c1 = at(a, t, 0.5, 0.2);
  const c2 = at(t, b, 0.5, 0.1);
  const fold = at(m, t, 0.5, 0.1);
  const outer = `M${a}Q${c1} ${t}Q${c2} ${b}Z`;
  if (layer !== "art") return <path d={outer} fill="none" stroke={layer === "ink" ? "#0d0a14" : "#fff"} strokeWidth={layer === "ink" ? 13 : 35} strokeLinejoin="round" />;
  const tuft = (k: number, len: number) => `L${at(at(m, b, k, 0), t, len, 0.02)}L${at(m, b, k + 0.2, 0)}`;
  return (
    <g stroke={l.flat!.line} strokeWidth="3.6" strokeLinejoin="round" strokeLinecap="round">
      <path d={outer} fill={l.flat!.back} />
      <path d={`M${t}Q${fold} ${m}L${b}Q${c2} ${t}Z`} fill={l.flat!.inner} strokeWidth="2.4" />
      <path d={`M${m}${tuft(0.05, 0.42)}${tuft(0.3, 0.5)}${tuft(0.55, 0.4)}L${b}Z`} fill={l.flat!.tuft ?? l.flat!.back} strokeWidth="1.6" />
      <path d={`M${t}Q${c2} ${b}`} fill="none" />
    </g>
  );
}

const MARKS: Record<Mark, { side: 0 | 1; el: ReactNode }> = {
  look: { side: 0, el: <path d="M-10 14Q-8 0 0 -12M6 16Q6 2 14 -8" /> },
  gasp: { side: 1, el: <path d="M-12 -18L6 -36M-2 0H24M-12 18L8 32" strokeWidth="8" stroke="#f0a322" /> },
  glad: { side: 0, el: <path d="M10 -16L-4 -36M-2 0L-24 -8M2 20L-20 24" strokeWidth="8" stroke="#f0a322" /> },
  shy: { side: 0, el: <path d="M8 -26q-14 -4 -16 6M-4 -4q-14 0 -14 10M-2 18q-12 4 -8 14" /> },
  star: { side: 0, el: <path d="M0 -30Q4 -5 24 0Q4 5 0 30Q-4 5 -24 0Q-4 -5 0 -30Z" fill="#ffd12e" stroke="#e09a16" strokeWidth="3" /> },
  huff: { side: 1, el: <path d="M-30 -8L-6 0L-28 10M-6 0C-10 -18 8 -26 16 -14C34 -18 38 4 24 8C28 24 8 28 2 16C-8 18 -14 8 -6 0" fill="#fff" strokeWidth="4" /> },
  heart: { side: 1, el: <path d="M0 22C-30 0 -20 -24 -4 -16Q0 -14 2 -8Q8 -24 22 -16C36 -4 18 12 0 22Z" fill="#ffd3dc" stroke="#e0405e" strokeWidth="5" /> },
};

const DROP = "M0 -11C5 -4 8 0 8 5A8 8 0 0 1 -8 5C-8 0 -5 -4 0 -11Z";

/** A cat's face on its way to `to`: a hint of a move the other way first, then there and a touch too far. */
const ease = (t: number) => {
  const c = 1.1 * 1.525;
  return t < 0.5 ? ((2 * t) ** 2 * ((c + 1) * 2 * t - c)) / 2 : ((2 * t - 2) ** 2 * ((c + 1) * (t * 2 - 2) + c) + 2) / 2;
};
const TURN_MS = 340;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Mood changes, blinks and ear twitches, all in one place; nothing runs while the cat keeps still. */
function useFace(cat: CatId, mood: Expr) {
  const [, draw] = useState(0);
  const live = useRef({ pose: poseOf(cat, mood), blink: 0, twitch: [0, 0] as Pt });
  const first = useRef(true);
  const run = (ms: number, step: (t: number) => void, then?: () => void) => {
    let raf = 0;
    const from = performance.now();
    const tick = () => {
      const t = Math.min(1, (performance.now() - from) / ms);
      step(t);
      draw((v) => v + 1);
      if (t < 1) raf = requestAnimationFrame(tick);
      else then?.();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  };
  useEffect(() => {
    if (first.current) return void (first.current = false);
    const a = { ...live.current.pose };
    const b = poseOf(cat, mood);
    if (calm()) {
      live.current.pose = b;
      return draw((v) => v + 1);
    }
    return run(TURN_MS, (t) => {
      const e = ease(t);
      const p = {} as Pose;
      for (const k of Object.keys(b) as (keyof Pose)[]) p[k] = k.startsWith("head") || k.startsWith("ear") ? mix(a[k], b[k], e) : mix(a[k], b[k], Math.min(1, Math.max(0, e)));
      live.current.pose = p;
    });
  }, [cat, mood]);
  useEffect(() => {
    if (calm()) return;
    let stop = () => {};
    let t1 = 0;
    let t2 = 0;
    let stopEar = () => {};
    const blink = (soon = false) => {
      t1 = window.setTimeout(() => {
        stop = run(190, (t) => (live.current.blink = t < 0.4 ? t / 0.4 : t < 0.55 ? 1 : (1 - t) / 0.45), () => blink(!soon && Math.random() < 0.2));
      }, soon ? 90 : 2200 + Math.random() * 3400);
    };
    const twitch = () => {
      t2 = window.setTimeout(() => {
        const i = Math.random() < 0.5 ? 0 : 1;
        stopEar = run(260, (t) => (live.current.twitch[i] = Math.sin(t * Math.PI * 2) * 7 * (1 - t)), twitch);
      }, 2600 + Math.random() * 5000);
    };
    blink();
    twitch();
    return () => (window.clearTimeout(t1), window.clearTimeout(t2), stop(), stopEar());
  }, []);
  return live.current;
}

const turn = (deg: number, [x, y]: Pt) => `rotate(${n(deg)} ${x} ${y})`;

/** `hold` = drawn between the body and the head, so the cat rests its chin on it; a paw or the peel lies over it. */
export function CatFigure({ cat, mood, view, hold, signs, headOnly, className = "", style }: { cat: CatId; mood: Expr; view?: "face" | "close" | "bust"; hold?: ReactNode; signs?: boolean; headOnly?: boolean; className?: string; style?: CSSProperties }) {
  const l = LOOK[cat];
  const id = useId();
  const { pose: p, blink, twitch } = useFace(cat, mood);
  const open = p.open * (1 - blink);
  // a blink closes downwards, also in a cat that would smile with its eyes
  const face = blink > 0 ? { ...p, arc: 0.7 } : p;
  const head = `translate(0 ${n(p.headY)}) ${turn(p.head, l.neck)}`;
  const fold = (i: 0 | 1) => (l.flat ? Math.max(0, i ? p.earR : p.earL) / 13 : 0);
  const mark = MARK[mood];
  const ear = (i: 0 | 1) => turn((i ? 1 : -1) * ((i ? p.earR : p.earL) + twitch[i]) * l.earMax, l.ears[i]);
  const tail = { transformOrigin: `${l.tail.pivot[0]}px ${l.tail.pivot[1]}px`, "--swing": l.tail.swing } as CSSProperties;
  const skull = (layer: Layer) => (
    <g transform={head}>
      <g className="cat-head">
        {([0, 1] as const).map((i) => fold(i) > 0.4 ? <FoldedEar key={i} l={l} i={i} f={fold(i)} layer={layer} /> : <g key={i} transform={ear(i)}><Pic cat={cat} part={layered(i ? "earr" : "earl", layer)} /></g>)}
        <Pic cat={cat} part={layered("head", layer)} />
        {layer === "art" && l.flat?.behind?.map((b, i) => fold(i as 0 | 1) > 0.4 && <g key={i}>{b.d && <path d={b.d} fill={b.fill} />}<path d={b.line} fill="none" stroke={l.flat!.line} strokeWidth="3.8" strokeLinecap="round" /></g>)}
        {layer === "art" && (
          <>
            {p.blush > 0.02 && l.cheeks.map(([x, y], i) => (
              <g key={i} transform={`translate(${x} ${y}) rotate(${l.eyes[i]!.tilt * 0.6})`} opacity={p.blush * (l.kind === "round" ? 0.75 : 0.6)}>
                <radialGradient id={`${id}b${i}`}><stop offset="0.2" stopColor={l.blush} /><stop offset="1" stopColor={l.blush} stopOpacity="0" /></radialGradient>
                <ellipse rx="34" ry="19" fill={`url(#${id}b${i})`} />
                {p.blush > 0.6 && <path d="M-13 6l6 -12M-3 7l6 -12M7 6l6 -12" stroke="#e2486f" strokeWidth="2.6" strokeLinecap="round" opacity={(p.blush - 0.6) * 2.5} />}
              </g>
            ))}
            {l.eyes.map((e, i) => <EyeOf key={i} l={l} e={e} p={face} open={open} id={`${id}e${i}`} />)}
            {l.brows?.map(([x, y], i) => <path key={i} transform={`translate(${x} ${n(y + p.brow)}) rotate(${n((i ? 1 : -1) * (p.slant * (p.slant < 0 ? (i ? 3.4 : 2.2) : 0.8) + 3))})`} d={i ? "M-11 -10Q-5 4 12 9Q-2 7 -11 -10Z" : "M14 -5Q2 5 -13 4Q3 2 14 -5Z"} fill="#33221a" stroke="#33221a" strokeWidth="1.4" />)}
            {p.grin > 0.02 && <g opacity={p.grin}><Pic cat={cat} part="grin" /></g>}
            <MouthOf l={l} p={p} id={`${id}m`} />
            {p.tears > 0.02 && l.eyes.map((e, i) => (
              <g key={i} transform={`translate(${n(e.at[0] + e.out * e.w * 0.82)} ${e.at[1] + e.down * 0.98})`}>
                <g className="cat-tear" style={{ animationDelay: `${i * 0.7}s` }}>
                  <path d={DROP} transform={`scale(${n(0.75 + p.tears * 0.55)})`} fill="#bdf0ff" stroke="#57bfe8" strokeWidth="1.8" opacity={Math.min(1, p.tears * 2)} />
                  <ellipse cx="-2.5" cy="3" rx="2" ry="3.2" fill="#fff" />
                </g>
              </g>
            ))}
          </>
        )}
      </g>
    </g>
  );
  if (headOnly) {
    const [x0, y0, x1, y1] = (["head", "earl", "earr"] as const).map((k) => BOXES[cat][k]!).reduce((a, b) => [Math.min(a[0]!, b[0]), Math.min(a[1]!, b[1]), Math.max(a[2]!, b[0] + b[2]), Math.max(a[3]!, b[1] + b[3])], [999, 999, 0, 0]) as [number, number, number, number];
    return <svg className={className} viewBox={`${x0 - 12} ${y0 - 12} ${x1 - x0 + 24} ${y1 - y0 + 24}`} aria-hidden>{skull("ink")}{skull("art")}</svg>;
  }
  return (
    <svg className={`catfig ${className}`} style={style} viewBox={view ? l[view].join(" ") : `0 0 ${l.w} 900`} preserveAspectRatio={view ? "xMidYMid slice" : "xMidYMax meet"} aria-hidden>
      {(["edge", "ink"] as const).map((layer) => (
        <g key={layer}>
          <g className="cat-tail" style={tail}><Pic cat={cat} part={layered("tail", layer)} /></g>
          <Pic cat={cat} part={layered("body", layer)} />
          {skull(layer)}
        </g>
      ))}
      <g className="cat-tail" style={tail}><Pic cat={cat} part="tail" /></g>
      <Pic cat={cat} part="body" />
      {hold && <g transform={`translate(${l.chest[0]} ${l.chest[1]})`}>{hold}</g>}
      {skull("art")}
      {signs && mark && (
        <g transform={`translate(${l.marks[MARKS[mark].side]})`}>
          <g key={mood} className="cat-mark" stroke="#8a5340" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none">{MARKS[mark].el}</g>
        </g>
      )}
      {(hold || cat === "happy") && l.front && <Front cat={cat} id={`${id}f`} />}
    </svg>
  );
}

/** Only the head, for buttons and cards. */
export function CatHead({ cat, mood = "neutral" }: { cat: CatId; mood?: Expr }) {
  return <CatFigure cat={cat} mood={mood} headOnly className="cathead" />;
}

/** The paw, or the peel over Banana Cat's shoulders, drawn again on top. */
function Front({ cat, id }: { cat: CatId; id: string }) {
  return (
    <>
      <clipPath id={id}><path d={LOOK[cat].front} /></clipPath>
      <g clipPath={`url(#${id})`}><Pic cat={cat} part="body" /></g>
    </>
  );
}
/** The same for a toy that lies in front of the whole cat. */
export function CatHug({ cat }: { cat: CatId }) {
  const id = useId();
  return <svg className="catfig" viewBox={`0 0 ${LOOK[cat].w} 900`} aria-hidden><Front cat={cat} id={id} /></svg>;
}

/** Yarn wound around a cat. */
export function YarnWrap({ cat }: { cat: CatId }) {
  const [x, y] = LOOK[cat].chest;
  const d = `M${x - 150} ${y - 60}Q${x} ${y + 10} ${x + 150} ${y - 80}M${x - 160} ${y + 10}Q${x + 10} ${y + 100} ${x + 160} ${y - 10}M${x - 140} ${y + 100}Q${x} ${y + 170} ${x + 170} ${y + 70}M${x - 150} ${y - 60}Q${x - 210} ${y - 10} ${x - 160} ${y + 10}M${x + 160} ${y - 10}Q${x + 220} ${y + 30} ${x + 170} ${y + 70}`;
  return (
    <svg className="catfig yarnwrap" viewBox={`0 0 ${LOOK[cat].w} 900`} fill="none" strokeLinecap="round" aria-hidden>
      <path d={d} stroke="#14123a" strokeWidth="19" />
      <path d={d} stroke="#ff7fae" strokeWidth="11" />
    </svg>
  );
}
