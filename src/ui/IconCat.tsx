import { BROWS, EYE_WHITES, FACE, FUR, GLINTS, HEAD, ICON_TILT, INK, LIDS, LID_LINES, PUPILS, RAYS, RAY_DARK, RAY_LIGHT, RAY_PERIOD_MS, RAY_STEP } from "./iconArt";

/** The game's icon, alive: it looks around and blinks (styles in ui.css). */
export function IconCat() {
  return (
    <svg className="iconcat" viewBox="46 34 420 420" aria-hidden>
      <g transform={`rotate(${ICON_TILT} 256 244)`}>
        <path d={HEAD} transform="translate(16 20)" fill={INK} stroke={INK} strokeWidth="60" strokeLinejoin="round" />
        <path d={HEAD} fill="none" stroke="#fff" strokeWidth="60" strokeLinejoin="round" />
        <path d={HEAD} fill={FUR} stroke={INK} strokeWidth="20" strokeLinejoin="round" />
        {FACE.map(([d, fill]) => (
          <path key={d} d={d} fill={fill} />
        ))}
        <path d={EYE_WHITES} fill="#fff" />
        <g className="ic-pupils">
          <path d={PUPILS} fill={INK} />
          <path d={GLINTS} fill={RAY_DARK} />
        </g>
        <g className="ic-lids">
          <path d={LIDS} fill={FUR} />
          <path d={LID_LINES} fill={INK} />
        </g>
        <path d={BROWS} fill={INK} />
      </g>
    </svg>
  );
}

const point = (deg: number) => `${Math.cos((deg * Math.PI) / 180) * 100} ${Math.sin((deg * Math.PI) / 180) * 100}`;
const RAY_PATH = Array.from({ length: RAYS }, (_, i) => `M0 0L${point(i * RAY_STEP)}L${point((i + 0.5) * RAY_STEP)}Z`).join("");

/** The icon's turning sun rays as a full background, in step with the ones the wipe draws. */
export function Rays() {
  const style = { background: RAY_DARK, "--turn": `${RAY_STEP}deg`, "--period": `${RAY_PERIOD_MS}ms`, "--since": `${-(performance.now() % RAY_PERIOD_MS)}ms` } as React.CSSProperties;
  return (
    <div className="rays" style={style} aria-hidden>
      <svg viewBox="-100 -100 200 200">
        <path d={RAY_PATH} fill={RAY_LIGHT} />
      </svg>
    </div>
  );
}
