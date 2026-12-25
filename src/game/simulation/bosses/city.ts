import { hurtPlayer } from "../combat";
import { addEffect } from "../entities";
import { launch } from "../player";
import { GATES, type Boss, type Plan } from "./kit";

/** Bosses of the city. */

/** Knocks the player away from the boss and shows it in slow motion. */
export function sendFlying(b: Boss, speed: number, lift: number, damage: number): boolean {
  const { world, e, p } = b;
  if (p.invulnT > 0 || p.dashT > 0 || p.flung) return true;
  hurtPlayer(world, damage);
  if (world.phase !== "playing") return true;
  p.invulnT = Math.max(p.invulnT, 1.3);
  const still = Math.hypot(b.vx, b.vz) < 3;
  launch(world, still ? p.x - e.x || 0.01 : b.vx, still ? p.z - e.z : b.vz, speed, lift);
  addEffect(world, "burst", p.x, p.z, 0.5, { y: p.y, radius: 2, text: "boing" });
  world.beat = { t: 0.7, max: 0.7, speed: 0.3, x: p.x, z: p.z };
  return true;
}

/** Creeps up while nobody looks, stands still when watched. Touching it sends you flying. */
export const cucumber: Plan = {
  rest: (b) => (b.angry ? 1.4 : 2),
  walk: (b) => {
    const seen = b.watched() && b.dist < 9;
    b.ai.pose = seen ? "freeze" : "sneak";
    b.follow(seen ? 0.45 : b.angry ? 3.4 : 2.7);
  },
  touch: (b) => sendFlying(b, 14, 12.5, b.e.damage * 0.8),
  moves: {
    behind: {
      name: { zh: "背后有黄瓜！", en: "Cucumber behind you!" }, weight: 3, time: 2.1,
      run: (b) => {
        const { ai, e, p } = b;
        if (b.at(0)) {
          addEffect(b.world, "burst", e.x, e.z, 0.4, { y: e.y, radius: 1.4, text: "soil" });
          ai.hidden = true;
        }
        if (b.at(0.45)) {
          // right behind the player's back, or as near to it as there is room
          const back = p.facing + Math.PI;
          const at = b.near(p.x + Math.cos(back) * 3, p.z + Math.sin(back) * 3, 0, 0.6);
          e.x = e.px = ai.fromX = at.x;
          e.z = e.pz = ai.fromZ = at.z;
          b.circle(at.x, at.z, 1.5, 0.55, "soil", 0.4);
        }
        if (b.at(1)) ai.hidden = false;
        if (b.between(1, 1.35)) ai.lift = Math.sin(((ai.t - 1) / 0.35) * Math.PI) * 1.4;
        if (b.at(1.35)) {
          ai.lift = 0;
          b.takeAim(5.5, 0.25);
        }
        if (b.between(1.6, 2)) {
          ai.pose = "charge";
          b.run(ai.dx, ai.dz, 13);
        }
      },
    },
    slices: {
      name: { zh: "黄瓜切片！", en: "Cucumber slices!" }, weight: 2, time: 1.9,
      run: (b) => {
        b.ai.pose = "throw";
        if (b.every(0.4, 0.5, b.angry ? 1.9 : 1.6)) b.fan(b.angry ? 7 : 5, 0.9, 6.5, "slice");
      },
    },
    smash: {
      name: { zh: "拍黄瓜！", en: "Smashed cucumber!" }, weight: 2, time: 2.5,
      run: (b) => {
        b.ai.pose = b.ai.t < 1.2 ? "raise" : "slam";
        if (!b.every(0.4, 0.1, b.angry ? 1.7 : 1.3)) return;
        const n = b.turn(0.4, 0.1);
        b.line(b.p.x, b.p.z, b.aim + n * 1.05, 10, 0.75, 0.95, "cucumber", 0.9, { n });
      },
    },
    helpers: {
      name: { zh: "小黄瓜集合！", en: "Gherkins, assemble!" }, weight: 1, time: 1, when: (b) => b.world.enemies.length < 50,
      run: (b) => {
        b.ai.pose = "raise";
        if (b.at(0.4)) b.helpers(b.angry ? 7 : 5);
      },
    },
  },
};

/** The gym never ends: squats, dumbbells, powder, and three rounds of drill. */
export const shiba: Plan = {
  rest: (b) => (b.angry ? 0.7 : 1.1),
  walk: (b) => b.follow(1.5, 2),
  gates: GATES.b_shiba!,
  moves: {
    squat: {
      name: { zh: "深蹲三组！", en: "Three sets of squats!" }, weight: 3, time: (b) => (b.angry ? 4.1 : 2.6),
      run: (b) => {
        const beat = ((b.ai.t - 0.3) / 0.75) % 1;
        b.ai.pose = beat < 0.6 ? "raise" : "squat";
        if (!b.every(0.75, 0.75, b.angry ? 4 : 2.4)) return;
        b.wave("shock", 8, 12, 0.6);
        b.shake(0.35);
      },
    },
    dumbbells: {
      name: { zh: "接住哑铃！", en: "Catch the dumbbells!" }, weight: 2, time: 2.2,
      run: (b) => {
        b.ai.pose = "throw";
        if (!b.every(0.2, 0.3, b.angry ? 2 : 1.5)) return;
        const lead = b.turn(0.2, 0.3) % 2 ? b.near(b.p.x, b.p.z, 1.5, 4) : b.p;
        b.circle(lead.x, lead.z, 1.25, 0.95, "dumbbell", 0.8);
      },
    },
    powder: {
      name: { zh: "蛋白粉爆炸！", en: "Protein powder blast!" }, weight: 2, time: 1.5,
      run: (b) => {
        b.ai.pose = "throw";
        if (!b.every(0.25, 0.4, 1.3)) return;
        const at = b.near(b.p.x, b.p.z, 0.5, 3.5);
        b.circle(at.x, at.z, 1.9, 0.7, "powder", 0.25, { hold: 4, slow: 0.45 });
      },
    },
    rush: {
      name: { zh: "肩膀冲撞！", en: "Shoulder charge!" }, weight: 2, time: (b) => (b.ai.reach > 0 ? 3 : 0),
      run: (b) => {
        const { ai, e } = b;
        if (b.at(0)) {
          // always through the spot where the player is now, however far away
          ai.reach = Math.max(8, b.dist + 3);
          b.takeAim(ai.reach, 0.55);
          Object.assign(ai, { x: e.x, z: e.z });
        }
        ai.pose = ai.t < 0.55 ? "aim" : "charge";
        if (ai.t < 0.55) return;
        if (Math.hypot(e.x - ai.x, e.z - ai.z) < ai.reach && !(ai.blocked && ai.t > 0.65)) return b.run(ai.dx, ai.dz, 14);
        ai.reach = 0;
        b.wave("shock", 8, 7, 0.5);
      },
    },
    helpers: {
      name: { zh: "叫上健身搭子！", en: "Calling the gym bros!" }, weight: 1, time: 1, when: (b) => b.world.enemies.length < 50,
      run: (b) => {
        b.ai.pose = "raise";
        if (b.at(0.4)) b.helpers(b.angry ? 5 : 3);
      },
    },
  },
};

/** Calm and precise: one needle at a time, and with every phase one more thing on the patient. */
export const vet: Plan = {
  // the patient has it harder and harder, so the doctor takes more time
  rest: (b) => 1.3 + b.p.bonds.length * 0.15,
  walk: (b) => b.follow(1.15, 3),
  gates: GATES.boss!,
  moves: {
    syringe: {
      name: { zh: "乖，打针！", en: "Hold still, shots!" }, weight: 3, time: (b) => (b.angry ? 3.1 : 2.3),
      run: (b) => {
        const { ai } = b;
        const gap = 0.8;
        if (ai.t > (b.angry ? 2.9 : 2.1)) return;
        const u = (ai.t % gap) / gap;
        ai.pose = u < 0.65 ? "aim" : "throw";
        if (b.every(gap, 0.02, 3)) b.takeAim(13, 0.5, "#7dd3fc");
        if (b.every(gap, 0.52, 3)) b.shoot(Math.atan2(ai.dz, ai.dx), 13, "syringe", { radius: 0.5, pierce: true, slow: 0.5, damage: b.e.damage * 0.8 });
      },
    },
    pills: {
      name: { zh: "一天三次，饭后吃！", en: "Three times a day!" }, weight: 2, time: 2,
      run: (b) => {
        b.ai.pose = "throw";
        if (b.every(0.45, 0.5, 1.9)) b.fan(b.angry ? 7 : 5, 0.8, 6, "pill");
      },
    },
    bath: {
      name: { zh: "洗澡漩涡！", en: "Bath whirlpool!" }, weight: 2, time: 3.2,
      run: (b) => {
        b.ai.pose = "raise";
        const arms = b.angry ? 3 : 2;
        if (b.every(0.13, 0.6, 3)) b.ring(arms, 4.2, "bubble", b.ai.t * 2.6, { radius: 0.38, slow: 0.3 });
      },
    },
    helpers: {
      name: { zh: "召唤护士！", en: "Call the nurses!" }, weight: 1, time: 1, when: (b) => b.world.enemies.length < 50,
      run: (b) => {
        b.ai.pose = "raise";
        if (b.at(0.4)) b.helpers(b.angry ? 7 : 5);
      },
    },
  },
};
