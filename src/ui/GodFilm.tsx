import { useEffect, useRef, useState } from "react";
import type { GameHost } from "../game/GameHost";
import { GOD_SKIP_FROM, godStep, type GodStep } from "../game/descent";
import { filmTime } from "../game/simulation/red";
import { tr } from "../i18n/lang";
import { useTouch } from "./touch";

/** The Cat God's film (game/descent.ts): black bars, its name falling straight down, its line. */
export function GodFilm({ host }: { host: GameHost }) {
  const touch = useTouch();
  const [step, setStep] = useState<GodStep>("ground");
  const [skip, setSkip] = useState(false);
  const raf = useRef(0);
  useEffect(() => {
    const tick = () => {
      raf.current = requestAnimationFrame(tick);
      const t = filmTime(host.world);
      if (t === null) return;
      setStep(godStep(t));
      setSkip(t > GOD_SKIP_FROM);
    };
    tick();
    return () => cancelAnimationFrame(raf.current);
  }, [host]);
  const name = tr("猫|神|降|临", "CAT|GOD|DESCENDS").split("|");
  return (
    <div className={`godfilm s-${step}`} onPointerDown={() => host.press("jump")}>
      <div className="gf-shade" />
      {step === "sky" && <div className="gf-lines" />}
      {(step === "land" || step === "line") && <div className="gf-flash" />}
      {(step === "sky" || step === "land" || step === "line") && (
        <div className={`gf-name ${tr("zh", "en")}`}>{name.map((c, i) => <b key={i} style={{ "--i": i } as React.CSSProperties}>{c}</b>)}</div>
      )}
      <div className="gf-bar top" />
      <div className="gf-bar bottom">{step === "line" && <p>{tr("强者，都是垂直落地的。", "The strong always land straight down.")}</p>}</div>
      {skip && step !== "out" && <small className="gf-skip">{touch ? tr("点一下跳过", "Tap to skip") : tr("空格跳过", "Space to skip")}</small>}
    </div>
  );
}
