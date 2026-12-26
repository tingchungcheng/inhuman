import { angleDiff } from "../../core/math";
import { startScene } from "../bossScenes";
import { sendFlying } from "./city";
import { moveSpeed } from "../stats";
import { GATES, tillCharged, type Plan } from "./kit";

/** Bosses of the rainforest. */

/** The vacuum cleaner starts to pull after this long. It can be outrun, but only straight away from it. */
const VACUUM_ON = 0.8;
const VACUUM_PULL = 3.4;
const VACUUM_REACH = 11;

/** The hug: seconds of aiming, how long the line stands still before the run, its speed, and how near it stops turning. */
const HUG_AIM = 0.7;
const HUG_LOCK = 0.2;
const HUG_SPEED = 17;
const HUG_COMMIT = 5;

/** Loves you too much: always close, always reaching for a hug. */
export const owner: Plan = {
  rest: (b) => (b.angry ? 0.6 : 1),
  walk: (b) => {
    b.ai.pose = "hug";
    b.follow(b.angry ? 2.4 : 2.1, 1.2);
  },
  touch: (b) => {
    const { ai, world, p, e } = b;
    if (!(ai.move === "hug" && ai.t > HUG_AIM) && !(ai.move === "vacuum" && ai.t > VACUUM_ON)) return false;
    if (p.invulnT > 0 || p.dashT > 0 || !p.grounded) return true; // jumped clear
    startScene(world, "hug", e);
    return true;
  },
  moves: {
    hug: {
      name: { zh: "宝贝，抱抱！", en: "Baby, come here!" }, weight: 3, time: tillCharged,
      run: (b) => {
        const { ai } = b;
        ai.pose = "hug";
        // always much faster than the player, however quick that build is
        const speed = Math.max(HUG_SPEED, moveSpeed(b.world.stats) * 2.6) * (b.angry ? 1.12 : 1);
        if (b.at(0)) b.aimCharge(HUG_AIM, 9, 3, "#ff7ac0");
        if (ai.t < HUG_AIM - HUG_LOCK) b.follows(speed);
        if (ai.t < HUG_AIM) return;
        // walking away does not help; from close by it no longer turns, so a dash or a jump at the last moment does
        ai.locked ||= b.dist < HUG_COMMIT || b.p.dashT > 0;
        if (!ai.locked) b.steer(2.4);
        b.charge(speed);
      },
    },
    litter: {
      name: { zh: "乱撒猫砂！", en: "Litter everywhere!" }, weight: 2, time: 1.6,
      run: (b) => {
        b.ai.pose = "throw";
        if (b.every(0.5, 0.45, 1.5)) b.fan(b.angry ? 13 : 10, 1.2, 6.5, "litter", { radius: 0.22 });
      },
    },
    clipper: {
      name: { zh: "剪指甲咯！", en: "Nail trim time!" }, weight: 2, time: (b) => (b.angry ? 3 : 2.2),
      run: (b) => {
        b.ai.pose = "aim";
        if (!b.every(0.8, 0.2, b.angry ? 2.5 : 1.7)) return;
        const a = b.rng.range(0, Math.PI);
        for (const turn of [0.62, -0.62]) b.line(b.p.x, b.p.z, a + turn, 7.5, 0.55, 0.75, "clipper", 0.8);
      },
    },
    bath: {
      name: { zh: "该洗澡了！", en: "Bath time!" }, weight: 2, time: 1.4,
      run: (b) => {
        b.ai.pose = "raise";
        if (b.every(0.4, 0.5, 1.2)) b.ring(b.angry ? 10 : 8, 2.4, "bubble", b.ai.t * 3, { radius: 0.6, slow: 0.5, life: 5 });
      },
    },
    vacuum: {
      name: { zh: "吸尘器，启动！", en: "Vacuum, activate!" }, weight: 2, time: 3.4,
      run: (b) => {
        const { ai, p, e } = b;
        ai.pose = "aim";
        if (!b.between(VACUUM_ON, 3.2)) return;
        // everything comes closer, and whoever arrives gets a hug
        const k = Math.max(0, 1 - b.dist / VACUUM_REACH);
        if (k <= 0 || p.y > e.y + 3) return;
        const pull = VACUUM_PULL * (0.55 + k * 0.6) * (b.angry ? 1.15 : 1);
        p.pull = { x: -Math.cos(b.aim) * pull, z: -Math.sin(b.aim) * pull };
      },
    },
    laser: {
      name: { zh: "看，红点！抓呀！", en: "Red dot! Get it, get it!" }, weight: 2, time: (b) => (b.angry ? 4 : 3.1),
      run: (b) => {
        b.ai.pose = "aim";
        // the dot runs after the player, stops, and a big hand comes down to pet it
        if (b.every(0.85, 0.3, b.angry ? 3 : 2.1)) {
          const at = b.near(b.p.x, b.p.z, 1.5, 3);
          b.circle(at.x, at.z, 1.5, 1.05, "pet", 0.9, { follow: 0.4 });
        }
      },
    },
    photo: {
      name: { zh: "看镜头！笑一个！", en: "Say cheese!" }, weight: 2, time: (b) => (b.angry ? 2.9 : 1.7),
      run: (b) => {
        const { e } = b;
        b.ai.pose = "raise";
        if (!b.every(1.2, 0.2, b.angry ? 1.6 : 0.6)) return;
        const a = b.aim;
        // the flash fills a wide strip; after it the player sees stars and walks slowly
        b.line(e.x + Math.cos(a) * 6.5, e.z + Math.sin(a) * 6.5, a, 11, 1.9, 1, "photo", 0.7, { hold: 0.5, slow: 0.55 });
      },
    },
    helpers: {
      name: { zh: "叫全家来看猫！", en: "Everyone, come see the cat!" }, weight: 1, time: 1, when: (b) => b.world.enemies.length < 50,
      run: (b) => {
        b.ai.pose = "raise";
        if (b.at(0.4)) b.helpers(b.angry ? 8 : 5);
      },
    },
  },
};

/** Charges first and thinks never. Walls are its weakness. */
export const boar: Plan = {
  rest: (b) => (b.angry ? 0.6 : 1),
  walk: (b) => b.follow(1.3, 1.5),
  touch: (b) => b.ai.move === "charge" && sendFlying(b, 10, 9, b.e.damage),
  moves: {
    charge: {
      name: { zh: "横冲直撞！", en: "Coming through!" }, weight: 4, time: tillCharged,
      run: (b) => {
        const { ai, e } = b;
        if (b.at(0)) ai.again = b.angry ? 4 : 3;
        if (b.at(0) || ai.reach === 0) {
          const again = ai.again - 1;
          b.aimCharge(0.55, 10);
          ai.again = again;
        }
        ai.pose = ai.t < ai.goAt ? "aim" : "charge";
        if (ai.t < ai.goAt) return;
        const wall = ai.blocked && ai.t > ai.goAt + 0.07;
        b.charge(b.angry ? 16 : 14);
        if (wall) {
          b.wave("mud", 7, 6, 0.4);
          b.shake(0.9);
          b.stun(2.8);
          return;
        }
        if (b.every(0.16, 0, 5)) b.circle(e.x, e.z, 1, 0.01, "mud", 0, { hold: 5, slow: 0.45 });
      },
    },
    stomp: {
      name: { zh: "跺脚！", en: "Stomp!" }, weight: 2, time: 2.3,
      run: (b) => {
        b.ai.lift = Math.max(0, Math.sin((((b.ai.t - 0.1) / 0.7) % 1) * Math.PI)) * 0.7;
        if (!b.every(0.7, 0.8, 2.3)) return;
        b.wave("mud", 9, 12, 0.6);
        b.shake(0.5);
      },
    },
    fling: {
      name: { zh: "泥巴四溅！", en: "Mud splash!" }, weight: 2, time: 1.7,
      run: (b) => {
        b.ai.pose = "shake";
        if (!b.every(0.16, 0.4, 1.5)) return;
        const at = b.near(b.p.x, b.p.z, 0, 4.5);
        b.circle(at.x, at.z, 1.35, 0.9, "mudball", 0.6, { hold: 3.5, slow: 0.45 });
      },
    },
    helpers: {
      name: { zh: "小弟们上！", en: "Piglets, charge!" }, weight: 1, time: 1, when: (b) => b.world.enemies.length < 50,
      run: (b) => {
        b.ai.pose = "raise";
        if (b.at(0.4)) b.helpers(b.angry ? 4 : 2);
      },
    },
  },
};

const DRIVE = 15;
/** How fast the car can turn, in radians per second. */
const STEER = 1.5;

/** First a lazy animal that would rather sunbathe. At half HP it starts the engine and only rams. */
export const croc: Plan = {
  rest: (b) => (b.e.form === "car" ? 0.35 : 2.1),
  walk: (b) => {
    if (b.e.form === "car") b.ai.pose = "aim";
    else b.follow(0.9, 2);
  },
  gates: GATES.b_croc!,
  next: (b) => (b.e.form === "car" ? "drive" : null),
  touch: (b) => {
    if (b.e.form === "car") return b.ai.move === "drive" && b.ai.t > 0.75 ? sendFlying(b, 15, 11, b.e.damage) : false;
    return b.ai.move === "roll" && b.ai.t > 0.5 ? sendFlying(b, 9, 8, b.e.damage) : false;
  },
  moves: {
    flop: {
      name: { zh: "拍水！", en: "Belly flop!" }, weight: 3, time: 2.2,
      run: (b) => {
        const { ai, e, p } = b;
        ai.pose = "flop";
        if (b.at(0)) {
          const d = Math.min(7, b.dist);
          ai.x = e.x + ((p.x - e.x) / b.dist) * d;
          ai.z = e.z + ((p.z - e.z) / b.dist) * d;
          b.circle(ai.x, ai.z, 2.7, 1.3, "splash", 1, { knock: 7, lift: 7 });
        }
        if (b.between(0.5, 1.3)) {
          const left = 1.3 - ai.t + b.dt;
          b.vx = (ai.x - e.x) / left;
          b.vz = (ai.z - e.z) / left;
          ai.lift = Math.sin(((ai.t - 0.5) / 0.8) * Math.PI) * 4;
        }
        if (b.at(1.3)) {
          ai.lift = 0;
          b.wave("water", 7.5, 11, 0.6);
          b.shake(0.8);
        }
      },
    },
    teeth: {
      name: { zh: "牙齿喷射！", en: "Tooth volley!" }, weight: 2, time: 2,
      run: (b) => {
        b.ai.pose = "raise";
        if (b.at(0.5)) b.ring(16, 4.5, "tooth");
        if (b.every(0.35, 0.9, 1.9)) b.fan(5, 0.5, 7, "tooth");
      },
    },
    roll: {
      name: { zh: "死亡翻滚！", en: "Death roll!" }, weight: 2, time: tillCharged,
      run: (b) => {
        const { ai } = b;
        ai.pose = "aim";
        if (b.at(0)) b.aimCharge(0.5, 9);
        if (ai.t < 0.5) return;
        ai.roll += b.dt * 14;
        // from far away it rolls faster, so it takes no longer
        b.charge(Math.max(7.5, ai.reach / 1.4));
      },
    },
    helpers: {
      name: { zh: "水蛭快来！", en: "Release the leeches!" }, weight: 1, time: 1, when: (b) => b.world.enemies.length < 50,
      run: (b) => {
        b.ai.pose = "raise";
        if (b.at(0.4)) b.helpers(6);
      },
    },
    drive: {
      name: { zh: "东马汽车，油门到底！", en: "Pedal to the metal!" }, weight: 0, time: 3.6,
      run: (b) => {
        const { ai } = b;
        if (b.at(0)) b.takeAim(14, 0.75, "#ffb02e");
        if (ai.t < 0.75) {
          ai.pose = "shake";
          return;
        }
        ai.pose = "charge";
        const was = Math.atan2(ai.dz, ai.dx);
        const a = was + Math.max(-STEER * b.dt, Math.min(STEER * b.dt, angleDiff(b.aim, was)));
        ai.dx = Math.cos(a);
        ai.dz = Math.sin(a);
        b.run(ai.dx, ai.dz, DRIVE * Math.min(1, (ai.t - 0.75) / 0.4));
        if (ai.blocked && ai.t > 1.25) {
          b.shake(1);
          b.world.beat = { t: 0.5, max: 0.5, speed: 0.35, x: b.e.x, z: b.e.z };
          b.stun(2.6);
        }
      },
    },
  },
};
