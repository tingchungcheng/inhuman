import { audio } from "../audio/engine";

/** Menu sounds. The files and their loudness live in src/audio/engine.ts. */
export const sfx = {
  hover: () => audio.play("hover"),
  click: () => audio.play("click"),
  open: () => audio.play("open"),
  back: () => audio.play("back"),
  start: () => audio.play("start"),
  coins: () => audio.play("coins"),
  right: () => audio.play("success"),
  wrong: () => audio.play("fail"),
  levelup: () => audio.play("levelup"),
  /** Talking sound under story text; each cat has its own pitch. */
  blip: (rate = 1) => audio.play("blip", { rate, vary: true }),
};
