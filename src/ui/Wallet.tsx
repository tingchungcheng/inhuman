import { MAX_LEVEL, xpToNextLevel, type Meta } from "../game/meta";
import { Ico } from "./Ico";
import { tr } from "../i18n/lang";

/** Player level, XP and coins. Information only, so it has no button face. */
export function Wallet({ meta }: { meta: Meta }) {
  const need = xpToNextLevel(meta.level);
  return (
    <span className="wallet-chip" title={tr(`玩家等级 ${meta.level} · 经验 ${meta.xp}/${need}`, `Player level ${meta.level} · XP ${meta.xp}/${need}`)}>
      <span>Lv <b>{meta.level}</b></span>
      <span className="mini-xp"><i style={{ width: `${meta.level >= MAX_LEVEL ? 100 : (meta.xp / need) * 100}%` }} /></span>
      <span><Ico n="coin" /> <b>{meta.coins}</b></span>
    </span>
  );
}
