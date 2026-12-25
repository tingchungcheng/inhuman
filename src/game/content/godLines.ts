import type { Bilingual } from "./types";

/** What it says in big red letters while the Cat God falls: one of these at random. "|" is where a line may break. */
export const GOD_LINES: Bilingual[] = [
  { zh: "那是鸟？|是飞机？|是超级猫咪！", en: "Is it a bird?|Is it a plane?|It's Super Kitty!" },
  { zh: "孩子们别怕，|你们的超级猫咪来了！", en: "Fear not, kids,|your Super Kitty is here!" },
  { zh: "每个00后小朋友的|英雄！", en: "The hero of every|2000s kid!" },
  { zh: "铜锣烧在哪？", en: "Where are|the dorayaki?" },
  { zh: "力挽狂澜！", en: "Here to turn|the tide!" },
];

let last = -1;
/** Never the same one twice in a row. */
export function nextGodLine(random: () => number = Math.random): Bilingual {
  const step = 1 + Math.floor(random() * (GOD_LINES.length - 1));
  last = last < 0 ? Math.floor(random() * GOD_LINES.length) : (last + step) % GOD_LINES.length;
  return GOD_LINES[last]!;
}
