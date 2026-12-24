import * as THREE from "three";
import { activeProfile, buildAvatar, defaultProfile, loadProfiles, type Profile } from "../game/render/avatar";
import { restPose, type Model } from "../game/render/characters";
import { CAT_ENEMY_MODELS } from "../game/render/enemyModels";
import { iconUrl, type Look } from "../game/render/icons";
import { CONE_SECONDS, CUP_HALF, GATE_REVEAL, GATE_ZONE, TEA_LIFTOFF, TEA_NEED, type ConeGame, type GateGame, type MiniGame, type TeaGame } from "../game/minigames";
import { outlined } from "./avatarPhoto";
import { subject } from "./enemyPortrait";
import { photograph } from "./photo";

/**
 * Pictures of the mini-games. Everything is drawn on a W x H canvas: at that
 * size for Pixel 2.5D (then enlarged without smoothing), and scaled up to the
 * screen for Full 3D. Characters are photos of the game's own models.
 */
export const W = 320;
export const H = 200;

const INK = "#1d1530";
const FIG = 88;

type Ctx = CanvasRenderingContext2D;

// ---------------------------------------------------------------- characters

type Wear = Partial<Profile>;
const someone = (w: Wear): Model => buildAvatar({ ...defaultProfile(), species: "human", ...w });

/** People, easy ones first and then the ones in silly clothes. */
const PEOPLE: [plain: Model[], tricky: Model[]] = [
  [someone({ color: 1, outfit: "hoodie" }), someone({ color: 3, outfit: "suit" }), someone({ color: 0, outfit: "hawaii" }), someone({ color: 4, outfit: "singlet" })],
  [
    someone({ color: 2, outfit: "bananasuit", hat: "catears" }), someone({ color: 0, outfit: "hoodie", hat: "cone" }), someone({ color: 4, outfit: "astronaut" }),
    someone({ color: 1, outfit: "tutu", hat: "catears", extra: "paw" }), someone({ color: 3, outfit: "rider", hat: "bucket" }),
  ],
];
const OTHERS: [plain: Model[], tricky: Model[]] = [
  [someone({ species: "cat" }), someone({ species: "dog", color: 1 }), someone({ species: "croc" }), CAT_ENEMY_MODELS["basic"]!],
  [
    someone({ species: "dog", outfit: "suit", extra: "moustache" }), someone({ species: "cat", color: 4, outfit: "hoodie", eyes: "shades" }),
    someone({ species: "croc", color: 1, outfit: "rider", hat: "party" }), someone({ species: "monkey", outfit: "hawaii", extra: "bobba" }), someone({ species: "monkey", color: 1, outfit: "tux", eyes: "monocle" }),
  ],
];

interface Figure {
  /** Two steps of a walk. */
  steps: [HTMLCanvasElement, HTMLCanvasElement];
  shadows: [HTMLCanvasElement, HTMLCanvasElement];
}
export interface Art {
  look: Look;
  figures: Record<"people" | "others", [Figure[], Figure[]]>;
  /** The player: standing, left and right punch. */
  me: [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement] | null;
  star: HTMLImageElement | null;
}

const VIEW = new THREE.Vector3(0, 0.25, 1).normalize();
/** The same shape in one flat colour. */
const tinted = (c: HTMLCanvasElement, tint: string): HTMLCanvasElement => {
  const out = document.createElement("canvas");
  out.width = out.height = c.width;
  const x = out.getContext("2d")!;
  x.drawImage(c, 0, 0);
  x.globalCompositeOperation = "source-in";
  x.fillStyle = tint;
  x.fillRect(0, 0, c.width, c.height);
  return out;
};

const cache = new Map<string, Art>();

/** Takes the photos a game needs. Without WebGL the games still work, with plain shapes. */
export function loadArt(id: MiniGame["id"], look: Look): Art {
  const profile = activeProfile(loadProfiles()) ?? defaultProfile();
  const key = [id, look, profile.species, profile.color, profile.hat, profile.eyes, profile.outfit, profile.extra].join("|");
  const hit = cache.get(key);
  if (hit) return hit;
  const shots = new Map<string, HTMLCanvasElement>();
  const list: { name: string; model: Model; turn: number; pose: ReturnType<typeof restPose> }[] = [];
  const walk = (s: number) => ({ ...restPose(), legL: s, legR: -s, armL: -s * 0.8, armR: s * 0.8 });
  if (id === "gate") {
    for (const [group, models] of [["people", PEOPLE], ["others", OTHERS]] as const)
      models.forEach((set, k) => set.forEach((model, i) => [0.6, -0.6].forEach((s, f) => list.push({ name: `${group}${k}${i}${f}`, model, turn: -0.75, pose: walk(s) }))));
  } else {
    const model = buildAvatar(profile);
    const turn = id === "cone" ? -1.05 : 0;
    const up = -1.5;
    list.push({ name: "me0", model, turn, pose: id === "tea" ? { ...restPose(), armL: up, armR: up } : restPose() });
    list.push({ name: "me1", model, turn, pose: { ...restPose(), armL: up, armR: 0.5, lean: 0.25, legL: 0.5, legR: -0.4 } });
    list.push({ name: "me2", model, turn, pose: { ...restPose(), armL: 0.5, armR: up, lean: 0.25, legL: 0.5, legR: -0.4 } });
  }
  photograph(
    list.map((l) => subject(l.name, l.model, l.turn, l.pose)),
    {
      size: look === "pixel" ? FIG : FIG * 4,
      smooth: look === "hd",
      view: VIEW,
      margin: 0.1,
      finish: (c, name) => {
        shots.set(name, outlined(c, look));
        return "";
      },
    },
  );
  const group = (name: string, sets: [Model[], Model[]]): [Figure[], Figure[]] =>
    sets.map((set, k) => (shots.size ? set.map((_, i): Figure => {
      const steps: Figure["steps"] = [shots.get(`${name}${k}${i}0`)!, shots.get(`${name}${k}${i}1`)!];
      return { steps, shadows: [tinted(steps[0], INK), tinted(steps[1], INK)] };
    }) : [])) as [Figure[], Figure[]];
  let star: HTMLImageElement | null = null;
  const url = iconUrl("star", look);
  if (url) (star = new Image()).src = url;
  const art: Art = {
    look,
    figures: id === "gate" ? { people: group("people", PEOPLE), others: group("others", OTHERS) } : { people: [[], []], others: [[], []] },
    me: shots.has("me0") ? [shots.get("me0")!, shots.get("me1")!, shots.get("me2")!] : null,
    star,
  };
  if (shots.size) cache.set(key, art);
  return art;
}

// ---------------------------------------------------------------- brushes

const box = (g: Ctx, x: number, y: number, w: number, h: number, c: string) => {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
/** A box with the dark outline of the interface. */
const inked = (g: Ctx, x: number, y: number, w: number, h: number, c: string, e = 2) => {
  box(g, x - e, y - e, w + e * 2, h + e * 2, INK);
  box(g, x, y, w, h, c);
};
const poly = (g: Ctx, pts: [number, number][], fill: string, edge = 2) => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  if (edge) {
    g.lineWidth = edge * 2;
    g.lineJoin = "round";
    g.strokeStyle = INK;
    g.stroke();
  }
  g.fillStyle = fill;
  g.fill();
};
const oval = (g: Ctx, x: number, y: number, rx: number, ry: number, c: string) => {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = c;
  g.fill();
};
/** Feet at (x, y). */
const figure = (g: Ctx, img: HTMLCanvasElement | undefined, x: number, y: number, size = FIG, fallback = "#ff9b42") => {
  oval(g, x, y - 1, size * 0.26, 4, "#1d153044");
  if (img) g.drawImage(img, Math.round(x - size / 2), Math.round(y - size * 0.95), size, size);
  else inked(g, x - 12, y - 50, 24, 50, fallback);
};

/** Low sun behind a skyline, shared by the two outdoor games. */
function dusk(g: Ctx, floor: number, t: number) {
  const sky = g.createLinearGradient(0, 0, 0, floor);
  sky.addColorStop(0, "#7f6bb8");
  sky.addColorStop(0.5, "#f08a7a");
  sky.addColorStop(1, "#ffd28a");
  g.fillStyle = sky;
  g.fillRect(0, 0, W, floor);
  oval(g, 236, floor - 26, 20, 20, "#fff0b8");
  const c = "#8a5a8e";
  for (const [x, w, h] of [[0, 34, 40], [36, 24, 58], [112, 30, 36], [146, 22, 50], [262, 28, 44], [292, 28, 30]] as const) box(g, x, floor - h, w, h, c);
  // twin towers and a very tall one
  for (const x of [68, 90]) {
    box(g, x, floor - 78, 14, 78, c);
    box(g, x + 3, floor - 90, 8, 12, c);
    box(g, x + 6, floor - 102, 2, 12, c);
  }
  box(g, 82, floor - 48, 8, 4, c);
  poly(g, [[180, floor], [184, floor - 84], [192, floor - 112], [198, floor - 80], [202, floor]], c, 0);
  for (let i = 0; i < 3; i++) box(g, ((i * 130 + t * 5) % (W + 60)) - 50, 18 + i * 14, 44, 4, "#ffffff55");
}

// ---------------------------------------------------------------- 闸门

function drawGate(g: Ctx, art: Art, s: GateGame) {
  const floor = 160;
  box(g, 0, 0, W, floor, "#e9f0f4");
  for (let x = 0; x < W; x += 32) box(g, x, 40, 1, floor - 40, "#cfdbe3");
  for (let y = 62; y < floor; y += 22) box(g, 0, y, W, 1, "#cfdbe3");
  box(g, 0, 34, W, 10, "#4aa8ff");
  box(g, 0, 44, W, 3, "#ffd23f");
  box(g, 0, floor, W, H - floor, "#8d97a8");
  box(g, 0, floor, W, 3, "#6f7a8c");
  for (let x = 4; x < W; x += 14) box(g, x, 188, 8, 5, "#ffd23f");

  const X = (p: number) => -44 + p * (W + 88);
  const x0 = X(GATE_ZONE[0]);
  const x1 = X(GATE_ZONE[1]);
  const playing = s.t >= 0 && s.won === null;
  const busy = s.marks.length > s.at;
  const good = busy && s.marks[s.at];
  const lamp = !busy ? "#ffd23f" : good ? "#5ccf6a" : "#ff4d5e";
  // the spot where a press counts
  box(g, x0, floor + 4, x1 - x0, 22, s.inZone && playing ? "#ffd23f" : "#ddd3a4");
  for (const x of [x0, x1 - 3]) box(g, x, floor + 4, 3, 22, INK);

  const door = x1 + 8;
  inked(g, door - 6, floor - 74, 16, 70, "#b8c0ca"); // far post
  inked(g, door - 4, floor - 70, 12, 10, lamp);

  if (playing && s.at < s.visitors.length) {
    const v = s.visitor;
    const sets = art.figures[v.human ? "people" : "others"][v.tricky ? 1 : 0];
    const f = sets[Math.floor(v.look * sets.length)];
    const frame = Math.floor(s.pos * 12) % 2;
    const through = s.opened || s.pos <= GATE_ZONE[1];
    const turned = through ? 0 : (s.pos - GATE_ZONE[1]) / (1 - GATE_ZONE[1]);
    const x = through ? X(s.pos) : x1 - turned * 26 + Math.sin(turned * 40) * 2;
    g.globalAlpha = 1 - turned;
    const dark = v.shadow && s.pos < GATE_REVEAL;
    figure(g, f && (dark ? f.shadows : f.steps)[frame as 0 | 1], x, floor + 16 - (frame ? 2 : 0), FIG, dark ? INK : v.human ? "#7fb2e5" : "#5ccf6a");
    g.globalAlpha = 1;
  }

  // near post and the flap
  const open = s.opened;
  if (!open) inked(g, door - 1, floor - 44, 6, 62, "#ff5a5a");
  else box(g, door + 2, floor - 44, 2, 62, "#ff5a5a");
  inked(g, door - 8, floor + 2, 20, 34, "#d9dce6");
  inked(g, door - 4, floor + 6, 12, 8, lamp);
  box(g, door - 6, floor + 28, 16, 4, "#2563eb");
}

// ---------------------------------------------------------------- 拉茶

function pot(g: Ctx, x: number, y: number, flame: number) {
  if (flame > 0) {
    poly(g, [[x - 14, y + 18], [x + 14, y + 18], [x + Math.sin(flame * 50) * 4, y + 30 + flame * 16]], "#ff9b42", 0);
    poly(g, [[x - 7, y + 18], [x + 7, y + 18], [x, y + 24 + flame * 8]], "#ffe98a", 0);
  }
  poly(g, [[x - 20, y + 2], [x - 40, y - 14], [x - 34, y - 18], [x - 14, y - 8]], "#b8c0ca"); // spout
  g.lineWidth = 9;
  g.strokeStyle = INK;
  g.beginPath();
  g.arc(x + 20, y, 13, -1.3, 1.3);
  g.stroke();
  g.lineWidth = 5;
  g.strokeStyle = "#5b6170";
  g.stroke();
  poly(g, [[x - 18, y - 16], [x + 18, y - 16], [x + 25, y + 18], [x - 25, y + 18]], "#d9dce6");
  poly(g, [[x - 13, y - 15], [x - 6, y - 15], [x - 10, y + 17], [x - 19, y + 17]], "#ffffff", 0);
  inked(g, x - 19, y - 22, 38, 5, "#9aa3ad");
  inked(g, x - 4, y - 30, 8, 6, "#c23b30");
}

function drawTea(g: Ctx, art: Art, s: TeaGame) {
  const table = 172;
  dusk(g, 150, s.t + 5);
  box(g, 0, 150, W, 50, "#7a4a3a");
  // stall roof at the sides, so the sky above the table stays free
  const X = (v: number) => 20 + v * (W - 40);
  const cx = X(s.cup);
  const half = CUP_HALF * (W - 40);
  const top = 138;

  figure(g, art.me?.[0], cx, 178, 96);
  inked(g, -4, table, W + 8, 40, "#c23b30");
  box(g, 0, table, W, 6, "#fff3dc");
  for (let x = 8; x < W; x += 24) box(g, x, table + 12, 10, 20, "#fff3dc");

  const pouring = s.t >= 0 && s.won === null;
  if (pouring) {
    const x = X(s.stream);
    const y = s.catching ? top + 34 - 28 * s.fill : table;
    const from = X(s.source);
    const line = (w: number, c: string, dx: number) => {
      g.beginPath();
      g.moveTo(from + dx, -8);
      g.lineTo(x + dx, y);
      g.lineWidth = w;
      g.strokeStyle = c;
      g.stroke();
    };
    line(9, INK, 0);
    line(5, "#d08a4a", 0);
    line(1.5, "#f6c98a", -1);
    if (!s.catching) {
      oval(g, x, table + 2, 16, 3, "#b56f33");
      for (let i = 0; i < 5; i++) {
        const k = (s.t * 3 + i / 5) % 1;
        box(g, x + (i - 2) * 9 * k - 1, table - Math.sin(k * Math.PI) * 14, 3, 3, "#d08a4a");
      }
    }
  }

  // the cup: a glass, so the tea shows; the notch marks 80%
  const inside = 34;
  poly(g, [[cx - half, top], [cx + half, top], [cx + half - 4, top + inside], [cx - half + 4, top + inside]], "#eaf6fb");
  if (s.fill > 0) {
    const h = inside * s.fill;
    const slope = (4 * h) / inside;
    poly(g, [[cx - half + 4 - slope, top + inside - h], [cx + half - 4 + slope, top + inside - h], [cx + half - 4, top + inside], [cx - half + 4, top + inside]], "#c97f3e", 0);
    box(g, cx - half + 5 - slope, top + inside - h, (half - 5 + slope) * 2, 3, "#fff3dc");
  }
  const mark = top + inside * (1 - TEA_NEED);
  box(g, cx - half, mark, 8, 2, "#d92a6b");
  box(g, cx + half - 8, mark, 8, 2, "#d92a6b");

  // before the countdown the pot takes off from the table
  const lift = s.t + 3 + TEA_LIFTOFF;
  if (s.t < -3) {
    const k = Math.max(0, lift - 0.5) / (TEA_LIFTOFF - 0.5);
    const shake = lift < 0.7 ? Math.sin(lift * 70) * 2 : 0;
    pot(g, 232 + shake, table - 20 - k * k * 230, Math.min(1, lift * 1.5));
    for (let i = 0; i < 6; i++) oval(g, 232 + (i - 2.5) * 14 * (0.4 + k), table - 2, 9 * (1 - k), 6 * (1 - k), "#ffffffaa");
  }
}

// ---------------------------------------------------------------- 路锥

function drawCone(g: Ctx, art: Art, s: ConeGame, since: number) {
  const floor = 118;
  dusk(g, floor, s.t + 5);
  box(g, 0, floor, W, H - floor, "#5b6170");
  box(g, 0, floor, W, 4, "#8d97a8");
  const pushed = s.clicks / s.target;
  // the parking spot
  poly(g, [[70, 134], [76, 134], [44, H], [36, H]], "#ffffff", 0);
  poly(g, [[226, 134], [232, 134], [256, H], [248, H]], "#ffffff", 0);
  box(g, 72, 134, 158, 4, "#ffffff");

  // the owner's car gets closer while the clock runs
  const time = Math.max(0, Math.min(1, s.t / CONE_SECONDS));
  const car = W + 6 - time * 62;
  inked(g, car + 12, 84, 60, 20, "#8fe3ff");
  inked(g, car, 100, 90, 22, "#ff4d5e");
  box(g, car, 106, 6, 7, "#fff0b8");
  oval(g, car + 18, 124, 9, 9, INK);
  oval(g, car + 18, 124, 4, 4, "#9aa3ad");

  const hit = since < 0.09;
  const x = 142 + pushed * 118;
  const y = 184;
  figure(g, art.me?.[since < 0.16 ? 1 + (s.clicks % 2) : 0], x - 40 + (hit ? 5 : 0), y + 4, 96);

  // the cone, which takes the job seriously
  g.save();
  g.translate(x, y);
  g.rotate((hit ? 0.2 : 0.04 * Math.sin(s.t * 9)) + (s.won ? 0.7 : 0));
  oval(g, 0, 0, 30, 5, "#1d153055");
  poly(g, [[-7, -64], [7, -64], [20, -8], [-20, -8]], "#ff7a2e");
  poly(g, [[-13, -38], [13, -38], [17, -22], [-17, -22]], "#ffffff", 0);
  poly(g, [[-9, -56], [9, -56], [10, -50], [-10, -50]], "#ffffff", 0);
  inked(g, -26, -8, 52, 8, "#e85d1c");
  for (const e of [-7, 7]) {
    oval(g, e, -30, 4, 5, "#ffffff");
    oval(g, e, -30, 5, 5.5, INK);
    oval(g, e, -30, 4, 4.5, "#ffffff");
    oval(g, e - 1.5, -29, 1.8, 2.4, INK);
  }
  poly(g, [[-13, -40], [-2, -36], [-2, -33], [-13, -37]], INK, 0);
  poly(g, [[13, -40], [2, -36], [2, -33], [13, -37]], INK, 0);
  box(g, -4, -21, 8, 2, INK);
  g.restore();

  if (hit && art.star) {
    for (let i = 0; i < 3; i++) {
      const a = s.clicks * 2.4 + i * 2.1;
      g.drawImage(art.star, Math.round(x - 26 + Math.cos(a) * 16), Math.round(y - 48 + Math.sin(a) * 14), 20, 20);
    }
  }
}

/** `since`: seconds since the last press. */
export function drawMiniGame(g: Ctx, art: Art, s: MiniGame, since: number): void {
  g.imageSmoothingEnabled = art.look === "hd";
  if (s.id === "gate") drawGate(g, art, s as GateGame);
  else if (s.id === "tea") drawTea(g, art, s as TeaGame);
  else drawCone(g, art, s as ConeGame, since);
}
