import { useEffect, useState, type ReactNode } from "react";
import { getTheme } from "../game/content/theme";
import { weaponGif } from "../game/render/weaponSprites";
import { Results } from "./Results";
import { STYLE_RANKS, STYLE_WORDS } from "../game/simulation/style";
import { RARITY_COLOR, RED_BY_ID, itemRarity, type Rarity } from "../game/content/rarity";
import { redDesc, redName } from "../game/simulation/progression";
import { CAT_GIF } from "./mainCats";
import { VnScene } from "./VnScene";
import { MiniGameModal } from "./MiniGame";
import { activeProfile, loadProfiles } from "../game/render/avatar";
import type { GameHost, Settings, UiState } from "../game/GameHost";
import { ITEM_BY_ID } from "../game/content/items";
import { MAX_WEAPONS, WEAPON_BY_ID } from "../game/content/weapons";
import type { ItemDef, StatKey } from "../game/content/types";
import { tr } from "../i18n/lang";
import { ENEMY_BY_ID } from "../game/content/enemies";
import { CAMPAIGN, levelDef, levelTag } from "../game/content/stages";
import { LevelClear } from "./LevelClear";
import { BOND_NAMES } from "../game/content/bossLines";
import { BossIntro } from "./BossIntro";
import { BossSceneView, ConeView } from "./BossScene";
import { textEms } from "./textEms";
import { enemyName, eventName, eventQuestion, itemDesc, itemName, optionLabel, statEffectText, statNow, statStep, weaponColor, weaponDesc, weaponGlyph, weaponName } from "../i18n/content";
import { describeLevel, statDesc, STAT_PICKS } from "../game/simulation/progression";
import { MAX_WEAPON_LEVEL } from "../game/content/weapons";
import type { UpgradeOption } from "../game/simulation/types";
import { SettingsPanel } from "./Settings";
import { Btn, ConfirmBtn, OptionList } from "./Button";
import { Ico, Rich } from "./Ico";
import gaze from "../assets/red-gaze.webp";
import { RarityTag, rarityName } from "./RarityTag";
import { GodFilm } from "./GodFilm";
import { RedSticker } from "./RedSticker";
import { BigMap, MiniMap } from "./MapView";
import { useWipeGate } from "./useWipeGate";
import { WayArrow } from "./WayArrow";
import { wipeTo } from "./wipe";
import { HowTo } from "./HowTo";
import { TouchControls } from "./TouchControls";
import { forTouch, useTouch } from "./touch";

const fmtTime = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

/** Copies of the same item, shown as one entry with a count. */
function stacked(items: readonly ItemDef[]): { it: ItemDef; n: number }[] {
  const by = new Map<string, { it: ItemDef; n: number }>();
  for (const it of items) {
    const s = by.get(it.id);
    if (s) s.n++;
    else by.set(it.id, { it, n: 1 });
  }
  return [...by.values()];
}

export function Hud(props: { ui: UiState; host: GameHost; settings: Settings; onSettings: (s: Settings) => void; onQuit: () => void; onTalents: () => void }) {
  const { ui, host } = props;
  const touch = useTouch();
  useBodyClass("time-stopped", !!ui.red?.active && ui.red.id === "zawarudo" && !ui.scene);
  const film = !!ui.red?.windup && ui.red.id === "catgod";
  useBodyClass("red-freeze", !!ui.red?.windup && !film);
  useBodyClass("god-film", film);
  // let the red cinematic finish before a level-up card covers it
  const [cinePlaying, setCinePlaying] = useState(false);
  useEffect(() => {
    if (!ui.redFx.id) return;
    setCinePlaying(true);
    const t = window.setTimeout(() => setCinePlaying(false), 2300);
    return () => window.clearTimeout(t);
  }, [ui.redFx.id]);
  // full-screen views the game opens by itself wait for the icon wipe
  const story = ui.phase === "choice" && ui.pending?.kind === "event" && !cinePlaying ? storyKey(host, ui.pending.eventId) : null;
  const storyOpen = useWipeGate(story);
  const over = ui.phase === "gameover" || ui.phase === "victory";
  const resultsOpen = useWipeGate(over ? `${ui.phase}-${ui.seed}` : null, 450);
  const hpPct = Math.min(100, Math.max(0, (ui.hp / ui.maxHp) * 100));
  const xpPct = Math.min(100, (ui.xp / ui.xpNext) * 100);
  const bossIn = ui.bossTime - ui.time;
  // picking at the start of a level, with the city as the view
  const overCity = !!ui.stage && ui.phase === "choice" && ui.time < 0.05;

  return (
    <div className={`hud ${(ui.bossIntro && !ui.bossIntro.leaving) || (ui.scene && !ui.scene.leaving) || film || ui.opening ? "cine" : ""} ${overCity ? "over-city" : ""}`}>
      {ui.phase === "playing" && ui.tutorial === null && !ui.training && !ui.paused && !ui.mapOpen && !ui.bossIntro && !ui.scene && !film && <WayArrow host={host} />}
      {ui.bonds.includes("cone") && !ui.scene && ui.phase === "playing" && <ConeView host={host} />}
      {touch && <TouchControls ui={ui} host={host} active={ui.phase === "playing" && !ui.paused && !ui.mapOpen && !ui.bossIntro} />}
      <div className="hud2">
        <div className="h2-lv" title={tr("局内等级", "Run level")}>
          <Ico n="level_badge" />
          <small>Lv</small>
          <b>{ui.level}</b>
        </div>
        <div className="h2-bars">
          <div className={`h2-hp ${hpPct < 30 ? "low" : ui.hp > ui.maxHp + 0.5 ? "over" : ""}`}>
            <Ico n="stat_vit" />
            <div className="gbar">
              {/* in steps: every change restarts the delay, so slow healing would hold it back forever */}
              <div className="lag" style={{ width: `${Math.floor(hpPct / 4) * 4}%` }} />
              <div className="fill" style={{ width: `${hpPct}%` }} />
              <span className="txt">{Math.ceil(ui.hp)} / {Math.round(ui.maxHp)}</span>
            </div>
          </div>
          <div className="h2-xp gbar">
            <div className="fill" style={{ width: `${xpPct}%` }} />
          </div>
        </div>
      </div>

      <div className="hud2-center">
        <div className="h2-time">{fmtTime(ui.time)}</div>
        <div className={`h2-chips ${ui.hunt !== null ? "hunting" : ""}`}>
          <span className="chip kills"><Ico n="stat_kills" /> {ui.kills}</span>
          {ui.training && (
            <span className="chip dps">
              {tr("每秒伤害", "Damage/s")} {Math.round(ui.training.dps).toLocaleString()} · {tr("最高", "best")} {Math.round(ui.training.best).toLocaleString()}
            </span>
          )}
          {ui.stage && <span className="chip lvtag">{levelTag(ui.stage)}</span>}
          {ui.stage && ui.hunt !== null && (
            <span className="chip boss hunt" style={{ "--p": `${ui.hunt}%` } as React.CSSProperties}>
              {enemyName(ENEMY_BY_ID[levelDef(ui.stage).boss]!)} {ui.hunt}%
            </span>
          )}
          {ui.buffs.slice(0, 3).map((b) => (
            <span key={`${b.stat}${b.t}`} className="chip boost"><Ico n={`stat_${b.stat}`} /> {Math.ceil(b.t)}</span>
          ))}
          {ui.fever && <span className="chip fever">{tr("狂潮", "Rampage")}</span>}
          {ui.feverIn !== null && <span className="chip fever soon">{tr("狂潮", "Rampage")} {fmtTime(Math.ceil(ui.feverIn))}</span>}
          {ui.mapMode === "city" && ui.tutorial === null && !ui.boss && bossIn > 0 && <span className="chip boss">{tr("院长", "Boss")} {fmtTime(bossIn)}</span>}
        </div>
      </div>

      {!ui.training && <MiniMap host={host} tracked={ui.tracked} />}
      <div className="hud-icons">
        <Btn icon sound="open" title={tr("暂停 / 属性 (Esc)", "Pause / stats (Esc)")} aria-label={tr("暂停", "Pause")} onClick={() => host.togglePause()}>
          <PauseIcon />
        </Btn>
      </div>

      <div className="hud-weapons">
        {Array.from({ length: MAX_WEAPONS }, (_, i) => {
          const w = ui.weapons[i];
          const def = w ? WEAPON_BY_ID[w.id] : undefined;
          return (
            <div key={i} className={`wslot ${w ? "" : i < ui.slots ? "empty" : "empty shut"} ${w?.maxed ? "max" : ""}`} style={def ? { borderColor: weaponColor(def), color: weaponColor(def) } : undefined} title={w ? `${w.name} Lv${w.level}` : i < ui.slots ? tr("空", "Empty") : tr("后面的关卡会开放", "Unlocks in a later level")}>
              {!w && i >= ui.slots && <Ico n="lock" />}
              {def && getTheme() === "cat" && weaponGif(def.id) ? <img className="wgif" src={weaponGif(def.id)} alt="" /> : def ? weaponGlyph(def).slice(0, 1) : ""}
              {w && <i>{w.level === MAX_WEAPON_LEVEL ? "★" : w.level}</i>}
            </div>
          );
        })}
        {ui.red && (
          <div
            className={`wslot redslot ${ui.red.cd <= 0 ? "ready" : ""} ${ui.red.passive ? "passive" : ""}`}
            title={`${redName(ui.red.id)}: ${redDesc(ui.red.id)}${ui.red.passive ? "" : tr("（按 Q 释放）", " (press Q)")}`}
            onClick={() => !ui.red?.passive && host.releaseRed()}
          >
            <span className="redfill" style={{ height: `${(1 - ui.red.cd / ui.red.max) * 100}%` }} />
            <RedSticker id={ui.red.id} />
            {ui.red.cd > 0 && <i>{Math.ceil(ui.red.cd)}</i>}
            {!ui.red.passive && <kbd className="qkey">Q</kbd>}
            {!ui.red.passive && ui.red.cd <= 0 && <span className="qready">{tr("按 Q！", "Press Q!")}</span>}
          </div>
        )}
        <div className={`wslot dash ${ui.dashReady >= 1 ? "ready" : ""}`} title={tr("冲刺 (Shift)", "Dash (Shift)")}>
          <span className="dashfill" style={{ height: `${Math.min(1, ui.dashReady) * 100}%` }} />»
          {ui.dashMax > 1 && <i>{ui.dashes}</i>}
        </div>
      </div>

      {ui.boss && (
        <div className="bossbar">
          <div className="name">{ui.boss.label}</div>
          <div className="bar gbar">
            <div className="fill" style={{ width: `${(ui.boss.hp / ui.boss.maxHp) * 100}%` }} />
            {ui.boss.gates.map((at) => <i key={at} style={{ left: `${at * 100}%` }} />)}
          </div>
          {ui.bonds.length > 0 && <div className="bondlist">{ui.bonds.map((b) => <span key={b}>{tr(BOND_NAMES[b].zh, BOND_NAMES[b].en)}</span>)}</div>}
        </div>
      )}

      {ui.mission && !ui.boss && (
        <div className="mission">
          <div className="title"><Ico n="list" /> {ui.mission.title()}</div>
          <div className="bar gbar">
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

      <ChatLog toasts={ui.toasts} time={ui.time} />
      <StyleMeter style={ui.style} />
      {ui.red?.active && ui.red.id === "zawarudo" && (
        <div className="timestop">
          <img className="gaze" src={gaze} alt="" />
          <span>{tr("盯——", "STAAARE")}</span>
        </div>
      )}
      {ui.red?.active && ui.red.id === "catnip" && <div className="frenzy" />}
      {ui.fever && <div className="frenzy fever" />}
      {film && <GodFilm host={host} />}
      {ui.red?.id === "catgod" && ui.red.active && !film && <><div className="nuke" /><div className="nuke-flash" /></>}
      {ui.redFx.id > 0 && ui.redFx.redId !== "catgod" && <RedCinematic key={`red${ui.redFx.id}`} redId={ui.redFx.redId} />}
      {getTheme() === "cat" && ui.sigmaFx > 0 && <img key={ui.sigmaFx} className="sigma-flash" src={CAT_GIF.sigma} alt="" />}

      {ui.pending && !ui.paused && !ui.opening && ui.phase === "choice" && !cinePlaying && (!story || storyOpen) && (
        <TapGuard subject={ui.pending}>
          <ChoiceModal ui={ui} host={host} />
        </TapGuard>
      )}

      {ui.bossIntro && <BossIntro key={`intro${ui.bossIntro.id}${ui.bossIntro.fever}`} defId={ui.bossIntro.defId} fever={ui.bossIntro.fever} leaving={ui.bossIntro.leaving} onSkip={() => host.skipIntro()} />}

      {ui.scene && <BossSceneView key={`scene${ui.scene.id}`} host={host} paused={ui.paused} />}

      {ui.mapOpen && <BigMap ui={ui} host={host} />}
      {ui.paused && <PausePanel ui={ui} host={host} settings={props.settings} onSettings={props.onSettings} onQuit={props.onQuit} />}

      {ui.phase === "cleared" && ui.stage && (
        <TapGuard subject={ui.stage}>
          <LevelClear stage={ui.stage} onNext={() => wipeTo(() => host.nextLevel())} onMenu={props.onQuit} />
        </TapGuard>
      )}

      {over && resultsOpen && (
        <Results
          victory={ui.phase === "victory" && !ui.soldOut}
          catTheme={getTheme() === "cat"}
          {...(ui.stage && ui.phase === "victory" ? { headline: tr(`${CAMPAIGN.length} 关，一套打到底！`, `${CAMPAIGN.length} levels, one build!`) } : {})}
          time={ui.totalTime}
          kills={ui.kills}
          runLevel={ui.level}
          bestStyle={ui.style.best}
          weapons={`${tr("武器：", "Weapons: ")}${ui.weapons.map((w) => `${w.name} Lv${w.level}`).join(tr("、", ", ")) || tr("无", "none")}`}
          result={ui.result}
          record={ui.record}
          ranks={ui.ranks}
          onAgain={() => wipeTo(() => host.restart())}
          onSameSeed={() => wipeTo(() => host.restart(ui.seed))}
          onMenu={props.onQuit}
          onTalents={props.onTalents}
        />
      )}
    </div>
  );
}

/** Names a pending event that opens behind a wipe (story scene or mini-game); null for ordinary events. */
function storyKey(host: GameHost, eventId: number): string | null {
  const def = host.world.mapEvents.find((e) => e.id === eventId)?.def;
  return def?.scene || def?.miniGame ? `story-${eventId}` : null;
}

function PauseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <rect x="2" y="1" width="4" height="14" rx="1.5" />
      <rect x="10" y="1" width="4" height="14" rx="1.5" />
    </svg>
  );
}

/** DMC-style combo rank on the right edge. */
function StyleMeter({ style }: { style: UiState["style"] }) {
  if (style.rank < 0) return null;
  const w = STYLE_WORDS[style.rank]!;
  return (
    <div className={`stylemeter r${style.rank}`}>
      <div key={style.changes} className="sm-rank">{STYLE_RANKS[style.rank]}</div>
      <div className="sm-word">{tr(w[0], w[1])}</div>
      <div className="sm-gauge"><i style={{ width: `${Math.max(0, Math.min(100, style.gauge))}%` }} /></div>
    </div>
  );
}

/** Red (mythic) trigger: letterbox bars, red burst, giant icon and the power's name slamming in. */
/** Grey out the 3D view while time is stopped (backdrop-filter doesn't reach the WebGL canvas everywhere). */
function useBodyClass(name: string, on: boolean): void {
  useEffect(() => {
    document.body.classList.toggle(name, on);
    return () => document.body.classList.remove(name);
  }, [name, on]);
}

function RedCinematic({ redId }: { redId: string }) {
  const r = RED_BY_ID[redId];
  const [done, setDone] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setDone(true), 2600);
    return () => window.clearTimeout(t);
  }, []);
  if (!r || done) return null;
  const name = tr(r.name[0], r.name[1]);
  return (
    <div className={`redcine rc-${redId} ${redId === "ninelives" ? "" : "live"}`} style={{ "--em": textEms(name) } as React.CSSProperties}>
      {/* beat 1 (0 to 0.8 s): world frozen, darken, cut-in strip slides across */}
      <div className="rc-dim" />
      <div className="rc-lines" />
      <div className="rc-bar top" />
      <div className="rc-bar bottom" />
      <div className="rc-cutin">
        <div className="rc-cutin-strip">
          <span className="rc-cutin-icon"><RedSticker id={redId} /></span>
          <span className="rc-cutin-name">{name}</span>
        </div>
      </div>
      {/* beat 2 (0.8 s): impact */}
      <div className="rc-flash" />
      <div className="rc-shock" />
      <div className="rc-burst" />
      <div className="rc-icon"><RedSticker id={redId} /></div>
      <div className="rc-title" data-text={name}>
        <small>{tr("神话", "MYTHIC")}</small>
        {name}
      </div>
    </div>
  );
}

/** MMO-style message log, bottom left: last 5 lines, fades when idle, click to pin. */
function ChatLog(props: { toasts: UiState["toasts"]; time: number }) {
  const [log, setLog] = useState<{ id: number; text: string; color: string; at: number }[]>([]);
  const [pinned, setPinned] = useState(false);
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    setLog((old) => {
      const fresh = props.toasts.filter((t) => !old.some((l) => l.id === t.id));
      return fresh.length ? [...old, ...fresh.map((t) => ({ id: t.id, text: t.text, color: t.color, at: performance.now() }))].slice(-30) : old;
    });
  }, [props.toasts]);
  useEffect(() => {
    const t = window.setInterval(() => setNow(performance.now()), 250);
    return () => window.clearInterval(t);
  }, []);
  const shown = log.slice(-5);
  const last = shown[shown.length - 1]?.at ?? 0;
  const idle = now - last > 6000;
  if (shown.length === 0) return null;
  return (
    <div className={`chatlog ${pinned ? "pinned" : ""} ${idle && !pinned ? "idle" : ""}`} onClick={() => setPinned((p) => !p)} title={pinned ? tr("点击取消固定", "Click to unpin") : tr("点击固定", "Click to pin")}>
      <div className="cl-head">
        <span>{tr("消息", "Messages")}</span>
        <span className="pin"><Ico n={pinned ? "pin" : "unpin"} /></span>
      </div>
      {shown.map((l) => (
        <div key={l.id} className={`cl-line ${now - l.at > 6000 ? "old" : ""}`} style={{ color: l.color }}>
          <Rich text={l.text} />
        </div>
      ))}
    </div>
  );
}

function PausePanel(props: { ui: UiState; host: GameHost; settings: Settings; onSettings: (s: Settings) => void; onQuit: () => void }) {
  const { ui, host } = props;
  const [extra, setExtra] = useState<null | "settings" | "howto">(null);
  const flip = (x: "settings" | "howto") => setExtra((v) => (v === x ? null : x));
  const rows: [StatKey, string][] = [
    ["str", tr("伤害", "Damage")],
    ["dex", tr("攻击速度", "Attack speed")],
    ["int", tr("攻击范围", "Attack area")],
    ["luk", tr("暴击率", "Crit chance")],
    ["agi", tr("移动速度", "Move speed")],
    ["vit", tr("最大生命", "Max HP")],
    ["def", tr("受到的伤害", "Damage taken")],
    ["regen", tr("每秒回血", "HP per second")],
    ["atkHeal", tr("打中敌人回血", "Heal on hit")],
    ["killHeal", tr("击败敌人回血", "Heal on kill")],
    ["healPlus", tr("每次回血多回", "Bonus per heal")],
    ["magnet", tr("拾取范围", "Pickup range")],
    ["xpGain", tr("经验获得", "XP gain")],
  ];
  return (
    <div className="pause2">
      <div className="p2-card sheet">
        <div className="p2-head">
          <div>
            <div className="kicker">{tr("暂停中", "PAUSED")}</div>
            <h2>{ui.stage ? `${levelTag(ui.stage)} · ` : ""}{fmtTime(ui.time)} · <Ico n="stat_kills" /> {ui.kills} · Lv {ui.level}</h2>
          </div>
          <Btn variant="main" size="lg" sound="back" onClick={() => host.setPaused(false)}><Ico n="play" /> {tr("继续", "Resume")}</Btn>
        </div>
        <div className="p2-grid">
          <section>
            <h3>{tr("你的能力", "Your stats")}</h3>
            <div className="p2-stats">
              {rows.map(([k, name]) => (
                <div key={k} className="info">
                  <Ico n={`stat_${k}`} s={30} />
                  <span className="k">{name}</span>
                  <b>{statNow(k, ui.stats)}</b>
                </div>
              ))}
            </div>
          </section>
          <section>
            <h3>{tr("武器", "Weapons")} <small>{ui.weapons.length}/{ui.slots}</small></h3>
            <div className="p2-weapons">
              {ui.weapons.length === 0 && <div className="p2-empty">{tr("还没有武器", "No weapons yet")}</div>}
              {ui.weapons.map((w) => {
                const def = WEAPON_BY_ID[w.id];
                const gif = def && getTheme() === "cat" ? weaponGif(def.id) : undefined;
                return (
                  <div key={w.id} className="p2-w info" style={{ borderLeftColor: def ? weaponColor(def) : undefined }}>
                    {gif ? <img src={gif} alt="" /> : <span className="glyph">{def ? weaponGlyph(def).slice(0, 2) : "?"}</span>}
                    <div>
                      <b>{w.name}</b>
                      <span className="pips">
                        {Array.from({ length: MAX_WEAPON_LEVEL }, (_, i) => (
                          <i key={i} className={i < w.level ? "on" : ""} />
                        ))}
                        {w.maxed && <em>{tr("觉醒", "MAX")}{w.level > MAX_WEAPON_LEVEL && ` Lv${w.level}`}</em>}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            {ui.red && (
              <div className="p2-red">
                <RedSticker id={ui.red.id} />
                <b>{redName(ui.red.id)}</b>
                <span>{forTouch(redDesc(ui.red.id))}</span>
              </div>
            )}
            <h3>{tr("道具", "Items")} <small>{ui.items.length}/{ui.bag}</small></h3>
            <div className="p2-items">
              {ui.items.length === 0 && <div className="p2-empty">{tr("还没有道具", "No items yet")}</div>}
              {stacked(ui.items).map(({ it, n }) => (
                <div key={it.id} className={`p2-it info ${it.cursed ? "cursed" : ""}`}>
                  <b>{itemName(it)}{n > 1 && ` ×${n}`} <RarityTag r={itemRarity(it.id)} /></b>
                  <small>{itemDesc(it)}</small>
                </div>
              ))}
            </div>
          </section>
        </div>
        {extra === "howto" && <HowTo />}
        {extra === "settings" && <SettingsPanel settings={props.settings} onChange={props.onSettings} />}
        <div className="p2-foot">
          <Btn on={extra === "howto"} onClick={() => flip("howto")}><Ico n="help" /> {tr("玩法", "How to play")}</Btn>
          <Btn on={extra === "settings"} onClick={() => flip("settings")}><Ico n="gear" /> {tr("设置", "Settings")}</Btn>
          <ConfirmBtn sound="start" ask={tr("放弃这局，从头来？", "Give up this run?")} onClick={() => wipeTo(() => host.restart())}><Ico n="restart" /> {tr("重新开始", "Restart")}</ConfirmBtn>
          <Btn sound="back" onClick={props.onQuit}><Ico n="home" /> {tr("回主菜单", "Main menu")}</Btn>
          <span className="seed">{tr("种子", "Seed")} {ui.seed}</span>
        </div>
      </div>
    </div>
  );
}

/** Option text is built here from ids so it follows the current language. */

function optionText(o: UpgradeOption): { title: string; desc: string; tag: string } {
  const def = WEAPON_BY_ID[o.id];
  switch (o.kind) {
    case "newWeapon":
      return { title: def ? weaponName(def) : o.title, desc: def ? weaponDesc(def) : o.desc, tag: tr("新武器（选了不能换）", "New weapon (yours for the whole run)") };
    case "upgradeWeapon": {
      const lv = o.level ?? 1;
      return {
        title: def ? `${weaponName(def)} Lv${lv}` : o.title,
        desc: def ? describeLevel(def.id, lv) : o.desc,
        tag: tr("武器升级", "Weapon upgrade"),
      };
    }
    case "stat": {
      const k = o.id as StatKey;
      const v = o.v ?? STAT_PICKS.find((s) => s.stat === k)?.v ?? 1;
      return { title: statEffectText(k, v), desc: statDesc(k), tag: tr("数值，可以一直加", "Stat, no limit") };
    }
  }
}

/** Rarity strip and shortcut key across the top of a card. */
function CardTop({ rarity, n }: { rarity: Rarity; n: number }) {
  return (
    <div className="card-top">
      <span>{rarityName(rarity)}</span>
      <kbd>{n}</kbd>
    </div>
  );
}

/**
 * Cards pop up under thumbs that are busy pressing jump: on a touch screen the
 * first moment of a new window takes no taps, so nothing is picked by accident.
 */
function TapGuard({ subject, children }: { subject: object | null; children: ReactNode }) {
  const touch = useTouch();
  const [ready, setReady] = useState<object | null>(null);
  useEffect(() => {
    const t = window.setTimeout(() => setReady(subject), 450);
    return () => window.clearTimeout(t);
  }, [subject]);
  return <div className={touch && ready !== subject ? "tap-guard" : ""}>{children}</div>;
}

/** Let's Renegotiate: deal other cards, on the button or R. */
function Reroll({ left, onClick }: { left: number; onClick: () => void }) {
  useEffect(() => {
    const down = (e: KeyboardEvent) => e.code === "KeyR" && !e.repeat && onClick();
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  });
  return (
    <Btn className="reroll" sound="none" hint={useTouch() ? undefined : "R"} onClick={onClick}>
      <Ico n="dice" /> {tr("重抽", "Reroll")} ×{left}
    </Btn>
  );
}

function ChoiceModal({ ui, host }: { ui: UiState; host: GameHost }) {
  const c = ui.pending;
  if (!c) return null;

  if (c.kind === "levelup") {
    const first = ui.weapons.length === 0;
    return (
      <div className="overlay">
        <div className="modal wide sheet">
          <h2>{first ? tr("选择你的第一把武器", "Choose your first weapon") : tr(`升级！Lv ${ui.level}`, `Level up! Lv ${ui.level}`)}</h2>
          <div className="cards">
            {c.options.map((o, i) => {
              const def = o.kind === "newWeapon" || o.kind === "upgradeWeapon" ? WEAPON_BY_ID[o.id] : undefined;
              const txt = optionText(o);
              return (
                <Btn key={i} tile className={`card rar-${o.rarity ?? "blue"}`} style={{ "--rar": RARITY_COLOR[o.rarity ?? "blue"] } as React.CSSProperties} onClick={() => host.choose(i)}>
                  <CardTop rarity={o.rarity ?? "blue"} n={i + 1} />
                  {def && getTheme() === "cat" && weaponGif(def.id) && <img className="cardgif" src={weaponGif(def.id)} alt="" />}
                  {o.kind === "stat" && <Ico n={`stat_${o.id}`} s={60} className="cardgif" />}
                  <div className="tagline">{txt.tag}</div>
                  <div className="ttl">{txt.title}</div>
                  {o.kind === "stat" && <div className="statline">{statStep(o.id as StatKey, o.v ?? 0, ui.stats)}</div>}
                  <div className="desc">{txt.desc}</div>
                </Btn>
              );
            })}
          </div>
          {ui.rerolls > 0 && <Reroll left={ui.rerolls} onClick={() => host.reroll()} />}
          {c.options.some((o) => o.kind === "newWeapon") && ui.weapons.length > 0 && (
            <div className="small">
              {tr(`武器槽 ${ui.weapons.length}/${ui.slots}${ui.slots < MAX_WEAPONS ? "，后面的关卡会开放更多" : "，选满后只能升级已有武器"}`, `Weapon slots ${ui.weapons.length}/${ui.slots}. ${ui.slots < MAX_WEAPONS ? "Later levels unlock more." : "Once full, you can only upgrade."}`)}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (c.kind === "event") {
    const def = host.world.mapEvents.find((e) => e.id === c.eventId)?.def;
    if (def?.scene) return <VnScene key={c.eventId} def={def} playerName={activeProfile(loadProfiles())?.name || tr("你", "You")} onChoose={(i) => wipeTo(() => host.choose(i))} />;
    if (def?.miniGame) return <MiniGameModal key={c.eventId} subject={c} def={def} level={ui.stage?.level ?? 1} onDone={(i) => host.choose(i)} />;
    return (
      <div className="overlay">
        <div className="modal sheet">
          <div className="kicker">{tr("地图事件", "MAP EVENT")}</div>
          <h2>{def ? eventName(def) : c.title}</h2>
          <p className="question">{def ? eventQuestion(def) : c.text}</p>
          <OptionList options={c.options.map((label, i) => (def?.options[i] ? optionLabel(def.options[i]) : label))} onChoose={(i) => host.choose(i)} />
        </div>
      </div>
    );
  }

  if (c.kind === "chest") {
    return (
      <div className="overlay">
        <div className="modal wide sheet">
          <h2><Ico n="gift" /> {c.title}{c.stat ? tr("：选一个", ": pick one") : tr("：选一个道具", ": pick one item")}</h2>
          <div className="cards">
            {c.items.map((id, i) => {
              const it = ITEM_BY_ID[id];
              if (!it) return null;
              const have = ui.items.filter((x) => x.id === id).length;
              return (
                <Btn key={id} tile className={`card rar-${itemRarity(id)}`} style={{ "--rar": RARITY_COLOR[itemRarity(id)] } as React.CSSProperties} onClick={() => host.choose(i)}>
                  <CardTop rarity={itemRarity(id)} n={i + 1} />
                  <div className="ttl">{itemName(it)}</div>
                  {have > 0 && <div className="tagline">{tr(`已有 ${have} 个，效果叠加`, `You have ${have}. They stack!`)}</div>}
                  <div className="desc">{itemDesc(it)}</div>
                </Btn>
              );
            })}
            {c.stat && (
              <Btn tile className={`card rar-${c.stat.rarity ?? "gold"}`} style={{ "--rar": RARITY_COLOR[c.stat.rarity ?? "gold"] } as React.CSSProperties} onClick={() => host.choose(c.items.length)}>
                <CardTop rarity={c.stat.rarity ?? "gold"} n={c.items.length + 1} />
                <div className="tagline">{optionText(c.stat).tag}</div>
                <div className="ttl">{optionText(c.stat).title}</div>
                <div className="statline">{statStep(c.stat.id as StatKey, c.stat.v ?? 0, ui.stats)}</div>
                <div className="desc">{optionText(c.stat).desc}</div>
              </Btn>
            )}
          </div>
          <div className="small">
            {tr("道具", "Items")} {ui.items.length}/{ui.bag}
            {ui.items.length >= ui.bag ? tr("，已满：换新道具要丢掉一个，也可以改拿数值", ". Full! Drop one for a new item, or take the stat instead") : ""}
          </div>
          <Btn sound="back" onClick={() => host.choose(-1)}>{tr("都不要", "No thanks")}</Btn>
        </div>
      </div>
    );
  }

  if (c.kind === "red") {
    const old = ui.red?.id;
    const card = (id: string, take: boolean) => (
      <Btn tile className="card rar-red" style={{ "--rar": RARITY_COLOR.red } as React.CSSProperties} onClick={() => host.choose(take ? 0 : -1)}>
        <div className="card-top"><span>{rarityName("red")}</span></div>
        <div className="red-icon"><RedSticker id={id} /></div>
        {old && <div className="tagline">{take ? tr("换成这个", "Swap to this") : tr("留着现在的", "Keep the old one")}</div>}
        <div className="ttl">{redName(id)}</div>
        <div className="desc">{forTouch(redDesc(id))}</div>
      </Btn>
    );
    return (
      <div className="overlay">
        <div className="modal wide sheet">
          <h2>{tr("Boss 掉落了红武！", "The boss dropped an ultimate!")}</h2>
          <div className="cards">
            {card(c.id, true)}
            {old && card(old, false)}
          </div>
          <div className="small">{tr("一局只能带一个。越后面的大关，威力越大，冷却越短。", "One per run. It hits harder and recharges faster in later stages.")}</div>
          {!old && <Btn variant="main" onClick={() => host.choose(0)}>{tr("收下", "Take it")}</Btn>}
        </div>
      </div>
    );
  }

  // swap
  const incoming = ITEM_BY_ID[c.newItem];
  return (
    <div className="overlay">
      <div className="modal wide sheet">
        <h2>{tr("道具满了！要丢掉哪一个？", "Bag full! Which item goes?")}</h2>
        {incoming && (
          <p>
            {tr("新道具：", "New item: ")}<b>{itemName(incoming)}</b> <RarityTag r={itemRarity(incoming.id)} />　{itemDesc(incoming)}
          </p>
        )}
        <div className="swap-grid">
          {ui.items.map((it, i) => (
            <Btn key={i} tile sound="back" className="swap" onClick={() => host.choose(i)}>
              <div className="ttl">{tr("丢掉", "Drop")} {itemName(it)} <RarityTag r={itemRarity(it.id)} /></div>
              <div className="desc">{itemDesc(it)}</div>
            </Btn>
          ))}
        </div>
        <Btn variant="main" onClick={() => host.choose(-1)}>{tr("不要新道具", "Keep my items")}</Btn>
      </div>
    </div>
  );
}
