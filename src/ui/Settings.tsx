import type { Settings } from "../game/GameHost";
import { tr } from "../i18n/lang";
import { Btn, Seg } from "./Button";
import { Ico } from "./Ico";
import { useEffect, useState } from "react";
import { sfx } from "./sfx";
import { useTouch } from "./touch";
import { FPS_LIMITS } from "../game/render/quality";

function Toggle(props: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Btn
      className="toggle"
      on={props.on}
      role="switch"
      aria-checked={props.on}
      aria-label={props.label}
      onClick={() => props.onChange(!props.on)}
    >
      <span className="knob" />
    </Btn>
  );
}

/** Hides the browser bars. Not offered where the browser has no fullscreen (iPhone: add the game to the home screen instead). */
function Fullscreen() {
  const [on, setOn] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const sync = () => setOn(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const change = (v: boolean) => void (v ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => {});
  return (
    <div className="srow info">
      <span className="sl"><Ico n="expand" /> {tr("全屏", "Full screen")}</span>
      <Toggle on={on} label={tr("全屏", "Full screen")} onChange={change} />
    </div>
  );
}

export function SettingsPanel(props: { settings: Settings; onChange: (s: Settings) => void }) {
  const s = props.settings;
  const touch = useTouch();
  const set = (patch: Partial<Settings>) => props.onChange({ ...s, ...patch });
  return (
    <div className="settings2">
      <div className="srow info">
        <span className="sl"><Ico n="globe" /> {tr("语言", "Language")}</span>
        <Seg value={s.lang} options={[{ v: "zh", label: "中文" }, { v: "en", label: "English" }]} onChange={(lang) => set({ lang })} />
      </div>
      <div className="srow info">
        <span className="sl"><Ico n="screen" /> {tr("画面模式", "Render mode")}</span>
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
        <div className="srow info">
          <span className="sl"><Ico n="grid" /> {tr("像素颗粒", "Pixel size")}</span>
          <div className="slider">
            <input type="range" min={2} max={5} step={1} value={s.pixelScale} onChange={(e) => set({ pixelScale: Number(e.target.value) })} />
            <b>×{s.pixelScale}</b>
          </div>
        </div>
      )}
      <div className="srow info">
        <span className="sl"><Ico n="star" /> {tr("画质", "Quality")}</span>
        <Seg
          value={s.quality}
          label={tr("画质", "Quality")}
          options={[
            { v: "low", label: tr("低", "Low") },
            { v: "medium", label: tr("中", "Medium") },
            { v: "high", label: tr("高", "High") },
          ]}
          onChange={(quality) => set({ quality })}
        />
      </div>
      <div className="srow info">
        <span className="sl"><Ico n="clock" /> {tr("帧数上限", "Frame rate limit")}</span>
        <Seg
          value={s.fpsLimit}
          label={tr("帧数上限", "Frame rate limit")}
          options={FPS_LIMITS.map((v) => ({ v, label: v ? String(v) : tr("跟随屏幕", "Screen") }))}
          onChange={(fpsLimit) => set({ fpsLimit })}
        />
      </div>
      <div className="srow info">
        <span className="sl"><Ico n="bolt" /> {tr("显示帧数", "Show frame rate")}</span>
        <Toggle on={s.showFps} label={tr("显示帧数", "Show frame rate")} onChange={(showFps) => set({ showFps })} />
      </div>
      <div className="srow info">
        <span className="sl"><Ico n="mute" /> {tr("静音", "Mute")}</span>
        <Toggle on={s.muted} label={tr("静音", "Mute")} onChange={(muted) => set({ muted })} />
      </div>
      <div className="srow info">
        <span className="sl"><Ico n="note" /> {tr("音乐音量", "Music volume")}</span>
        <div className="slider">
          <input type="range" min={0} max={100} step={5} value={Math.round(s.musicVolume * 100)} onChange={(e) => set({ musicVolume: Number(e.target.value) / 100, muted: false })} />
          <b>{Math.round(s.musicVolume * 100)}</b>
        </div>
      </div>
      <div className="srow info">
        <span className="sl"><Ico n="sound" /> {tr("音效音量", "Sound volume")}</span>
        <div className="slider">
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(s.volume * 100)}
            onChange={(e) => set({ volume: Number(e.target.value) / 100, muted: false })}
            onMouseUp={sfx.click}
          />
          <b>{Math.round(s.volume * 100)}</b>
        </div>
      </div>
      <div className="srow info">
        <span className="sl"><Ico n="shake" /> {tr("画面震动", "Screen shake")}</span>
        <Toggle on={s.screenShake} label={tr("画面震动", "Screen shake")} onChange={(screenShake) => set({ screenShake })} />
      </div>
      {touch && document.fullscreenEnabled && <Fullscreen />}
    </div>
  );
}
