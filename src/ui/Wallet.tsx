import { MAX_LEVEL, xpToNextLevel, type Meta } from "../game/meta";
import { Btn } from "./Button";
import { Ico } from "./Ico";
import { sfx } from "./sfx";
import { tr } from "../i18n/lang";

/** `npm run dev`, or a build made with VITE_TEST=1. The live site never has it. */
const TEST_BUILD = import.meta.env.DEV || import.meta.env.VITE_TEST === "1";
const TEST_COINS = 5000;

/** Player level, XP and coins. Information only, so it has no button face. With `onMeta`, a test build adds a button for coins and more presents today. */
export function Wallet({ meta, onMeta }: { meta: Meta; onMeta?: (m: Meta) => void }) {
  const need = xpToNextLevel(meta.level);
  const chip = (
    <span className="wallet-chip" title={tr(`玩家等级 ${meta.level} · 经验 ${meta.xp}/${need}`, `Player level ${meta.level} · XP ${meta.xp}/${need}`)}>
      <span>Lv <b>{meta.level}</b></span>
      <span className="mini-xp"><i style={{ width: `${meta.level >= MAX_LEVEL ? 100 : (meta.xp / need) * 100}%` }} /></span>
      <span><Ico n="coin" /> <b>{meta.coins}</b></span>
    </span>
  );
  if (!TEST_BUILD || !onMeta) return chip;
  return (
    <span className="wallet-test">
      {chip}
      <Btn sound="none" onClick={() => (sfx.coins(), onMeta({ ...meta, coins: meta.coins + TEST_COINS, gifts: { ...meta.gifts, to: [] } }))} title={tr("测试用：加金币，今天可以再送礼", "Test: more coins, and presents again today")}>+{TEST_COINS}</Btn>
    </span>
  );
}
