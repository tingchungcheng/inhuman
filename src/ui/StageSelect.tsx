import { LEVELS, STAGES, levelTag, type StageRef } from "../game/content/stages";
import { levelOpen, type Meta } from "../game/meta";
import { tr } from "../i18n/lang";
import { Btn } from "./Button";
import { comingSoon, stagePicture } from "./stageArt";

const Mark = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" fillRule="evenodd" aria-hidden>
    <path d={d} />
  </svg>
);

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
                    {open ? tag : <Mark d="M7 10V7a5 5 0 0 1 10 0v3h2v11H5V10Zm3 0h4V7a2 2 0 0 0-4 0Z" />}
                    {done && <em><Mark d="M4 12l3-3 4 4 7-8 3 3-10 11Z" /></em>}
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
