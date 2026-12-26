import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { CatId } from "../game/meta";
import type { Spots } from "./catActs";
import type { Eyes, Face, Mouth } from "./catRoom";

/**
 * A main cat that can move: its portrait taken apart (body without a face, tail, eyes, mouth), with the other
 * eyes and mouths drawn here. Everything is in pixels of the portrait, which is 900 high.
 */
const PICS = import.meta.glob<string>("../assets/cozy/cat_*.webp", { eager: true, query: "?url", import: "default" });
type Box = [x: number, y: number, w: number, h: number];
type Part = "tailedge" | "edge" | "tail" | "body" | "eyes" | "dry" | "mouth";
type Pt = [number, number];

interface Look {
  w: number;
  box: Partial<Record<Part, Box>>;
  /** The tail turns here, and swings this way first. */
  pivot: Pt;
  swing: 1 | -1;
  /** Centre, half width and half height of each eye, and the head's tilt in degrees. */
  eyes: [number, number, number, number][];
  tilt: number;
  /** Middle of the mouth's upper lip, and its size. */
  mouth: [x: number, y: number, k: number];
  line: string;
  lid: string;
  white: string;
  fur: string;
  cheeks: Pt[];
  chest: Pt;
  head: Pt;
  paws: [Pt, Pt];
  /** A close-up for the comic. */
  face: Box;
}

const LOOK: Record<CatId, Look> = {
  happy: {
    w: 567, pivot: [432, 668], swing: 1, tilt: 10,
    box: { edge: [-11, -10, 530, 921], tailedge: [394, 436, 184, 287], tail: [405, 443, 162, 270], body: [0, 0, 510, 900], eyes: [142, 161, 257, 168], mouth: [188, 258, 123, 117] },
    eyes: [[196, 223, 42, 46], [344, 269, 42, 46]], mouth: [254, 288, 1.75], line: "#17120f", lid: "#a5a1a6", white: "#fff", fur: "#fbf5ee", cheeks: [[150, 288], [372, 345]], chest: [262, 505], head: [268, 95], paws: [[62, 300], [345, 440]], face: [0, 60, 540, 440],
  },
  banana: {
    w: 534, pivot: [420, 770], swing: 1, tilt: 6,
    box: { edge: [-11, -11, 492, 922], tailedge: [391, 572, 153, 261], tail: [402, 580, 132, 244], body: [0, 0, 472, 900], eyes: [110, 299, 267, 139], mouth: [201, 388, 56, 47], dry: [110, 299, 267, 133] },
    eyes: [[164, 352, 38, 40], [318, 376, 38, 40]], mouth: [229, 402, 1.25], line: "#17120f", lid: "#f3d9ba", white: "#fff", fur: "#fbe6cb", cheeks: [[128, 408], [334, 440]], chest: [232, 640], head: [318, 12], paws: [[60, 560], [380, 600]], face: [-10, 130, 480, 392],
  },
  handshake: {
    w: 509, pivot: [182, 606], swing: -1, tilt: -13,
    box: { edge: [81, -9, 439, 920], tailedge: [-11, 322, 234, 364], tail: [0, 330, 212, 346], body: [86, 0, 423, 900], eyes: [156, 138, 201, 113], mouth: [202, 208, 129, 77] },
    eyes: [[205, 215, 31, 23], [313, 179, 29, 30]], mouth: [267, 240, 1.3], line: "#a9b6e6", lid: "#1c1f2e", white: "#ffd84d", fur: "#23283b", cheeks: [[186, 252], [342, 214]], chest: [285, 470], head: [235, 70], paws: [[212, 480], [462, 250]], face: [70, 0, 440, 359],
  },
  sigma: {
    w: 564, pivot: [150, 795], swing: -1, tilt: 5,
    box: { edge: [95, -11, 480, 922], tailedge: [-11, 533, 224, 341], tail: [0, 529, 202, 334], body: [101, 0, 463, 900], eyes: [221, 186, 224, 66], mouth: [280, 258, 135, 47] },
    eyes: [[278, 214, 42, 18], [408, 228, 28, 14]], mouth: [371, 263, 1.35], line: "#aab3d6", lid: "#262527", white: "#fff3c9", fur: "#fbf5ee", cheeks: [[262, 246], [430, 256]], chest: [300, 610], head: [300, 95], paws: [[232, 800], [330, 830]], face: [90, 10, 460, 375],
  },
};

/** The cat stands here in the room, this tall (room units). */
export const CAT_AT = { x: 535, y: 706, h: 545 };
const K = CAT_AT.h / 900;
const inRoom = (c: CatId, [x, y]: Pt): Pt => [CAT_AT.x + (x - LOOK[c].w / 2) * K, CAT_AT.y - (900 - y) * K];
export const spotsOf = (c: CatId): Spots => {
  const l = LOOK[c];
  return { chest: inRoom(c, l.chest), mouth: inRoom(c, [l.mouth[0], l.mouth[1]]), head: inRoom(c, l.head), paw: inRoom(c, l.paws[0]), paw2: inRoom(c, l.paws[1]), feet: [CAT_AT.x, CAT_AT.y] };
};
export const catBox = (c: CatId): CSSProperties => ({ "--x": CAT_AT.x - (LOOK[c].w / 2) * K, "--y": CAT_AT.y - CAT_AT.h, "--w": LOOK[c].w * K, "--h": CAT_AT.h }) as CSSProperties;

function Pic({ cat, part }: { cat: CatId; part: Part }) {
  const b = LOOK[cat].box[part];
  return b ? <image href={PICS[`../assets/cozy/cat_${cat}_${part}.webp`]} x={b[0]} y={b[1]} width={b[2]} height={b[3]} /> : null;
}

function EyesOf({ cat, kind }: { cat: CatId; kind: Eyes }) {
  const l = LOOK[cat];
  if (kind === "open" || kind === "dry" || kind === "half")
    return (
      <>
        <Pic cat={cat} part={kind !== "open" && l.box.dry ? "dry" : "eyes"} />
        {kind === "half" && l.eyes.map(([x, y, w, h], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${l.tilt})`}>
            <path d={`M${-w * 1.18} ${h * 0.02}V${-h * 1.35}H${w * 1.18}V${h * 0.02}Z`} fill={l.lid} style={{ clipPath: `ellipse(${w * 1.16}px ${h * 1.24}px at 50% 100%)` }} />
            <path d={`M${-w * 1.16} 0Q0 ${-h * 0.18} ${w * 1.16} 0`} fill="none" stroke={cat === "happy" || cat === "banana" ? l.line : "#07080d"} strokeWidth="7" strokeLinecap="round" />
          </g>
        ))}
      </>
    );
  return (
    <>
      {l.eyes.map(([x, y, w, h0], i) => {
        const h = Math.max(h0, 22);
        return (
          <g key={i} transform={`translate(${x} ${y}) rotate(${l.tilt})`} fill="none" stroke={l.line} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
            {kind === "shut" && <path d={`M${-w} 0Q0 ${h * 0.75} ${w} 0`} />}
            {kind === "joy" && <path d={`M${-w} ${h * 0.35}Q0 ${-h * 0.85} ${w} ${h * 0.35}`} />}
            {kind === "wide" && (
              <>
                <ellipse rx={w * 1.05} ry={h * 1.12} fill={l.white} stroke="#14100f" strokeWidth="6" />
                <circle r={h * 0.27} fill="#14100f" stroke="none" />
              </>
            )}
          </g>
        );
      })}
    </>
  );
}

function MouthOf({ cat, kind }: { cat: CatId; kind: Mouth }) {
  const l = LOOK[cat];
  if (kind === "own") return <Pic cat={cat} part="mouth" />;
  const [x, y, k] = l.mouth;
  const line = cat === "sigma" ? "#17120f" : l.line;
  return (
    <g transform={`translate(${x} ${y}) rotate(${l.tilt}) scale(${k})`} fill="none" stroke={line} strokeWidth={4.5 / k + 0.6} strokeLinecap="round" strokeLinejoin="round">
      {kind === "open" && <path d="M-13 7Q-12 32 0 33Q12 32 13 7Q6 11 0 3Q-6 11 -13 7Z" fill="#a63140" />}
      {kind === "open" && <path d="M-8 24Q0 14 8 24Q5 31 0 31Q-5 31 -8 24Z" fill="#ff8d8d" stroke="none" />}
      {(kind === "smile" || kind === "open") && <path d="M-19 1Q-10 15 0 3Q10 15 19 1" />}
      {kind === "flat" && <path d="M-11 6H11" />}
      {kind === "sad" && <path d="M-13 13Q-7 5 0 4Q7 5 13 13" />}
      {kind === "o" && <ellipse cy="14" rx="8" ry="10" fill="#a63140" />}
    </g>
  );
}

/** Eyes shut for a moment every few seconds. */
function useBlink(): boolean {
  const [shut, setShut] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setShut(!shut), shut ? 130 : 1900 + Math.random() * 3200);
    return () => window.clearTimeout(t);
  }, [shut]);
  return shut;
}

export function CatFigure({ cat, face, close, className = "", style }: { cat: CatId; face: Face; close?: boolean; className?: string; style?: CSSProperties }) {
  const l = LOOK[cat];
  const blink = useBlink() && ["open", "dry", "half"].includes(face.eyes);
  return (
    <svg className={`catfig ${className}`} style={style} viewBox={close ? l.face.join(" ") : `0 0 ${l.w} 900`} preserveAspectRatio={close ? "xMidYMid slice" : "xMidYMax meet"} aria-hidden>
      {(["tailedge", "edge", "tail"] as const).map((p) => (
        <g key={p} className={p === "edge" ? "" : "cat-tail"} style={{ transformOrigin: `${l.pivot[0]}px ${l.pivot[1]}px`, "--swing": l.swing } as CSSProperties}><Pic cat={cat} part={p} /></g>
      ))}
      <Pic cat={cat} part="body" />
      {face.blush && l.cheeks.map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="27" ry="14" transform={`rotate(${l.tilt} ${x} ${y})`} fill="#ff5f86" opacity={cat === "handshake" || cat === "sigma" ? 0.5 : 0.38} />)}
      <EyesOf cat={cat} kind={blink ? "shut" : face.eyes} />
      <MouthOf cat={cat} kind={face.mouth} />
    </svg>
  );
}

/** Two paws in front of whatever the cat is holding at its chest, or at `y`. */
export function CatPaws({ cat, half = 74, high, children }: { cat: CatId; half?: number; high?: boolean; children?: ReactNode }) {
  const l = LOOK[cat];
  const [x, y] = high ? [l.mouth[0], l.mouth[1] + 70] : l.chest;
  const ink = "#17120f";
  return (
    <svg className="catfig" viewBox={`0 0 ${l.w} 900`} aria-hidden>
      {children}
      {[-1, 1].map((d) => (
        <g key={d} transform={`translate(${x + d * half} ${y + 26}) scale(${d} 1) rotate(-14)`} stroke={ink} strokeWidth="6" strokeLinejoin="round" strokeLinecap="round">
          <path d="M44 34C50 4 24 -30 -8 -30C-38 -30 -48 -8 -42 10C-37 28 -18 34 -2 34Z" fill={l.fur} />
          <path d="M-22 26V10M-2 30V12" fill="none" stroke={cat === "handshake" ? "#6f7fb5" : ink} strokeWidth="5" />
        </g>
      ))}
    </svg>
  );
}

/** Yarn wound around a cat. */
export function YarnWrap({ cat }: { cat: CatId }) {
  const [x, y] = LOOK[cat].chest;
  const d = `M${x - 150} ${y - 90}Q${x} ${y - 20} ${x + 150} ${y - 110}M${x - 160} ${y - 20}Q${x + 10} ${y + 70} ${x + 160} ${y - 40}M${x - 140} ${y + 70}Q${x} ${y + 140} ${x + 170} ${y + 40}M${x - 150} ${y - 90}Q${x - 210} ${y - 40} ${x - 160} ${y - 20}M${x + 160} ${y - 40}Q${x + 220} ${y} ${x + 170} ${y + 40}`;
  return (
    <svg className="catfig yarnwrap" viewBox={`0 0 ${LOOK[cat].w} 900`} fill="none" strokeLinecap="round" aria-hidden>
      <path d={d} stroke="#14123a" strokeWidth="19" />
      <path d={d} stroke="#ff7fae" strokeWidth="11" />
    </svg>
  );
}
