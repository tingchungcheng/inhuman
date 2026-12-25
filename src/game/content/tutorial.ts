import type { EventDef } from "./types";
import { STARTER_WEAPONS } from "./weapons";

/** The tutorial always plays on the same city map; cards, chests and mobs stay random. */
export const TUTORIAL_SEED = 13;
/** The tutorial's own boss, met nowhere else. */
export const TUTOR_BOSS = "b_tutor";

/** First weapons that miss when a beginner stands still: they hit straight ahead, or only at one distance. */
const TRICKY = new Set(["rotan", "belt", "pua", "aircond", "chair", "karaoke", "horn"]);
export const TUTORIAL_WEAPONS = STARTER_WEAPONS.filter((w) => !TRICKY.has(w.id));

/** Places of the walk through the city, in world units. */
export const TUTORIAL_SPOTS = {
  start: { x: 0.5, z: 29 },
  plaza: { x: 0.5, z: 11 },
  event: { x: 31, z: 9 },
} as const;

/** The one event on the tutorial map. Its first option is luck, to show that events are. */
export const TUTORIAL_EVENT: EventDef = {
  id: "tutorial_box",
  prop: "cardboard_box",
  name: "会动的纸箱",
  nameEn: "The Box That Moves",
  mapLabel: "神秘纸箱",
  mapLabelEn: "Mystery box",
  color: "#c8945a",
  question: "路边有一个纸箱，里面有东西在动。",
  questionEn: "There's a cardboard box by the road. Something inside is moving.",
  options: [
    {
      label: "打开看看：可能是宝箱、点心，也可能是一群黄瓜",
      labelEn: "Open it: a chest, a snack, or a crowd of cucumbers",
      effects: [{ t: "random", options: [[{ t: "chest" }], [{ t: "heal", v: 50, pct: true }], [{ t: "swarm", enemy: "basic", count: 8 }]] }],
    },
    { label: "坐进去：回满生命", labelEn: "Sit in it: full HP", effects: [{ t: "heal", v: 100, pct: true }] },
    { label: "抓烂它：获得经验", labelEn: "Scratch it to bits: gain XP", effects: [{ t: "xp", v: 20 }] },
  ],
};
