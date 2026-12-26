import { useEffect, useRef, useState } from "react";
import type { GameHost } from "../game/GameHost";
import { GOD_SKIP_FROM, godStep, type GodStep } from "../game/descent";
import { nextGodLine } from "../game/content/godLines";
import { filmTime } from "../game/simulation/red";
import { tr } from "../i18n/lang";
import { useTouch } from "./touch";

/** The Cat God's film (game/descent.ts): black bars, the light of its fall with the line, then its name. */
export function GodFilm({ host }: { host: GameHost }) {
  const touch = useTouch();
  const [step, setStep] = useState<GodStep>("ground");
  const [skip, setSkip] = useState(false);
  const [line] = useState(() => nextGodLine());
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
  const name = tr("超级|猫咪|降临", "SUPER|KITTY|LANDING").split("|");
  return (
    <div className={`godfilm s-${step}`} onPointerDown={() => host.press("jump")}>
      <div className="gf-shade" />
      {step === "sky" && (
        // the light around it as it falls: shafts, red haze, white-hot core, flare
        <div className="gf-light">
          <i className="haze" />
          {[-34, -20, -7, 6, 17, 31].map((a, n) => <i key={a} className="shaft" style={{ "--a": `${a}deg`, "--n": n } as React.CSSProperties} />)}
          <i className="tail" />
          <i className="core" />
          <i className="flare" />
          <i className="flare cross" />
        </div>
      )}
      {step === "land" && <div className="gf-flash" />}
      {step === "land" && <div className={`gf-name ${tr("zh", "en")}`}>{name.map((c, i) => <b key={i} style={{ "--i": i } as React.CSSProperties}>{c}</b>)}</div>}
      <div className="gf-bar top" />
      <div className="gf-bar bottom" />
      {step === "sky" && <p className={`gf-line ${tr("zh", "en")}`}>{tr(line.zh, line.en).split("|").map((part) => <span key={part}>{part} </span>)}</p>}
      {skip && step !== "out" && <small className="gf-skip">{touch ? tr("点一下跳过", "Tap to skip") : tr("空格跳过", "Space to skip")}</small>}
    </div>
  );
}
