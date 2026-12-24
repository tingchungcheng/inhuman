import { LEVELS, STAGES, levelTag, orderOf, type StageRef } from "../game/content/stages";
import { tr } from "../i18n/lang";
import { stagePicture } from "./stageArt";
import { Ico } from "./Ico";

/** The whole run in one strip: five stages with three dots each. `at` is the level to play next. */
export function Journey({ at }: { at: StageRef }) {
  return (
    <div className="journey" role="img" aria-label={tr(`进度：${levelTag(at)}`, `Progress: ${levelTag(at)}`)}>
      {STAGES.map((s) => {
        const past = (level: StageRef["level"]) => orderOf({ stage: s.id, level }) < orderOf(at);
        const state = !s.build ? "soon" : s.id === at.stage ? "here" : past(1) ? "done" : "";
        return (
          <div key={s.id} className={`jstage ${state}`}>
            <span className="jpic">{stagePicture(s.id) ? <img src={stagePicture(s.id)} alt="" /> : "?"}</span>
            <span className="jdots">
              {s.build ? LEVELS.map((level) => <i key={level} className={past(level) ? "on" : state === "here" && level === at.level ? "now" : ""} />) : <Ico n="lock" />}
            </span>
          </div>
        );
      })}
    </div>
  );
}
