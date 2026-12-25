import type { Plan } from "./kit";

/** Sergeant Box: three slow, honest attacks, one for each way to dodge. */
const DRILL = ["stomp", "rush", "wave"];

export const tutor: Plan = {
  rest: () => 1.6,
  walk: (b) => b.follow(1, 3),
  // always in the same order, so the lesson is complete
  next: (b) => DRILL[b.ai.count % DRILL.length]!,
  moves: {
    stomp: {
      name: { zh: "快递到了！", en: "Special delivery!" }, weight: 1, time: 3,
      run: (b) => {
        b.ai.pose = b.ai.t < 1.6 ? "raise" : "slam";
        if (b.at(0.2) || b.at(1.2)) b.circle(b.p.x, b.p.z, 2, 1.5, "parcel", 0.8);
      },
    },
    rush: {
      name: { zh: "纸箱冲撞！", en: "Box charge!" }, weight: 1, time: 2.4,
      run: (b) => {
        const { ai } = b;
        ai.pose = ai.t < 1.3 ? "aim" : ai.t < 2.1 ? "charge" : "";
        if (b.at(0)) b.takeAim(9, 1.3);
        if (b.between(1.3, 2.1)) b.run(ai.dx, ai.dz, 11);
      },
    },
    wave: {
      name: { zh: "原地起跳！", en: "Jump drill!" }, weight: 1, time: 2.8,
      run: (b) => {
        b.ai.pose = b.ai.t < 1.2 ? "squat" : "slam";
        if (b.between(0.8, 1.2)) b.ai.lift = Math.sin(((b.ai.t - 0.8) / 0.4) * Math.PI) * 1.2;
        if (!b.at(1.2)) return;
        b.ai.lift = 0;
        b.wave("shock", 5.5, 12, 0.7);
        b.shake(0.35);
      },
    },
  },
};
