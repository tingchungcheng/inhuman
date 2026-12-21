import { useState } from "react";
import { saveSettings, type Settings } from "../game/GameHost";
import { EVENTS, EVENT_ERRORS } from "../game/content/events";
import { WEAPONS } from "../game/content/weapons";
import { ITEMS } from "../game/content/items";
import { SettingsPanel } from "./Settings";
import type { MapMode } from "../game/simulation/mapgen";

export function MainMenu(props: { settings: Settings; onSettings: (s: Settings) => void; onStart: (mode: MapMode) => void }) {
  const [showSettings, setShowSettings] = useState(false);
  const change = (s: Settings) => {
    saveSettings(s);
    props.onSettings(s);
  };
  return (
    <div className="menu">
      <div className="skyline" aria-hidden>
        <div className="twin t1" />
        <div className="twin t2" />
        <div className="kltower" />
      </div>
      <div className="menu-card">
        <h1>
          KL Meme Mayhem
          <small>吉隆坡梗 · 弹幕生存</small>
        </h1>
        <p className="tag">撑过 8 分钟，打倒「大老板」。武器会自动攻击，你只要走位。</p>
        <button className="big" onClick={() => props.onStart("proto")}>
          视觉原型测试区
        </button>
        <button onClick={() => props.onStart("city")}>完整城市（8 分钟模式，建筑还没按新风格重做）</button>
        <button onClick={() => setShowSettings((v) => !v)}>{showSettings ? "收起设置" : "设置"}</button>
        {showSettings && <SettingsPanel settings={props.settings} onChange={change} />}
        <div className="controls">
          <div><kbd>WASD</kbd> / 方向键 移动</div>
          <div><kbd>Space</kbd> / <kbd>Shift</kbd> 冲刺（短暂无敌）</div>
          <div><kbd>1</kbd>–<kbd>4</kbd> 快速选择　<kbd>Esc</kbd> 暂停　<kbd>F3</kbd> 调试信息</div>
        </div>
        <div className="meta">
          {WEAPONS.length} 种武器 · {ITEMS.length} 种道具 · {EVENTS.length} 个地图事件（来自 content/events.txt）
          {EVENT_ERRORS.length > 0 && <div className="warn">events.txt 有 {EVENT_ERRORS.length} 个错误，请看浏览器控制台</div>}
        </div>
      </div>
    </div>
  );
}
