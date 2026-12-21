import { useState } from "react";
import type { GameHost, Settings, UiState } from "../game/GameHost";
import { ITEM_BY_ID, MAX_ITEMS } from "../game/content/items";
import { MAX_WEAPONS, WEAPON_BY_ID } from "../game/content/weapons";
import { STAT_LABELS, type ItemDef, type StatKey } from "../game/content/types";
import { SettingsPanel } from "./Settings";

const fmtTime = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

function statLine(item: ItemDef): string {
  return (Object.entries(item.stats) as [StatKey, number][])
    .map(([k, v]) => `${STAT_LABELS[k]} ${v > 0 ? "+" : ""}${v}`)
    .join("  ");
}

export function Hud(props: { ui: UiState; host: GameHost; settings: Settings; onSettings: (s: Settings) => void; onQuit: () => void }) {
  const { ui, host } = props;
  const hpPct = Math.max(0, (ui.hp / ui.maxHp) * 100);
  const xpPct = Math.min(100, (ui.xp / ui.xpNext) * 100);
  const bossIn = ui.bossTime - ui.time;

  return (
    <div className="hud">
      <div className="xpbar">
        <div className="fill" style={{ width: `${xpPct}%` }} />
        <span>Lv {ui.level}</span>
      </div>

      <div className="topleft panel">
        <div className="hpbar">
          <div className="fill" style={{ width: `${hpPct}%` }} />
          <span>
            HP {Math.ceil(ui.hp)} / {Math.round(ui.maxHp)}
          </span>
        </div>
        <div className="row">
          <span className={`dash ${ui.dashReady >= 1 ? "ready" : ""}`}>
            冲刺 {ui.dashReady >= 1 ? "OK" : `${Math.round(ui.dashReady * 100)}%`}
          </span>
          <span>⏱ {fmtTime(ui.time)}</span>
          <span>击杀 {ui.kills}</span>
        </div>
        {!ui.boss && bossIn > 0 && <div className="bossin">大老板 {fmtTime(bossIn)} 后到</div>}
      </div>

      {ui.boss && (
        <div className="bossbar">
          <div className="name">{ui.boss.label}</div>
          <div className="bar">
            <div className="fill" style={{ width: `${(ui.boss.hp / ui.boss.maxHp) * 100}%` }} />
          </div>
        </div>
      )}

      {ui.mission && !ui.boss && (
        <div className="mission panel">
          <div className="title">📋 {ui.mission.title}</div>
          <div className="bar">
            <div className="fill" style={{ width: `${Math.min(100, (ui.mission.progress / ui.mission.goal) * 100)}%` }} />
          </div>
          <div className="small">
            {ui.mission.kind === "glowZone"
              ? `${ui.mission.progress.toFixed(1)} / ${ui.mission.goal} 秒`
              : `${Math.floor(ui.mission.progress)} / ${ui.mission.goal}`}
            {` · 剩余 ${Math.ceil(ui.mission.timeLeft)} 秒`}
          </div>
        </div>
      )}

      <div className="weapons panel">
        <div className="head">
          武器 {ui.weapons.length}/{MAX_WEAPONS}
        </div>
        {Array.from({ length: MAX_WEAPONS }, (_, i) => {
          const w = ui.weapons[i];
          const def = w ? WEAPON_BY_ID[w.id] : undefined;
          return (
            <div key={i} className={`slot ${w ? "" : "empty"}`} style={def ? { borderColor: def.color } : undefined}>
              {w ? (
                <>
                  <span className="nm">{w.name}</span>
                  <span className={`lv ${w.maxed ? "max" : ""}`}>{w.maxed ? "觉醒" : `Lv${w.level}`}</span>
                </>
              ) : (
                "— 空 —"
              )}
            </div>
          );
        })}
      </div>

      <div className="items panel">
        <div className="head">
          道具 {ui.items.length}/{MAX_ITEMS}
        </div>
        {Array.from({ length: MAX_ITEMS }, (_, i) => {
          const it = ui.items[i];
          return (
            <div key={i} className={`slot ${it ? "" : "empty"} ${it?.cursed ? "cursed" : ""}`} title={it ? `${it.desc}\n${statLine(it)}` : ""}>
              {it ? it.name : "—"}
            </div>
          );
        })}
        <div className="stats">
          {(["str", "agi", "dex", "int", "vit", "luk", "def"] as StatKey[]).map((k) => (
            <div key={k}>
              <span>{STAT_LABELS[k]}</span>
              <b>{Math.round(ui.stats[k] * 10) / 10}</b>
            </div>
          ))}
        </div>
      </div>

      <div className="toasts">
        {ui.toasts.map((t, i) => (
          <div key={`${t.text}-${i}`} className="toast" style={{ color: t.color, opacity: Math.min(1, t.t) }}>
            {t.text}
          </div>
        ))}
      </div>

      {ui.pending && !ui.paused && ui.phase === "choice" && <ChoiceModal ui={ui} host={host} />}

      {ui.paused && (
        <div className="overlay">
          <div className="modal">
            <h2>暂停</h2>
            <button className="big" onClick={() => host.setPaused(false)}>
              继续
            </button>
            <SettingsPanel settings={props.settings} onChange={props.onSettings} />
            <button onClick={() => host.restart()}>重新开始</button>
            <button onClick={props.onQuit}>回主菜单</button>
            <div className="small">种子 {ui.seed}</div>
          </div>
        </div>
      )}

      {(ui.phase === "gameover" || ui.phase === "victory") && (
        <div className="overlay">
          <div className="modal">
            <h2>{ui.phase === "victory" ? "🎉 你打倒了大老板！准时下班！" : "💀 你倒下了……"}</h2>
            <p>
              存活 {fmtTime(ui.time)}　等级 {ui.level}　击杀 {ui.kills}
            </p>
            <p className="small">武器：{ui.weapons.map((w) => `${w.name} Lv${w.level}`).join("、") || "无"}</p>
            <p className="small">道具：{ui.items.map((i) => i.name).join("、") || "无"}</p>
            <button className="big" onClick={() => host.restart()}>
              再来一局（新地图）
            </button>
            <button onClick={() => host.restart(ui.seed)}>同一张地图再来</button>
            <button onClick={props.onQuit}>回主菜单</button>
          </div>
        </div>
      )}
    </div>
  );
}

function ChoiceModal({ ui, host }: { ui: UiState; host: GameHost }) {
  const c = ui.pending;
  const [hover, setHover] = useState(-1);
  if (!c) return null;

  if (c.kind === "levelup") {
    return (
      <div className="overlay">
        <div className="modal wide">
          <h2>{c.title}</h2>
          <div className="cards">
            {c.options.map((o, i) => {
              const def = o.kind === "newWeapon" || o.kind === "upgradeWeapon" ? WEAPON_BY_ID[o.id] : undefined;
              return (
                <button key={i} className={`card ${o.kind}`} style={def ? { borderColor: def.color } : undefined} onClick={() => host.choose(i)}>
                  <div className="tagline">
                    {o.kind === "newWeapon" ? "新武器（选了不能换）" : o.kind === "upgradeWeapon" ? "武器升级" : o.kind === "stat" ? "属性" : "回复"}
                  </div>
                  <div className="ttl">{o.title}</div>
                  <div className="desc">{o.desc}</div>
                  <kbd>{i + 1}</kbd>
                </button>
              );
            })}
          </div>
          {c.options.some((o) => o.kind === "newWeapon") && ui.weapons.length > 0 && (
            <div className="small">武器槽 {ui.weapons.length}/{MAX_WEAPONS}，选满后只能升级已有武器</div>
          )}
        </div>
      </div>
    );
  }

  if (c.kind === "event") {
    return (
      <div className="overlay">
        <div className="modal event">
          <div className="tagline">地图事件</div>
          <h2>{c.title}</h2>
          <p className="question">{c.text}</p>
          <div className="options">
            {c.options.map((label, i) => (
              <button key={i} onClick={() => host.choose(i)}>
                <kbd>{i + 1}</kbd> {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (c.kind === "chest") {
    return (
      <div className="overlay">
        <div className="modal wide">
          <h2>🎁 {c.title}：选一个道具</h2>
          <div className="cards">
            {c.items.map((id, i) => {
              const it = ITEM_BY_ID[id];
              if (!it) return null;
              return (
                <button key={id} className="card item" onClick={() => host.choose(i)}>
                  <div className="ttl">{it.name}</div>
                  <div className="desc">{it.desc}</div>
                  <div className="statline">{statLine(it)}</div>
                  <kbd>{i + 1}</kbd>
                </button>
              );
            })}
          </div>
          <div className="small">道具 {ui.items.length}/{MAX_ITEMS}{ui.items.length >= MAX_ITEMS ? "，已满：选了要丢掉一个" : ""}</div>
          <button onClick={() => host.choose(-1)}>都不要</button>
        </div>
      </div>
    );
  }

  // swap
  const incoming = ITEM_BY_ID[c.newItem];
  return (
    <div className="overlay">
      <div className="modal wide">
        <h2>{c.title}</h2>
        {incoming && (
          <p>
            新道具：<b>{incoming.name}</b>　{incoming.desc}　<span className="statline">{statLine(incoming)}</span>
          </p>
        )}
        <div className="swap-grid">
          {ui.items.map((it, i) => (
            <button key={it.id} className={`swap ${hover === i ? "hover" : ""} ${it.cursed ? "cursed" : ""}`} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(-1)} onClick={() => host.choose(i)}>
              <div className="ttl">丢掉 {it.name}</div>
              <div className="statline">{statLine(it)}</div>
            </button>
          ))}
        </div>
        <button onClick={() => host.choose(-1)}>不要新道具</button>
      </div>
    </div>
  );
}
