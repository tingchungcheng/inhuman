import type { CatId } from "../game/meta";

/**
 * How the main cats look, as data: where the cut-out pieces of each portrait go, how its eyes and mouth are built,
 * and what it does with them in every mood. The eyes follow the original portraits line by line, so a cat stays
 * the same cat; a mood only moves lids, irises, ears, head and mouth. CatFigure.tsx draws it.
 * A new cat needs its pieces (scripts in the project's cat-corner/source folder) and one entry in each table.
 */
export type Box = [x: number, y: number, w: number, h: number];
export type Pt = [number, number];
export type Part = "tailink" | "bodyink" | "headink" | "earlink" | "earrink" | "tail" | "tailedge" | "body" | "bodyedge" | "head" | "headedge" | "earl" | "earledge" | "earr" | "earredge" | "grin";

export type Expr = "neutral" | "curious" | "surprised" | "happy" | "embarrassed" | "sad" | "excited" | "annoyed" | "sleepy" | "affectionate" | "asleep";
export const EXPRS: Expr[] = ["neutral", "curious", "surprised", "happy", "embarrassed", "sad", "excited", "annoyed", "sleepy", "affectionate", "asleep"];

/** One face in numbers, so that a cat can go smoothly from any mood to any other. */
export interface Pose {
  /** Upper lid: 0 shut, 1 as in the portrait. Lower lid: 1 as in the portrait, less = pushed up by a smile. */
  open: number;
  low: number;
  /** A shut eye: -1 smiles upwards, 1 hangs down asleep. */
  arc: number;
  /** Lids slope: more than 0 is sad, less is cross. */
  slant: number;
  iris: number;
  /** A slit pupil gets rounder. */
  pupil: number;
  lookX: number;
  lookY: number;
  shine: number;
  wet: number;
  tears: number;
  brow: number;
  blush: number;
  /** Mouth: width, corners up (more than 0) or down, how round the two halves are, and how far it is open. */
  mw: number;
  mc: number;
  ms: number;
  mo: number;
  grin: number;
  /** A small round open mouth. */
  oh: number;
  /** Degrees; ears stand up with less than 0 and fold flat with more: 13 is all the way down. */
  head: number;
  headY: number;
  earL: number;
  earR: number;
}
const REST: Pose = { open: 1, low: 1, arc: 1, slant: 0, iris: 1, pupil: 1, lookX: 0, lookY: 0, shine: 0, wet: 0, tears: 0, brow: 0, blush: 0, mw: 0.7, mc: 4, ms: 8, mo: 0, oh: 0, grin: 0, head: 0, headY: 0, earL: 0, earR: 0 };

const MOOD: Record<Expr, Partial<Pose>> = {
  neutral: {},
  curious: { open: 1.06, pupil: 1.35, lookX: 0.6, lookY: -0.2, head: -5, earL: -6, earR: 4, mw: 0.45, mc: 1, ms: 5 },
  surprised: { open: 1.14, low: 1.04, iris: 0.84, pupil: 0.7, headY: -7, earL: -9, earR: -9, brow: -7, mw: 0.3, mc: -2, ms: 0, mo: 9 },
  happy: { open: 0, arc: -1, blush: 0.7, head: 3, earL: 3, earR: 3, mw: 0.85, mc: 7, ms: 12, mo: 13 },
  embarrassed: { open: 0.7, low: 0.9, slant: 5, lookX: 0.9, lookY: 0.45, blush: 1, head: 5, headY: 3, earL: 9, earR: 9, brow: -3, mw: 0.5, mc: -1, ms: 5 },
  sad: { open: 0.74, slant: 13, lookY: 0.4, wet: 1, tears: 0.7, headY: 5, head: 2, earL: 13, earR: 13, brow: -4, mw: 0.7, mc: -8, ms: -4 },
  excited: { open: 1.08, iris: 1.08, pupil: 1.6, shine: 1, lookY: -0.15, blush: 0.5, headY: -5, earL: -9, earR: -9, brow: -5, mw: 1, mc: 7, ms: 12, mo: 24 },
  annoyed: { open: 0.55, low: 0.75, slant: -12, pupil: 0.8, lookX: -0.4, earL: 12, earR: 12, brow: 4, mw: 0.6, mc: -5, ms: -1 },
  sleepy: { open: 0.4, slant: 6, low: 0.95, lookY: 0.35, head: -3, headY: 5, earL: 7, earR: 7, mw: 0.5, mc: 2, ms: 6 },
  affectionate: { open: 0.72, low: 0.6, iris: 1.05, pupil: 1.5, shine: 0.5, blush: 0.75, head: -5, earL: 4, earR: 4, mw: 0.8, mc: 6, ms: 11 },
  asleep: { open: 0, arc: 1, headY: 7, head: 2, earL: 6, earR: 6, mw: 0.5, mc: 2, ms: 6 },
};

/** What makes it this cat: Sigma hardly moves a lid, Banana Cat is always close to tears. */
const OWN: Record<CatId, Partial<Record<Expr, Partial<Pose>>>> = {
  happy: {
    neutral: { mw: 0.8, mc: 6, ms: 12 },
    curious: { head: -7, mo: 5, ms: 8 },
    surprised: { mw: 0, oh: 11 },
    happy: { mw: 1, mo: 30, head: 4 },
    excited: { mo: 58, mc: 9, blush: 0.6 },
    embarrassed: { lookX: -0.8, mw: 0.65, mc: 4, ms: 9 },
    affectionate: { mo: 7 },
  },
  banana: {
    neutral: { mc: -8, ms: -4, mw: 1, brow: -1 },
    curious: { lookX: -0.7, lookY: -0.55, head: 7, earL: -5, earR: 3, mw: 0, oh: 5, brow: -5 },
    surprised: { iris: 0.92, open: 1.1, headY: 0, mw: 0, oh: 12, brow: -7 },
    happy: { mo: 15, mw: 1.15, mc: 5, ms: 6, head: -3, blush: 0.72, brow: -3, slant: -4 },
    embarrassed: { open: 0.82, lookX: -1.3, lookY: 0.15, blush: 1, head: 5, earL: 9, earR: 6, slant: 7, mw: 0.62, mc: -5, ms: -2, brow: -4 },
    sad: { open: 0.82, slant: 11, wet: 1, tears: 1, lookY: 0.25, mw: 1.05, mc: -9, ms: -5, brow: -5, headY: 4 },
    excited: { iris: 1.08, shine: 1, headY: 0, mw: 1.25, mo: 21, mc: 6, ms: 7, blush: 0.72, brow: -7 },
    annoyed: { open: 0.55, low: 0.8, slant: -21, lookX: -0.15, lookY: 0.1, head: 5, blush: 0.3, mw: 0.85, mc: -7, ms: -4, brow: 5, earL: 9, earR: 13 },
    sleepy: { open: 0.42, slant: 6, mw: 0.8 },
    affectionate: { open: 0.62, low: 0.78, slant: 4, lookX: 0.35, lookY: 0.3, head: 9, blush: 0.75, mw: 1.35, mc: 5, ms: 7, brow: -3, shine: 0, earL: 0, earR: 0 },
    asleep: { mc: 3, ms: 5, mw: 1 },
  },
  handshake: {
    neutral: { mw: 0.95, mc: 13, ms: 13 },
    curious: { pupil: 1.9, head: 6, earL: 4, earR: -7, mw: 0.7, mc: 7, ms: 8 },
    surprised: { pupil: 0.55, mw: 0, oh: 7 },
    happy: { mw: 1.05, mc: 16, ms: 16, mo: 0 },
    embarrassed: { lookX: -0.9, mw: 0.7, mc: 5, ms: 4 },
    sad: { mw: 0.55, tears: 0, slant: 22, open: 0.85, pupil: 1.7, lookY: 0.8, head: 5 },
    excited: { grin: 1, mw: 0, pupil: 2.1 },
    annoyed: { mw: 0.6, mc: -3, slant: -4, earL: 9, earR: 9 },
    affectionate: { mw: 0.9, mc: 12, ms: 13, pupil: 2 },
    sleepy: { mw: 0.7, mc: 8, ms: 9 },
    asleep: { mw: 0.8, mc: 10, ms: 11 },
  },
  sigma: {
    neutral: { open: 1, mw: 1, mc: -5, ms: 7 },
    curious: { open: 1.35, pupil: 1.2, lookX: 0.4, head: -3, earL: -4, earR: 0, mw: 0.85, mc: -2, ms: 9 },
    surprised: { open: 1.75, iris: 0.95, headY: -4, earL: -6, earR: -6, mw: 0.6, mc: -3, ms: 2, mo: 0 },
    happy: { arc: -0.5, blush: 0.45, head: 2, mw: 0.95, mc: 5, ms: 11, mo: 0 },
    embarrassed: { open: 0.85, low: 1, slant: 2, lookX: -1.1, blush: 0.75, head: 4, mw: 0.8, mc: -4, ms: 3 },
    sad: { open: 0.95, slant: 7, wet: 0.3, tears: 0, mw: 0.9, mc: -7, ms: -2 },
    excited: { open: 1.55, iris: 1.12, shine: 0.6, blush: 0.25, headY: -2, earL: -7, earR: -7, mw: 0.95, mc: 5, ms: 11, mo: 0 },
    annoyed: { open: 0.6, low: 0.8, slant: -4, lookX: -0.7, mw: 0.9, mc: -7, ms: 0, earL: 3, earR: 3 },
    sleepy: { open: 0.5, mw: 0.9, mc: -3, ms: 8 },
    affectionate: { open: 0.9, low: 0.7, pupil: 1.4, blush: 0.6, shine: 0, mw: 1, mc: 5, ms: 12 },
    asleep: { mw: 0.9, mc: -2, ms: 9 },
  },
};
export const poseOf = (cat: CatId, e: Expr): Pose => ({ ...REST, ...MOOD[e], ...OWN[cat][e] });

/** One eye, from its middle. `up` and `down` are the lids at their furthest, `k` how full the corners are. */
export interface Eye {
  at: Pt;
  tilt: number;
  w: number;
  up: number;
  down: number;
  k: number;
  /** The side its outer corner is on. */
  out: 1 | -1;
  iris: [x: number, y: number, rx: number, ry: number];
}
export interface FlatEar {
  a: Pt;
  b: Pt;
  up: Pt;
  tip: Pt;
}
/** Little signs drawn next to a head, as in a manga. */
export type Mark = "look" | "gasp" | "glad" | "shy" | "star" | "huff" | "heart";
export const MARK: Partial<Record<Expr, Mark>> = { curious: "look", surprised: "gasp", happy: "glad", embarrassed: "shy", excited: "star", annoyed: "huff", affectionate: "heart" };

export interface Look {
  /** Where those signs go: left and right of the head. */
  marks: [Pt, Pt];
  w: number;
  tail: { pivot: Pt; swing: 1 | -1 };
  neck: Pt;
  ears: [Pt, Pt];
  /** How far this cat's ears can go before the cut shows. */
  earMax: number;
  eyes: [Eye, Eye];
  kind: "round" | "slit" | "cool";
  lash: { c: string; t: number; flick: number; low: number };
  /** Shut eyes on dark fur are drawn lighter than the fur. */
  shut: string;
  mouth: { at: Pt; tilt: number; l: number; r: number; c: string; t: number; nose: number };
  cheeks: [Pt, Pt];
  blush: string;
  chest: Pt;
  crown: Pt;
  paws: [Pt, Pt];
  /** Part of the body that lies over what the cat hugs. */
  front?: string;
  brows?: [Pt, Pt];
  /** Ears folded flat are drawn: where they join the head (upper and lower end) and the tip, half and fully down. */
  flat?: { ears: [FlatEar, FlatEar]; back: string; inner: string; tuft?: string; line: string; /** What was behind the standing ears. */ behind?: { d?: string; fill?: string; line: string }[] };
  face: Box;
  close: Box;
  bust: Box;
}
export const LOOK: Record<CatId, Look> = {
  happy: {
    w: 567, marks: [[40, 150], [500, 330]], tail: { pivot: [432, 668], swing: 1 }, neck: [270, 385], ears: [[205, 130], [415, 195]], earMax: 1, kind: "round",
    eyes: [
      { at: [196, 221], tilt: 14, w: 42, up: 46, down: 45, k: 1, out: -1, iris: [6, 6, 32, 38] },
      { at: [345, 267], tilt: 10, w: 43, up: 47, down: 46, k: 1, out: 1, iris: [-10, 6, 33, 39] },
    ],
    lash: { c: "#15110f", t: 8.5, flick: 3, low: 0.35 }, shut: "#15110f",
    mouth: { at: [251, 287], tilt: 13, l: 54, r: 47, c: "#17120f", t: 4.6, nose: 13 },
    cheeks: [[146, 284], [372, 343]], blush: "#ff6f8d", chest: [262, 505], crown: [268, 95], paws: [[62, 300], [345, 440]],
    front: "M1 345C2 312 30 282 66 281C95 281 113 303 113 322C113 340 100 352 88 352C80 362 66 362 56 360C44 375 14 376 6 362ZM318 455C318 425 345 408 372 412C405 415 424 450 418 480C412 510 380 508 360 497C335 492 318 480 318 455Z",
    flat: {
      ears: [{ a: [270, 108], b: [112, 190], up: [180, 20], tip: [58, 92] }, { a: [368, 144], b: [430, 270], up: [520, 115], tip: [540, 226] }],
      back: "#938e95", inner: "#ffb1a6", tuft: "#fbf5ee", line: "#15110f",
      behind: [{ line: "M104 186C130 160 180 124 262 109" }, { line: "M368 142C398 164 420 214 430 268" }],
    },
    face: [0, 60, 540, 440], close: [110, 130, 330, 235], bust: [-20, -10, 560, 560],
  },
  banana: {
    w: 534, marks: [[20, 330], [448, 420]], tail: { pivot: [420, 770], swing: 1 }, neck: [235, 480], ears: [[110, 250], [415, 290]], earMax: 0.25, kind: "round",
    eyes: [
      { at: [161, 353], tilt: 4, w: 41, up: 41, down: 38, k: 1, out: -1, iris: [8, 0, 32, 40] },
      { at: [317, 376], tilt: 4, w: 42, up: 41, down: 39, k: 1, out: 1, iris: [-10, 0, 32, 40] },
    ],
    lash: { c: "#1f1613", t: 7, flick: 9, low: 0.25 }, shut: "#2a1a15",
    mouth: { at: [228, 404], tilt: 4, l: 15, r: 13, c: "#a13a30", t: 2.8, nose: 14 },
    cheeks: [[128, 408], [336, 438]], blush: "#ff7d8a", chest: [232, 610], crown: [318, 12], paws: [[60, 560], [380, 600]],
    front: "M100 459C118 456 150 466 174 489C150 489 128 500 108 526C90 550 62 600 38 660C30 668 8 645 2 612C0 560 40 470 100 459ZM250 507C275 492 315 484 345 486C395 490 440 570 437 625C434 660 424 684 410 693C390 680 360 640 335 592C318 556 300 518 250 507Z",
    brows: [[197, 293], [303, 309]],
    flat: {
      ears: [{ a: [176, 196], b: [84, 318], up: [70, 186], tip: [6, 268] }, { a: [364, 226], b: [420, 352], up: [470, 236], tip: [506, 316] }],
      back: "#fde7c8", inner: "#f9a792", line: "#1f1613",
      behind: [
        { d: "M154 184L192 190L184 224L158 256L112 310L98 312C104 286 118 248 134 220Z", line: "M154 184C142 206 112 262 98 312", fill: "#fcdc3a" },
        { d: "M352 236L389 216C398 250 412 300 417 348L416 372L396 344L364 286Z", line: "M389 218C398 250 412 300 417 352", fill: "#fbd832" },
      ],
    },
    face: [-10, 130, 480, 392], close: [75, 270, 330, 235], bust: [-50, 120, 560, 590],
  },
  handshake: {
    w: 509, marks: [[80, 260], [430, 90]], tail: { pivot: [182, 606], swing: -1 }, neck: [250, 290], ears: [[165, 150], [305, 110]], earMax: 1, kind: "slit",
    eyes: [
      { at: [206, 214], tilt: 6, w: 33, up: 23, down: 22, k: 0.72, out: -1, iris: [2, -1, 5.5, 23] },
      { at: [313, 183], tilt: -34, w: 33, up: 25, down: 23, k: 0.8, out: 1, iris: [-3, -4, 5.5, 24] },
    ],
    lash: { c: "#07080d", t: 6, flick: 8, low: 0.8 }, shut: "#8d9acb",
    mouth: { at: [268, 243], tilt: -15, l: 56, r: 48, c: "#8d9acb", t: 3.2, nose: 8 },
    cheeks: [[180, 246], [345, 212]], blush: "#ff5f8f", chest: [285, 400], crown: [235, 70], paws: [[212, 480], [462, 250]],
    front: "M152 430C150 405 175 395 200 405C235 412 262 450 262 500C255 530 200 540 168 505C152 490 150 455 152 430Z",
    flat: {
      ears: [{ a: [204, 108], b: [138, 202], up: [88, 75], tip: [44, 172] }, { a: [258, 100], b: [362, 130], up: [335, 0], tip: [440, 64] }],
      back: "#1e2130", inner: "#4b5a87", line: "#07080d",
      behind: [{ line: "M202 107C178 126 150 160 138 200" }, { line: "M262 100C296 106 334 116 358 128" }],
    },
    face: [70, 0, 440, 359], close: [125, 115, 270, 192], bust: [40, -10, 500, 520],
  },
  sigma: {
    w: 564, marks: [[90, 180], [500, 200]], tail: { pivot: [150, 795], swing: -1 }, neck: [290, 330], ears: [[215, 140], [420, 140]], earMax: 0.9, kind: "cool",
    eyes: [
      { at: [282, 212], tilt: 13, w: 42, up: 8, down: 19, k: 0.72, out: -1, iris: [-5, -4, 14, 17] },
      { at: [407, 221], tilt: -3, w: 27, up: 6, down: 19, k: 0.72, out: 1, iris: [-12, -2, 12, 16] },
    ],
    lash: { c: "#0b0b0d", t: 6, flick: 9, low: 0.5 }, shut: "#918e99",
    mouth: { at: [371, 273], tilt: 0, l: 78, r: 26, c: "#17120f", t: 3.2, nose: 14 },
    cheeks: [[262, 252], [428, 262]], blush: "#ff6f8d", chest: [300, 450], crown: [300, 95], paws: [[232, 800], [330, 830]],
    flat: {
      ears: [{ a: [290, 104], b: [150, 184], up: [195, 0], tip: [86, 92] }, { a: [374, 106], b: [448, 188], up: [475, 50], tip: [528, 146] }],
      back: "#262427", inner: "#d98b8b", tuft: "#f6efe9", line: "#0b0b0d",
      behind: [{ line: "M146 184C180 160 230 122 290 102" }, { line: "M372 104C404 122 432 156 448 186" }],
    },
    face: [90, 10, 460, 375], close: [205, 140, 280, 199], bust: [40, -10, 560, 560],
  },
};

/** Where the pieces go, in pixels of the portrait. */
export const BOXES: Record<CatId, Partial<Record<Part, Box>>> = {
  happy: { body: [0, 245, 473, 655], bodyedge: [-21, 260, 513, 661], bodyink: [-21, 260, 513, 661], head: [18, 75, 460, 343], headedge: [37, 61, 435, 369], headink: [37, 61, 435, 369], earl: [101, 0, 210, 203], earledge: [93, -20, 205, 217], earlink: [93, -20, 205, 217], earr: [337, 108, 173, 189], earredge: [345, 90, 184, 203], earrink: [345, 90, 184, 203], tailedge: [384, 426, 204, 307], tailink: [384, 426, 204, 307], tail: [405, 443, 162, 270] },
  banana: { body: [0, 409, 441, 491], bodyedge: [-21, 435, 481, 486], bodyink: [-21, 435, 481, 486], head: [51, 0, 374, 516], headedge: [35, -21, 408, 557], headink: [35, -21, 408, 557], earl: [66, 166, 125, 171], earledge: [48, 148, 154, 200], earlink: [48, 148, 154, 200], earr: [353, 211, 119, 175], earredge: [342, 201, 149, 196], earrink: [342, 201, 149, 196], tailedge: [381, 562, 173, 281], tailink: [381, 562, 173, 281], tail: [402, 580, 132, 244] },
  handshake: { body: [97, 189, 412, 711], bodyedge: [78, 170, 452, 751], bodyink: [78, 170, 452, 751], head: [86, 85, 388, 230], headedge: [114, 68, 303, 260], headink: [114, 68, 303, 260], earl: [90, 73, 138, 153], earledge: [71, 55, 147, 167], earlink: [71, 55, 147, 167], earr: [225, 0, 143, 152], earredge: [231, -19, 153, 166], earrink: [231, -19, 153, 166], tailedge: [-21, 312, 254, 384], tailink: [-21, 312, 254, 384], tail: [0, 330, 212, 346], grin: [196, 200, 141, 93] },
  sigma: { body: [103, 274, 461, 626], bodyedge: [85, 298, 500, 623], bodyink: [85, 298, 500, 623], head: [101, 79, 408, 288], headedge: [89, 64, 408, 323], headink: [89, 64, 408, 323], earl: [141, 0, 181, 208], earledge: [129, -21, 189, 220], earlink: [129, -21, 189, 220], earr: [344, 47, 139, 166], earredge: [354, 29, 148, 179], earrink: [354, 29, 148, 179], tailedge: [-21, 523, 244, 361], tailink: [-21, 523, 244, 361], tail: [0, 529, 202, 334] },
};
