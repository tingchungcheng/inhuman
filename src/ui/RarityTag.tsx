import { RARITY_COLOR, RARITY_NAME, type Rarity } from "../game/content/rarity";
import { tr } from "../i18n/lang";

export const rarityName = (r: Rarity) => tr(RARITY_NAME[r][0], RARITY_NAME[r][1]);

/** Small label with the name and colour of a rarity tier. */
export const RarityTag = ({ r }: { r: Rarity }) => (
  <i className="rartag" style={{ background: RARITY_COLOR[r] }}>{rarityName(r)}</i>
);
