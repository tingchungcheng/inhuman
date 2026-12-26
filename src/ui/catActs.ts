/**
 * How a toy moves when a cat plays with it. All in room units (1783 x 882), as steps from the toy's own
 * spot; the screen turns them into an animation. Which cat does what is data in catRoom.ts.
 */
export type Act = "hug" | "juggle" | "chase" | "head" | "party" | "tangle" | "bite" | "wipe" | "shake" | "hide" | "eat" | "stamp" | "ignore" | "pat" | "lift";

type P = [x: number, y: number];
/** Places on the cat, in room units. */
export interface Spots {
  chest: P;
  mouth: P;
  head: P;
  paw: P;
  paw2: P;
  feet: P;
}
/** x, y, turn in degrees, size, and time from 0 to 1. `behind` = the cat is in front of it. */
export interface Step {
  x: number;
  y: number;
  r?: number;
  s?: number;
  t: number;
  behind?: boolean;
  gone?: boolean;
}

export const ACT_MS: Record<Act, number> = { hug: 3400, juggle: 3600, chase: 3200, head: 3400, party: 3800, tangle: 3600, bite: 3000, wipe: 3200, shake: 2800, hide: 4200, eat: 3800, stamp: 2800, ignore: 4000, pat: 3200, lift: 3600 };
/** The cat holds the toy with both paws. */
export const HOLDS: Act[] = ["hug", "bite", "lift", "wipe"];

/** To a spot in a small arc, stay there (with what happens meanwhile), and back home. */
function visit([hx, hy]: P, [x, y]: P, s: number, mid: Step[], from = 0.14, to = 0.86): Step[] {
  const top = Math.min(hy, y) - 70;
  return [
    { x: hx, y: hy, t: 0 },
    { x: (hx + x) / 2, y: top, r: -90, s: (1 + s) / 2, t: from * 0.55 },
    { x, y, s, t: from },
    ...mid,
    { x, y, s, t: to },
    { x: (hx + x) / 2, y: top, r: 90, s: (1 + s) / 2, t: to + (1 - to) * 0.5 },
    { x: hx, y: hy, t: 1 },
  ];
}

export function actSteps(act: Act, home: P, at: Spots): Step[] {
  const [hx, hy] = home;
  const start = { x: hx, y: hy, t: 0 };
  const end = { x: hx, y: hy, t: 1 };
  const [cx, cy] = at.chest;
  const [mx, my] = at.mouth;
  const [kx, ky] = at.head;
  const [ax, ay] = at.paw;
  const [bx, by] = at.paw2;
  const floor = at.feet[1] - 40;
  switch (act) {
    case "hug":
      return visit(home, [cx, cy], 1.05, [0.28, 0.42, 0.56, 0.7].map((t, i) => ({ x: cx, y: cy + (i % 2 ? 3 : -3), r: i % 2 ? 6 : -6, s: 1.05, t })));
    case "lift":
      return visit(home, [cx, cy], 1.1, [0.24, 0.36, 0.48, 0.6, 0.72].map((t, i) => ({ x: cx, y: cy - (i % 2 ? 0 : 95), s: 1.1, t })));
    case "wipe":
      return visit(home, [mx, my + 6], 0.85, [0.25, 0.36, 0.47, 0.58, 0.69].map((t, i) => ({ x: mx + (i % 2 ? -46 : 46), y: my - (i % 2 ? 26 : 16), s: 0.85, r: i % 2 ? -10 : 10, t })));
    case "bite":
      return visit(home, [mx, my + 34], 1, Array.from({ length: 10 }, (_, i) => ({ x: mx + (i % 2 ? 7 : -7), y: my + 34, r: i % 2 ? 9 : -9, t: 0.2 + i * 0.06 })));
    case "head":
      return visit(home, [kx, ky], 1, [0.28, 0.42, 0.56, 0.7].map((t, i) => ({ x: kx, y: ky - (i % 2 ? 0 : 12), r: i % 2 ? 10 : -10, t })));
    case "shake":
      return visit(home, [ax - 20, ay], 0.95, [0.26, 0.36, 0.46, 0.56, 0.66, 0.76].map((t, i) => ({ x: ax - 20, y: ay + (i % 2 ? 30 : -30), r: -24, s: 0.95, t })));
    case "stamp":
      return visit(home, [cx, cy + 10], 1.7, [{ x: cx, y: cy + 10, s: 1.7, t: 0.38 }, { x: cx, y: cy + 22, s: 1.55, t: 0.44 }, { x: cx, y: cy + 10, s: 1.7, t: 0.5 }]);
    case "tangle":
      return visit(home, [cx, cy + 60], 0.9, [0.3, 0.45, 0.6, 0.75].map((t, i) => ({ x: cx + (i % 2 ? 60 : -60), y: cy + 60, r: i % 2 ? 200 : -200, s: 0.9, t })));
    case "juggle": {
      const out: Step[] = [start, { x: (hx + bx) / 2, y: by - 120, r: 90, t: 0.07 }];
      for (let i = 0; i < 5; i++) {
        const [from, to] = i % 2 ? [at.paw, at.paw2] : [at.paw2, at.paw];
        const t = 0.14 + i * 0.145;
        out.push({ x: from[0], y: from[1] - 40, r: 90 + i * 360, t }, { x: (from[0] + to[0]) / 2, y: ky - 105, r: 270 + i * 360, t: t + 0.072 });
      }
      return [...out, { x: ax, y: ay - 40, r: 1890, t: 0.865 }, { x: (hx + ax) / 2, y: ky - 40, r: 2000, t: 0.93 }, { ...end, r: 2160 }];
    }
    case "chase":
      return [start, { x: 640, y: floor + 20, r: -220, t: 0.16 }, { x: 330, y: floor + 30, r: -620, t: 0.36 }, { x: 330, y: floor + 30, r: -620, t: 0.42 }, { x: 760, y: floor + 20, r: 40, t: 0.68 }, { x: 760, y: floor + 20, r: 40, t: 0.74 }, end];
    case "party":
      return [start, ...Array.from({ length: 12 }, (_, i) => ({ x: hx, y: hy - (i % 2 ? 0 : 12), s: i % 2 ? 1 : 1.1, r: i % 4 < 2 ? 3 : -3, t: 0.06 + i * 0.075 })), end];
    case "hide":
      return [start, { x: cx + 210, y: floor, t: 0.16 }, { x: cx + 205, y: floor, t: 0.26, behind: true }, { x: cx, y: floor - 20, s: 0.8, t: 0.36, behind: true }, { x: cx, y: floor - 20, s: 0.8, t: 0.72, behind: true }, { x: cx + 205, y: floor, t: 0.84, behind: true }, end];
    case "eat":
      return [start, { x: (hx + mx) / 2, y: my - 40, r: -60, t: 0.08 }, { x: mx, y: my + 24, s: 0.95, t: 0.15 }, { x: mx - 5, y: my + 22, s: 0.7, r: 8, t: 0.24 }, { x: mx + 5, y: my + 20, s: 0.45, r: -8, t: 0.32 }, { x: mx, y: my + 12, s: 0.1, t: 0.4, gone: true }, { x: hx, y: hy, s: 0.1, t: 0.84, gone: true }, { x: hx, y: hy - 26, s: 1.15, t: 0.93 }, end];
    case "ignore":
      return [start, { x: cx + 175, y: floor + 24, r: -140, t: 0.16 }, { x: cx + 175, y: floor + 24, r: -140, t: 0.62 }, { x: cx + 190, y: floor + 24, r: -120, t: 0.68 }, end];
    case "pat":
      return [start, { x: cx + 160, y: floor + 20, r: -260, t: 0.2 }, { x: cx + 160, y: floor + 20, r: -260, t: 0.46 }, { x: cx + 152, y: floor + 26, r: -266, s: 0.94, t: 0.5 }, { x: hx + 26, y: hy, r: 60, t: 0.74 }, end];
  }
}
