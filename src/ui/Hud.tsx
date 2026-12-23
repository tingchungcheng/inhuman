import { useState } from "react";
import { getTheme } from "../game/content/theme";
import { weaponGif } from "../game/render/weaponSprites";
import { CAT_GIF } from "./mainCats";
import type { GameHost, Settings, UiState } from "../game/GameHost";
import { ITEM_BY_ID, MAX_ITEMS } from "../game/content/items";
import { MAX_WEAPONS, WEAPON_BY_ID } from "../game/content/weapons";
import type { ItemDef, StatKey } from "../game/content/types";
import { tr } from "../i18n/lang";
import { eventName, eventQuestion, itemDesc, itemName, optionLabel, statLabel, weaponAwaken, weaponColor, weaponDesc, weaponGlyph, weaponName } from "../i18n/content";
import { describeLevelUp, statDesc, STAT_PICKS } from "../game/simulation/progression";
import { MAX_WEAPON_LEVEL } from "../game/content/weapons";
import type { UpgradeOption } from "../game/simulation/types";
import { SettingsPanel } from "./Settings";

const fmtTime = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

function statLine(item: ItemDef): string {
  return (Object.entries(item.stats) as [StatKey, number][])
    .map(([k, v]) => `${statLabel(k)} ${v > 0 ? "+" : ""}${v}`)
    .join("  ");
}

export function Hud(props: { ui: UiState; host: GameHost; settings: Settings; onSettings: (s: Settings) => void; onQuit: () => void }) {
  const { ui, host } = props;
  const hpPct = Math.max(0, (ui.hp / ui.maxHp) * 100);
  const xpPct = Math.min(100, (ui.xp / ui.xpNext) * 100);
  const bossIn = ui.bossTime - ui.time;

  return (
    <div className="hud">
      <div className="hud-mini">
        <div className="hm-row">
          <span className="ic heart" aria-label="HP">♥</span>
          <div className="hm-hp">
            <div className="fill" style={{ width: `${hpPct}%` }} />
            <span>{Math.ceil(ui.hp)}</span>
          </div>
        </div>
        <div className="hm-row">
          <span className="ic lv">Lv{ui.level}</span>
          <div className="hm-xp">
            <div className="fill" style={{ width: `${xpPct}%` }} />
          </div>
        </div>
        <div className="hm-row small-row">
          <span className="ic skull" aria-label={tr("击杀", "Kills")}>☠</span>
          <b>{ui.kills}</b>
          {ui.mapMode === "city" && !ui.boss && bossIn > 0 && <span className="bossin">⏱ {fmtTime(bossIn)}</span>}
        </div>
      </div>

      <div className="hud-icons">
        <button className="iconbtn" title={tr("暂停 / 属性 (Esc)", "Pause / stats (Esc)")} onClick={() => host.togglePause()}>
          ❚❚
        </button>
      </div>

      <div className="hud-weapons">
        {Array.from({ length: MAX_WEAPONS }, (_, i) => {
          const w = ui.weapons[i];
          const def = w ? WEAPON_BY_ID[w.id] : undefined;
          return (
            <div key={i} className={`wslot ${w ? "" : "empty"} ${w?.maxed ? "max" : ""}`} style={def ? { borderColor: weaponColor(def), color: weaponColor(def) } : undefined} title={w ? `${w.name} Lv${w.level}` : tr("空", "Empty")}>
              {def && getTheme() === "cat" && weaponGif(def.id) ? <img className="wgif" src={weaponGif(def.id)} alt="" /> : def ? weaponGlyph(def).slice(0, 1) : ""}
              {w && <i>{w.maxed ? "★" : w.level}</i>}
            </div>
          );
        })}
        <div className={`wslot dash ${ui.dashReady >= 1 ? "ready" : ""}`} title={tr("冲刺 (Space)", "Dash (Space)")}>
          <span className="dashfill" style={{ height: `${Math.min(1, ui.dashReady) * 100}%` }} />»
        </div>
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
              ? `${ui.mission.progress.toFixed(1)} / ${ui.mission.goal} ${tr("秒", "s")}`
              : `${Math.floor(ui.mission.progress)} / ${ui.mission.goal}`}
            {tr(` · 剩余 ${Math.ceil(ui.mission.timeLeft)} 秒`, ` · ${Math.ceil(ui.mission.timeLeft)}s left`)}
          </div>
        </div>
      )}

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
            <h2>{tr("暂停", "Paused")}</h2>
            <button className="big" onClick={() => host.setPaused(false)}>
              {tr("继续", "Resume")}
            </button>
            <div className="pause-grid">
              <div>
                <div className="head">{tr("武器", "Weapons")} {ui.weapons.length}/{MAX_WEAPONS}</div>
                {ui.weapons.length === 0 && <div className="small">{tr("还没有武器", "No weapons yet")}</div>}
                {ui.weapons.map((w) => (
                  <div key={w.id} className="slot" style={{ borderLeftColor: WEAPON_BY_ID[w.id] && weaponColor(WEAPON_BY_ID[w.id]!) }}>
                    <span className="nm">{w.name}</span>
                    <span className={`lv ${w.maxed ? "max" : ""}`}>{w.maxed ? tr("觉醒", "MAX") : `Lv${w.level}`}</span>
                  </div>
                ))}
                <div className="head" style={{ marginTop: 8 }}>{tr("属性", "Stats")}</div>
                <div className="stats">
                  {(["str", "agi", "dex", "int", "vit", "luk", "def"] as StatKey[]).map((k) => (
                    <div key={k}>
                      <span>{statLabel(k)}</span>
                      <b>{Math.round(ui.stats[k] * 10) / 10}</b>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="head">{tr("道具", "Items")} {ui.items.length}/{MAX_ITEMS}</div>
                {ui.items.length === 0 && <div className="small">{tr("还没有道具", "No items yet")}</div>}
                {ui.items.map((it) => (
                  <div key={it.id} className={`slot ${it.cursed ? "cursed" : ""}`} title={`${itemDesc(it)}\n${statLine(it)}`}>
                    {itemName(it)}
                  </div>
                ))}
              </div>
            </div>
            <SettingsPanel settings={props.settings} onChange={props.onSettings} />
            <button onClick={() => host.restart()}>{tr("重新开始", "Restart")}</button>
            <button onClick={props.onQuit}>{tr("回主菜单", "Main menu")}</button>
            <div className="small">{tr("种子", "Seed")} {ui.seed}</div>
          </div>
        </div>
      )}

      {(ui.phase === "gameover" || ui.phase === "victory") && (
        <div className="overlay">
          <div className="modal">
            {getTheme() === "cat" && <img className="endgif" src={ui.phase === "victory" ? CAT_GIF.sigma : CAT_GIF.bananaCry} alt="" />}
            <h2>{ui.phase === "victory" ? (getTheme() === "cat" ? tr("🎉 你打倒了院长！今天不用打针！", "🎉 You beat the Chief Vet! No shots today!") : tr("🎉 你打倒了大老板！准时下班！", "🎉 You beat the Big Boss! Home on time!")) : tr("💀 你倒下了……", "💀 You fell…")}</h2>
            <p>
              {tr("存活", "Survived")} {fmtTime(ui.time)}　{tr("等级", "Level")} {ui.level}　{tr("击杀", "Kills")} {ui.kills}
            </p>
            <p className="small">{tr("武器：", "Weapons: ")}{ui.weapons.map((w) => `${w.name} Lv${w.level}`).join(tr("、", ", ")) || tr("无", "none")}</p>
            <p className="small">{tr("道具：", "Items: ")}{ui.items.map((i) => itemName(i)).join(tr("、", ", ")) || tr("无", "none")}</p>
            <button className="big" onClick={() => host.restart()}>
              {tr("再来一局", "Play again")}
            </button>
            <button onClick={() => host.restart(ui.seed)}>{tr("同样的种子再来", "Same seed again")}</button>
            <button onClick={props.onQuit}>{tr("回主菜单", "Main menu")}</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Option text is built here from ids so it follows the current language. */
function optionText(o: UpgradeOption): { title: string; desc: string; tag: string } {
  const def = WEAPON_BY_ID[o.id];
  switch (o.kind) {
    case "newWeapon":
      return { title: def ? weaponName(def) : o.title, desc: def ? weaponDesc(def) : o.desc, tag: tr("新武器（选了不能换）", "New weapon (locked once picked)") };
    case "upgradeWeapon": {
      const lv = o.level ?? 1;
      return {
        title: def ? `${weaponName(def)} Lv${lv}` : o.title,
        desc: def ? (lv >= MAX_WEAPON_LEVEL ? weaponAwaken(def) : describeLevelUp(def.id)) : o.desc,
        tag: tr("武器升级", "Weapon upgrade"),
      };
    }
    case "stat": {
      const k = o.id as StatKey;
      const v = STAT_PICKS.find((s) => s.stat === k)?.v ?? 1;
      return { title: `${statLabel(k)} +${v}`, desc: statDesc(k), tag: tr("属性", "Stat") };
    }
    default:
      return { title: tr("吃一碗鸡饭", "Eat a plate of chicken rice"), desc: tr("回复 50% 生命", "Restore 50% HP"), tag: tr("回复", "Heal") };
  }
}

function ChoiceModal({ ui, host }: { ui: UiState; host: GameHost }) {
  const c = ui.pending;
  const [hover, setHover] = useState(-1);
  if (!c) return null;

  if (c.kind === "levelup") {
    const first = ui.weapons.length === 0;
    return (
      <div className="overlay">
        <div className="modal wide">
          <h2>{first ? tr("选择你的第一把武器", "Choose your first weapon") : tr(`升级！Lv ${ui.level}`, `Level up! Lv ${ui.level}`)}</h2>
          <div className="cards">
            {c.options.map((o, i) => {
              const def = o.kind === "newWeapon" || o.kind === "upgradeWeapon" ? WEAPON_BY_ID[o.id] : undefined;
              const txt = optionText(o);
              return (
                <button key={i} className={`card ${o.kind}`} style={def ? { borderColor: weaponColor(def) } : undefined} onClick={() => host.choose(i)}>
                  {def && getTheme() === "cat" && weaponGif(def.id) && <img className="cardgif" src={weaponGif(def.id)} alt="" />}
                  <div className="tagline">{txt.tag}</div>
                  <div className="ttl">{txt.title}</div>
                  <div className="desc">{txt.desc}</div>
                  <kbd>{i + 1}</kbd>
                </button>
              );
            })}
          </div>
          {c.options.some((o) => o.kind === "newWeapon") && ui.weapons.length > 0 && (
            <div className="small">
              {tr(`武器槽 ${ui.weapons.length}/${MAX_WEAPONS}，选满后只能升级已有武器`, `Weapon slots ${ui.weapons.length}/${MAX_WEAPONS}. When full you can only upgrade`)}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (c.kind === "event") {
    const def = host.world.mapEvents.find((e) => e.id === c.eventId)?.def;
    return (
      <div className="overlay">
        <div className="modal event">
          <div className="tagline">{tr("地图事件", "Map event")}</div>
          <h2>{def ? eventName(def) : c.title}</h2>
          <p className="question">{def ? eventQuestion(def) : c.text}</p>
          <div className="options">
            {c.options.map((label, i) => (
              <button key={i} onClick={() => host.choose(i)}>
                <kbd>{i + 1}</kbd> {def?.options[i] ? optionLabel(def.options[i]) : label}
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
          <h2>🎁 {c.title}{tr("：选一个道具", ": pick one item")}</h2>
          <div className="cards">
            {c.items.map((id, i) => {
              const it = ITEM_BY_ID[id];
              if (!it) return null;
              return (
                <button key={id} className="card item" onClick={() => host.choose(i)}>
                  <div className="ttl">{itemName(it)}</div>
                  <div className="desc">{itemDesc(it)}</div>
                  <div className="statline">{statLine(it)}</div>
                  <kbd>{i + 1}</kbd>
                </button>
              );
            })}
          </div>
          <div className="small">
            {tr("道具", "Items")} {ui.items.length}/{MAX_ITEMS}
            {ui.items.length >= MAX_ITEMS ? tr("，已满：选了要丢掉一个", " — full: you will have to drop one") : ""}
          </div>
          <button onClick={() => host.choose(-1)}>{tr("都不要", "Take none")}</button>
        </div>
      </div>
    );
  }

  // swap
  const incoming = ITEM_BY_ID[c.newItem];
  return (
    <div className="overlay">
      <div className="modal wide">
        <h2>{tr("道具满了！要丢掉哪一个？", "Bag full! Drop which item?")}</h2>
        {incoming && (
          <p>
            {tr("新道具：", "New item: ")}<b>{itemName(incoming)}</b>　{itemDesc(incoming)}　<span className="statline">{statLine(incoming)}</span>
          </p>
        )}
        <div className="swap-grid">
          {ui.items.map((it, i) => (
            <button key={it.id} className={`swap ${hover === i ? "hover" : ""} ${it.cursed ? "cursed" : ""}`} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(-1)} onClick={() => host.choose(i)}>
              <div className="ttl">{tr("丢掉", "Drop")} {itemName(it)}</div>
              <div className="statline">{statLine(it)}</div>
            </button>
          ))}
        </div>
        <button onClick={() => host.choose(-1)}>{tr("不要新道具", "Keep my items")}</button>
      </div>
    </div>
  );
}
