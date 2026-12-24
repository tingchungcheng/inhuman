import { TAU } from "../../core/math";
import { addEffect, spawnEnemy } from "../entities";
import { GATES, type Boss, type Plan } from "./kit";

/** Bosses of the office. */

/** Never stops printing, hardly moves, and jams after every few jobs. */
export const printer: Plan = {
  rest: (b) => (b.angry ? 0.5 : 0.8),
  walk: (b) => {
    b.follow(1.1, 3.4);
    if (b.every(0.4, 0, 9)) b.shoot(b.aim + b.rng.range(-0.15, 0.15), 6.5, "paper");
  },
  gates: GATES.b_printer!,
  next: (b) => (b.ai.count > 0 && b.ai.count % 4 === 0 && b.ai.last !== "jam" ? "jam" : null),
  moves: {
    wall: {
      name: { zh: "双面打印！", en: "Double-sided!" }, weight: 3, time: (b) => (b.angry ? 3.2 : 2.1),
      run: (b) => {
        b.ai.pose = "shake";
        if (!b.every(1.05, 0.5, b.angry ? 3 : 2)) return;
        // a wall of sheets with one opening
        const n = 15;
        const free = b.rng.int(3, n - 5);
        const a = b.aim;
        for (let i = 0; i < n; i++) {
          if (i >= free && i < free + 3) continue;
          const side = (i - (n - 1) / 2) * 0.72;
          b.shoot(a, 5, "paper", { x: b.e.x - Math.sin(a) * side, z: b.e.z + Math.cos(a) * side, life: 4.5 });
        }
      },
    },
    ink: {
      name: { zh: "彩色墨水喷射！", en: "Colour ink jet!" }, weight: 2, time: 1.6,
      run: (b) => {
        b.ai.pose = "throw";
        if (!b.every(0.18, 0.4, b.angry ? 1.6 : 1.1)) return;
        const n = b.turn(0.18, 0.4);
        const at = n === 0 ? b.p : b.near(b.p.x, b.p.z, 1.2, 4.2);
        b.circle(at.x, at.z, 1.5, 0.85, "ink", 0.5, { hold: 5, slow: 0.5, n });
      },
    },
    copies: {
      name: { zh: "无限复印！", en: "Infinite copies!" }, weight: 2, time: 3,
      run: (b) => {
        b.ai.pose = "shake";
        if (b.every(0.11, 0.5, 2.8)) b.ring(b.angry ? 4 : 3, 5, "paper", b.ai.t * 2.4);
      },
    },
    helpers: {
      name: { zh: "呼叫 IT！", en: "Calling IT!" }, weight: 1, time: 1, when: (b) => b.world.enemies.length < 50,
      run: (b) => {
        b.ai.pose = "raise";
        if (b.at(0.4)) b.helpers(b.angry ? 8 : 5);
      },
    },
    jam: {
      name: { zh: "卡纸了！！", en: "PAPER JAM!!" }, weight: 0, time: 0.6,
      run: (b) => {
        b.ai.pose = "shake";
        if (b.at(0.5)) b.stun(3.6);
      },
    },
  },
};

/** Never runs, never shouts. Everything about you has a deadline, though. */
export const manager: Plan = {
  rest: (b) => (b.angry ? 1.2 : 1.8),
  walk: (b) => {
    if (b.dist > 3.6) b.follow(1.2);
    else {
      // walks round you, coffee in hand
      const a = b.aim + Math.PI / 2;
      b.vx = Math.cos(a) * b.e.speed * 0.7;
      b.vz = Math.sin(a) * b.e.speed * 0.7;
    }
  },
  gates: GATES.b_manager!,
  moves: {
    deadline: {
      name: { zh: "死线到了！", en: "Deadline!" }, weight: 3, time: (b) => (b.angry ? 3 : 2.3),
      run: (b) => {
        b.ai.pose = "aim";
        if (b.every(0.6, 0.2, b.angry ? 2.5 : 1.8)) b.circle(b.p.x, b.p.z, 1.9, 1.5, "deadline", 1, { follow: 0.5 });
      },
    },
    notes: {
      name: { zh: "需求又改了！", en: "Requirements changed!" }, weight: 2, time: 2.1,
      run: (b) => {
        b.ai.pose = "throw";
        if (b.every(0.4, 0.4, 2)) b.fan(b.angry ? 6 : 4, 0.7, 6, "note", { slow: 0.4, radius: 0.34 });
      },
    },
    meeting: {
      name: { zh: "进会议室，马上！", en: "Meeting room, now!" }, weight: 2, time: (b) => (b.angry ? 3.4 : 2.2),
      run: (b) => {
        b.ai.pose = "raise";
        // rings that close in on you, with one way out
        if (!b.every(1.3, 0.3, b.angry ? 3 : 1.5)) return;
        b.wave("meeting", -3.4, 0.4, 0.8, { x: b.p.x, z: b.p.z, radius: 6.5, delay: 0.6, gap: { angle: b.rng.range(0, TAU), half: 0.55 } });
      },
    },
    helpers: {
      name: { zh: "找人加班！", en: "Overtime volunteers!" }, weight: 1, time: 1, when: (b) => b.world.enemies.length < 50,
      run: (b) => {
        b.ai.pose = "raise";
        if (b.at(0.4)) b.helpers(b.angry ? 8 : 5);
      },
    },
  },
};

function columns(b: Boss, angle: number): void {
  for (let i = 0; i < 6; i++) {
    const d = 2.4 + i * 1.75;
    b.circle(b.e.x + Math.cos(angle) * d, b.e.z + Math.sin(angle) * d, 0.95, 0.55 + i * 0.14, "kpi", 0.8, { n: i });
  }
}

/** Too important to walk fast. Every offer you turn down makes him work harder. */
export const ceo: Plan = {
  rest: (b) => Math.max(0.5, 1.8 - b.ai.fury * 0.45),
  walk: (b) => b.follow(1, 3.2),
  gates: GATES.b_ceo!,
  moves: {
    pie: {
      name: { zh: "画大饼！", en: "Pie in the sky!" }, weight: 3, time: (b) => 1.6 + b.ai.fury * 0.4,
      run: (b) => {
        b.ai.pose = "raise";
        if (!b.every(0.35, 0.3, 1.2 + b.ai.fury * 0.45)) return;
        const n = b.turn(0.35, 0.3);
        const at = n % 2 ? b.near(b.p.x, b.p.z, 1.5, 4) : b.p;
        b.circle(at.x, at.z, 2, 1.05, "pie", 1);
      },
    },
    kpi: {
      name: { zh: "KPI 要涨！", en: "Numbers go up!" }, weight: 3, time: (b) => 1.3 + b.ai.fury * 0.5,
      run: (b) => {
        b.ai.pose = b.ai.t < 0.4 ? "raise" : "slam";
        if (!b.every(0.55, 0.4, 1 + b.ai.fury * 0.5)) return;
        for (const turn of [0, 0.62, -0.62]) columns(b, b.aim + turn);
        b.shake(0.3);
      },
    },
    coins: {
      name: { zh: "公司没钱了！", en: "No budget!" }, weight: 2, time: 3,
      run: (b) => {
        b.ai.pose = "throw";
        if (b.every(0.1, 0.5, 2.8)) b.ring(2 + b.ai.fury, 5.4, "coin", b.ai.t * 3.1);
      },
    },
    layoff: {
      name: { zh: "优化一下人员结构！", en: "Restructuring!" }, weight: 2, time: 3.1, when: (b) => b.world.enemies.length < 55,
      run: (b) => {
        const { ai, world } = b;
        ai.pose = ai.t < 1 ? "raise" : "aim";
        if (b.at(0.3)) b.helpers(4 + ai.fury);
        if (!b.at(1.9)) return;
        // "you are all family": everybody near him is let go, and goes off
        const staff = world.enemies.filter((e) => !e.boss && !e.dead && !e.elite && Math.hypot(e.x - b.p.x, e.z - b.p.z) < 9).slice(0, 10);
        for (const e of staff) b.circle(e.x, e.z, 1.7, 1, "layoff", 0.7, { on: e.id });
      },
    },
  },
};

/** What comes out after a scan of the player. */
export function printCopies(b: { world: Boss["world"]; e: Boss["e"] }, label: () => string): void {
  const { world, e } = b;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    const c = spawnEnemy(world, "ox", e.x + Math.cos(a) * 2.2, e.z + Math.sin(a) * 2.2, { label });
    c.form = "copy";
    c.speed = 3.4;
    c.hp = c.maxHp = c.hp * 3;
    addEffect(world, "burst", c.x, c.z, 0.4, { radius: 1, text: "paper" });
  }
}
