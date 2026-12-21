import type { Settings } from "../game/GameHost";

export function SettingsPanel(props: { settings: Settings; onChange: (s: Settings) => void }) {
  const s = props.settings;
  return (
    <div className="settings">
      <label>
        画面模式
        <div className="seg">
          <button className={s.renderMode === "pixel" ? "on" : ""} onClick={() => props.onChange({ ...s, renderMode: "pixel" })}>
            像素 2.5D
          </button>
          <button className={s.renderMode === "3d" ? "on" : ""} onClick={() => props.onChange({ ...s, renderMode: "3d" })}>
            完整 3D
          </button>
        </div>
      </label>
      {s.renderMode === "pixel" && (
        <label>
          像素颗粒 ×{s.pixelScale}
          <input
            type="range"
            min={2}
            max={5}
            step={1}
            value={s.pixelScale}
            onChange={(e) => props.onChange({ ...s, pixelScale: Number(e.target.value) })}
          />
        </label>
      )}
      <label className="check">
        <input type="checkbox" checked={s.screenShake} onChange={(e) => props.onChange({ ...s, screenShake: e.target.checked })} />
        画面震动
      </label>
    </div>
  );
}
