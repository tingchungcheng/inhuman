import { LEVELS, STAGES, levelTag, type StageRef } from "../game/content/stages";
import { levelOpen, type Meta } from "../game/meta";
import { tr } from "../i18n/lang";
import { Btn } from "./Button";
import { Ico } from "./Ico";
import { comingSoon, stagePicture } from "./stageArt";

/** Five stages with three levels each; closed stages say so. */
export function StageSelect({ meta, onPick }: { meta: Meta; onPick: (r: StageRef) => void }) {
  return (
    <div className="stages">
      {STAGES.map((s) => (
        <section key={s.id} className={`stage info ${s.build ? "" : "soon"}`}>
          <div className="stage-pic">
            {stagePicture(s.id) ? <img src={stagePicture(s.id)} alt="" /> : <span>?</span>}
            <i>{s.id}</i>
          </div>
          <h3>{tr(s.name.zh, s.name.en)}</h3>
          {s.build ? (
            <div className="stage-lv">
              {LEVELS.map((level) => {
                const ref = { stage: s.id, level };
                const tag = levelTag(ref);
                const open = levelOpen(meta, ref);
                const done = meta.cleared.includes(tag);
                const next = open && !done && !LEVELS.some((l) => l < level && !meta.cleared.includes(levelTag({ stage: s.id, level: l })));
                return (
                  <Btn key={tag} variant={next ? "main" : "plain"} disabled={!open} sound="none" onClick={() => onPick(ref)} aria-label={open ? tag : tr(`${tag} 未解锁`, `${tag} locked`)}>
                    {open ? tag : <Ico n="lock" />}
                    {done && <em><Ico n="right" /></em>}
                  </Btn>
                );
              })}
            </div>
          ) : (
            <div className="stage-soon">{comingSoon()}</div>
          )}
        </section>
      ))}
    </div>
  );
}
