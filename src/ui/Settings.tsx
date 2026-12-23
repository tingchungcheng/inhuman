import type { Settings } from "../game/GameHost";
import { tr } from "../i18n/lang";
import { setVolume, sfx } from "./sfx";

function Seg<T extends string | number>(props: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg2" role="radiogroup">
      {props.options.map((o) => (
        <button
          key={String(o.v)}
          role="radio"
          aria-checked={props.value === o.v}
          className={props.value === o.v ? "on" : ""}
          onMouseEnter={sfx.hover}
          onClick={() => {
            sfx.click();
            props.onChange(o.v);
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Toggle(props: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      className={`toggle ${props.on ? "on" : ""}`}
      role="switch"
      aria-checked={props.on}
      aria-label={props.label}
      onClick={() => {
        sfx.click();
        props.onChange(!props.on);
      }}
    >
      <span className="knob" />
    </button>
  );
}

export function SettingsPanel(props: { settings: Settings; onChange: (s: Settings) => void }) {
  const s = props.settings;
  const set = (patch: Partial<Settings>) => props.onChange({ ...s, ...patch });
  return (
    <div className="settings2">
      <div className="srow">
        <span className="sl">🌐 {tr("语言", "Language")}</span>
        <Seg value={s.lang} options={[{ v: "zh", label: "中文" }, { v: "en", label: "English" }]} onChange={(lang) => set({ lang })} />
      </div>
      <div className="srow">
        <span className="sl">🖥 {tr("画面模式", "Render mode")}</span>
        <Seg
          value={s.renderMode}
          options={[
            { v: "pixel", label: tr("像素 2.5D", "Pixel 2.5D") },
            { v: "3d", label: tr("完整 3D", "Full 3D") },
          ]}
          onChange={(renderMode) => set({ renderMode })}
        />
      </div>
      {s.renderMode === "pixel" && (
        <div className="srow">
          <span className="sl">▦ {tr("像素颗粒", "Pixel size")}</span>
          <div className="slider">
            <input type="range" min={2} max={5} step={1} value={s.pixelScale} onChange={(e) => set({ pixelScale: Number(e.target.value) })} />
            <b>×{s.pixelScale}</b>
          </div>
        </div>
      )}
      <div className="srow">
        <span className="sl">🔊 {tr("音效音量", "Sound volume")}</span>
        <div className="slider">
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(s.volume * 100)}
            onChange={(e) => {
              const volume = Number(e.target.value) / 100;
              setVolume(volume);
              set({ volume });
            }}
            onMouseUp={sfx.click}
          />
          <b>{Math.round(s.volume * 100)}</b>
        </div>
      </div>
      <div className="srow">
        <span className="sl">📳 {tr("画面震动", "Screen shake")}</span>
        <Toggle on={s.screenShake} label={tr("画面震动", "Screen shake")} onChange={(screenShake) => set({ screenShake })} />
      </div>
    </div>
  );
}
