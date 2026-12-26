import { tr } from "../../i18n/lang";
import { TUTORIAL_EVENT, TUTORIAL_SEED, TUTORIAL_SPOTS, TUTORIAL_WEAPONS, TUTOR_BOSS } from "../content/tutorial";
import { Random } from "../core/Random";
import { CAMERA_YAW } from "../render/view";
import { checkMapEvents, spawnPoint } from "./director";
import { nextId, spawnEnemy, toast } from "./entities";
import { walkableSpot } from "./flow";
import { makeLevelUp, makeStartChoice, openChoice } from "./progression";
import { maxHpOf } from "./stats";
import { heightAt } from "./terrain";
import type { Enemy, PendingChoice, World } from "./types";
import { createWorld } from "./world";

/**
 * The tutorial level: one short walk through the city that meets every part of
 * a run once. It is a list of steps. A "card" step freezes the game, lights up
 * one thing and waits for the player to read it; a "do" step lets the game run
 * until the player has done what it asks. ui/Tutorial.tsx draws both.
 */
export interface TutorialState {
  /** Index into TUTORIAL_STEPS. */
  step: number;
  /** Seconds of play since the step began. */
  t: number;
  /** Where the player should walk; the UI points at it. */
  goal: { x: number; y: number; z: number } | null;
  /** The elite or boss of the current step. */
  foe: number;
  /** The player has dashed during this step. */
  dashed: boolean;
  /** The first level-up is made to hold one card of every kind. */
  shownCards: boolean;
}

/** What the player has open; the simulation cannot see it itself. */
export interface TutorialView {
  paused: boolean;
  mapOpen: boolean;
  /** A boss entrance is playing. */
  intro: boolean;
}

export interface TutorialStep {
  id: string;
  kind: "card" | "do";
  /** What has to be open before the step begins; plain play when missing. */
  on?: PendingChoice["kind"] | "pause" | "map";
  /** What the light falls on: a CSS selector, or the foe in the world. */
  spot?: string | "foe";
  title: () => string;
  text: (touch: boolean) => string;
  enter?: (w: World, s: TutorialState) => void;
  /** Runs with the game, for steps that need mobs. */
  tick?: (w: World, s: TutorialState) => void;
  /** "do" steps only: finished? */
  done?: (w: World, s: TutorialState, v: TutorialView) => boolean;
}

const CARDS = ".overlay .modal";
/** The red power: its own button on a touch screen, a slot beside the weapons otherwise. */
const RED_BUTTON = "body.touch .tc-red, body:not(.touch) .redslot";
const near = (w: World, p: { x: number; z: number } | null, r: number) => !!p && Math.hypot(w.player.x - p.x, w.player.z - p.z) < r;
const at = (w: World, x: number, z: number, up = 0) => ({ x, z, y: heightAt(w.terrain, x, z) + up });
export const tutorialFoe = (w: World): Enemy | undefined => w.enemies.find((e) => e.id === w.tutorial?.foe && !e.dead);

function cucumbers(w: World, n: number): void {
  for (let i = w.enemies.length; i < n; i++) {
    const p = spawnPoint(w, 8, 12);
    if (p) spawnEnemy(w, "basic", p.x, p.z);
  }
}

/** Where a foe makes its entrance: on screen on a narrow phone too, and away from trees and walls that would hide it. `low`: below the player on screen, clear of the boss bar and the task. */
function stageSpot(w: World, minSteps: number, maxSteps: number, low = false): { x: number; z: number } {
  let best = { x: w.player.x + minSteps, z: w.player.z };
  let top = -Infinity;
  for (let i = 0; i < 60; i++) {
    const p = walkableSpot(w, minSteps, maxSteps);
    if (!p) break;
    const aside = Math.abs((p.x - w.player.x) * Math.cos(CAMERA_YAW) - (p.z - w.player.z) * Math.sin(CAMERA_YAW));
    let room = 5;
    for (const b of w.solids.list) if (b.y1 > heightAt(w.terrain, p.x, p.z) + 1) room = Math.min(room, Math.hypot(Math.max(0, Math.abs(p.x - b.x) - b.hw), Math.max(0, Math.abs(p.z - b.z) - b.hd)));
    const down = (p.x - w.player.x) * Math.sin(CAMERA_YAW) + (p.z - w.player.z) * Math.cos(CAMERA_YAW);
    const score = room - 2 * Math.max(0, aside - 3) - (low ? 4 * Math.max(0, 1 - down) : 0);
    if (score > top) [best, top] = [p, score];
  }
  return best;
}

/** A level-up with a new weapon, a stronger weapon and a growth card, so all three can be explained. */
function firstCards(w: World): PendingChoice {
  let c = makeLevelUp(w);
  for (let i = 0; i < 200; i++) {
    const kinds = new Set(c.kind === "levelup" ? c.options.map((o) => o.kind) : []);
    if (kinds.has("newWeapon") && kinds.has("upgradeWeapon") && kinds.has("stat")) break;
    c = makeLevelUp(w);
  }
  return c;
}

/** The tutorial boss has shown its stomp, its rush and its wave. */
const lessonOver = (e: Enemy): boolean => (e.ai?.count ?? 0) > 3 || (e.ai?.count === 3 && e.ai.t > 1.3);

/** What to do about the attack the boss is making. */
export function bossTip(w: World, touch: boolean): string | null {
  switch (tutorialFoe(w)?.ai?.move) {
    case "stomp":
      return tr("地上的圈快砸下来了，走出去！", "Something is about to land on that circle. Get out of it!");
    case "rush":
      return touch ? tr("它要沿着红线冲过来，点「冲刺」躲开！", "It charges along the red line. Tap Dash to get away!") : tr("它要沿着红线冲过来，按 Shift 冲刺躲开！", "It charges along the red line. Dash away with Shift!");
    case "wave":
      return touch ? tr("震波来了，点「跳」跳过去！", "Shock wave! Tap Jump to hop over it!") : tr("震波来了，按空格跳过去！", "Shock wave! Hop over it with Space!");
    default:
      return null;
  }
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: "hello", kind: "card",
    title: () => tr("跟我走一圈！", "Let's go for a walk!"),
    text: () => tr("我是 Happy Cat。边走边学，三四分钟就会了。这里倒下也不会输。", "I'm Happy Cat. I'll teach you as we walk. It takes three or four minutes, and you can't lose here."),
  },
  {
    id: "walk", kind: "do",
    title: () => tr("走到箭头那里", "Walk to the arrow"),
    text: (touch) => (touch ? tr("按住屏幕左边拖动", "Hold and drag on the left side") : tr("按 W A S D 移动", "Move with W A S D")),
    enter: (w, s) => (s.goal = at(w, TUTORIAL_SPOTS.start.x, TUTORIAL_SPOTS.start.z)),
    done: (w, s) => near(w, s.goal, 1.6),
  },
  {
    id: "jump", kind: "do",
    title: () => tr("跳到车顶上", "Jump onto the car"),
    text: (touch) => (touch ? tr("点「跳」。车和栏杆都能站，屋顶也上得去", "Tap Jump. You can stand on cars, fences and even roofs") : tr("按空格跳。车和栏杆都能站，屋顶也上得去", "Press Space. You can stand on cars, fences and even roofs")),
    enter: (w, s) => {
      const p = w.player;
      const car = w.props.filter((c) => c.kind === "car").sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      if (car) s.goal = at(w, car.x, car.z, 1);
    },
    done: (w) => w.player.grounded && w.player.floorY > heightAt(w.terrain, w.player.x, w.player.z) + 0.5,
  },
  {
    id: "dash", kind: "do",
    title: () => tr("冲刺一次", "Dash once"),
    text: (touch) => (touch ? tr("点「冲刺」。冲刺的时候打不到你", "Tap Dash. Nothing can hurt you while you dash") : tr("边走边按 Shift。冲刺的时候打不到你", "Press Shift while moving. Nothing can hurt you while you dash")),
    done: (_, s) => s.dashed,
  },
  {
    id: "plaza", kind: "do",
    title: () => tr("去喷泉广场", "Go to the fountain plaza"),
    text: () => tr("跟着箭头走", "Follow the arrow"),
    enter: (w, s) => (s.goal = at(w, TUTORIAL_SPOTS.plaza.x, TUTORIAL_SPOTS.plaza.z)),
    done: (w, s) => near(w, s.goal, 2.2),
  },
  {
    id: "health", kind: "card", spot: ".hud2",
    title: () => tr("生命和经验", "Health and XP"),
    text: () => tr("红条是生命，正式关卡里空了，这一局就结束。下面的蓝条是经验，满了就升级。", "Red is health: in a real run, an empty bar ends it. Blue is XP: fill it to level up."),
  },
  {
    id: "weapon", kind: "do", on: "levelup", spot: CARDS,
    title: () => tr("选一把武器", "Pick a weapon"),
    text: () => tr("武器会自动攻击，你只管走位。", "Weapons attack by themselves. You just worry about moving."),
    done: (w) => !w.pending,
  },
  {
    id: "slots", kind: "card", spot: ".hud-weapons",
    title: () => tr("武器栏", "Weapon slots"),
    text: () => tr("最多带 5 把，选了就不能换。武器能一直升级，满级会觉醒，变得更强。", "Carry up to 5, and they can't be swapped. Keep upgrading them: at max level they awaken."),
  },
  {
    id: "fight", kind: "do",
    title: () => tr("打黄瓜，捡经验", "Beat cucumbers, pick up XP"),
    text: () => tr("靠近掉在地上的经验，捡到升级为止", "Walk near the XP they drop until you level up"),
    tick: (w) => cucumbers(w, 7),
    done: (w) => w.pending?.kind === "levelup",
  },
  {
    id: "growth", kind: "do", on: "levelup", spot: CARDS,
    title: () => tr("升级：三张选一张", "Level up: pick one of three"),
    text: () => tr("可能是新武器、武器升级，或者数值，比如伤害和移动速度。数值可以一直加，没有上限。", "A new weapon, a weapon upgrade, or a stat such as damage or speed. Stats can grow forever."),
    done: (w) => !w.pending,
  },
  {
    id: "elite", kind: "card", spot: "foe",
    title: () => tr("精英怪", "Elites"),
    text: () => tr("个头大，血也厚，头上有皇冠和血条。打倒它一定掉宝箱。", "Bigger and tougher, with a crown and a health bar. Beat one and it always drops a chest."),
    enter: (w, s) => {
      w.enemies = [];
      const p = stageSpot(w, 5, 7);
      const e = spawnEnemy(w, "basic", p.x, p.z, { elite: true });
      e.hp = e.maxHp = 150; // a one-weapon build should not need a minute
      s.foe = e.id;
    },
  },
  {
    id: "hunt", kind: "do",
    title: () => tr("打倒精英怪", "Beat the elite"),
    text: () => tr("然后捡起它掉的宝箱", "Then pick up the chest it drops"),
    tick: (w, s) => {
      const chest = w.pickups.find((k) => k.kind === "chest");
      if (chest) s.goal = { x: chest.x, y: chest.y, z: chest.z };
    },
    done: (w) => w.pending?.kind === "chest",
  },
  {
    id: "item", kind: "do", on: "chest", spot: CARDS,
    title: () => tr("宝箱里是道具", "Chests hold items"),
    text: () => tr("道具改变玩法，不加数值。背包有 10 格，同一个可以重复拿，效果会叠加。", "Items change how you play instead of adding stats. The bag has 10 slots, and copies of an item stack."),
    done: (w) => !w.pending,
  },
  {
    id: "pause", kind: "do",
    title: () => tr("看看自己的数值", "Look at your stats"),
    text: (touch) => (touch ? tr("点右上角的暂停键", "Tap the pause button at the top right") : tr("按 Esc 暂停", "Press Esc to pause")),
    spot: ".hud-icons",
    done: (_, __, v) => v.paused,
  },
  {
    id: "stats", kind: "card", on: "pause", spot: ".p2-grid",
    title: () => tr("数值、武器和道具", "Stats, weapons and items"),
    text: () => tr("现在的能力全在这里，随时可以暂停来看。", "Everything you've got is listed here. Pause any time to check."),
  },
  {
    id: "map", kind: "do", spot: ".minimap",
    title: () => tr("打开大地图", "Open the big map"),
    text: (touch) => (touch ? tr("点一下小地图", "Tap the minimap") : tr("按 M，或者点小地图", "Press M or click the minimap")),
    done: (_, __, v) => v.mapOpen,
  },
  {
    id: "events", kind: "card", on: "map", spot: ".bm-list",
    title: () => tr("地图上的事件", "Events on the map"),
    text: () => tr("点一个事件就会追踪它，小地图会一直指着。我先帮你点好了，我们走过去！", "Pick an event to track it, and the minimap keeps pointing there. I picked this one for you. Let's go!"),
  },
  {
    id: "visit", kind: "do",
    title: () => tr("走去看那个纸箱", "Go and see that box"),
    text: () => tr("顺便逛逛街，走近就会触发", "Enjoy the city on the way. Walk up to the box to open it"),
    enter: (w, s) => {
      const e = w.mapEvents[0];
      if (e) s.goal = at(w, e.x, e.z, 1.4);
    },
    tick: (w) => {
      cucumbers(w, 3);
      checkMapEvents(w);
    },
    done: (w) => w.pending?.kind === "event",
  },
  {
    id: "choose", kind: "do", on: "event", spot: CARDS,
    title: () => tr("自己决定", "Your call"),
    text: () => tr("有的选项稳拿好处，有的要看运气。", "Some options are safe, some are down to luck."),
    done: (w) => !w.pending,
  },
  {
    id: "random", kind: "card",
    title: () => tr("每一局都不一样", "No two runs are the same"),
    text: () => tr("这些全是随机的，所以每局都要临场搭配：", "All of these are random, so you build as you go:"),
  },
  {
    id: "back", kind: "do",
    title: () => tr("回广场，有人在等你", "Back to the plaza, someone is waiting"),
    text: () => tr("跟着箭头走", "Follow the arrow"),
    enter: (w, s) => (s.goal = at(w, TUTORIAL_SPOTS.plaza.x, TUTORIAL_SPOTS.plaza.z)),
    tick: (w) => cucumbers(w, 3),
    done: (w, s) => near(w, s.goal, 2.6),
  },
  {
    id: "bosscard", kind: "card",
    title: () => tr("最后一课：Boss", "Last lesson: the boss"),
    text: () => tr("正式关卡里，打倒的敌人够多，Boss 就会来。它出招前地上会先有预警，看清楚再躲。", "In a real level, the boss comes once you have beaten enough enemies. It marks the ground before it strikes: look, then dodge."),
  },
  {
    id: "boss", kind: "do",
    title: () => tr("打倒纸箱教官", "Beat Sergeant Box"),
    text: () => tr("边躲边打", "Dodge and keep hitting"),
    enter: (w, s) => {
      w.enemies = [];
      w.red = null; // the chest may have held one; the Cat God is about to drop
      const p = stageSpot(w, 6, 9);
      const e = spawnEnemy(w, TUTOR_BOSS, p.x, p.z);
      s.foe = w.bossId = e.id;
      w.bossSpawned = true;
    },
    done: (w) => {
      const e = tutorialFoe(w);
      return !!e && lessonOver(e) && e.hp <= e.maxHp / 2;
    },
  },
  {
    id: "redget", kind: "do",
    title: () => tr("红色大招掉下来了！", "An ultimate dropped!"),
    text: () => tr("跟着箭头去捡", "Follow the arrow and pick it up"),
    enter: (w, s) => {
      const p = stageSpot(w, 3, 5, true);
      s.goal = at(w, p.x, p.z, 1.2);
      w.pickups.push({ id: nextId(w), kind: "red", x: p.x, y: heightAt(w.terrain, p.x, p.z), z: p.z, dead: false });
    },
    done: (w) => !!w.red,
  },
  {
    id: "redcard", kind: "card", spot: RED_BUTTON,
    title: () => tr("红色大招：超级猫咪降临", "Red ultimate: Super Kitty Landing"),
    text: (touch) =>
      touch
        ? tr("最稀有的武器。打倒每个大关的最后一个 Boss 会随机掉一个，每局只能带一个。它不会自动攻击：亮起来就点它，放完要等冷却。", "The rarest kind of weapon. The last boss of every stage drops a random one, and you can carry one per run. It never fires by itself: tap it when it glows, then wait for it to recharge.")
        : tr("最稀有的武器。打倒每个大关的最后一个 Boss 会随机掉一个，每局只能带一个。它不会自动攻击：亮起来就按 Q，放完要等冷却。", "The rarest kind of weapon. The last boss of every stage drops a random one, and you can carry one per run. It never fires by itself: press Q when it glows, then wait for it to recharge."),
  },
  {
    id: "reduse", kind: "do", spot: RED_BUTTON,
    title: () => tr("召唤超级猫咪！", "Call Super Kitty!"),
    text: (touch) => (touch ? tr("点发亮的「大招」", "Tap the glowing Ult button") : tr("按 Q", "Press Q")),
    done: (w) => w.red?.castT !== undefined && w.red.windup <= 0,
  },
  {
    id: "finish", kind: "do",
    title: () => tr("打倒纸箱教官", "Beat Sergeant Box"),
    text: () => tr("趁现在！使出全力吧！", "Now! Give it everything!"),
    done: (w, s) => {
      if (tutorialFoe(w)) s.t = 0;
      return s.t > 1.6; // time to enjoy the win
    },
  },
  {
    id: "end", kind: "card",
    title: () => tr("毕业了！", "You graduated!"),
    text: () => tr("正式关卡里，打倒 Boss 会打开传送门，武器、道具和数值都带去下一关。倒下了，就从头再来。", "In a real run, beating the boss opens a portal, and your whole build comes along to the next level. If you fall, you start over."),
  },
];

export const tutorialStep = (w: World): TutorialStep | null => (w.tutorial ? (TUTORIAL_STEPS[w.tutorial.step] ?? null) : null);

/** The tutorial city, with nothing in it but the one event. */
export function tutorialWorld(seed: number): World {
  const w = createWorld(TUTORIAL_SEED, [TUTORIAL_EVENT], "city");
  w.rng = new Random(seed);
  const { x, z } = TUTORIAL_SPOTS.event;
  w.mapEvents = w.mapEvents.filter((e) => e.x === x && e.z === z);
  w.pending = null;
  w.phase = "playing";
  w.tutorial = { step: 0, t: 0, goal: null, foe: -1, dashed: false, shownCards: false };
  return w;
}

/** The game's own rules for the step, once per step of the simulation. */
export function updateTutorial(w: World, dt: number): void {
  const s = w.tutorial!;
  s.t += dt;
  if (w.player.dashT > 0) s.dashed = true;
  tutorialStep(w)?.tick?.(w, s);
}

const isOpen = (w: World, v: TutorialView, on: TutorialStep["on"]): boolean => {
  if (on === "pause") return v.paused;
  if (on === "map") return v.mapOpen;
  if (on) return w.pending?.kind === on;
  return w.phase === "playing" && !w.pending && !v.paused && !v.mapOpen && !v.intro;
};

function goTo(w: World, step: number): void {
  const s = w.tutorial!;
  Object.assign(s, { step, t: 0, goal: null, dashed: false });
  TUTORIAL_STEPS[step]!.enter?.(w, s);
}

/** Moves on when a "do" step is finished. Called every frame, also while the game waits. Returns true on a new step. */
export function advanceTutorial(w: World, v: TutorialView): boolean {
  const s = w.tutorial;
  const now = tutorialStep(w);
  if (!s || !now || now.kind === "card" || !now.done?.(w, s, v)) return false;
  const next = TUTORIAL_STEPS[s.step + 1];
  if (!next || !isOpen(w, v, next.on)) return false;
  if (next.id === "growth" && !s.shownCards) {
    s.shownCards = true;
    w.pending = firstCards(w);
  }
  goTo(w, s.step + 1);
  return true;
}

/** The player has read the card. */
export function nextCard(w: World): void {
  const s = w.tutorial;
  const now = tutorialStep(w);
  if (!s || now?.kind !== "card" || s.step + 1 >= TUTORIAL_STEPS.length) return;
  if (TUTORIAL_STEPS[s.step + 1]!.id === "weapon") openChoice(w, makeStartChoice(w, TUTORIAL_WEAPONS));
  goTo(w, s.step + 1);
}

/**
 * How low the tutorial boss's HP can go: it shows all three attacks before it
 * is at half, and waits for the Cat God after that. The floor sinks step by
 * step, so its bar never seems stuck for long.
 */
export function tutorialFloor(w: World, e: Enemy): number {
  if (e.def.id !== TUTOR_BOSS || !w.tutorial) return 0;
  switch (tutorialStep(w)?.id) {
    case "boss":
      return e.maxHp * ([0.8, 0.65][e.ai?.count ?? 0] ?? 0.5);
    case "redget":
    case "redcard":
    case "reduse":
      return e.maxHp * 0.3;
    default:
      return 0;
  }
}

/** Nobody loses in the tutorial. */
export function tutorialRevive(w: World): void {
  w.player.hp = maxHpOf(w.stats);
  w.player.invulnT = 2;
  toast(w, tr("倒下了！教学关帮你补满血", "Knocked out! The tutorial refilled your HP"), "#7CFC00");
}
