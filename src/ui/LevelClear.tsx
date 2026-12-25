import { BAG_PER_STAGE, STAGE_BY_ID, WEAPON_LEVELS_PER_STAGE, levelTag, nextLevel, type StageRef } from "../game/content/stages";
import { tr } from "../i18n/lang";
import { Ico } from "./Ico";
import { Btn } from "./Button";
import { Journey } from "./Journey";
import { CAT_GIF } from "./mainCats";

/** Behind the portal: the run is saved, go on with the same build or take a break. */
export function LevelClear({ stage, onNext, onMenu }: { stage: StageRef; onNext: () => void; onMenu: () => void }) {
  const next = nextLevel(stage);
  if (!next) return null;
  const { name } = STAGE_BY_ID[next.stage];
  return (
    <div className="overlay">
      <div className="modal sheet lvclear" role="dialog">
        <img src={CAT_GIF.happy} alt="" />
        <h2>{tr(`${levelTag(stage)} 过关！`, `${levelTag(stage)} cleared!`)}</h2>
        <Journey at={next} />
        {next.stage !== stage.stage && (
          <div className="lvclear-gain">
            <span className="chip"><Ico n="gift" /> {tr(`道具格 +${BAG_PER_STAGE}`, `Item slots +${BAG_PER_STAGE}`)}</span>
            <span className="chip"><Ico n="stat_level" /> {tr(`武器上限 +${WEAPON_LEVELS_PER_STAGE} 级`, `Weapon max level +${WEAPON_LEVELS_PER_STAGE}`)}</span>
          </div>
        )}
        <div className="lvclear-btns">
          <Btn variant="main" size="lg" sound="start" onClick={onNext}><Ico n="play" /> {levelTag(next)} {tr(name.zh, name.en)}</Btn>
          <Btn sound="back" onClick={onMenu}><Ico n="home" /> {tr("已存档，回主菜单", "Main menu (run saved)")}</Btn>
        </div>
      </div>
    </div>
  );
}
