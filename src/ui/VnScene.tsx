import { useEffect, useMemo, useRef, useState } from "react";
import type { Effect, EventDef, SceneLine } from "../game/content/types";
import { tr } from "../i18n/lang";
import { eventName, eventQuestion, optionLabel } from "../i18n/content";
import { CAT_BY_ID } from "./mainCats";
import type { CatId } from "../game/meta";
import { OptionList } from "./Button";
import { Ico } from "./Ico";
import { sfx } from "./sfx";
import { useTouch } from "./touch";
import { Newspaper } from "./Newspaper";

/**
 * Story-scene version of a map event: portrait bottom left, slanted dialogue
 * box, choices on the right. Text advances on click / Space / Enter; 1-4 pick.
 */
const BLIP_PITCH: Record<string, number> = { you: 0.9, happy: 1.35, banana: 1.5, handshake: 1.1, sigma: 0.65 };

export function VnScene(props: { def: EventDef; playerName: string; onChoose: (i: number) => void }) {
  const { def } = props;
  const touch = useTouch();
  const scene = def.scene!;
  const cat = CAT_BY_ID[scene.cat as CatId];
  const lines: SceneLine[] = useMemo(() => [...scene.lines, { speaker: def.quizItem ? scene.cat : "narrator", text: eventQuestion(def) }], [def, scene.lines]);
  const [idx, setIdx] = useState(0);
  const [shown, setShown] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  const reply = useMemo(() => {
    if (picked === null) return null;
    const effects = def.options[picked]?.effects ?? [];
    const r = effects.find((e): e is Extract<Effect, { t: "reply" }> => e.t === "reply");
    const aff = effects.filter((e): e is Extract<Effect, { t: "affection" }> => e.t === "affection");
    return { line: r ? { speaker: r.speaker, text: r.text, textEn: r.textEn } : null, aff };
  }, [picked, def.options]);

  // the parent re-renders ten times a second with a new callback; timers must not restart for that
  const onChoose = useRef(props.onChoose);
  onChoose.current = props.onChoose;

  const line: SceneLine | null = picked !== null ? (reply?.line ?? null) : (lines[idx] ?? null);
  const text = line ? tr(line.text, line.textEn ?? line.text) : "";
  const typing = shown < text.length;
  const atChoices = picked === null && idx >= lines.length - 1 && !typing;

  // typewriter
  useEffect(() => {
    setShown(0);
  }, [idx, picked]);
  useEffect(() => {
    if (!typing) return;
    if (line && line.speaker !== "narrator") sfx.blip(BLIP_PITCH[line.speaker] ?? 1);
    const t = window.setTimeout(() => setShown((n) => Math.min(text.length, n + 2)), 28);
    return () => window.clearTimeout(t);
  }, [shown, typing, text.length]);

  // a choice without a reply line closes right away (after the stamp shows)
  useEffect(() => {
    if (picked !== null && !reply?.line) {
      const t = window.setTimeout(() => onChoose.current(picked), reply?.aff.length ? 900 : 150);
      return () => window.clearTimeout(t);
    }
  }, [picked, reply]);

  const advance = () => {
    if (typing) {
      setShown(text.length);
      return;
    }
    if (picked !== null) {
      sfx.click();
      props.onChoose(picked);
      return;
    }
    if (idx < lines.length - 1) {
      sfx.click();
      setIdx(idx + 1);
    }
  };
  const choose = (i: number) => {
    if (picked !== null || !def.options[i]) return;
    const right = def.options[i].right;
    if (right === undefined) sfx.start();
    else if (right) sfx.right();
    else sfx.wrong();
    setPicked(i);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        advance();
      } else if (atChoices && /^[1-4]$/.test(e.key)) {
        choose(Number(e.key) - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const verdict = picked !== null ? def.options[picked]?.right : undefined;
  const speaker = line?.speaker ?? "narrator";
  const catSpeaking = speaker === scene.cat;
  const who = speaker === "you" ? props.playerName : speaker === "narrator" ? "" : (CAT_BY_ID[speaker as CatId]?.name ?? speaker);

  return (
    <div className="vn" style={{ "--cat": cat?.color ?? "#ff4fa3" } as React.CSSProperties} onClick={atChoices ? undefined : advance}>
      <div className="vn-bg" aria-hidden>
        <i className="s1" />
        <i className="s2" />
        <i className="s3" />
      </div>
      {/* the newspaper takes the title's place after a quiz answer */}
      {!(picked !== null && def.quizItem) && (
        <div className="vn-title">
          <span className="kicker">{def.quizItem ? tr("梗知识问答", "MEME QUIZ") : tr("剧情", "STORY")}</span>
          <b>{eventName(def)}</b>
        </div>
      )}
      {cat && <img className={`vn-portrait ${catSpeaking ? "talk" : ""} ${picked !== null ? "react" : ""}`} src={cat.portrait} alt={cat.name} />}

      <div className="vn-dlg" key={`${idx}-${picked ?? "q"}`}>
        {who && <div className={`vn-name ${speaker === "you" ? "you" : ""}`}>{who}</div>}
        <div className={`vn-box sheet ${speaker === "narrator" ? "narr" : ""}`}>
          <p>
            {text.slice(0, shown)}
            <span className="ghost">{text.slice(shown)}</span>
          </p>
          {!typing && !atChoices && <span className="vn-next">▼</span>}
        </div>
      </div>

      {atChoices && (
        <div className="vn-choices">
          <OptionList options={def.options.map((o) => optionLabel(o))} sound="none" onChoose={choose} />
        </div>
      )}

      {picked !== null && def.quizItem && <Newspaper item={def.quizItem} />}

      {reply && (reply.aff.length > 0 || verdict !== undefined) && (
        <div className={`vn-stamps ${def.quizItem ? "onpaper" : ""}`}>
          {verdict !== undefined && <div className={`vn-stamp ${verdict ? "right" : "down"}`}><Ico n={verdict ? "right" : "wrong"} s={30} /> {verdict ? tr("答对了！", "Correct!") : tr("答错啦！", "Wrong!")}</div>}
          {reply.aff.map((a, i) => (
            <div key={i} className={`vn-stamp ${a.v < 0 ? "down" : ""}`} style={{ animationDelay: `${(i + (verdict === undefined ? 0 : 1)) * 0.15}s` }}>
              <Ico n={a.v > 0 ? "paw" : "angry"} s={30} /> {CAT_BY_ID[a.cat as CatId]?.name ?? a.cat} {a.v > 0 ? tr("亲密度 UP!", "Bond UP!") : tr("亲密度 DOWN", "Bond DOWN")}
            </div>
          ))}
        </div>
      )}
      <div className="vn-hint">{touch ? (atChoices ? tr("选一个", "Choose one") : tr("点屏幕继续", "Tap to continue")) : atChoices ? tr("选一个（1-4）", "Choose (1-4)") : tr("点击 / 空格 继续", "Click / Space to continue")}</div>
    </div>
  );
}
