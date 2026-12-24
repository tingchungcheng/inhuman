import { STAGE_BY_ID, levelTag, type StageRef } from "../game/content/stages";
import { nextLevel } from "../game/simulation/campaign";
import { tr } from "../i18n/lang";
import { Ico } from "./Ico";
import { Btn } from "./Button";
import { CAT_GIF } from "./mainCats";

/** Shown after beating level 1 or 2: go on with the same build, or stop and collect. */
export function LevelClear({ stage, onNext, onFinish }: { stage: StageRef; onNext: () => void; onFinish: () => void }) {
  const next = nextLevel(stage);
  const { name } = STAGE_BY_ID[stage.stage];
  return (
    <div className="overlay">
      <div className="modal sheet lvclear" role="dialog">
        <img src={CAT_GIF.happy} alt="" />
        <div className="kicker">{tr(name.zh, name.en)}</div>
        <h2>{tr(`${levelTag(stage)} 过关！`, `${levelTag(stage)} cleared!`)}</h2>
        <div className="lvclear-btns">
          {next && <Btn variant="main" size="lg" sound="start" onClick={onNext}><Ico n="play" /> {tr(`继续 ${levelTag(next)}`, `On to ${levelTag(next)}`)}</Btn>}
          <Btn onClick={onFinish}>{tr("结束并领奖", "Stop and collect")}</Btn>
        </div>
      </div>
    </div>
  );
}
