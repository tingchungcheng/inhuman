import { useEffect, useMemo, useRef, useState } from "react";
import { GameHost, saveSettings, type RunStart, type Settings } from "../game/GameHost";
import { EVENT_ERRORS_BY_THEME } from "../game/content/events";
import type { Theme } from "../game/content/theme";
import type { MapMode } from "../game/simulation/mapgen";
import { tr } from "../i18n/lang";
import { Codex } from "./Codex";
import { Journey } from "./Journey";
import { loadRun } from "../game/runSave";
import { parseStageRef } from "../game/content/stages";
import { SettingsPanel } from "./Settings";
import { MAIN_CATS } from "./mainCats";
import { waitingCats, type Meta } from "../game/meta";
import { COLORS, SPECIES, defaultProfile, type Profile, type ProfileStore } from "../game/render/avatar";
import { Btn, RedDot, Seg } from "./Button";
import { headPhoto } from "./avatarPhoto";
import { Ico, Rich, type IcoSize } from "./Ico";
import { Wallet } from "./Wallet";
import { sfx } from "./sfx";
import { useTouch } from "./touch";

type Panel = null | "settings" | "howto" | "codex" | "profiles" | "restart";

const TITLE = "INHUMAN";

/** The game plays itself behind the menu (attract mode). */
function DemoBackground(props: { settings: Settings }) {
  const ref = useRef<HTMLDivElement>(null);
  const hostRef = useRef<GameHost | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    let host: GameHost | null = null;
    try {
      host = new GameHost(ref.current, { ...props.settings, screenShake: false }, 20261221, "city", { demo: true, theme: "cat" });
    } catch {
      host = null; // no WebGL: the CSS skyline below still shows
    }
    hostRef.current = host;
    return () => host?.dispose();
    // The demo is created once; settings changes go through applySettings.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => hostRef.current?.applySettings({ ...props.settings, screenShake: false }, false), [props.settings]);
  return <div className="menu-demo" ref={ref} aria-hidden />;
}

function Logo() {
  return (
    <h1 className="logo" aria-label={TITLE}>
      <span className="logo-row">
        {["IN", "HUMAN"].map((word, wi) => (
          <span key={wi} className={`lword w${wi}`}>
            {word.split("").map((ch, i) => {
              const n = wi * 5 + i;
              return (
                <span key={i} className="lch" style={{ animationDelay: `${0.04 * n}s, ${1.2 + 0.08 * n}s` }}>
                  {ch}
                </span>
              );
            })}
          </span>
        ))}
      </span>
      <span className="logo-sub">{tr("简直不是人类 · 猫咪梗弹幕生存", "A cat meme survivor")}</span>
    </h1>
  );
}

/** A saved character's head, hat and all; a plain cat when there is none yet. */
function Head({ of, s }: { of: Profile | null; s: IcoSize }) {
  const src = useMemo(() => headPhoto(of ?? defaultProfile()), [of]);
  return src ? <img className={`gi s${s}`} src={src} alt="" /> : <Ico n="chonk" s={s} />;
}

export function MainMenu(props: {
  settings: Settings;
  profile: Profile | null;
  profiles: ProfileStore;
  onEditProfile: (p: Profile | null) => void;
  onSelectProfile: (id: string) => void;
  onDeleteProfile: (id: string) => void;
  onSettings: (s: Settings) => void;
  onStart: (mode: MapMode, theme: Theme, training: boolean, run?: RunStart) => void;
  meta: Meta;
  onBonds: () => void;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  const [focus, setFocus] = useState(0);
  const change = (s: Settings) => {
    saveSettings(s);
    props.onSettings(s);
  };

  const start = (mode: MapMode, theme: Theme, training = false, run?: RunStart) => {
    sfx.start();
    props.onStart(mode, theme, training, run);
  };
  const open = (p: Panel) => {
    sfx.open();
    setPanel(p);
  };

  /** The level a saved run goes on from. */
  const [at] = useState(() => loadRun()?.carry.to ?? null);
  const saved = parseStageRef(at);
  const waiting = waitingCats(props.meta);
  const items: { icon: string; label: string; act: () => void; tag?: string; big?: boolean; small?: boolean; dot?: boolean }[] = [
    ...(at
      ? [
          { icon: "play", label: tr("继续游戏", "Continue"), tag: at, act: () => start("stage", "cat", false, "resume"), big: true },
          { icon: "restart", label: tr("重新开始", "New run"), act: () => open("restart") },
        ]
      : [{ icon: "play", label: tr("开始游戏", "Start game"), act: () => start("stage", "cat", false, "new"), big: true }]),
    // The KL stage is on hold (2026-12-24): no menu entry, code and content kept. Dev access: ?city&kl
    { icon: "paw", label: tr("猫猫小屋", "Cat corner"), act: () => (sfx.open(), props.onBonds()), dot: waiting.length > 0 },
    { icon: "me", label: tr("我的角色", "My character"), act: () => open("profiles") },
    { icon: "target", label: tr("训练场", "Training"), act: () => start("proto", "cat", true), small: true },
    { icon: "book", label: tr("图鉴", "Codex"), act: () => open("codex"), small: true },
    { icon: "help", label: tr("玩法", "How to play"), act: () => open("howto"), small: true },
    { icon: "gear", label: tr("设置", "Settings"), act: () => open("settings"), small: true },
  ];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (panel) {
        if (e.key === "Escape") {
          sfx.back();
          setPanel(null);
        }
        return;
      }
      if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
        setFocus((f) => (f + 1) % items.length);
        sfx.hover();
        e.preventDefault();
      } else if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
        setFocus((f) => (f - 1 + items.length) % items.length);
        sfx.hover();
        e.preventDefault();
      } else if (e.key === "Enter" || e.key === " ") {
        items[focus]?.act();
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const s = props.settings;
  return (
    <div className="menu2">
      <div className="menu-sky" aria-hidden>
        <div className="sun" />
        <div className="cloud c1" />
        <div className="cloud c2" />
        <div className="cloud c3" />
      </div>
      <DemoBackground settings={s} />
      <div className="menu-shade" aria-hidden />
      <div className="menu-scan" aria-hidden />
      <div className="sparks" aria-hidden>
        {Array.from({ length: 18 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 53) % 100}%`, animationDelay: `${(i * 0.37) % 6}s`, animationDuration: `${5 + (i % 5)}s` }} />
        ))}
      </div>

      <div className="menu-top">
        <Wallet meta={props.meta} />
        {props.profile && (
          <Btn sound="none" onClick={() => open("profiles")} title={tr("切换 / 编辑角色", "Switch or edit character")}>
            <Head of={props.profile} s={30} />
            <span className="pc-name">{props.profile.name}</span>
          </Btn>
        )}
        <Seg value={s.lang} label={tr("语言", "Language")} options={[{ v: "zh", label: "中文" }, { v: "en", label: "EN" }]} onChange={(lang) => change({ ...s, lang })} />
        <Btn icon onClick={() => change({ ...s, muted: !s.muted })} aria-pressed={s.muted} aria-label={tr("静音", "Mute")} title={s.muted ? tr("打开声音", "Unmute") : tr("静音", "Mute")}>
          <Ico n={s.muted ? "mute" : "sound"} />
        </Btn>
      </div>

      <div className="menu-main">
        <Logo />
        <nav className="menu-nav">
          {items.map((it, i) => (
            <Btn
              key={i}
              tile
              variant={it.big ? "main" : "plain"}
              className={`mbtn ${it.small ? "small" : ""} ${focus === i ? "focus" : ""}`}
              style={{ animationDelay: `${0.5 + i * 0.08}s` }}
              onMouseEnter={() => setFocus(i)}
              sound="none"
              onClick={it.act}
            >
              <span className="mico">{it.icon === "me" ? <Head of={props.profile} s={30} /> : <Ico n={it.icon} s={it.small ? 20 : 30} />}{it.dot && <RedDot />}</span>
              <span className="mtxt">
                <b>{it.label}{it.tag && <i className="mtag">{it.tag}</i>}</b>
              </span>
              <span className="marrow">›</span>
            </Btn>
          ))}
        </nav>
      </div>

      <div className="maincats" aria-label={tr("主角猫", "Main cats")}>
        {MAIN_CATS.map((c, i) => (
          <Btn key={c.id} variant="bare" sound="open" className="mcat" style={{ animationDelay: `${0.9 + i * 0.12}s, ${i * 0.4}s` }} onClick={props.onBonds}>
            <img src={c.src} alt="" />
            <span className="cap">{s.lang === "en" ? c.name : c.zh}{waiting.includes(c.id) && <RedDot />}</span>
          </Btn>
        ))}
      </div>

      {EVENT_ERRORS_BY_THEME.cat.length > 0 && (
        <div className="menu-foot warn">{tr("事件文件有错误（看控制台）", "event files have errors (see console)")}</div>
      )}

      {panel && (
        <div
          className="mpanel-wrap"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              sfx.back();
              setPanel(null);
            }
          }}
        >
          <div className={`mpanel sheet ${panel === "restart" ? "ask" : ""}`}>
            <div className="mpanel-head">
              <h2>{panel === "restart" ? tr("从 1-1 重新开始？", "Start again from 1-1?") : panel === "settings" ? tr("设置", "Settings") : panel === "howto" ? tr("玩法", "How to play") : panel === "profiles" ? tr("我的角色", "My characters") : tr("图鉴", "Codex")}</h2>
              <Btn icon sound="back" onClick={() => setPanel(null)} aria-label={tr("关闭", "Close")} title={tr("关闭", "Close")}>
                ✕
              </Btn>
            </div>
            {panel === "restart" && saved && (
              <div className="askrun">
                <Journey at={saved} />
                <p>{tr(`现在这局打到 ${at}，重新开始就没有了。`, `This run has reached ${at}. Starting again deletes it.`)}</p>
                <div>
                  <Btn variant="danger" onClick={() => start("stage", "cat", false, "new")}>{tr("重新开始", "New run")}</Btn>
                  <Btn sound="back" onClick={() => setPanel(null)}>{tr("留着", "Keep it")}</Btn>
                </div>
              </div>
            )}
            {panel === "settings" && <SettingsPanel settings={s} onChange={change} />}
            {panel === "howto" && <HowTo />}
            {panel === "codex" && <Codex />}
            {panel === "profiles" && (
              <Profiles
                store={props.profiles}
                onSelect={props.onSelectProfile}
                onEdit={props.onEditProfile}
                onDelete={props.onDeleteProfile}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function HowTo() {
  const touch = useTouch();
  return (
    <div className="howto">
      {touch ? (
      <div className="keys">
        <div className="info"><b>{tr("左手", "Left thumb")}</b> <span>{tr("按住屏幕左边拖动，摇杆会出现在手指下", "Hold and drag anywhere on the left: the joystick appears under your thumb")}</span></div>
        <div className="info"><b>{tr("跳", "Jump")}</b> <span>{tr("跳上车、栏杆和屋顶", "Onto cars, fences and roofs")}</span></div>
        <div className="info"><b>{tr("冲刺", "Dash")}</b> <span>{tr("短暂无敌，转满一圈就能再用", "Briefly invincible; ready again when the ring is full")}</span></div>
        <div className="info"><b>{tr("大招", "Power")}</b> <span>{tr("拿到红色能力后出现，亮起来就能放", "Appears with a red power; tap it when it glows")}</span></div>
        <div className="info"><b>{tr("小地图", "Minimap")}</b> <span>{tr("点一下打开大地图", "Tap it to open the big map")}</span></div>
        <div className="info"><b>{tr("暂停键", "Pause")}</b> <span>{tr("看属性、道具和设置", "Stats, items and settings")}</span></div>
      </div>
      ) : (
      <div className="keys">
        <div className="info"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> <span>{tr("移动（按屏幕方向）", "Move (screen directions)")}</span></div>
        <div className="info"><kbd>Space</kbd> <span>{tr("跳跃，可以跳上车、栏杆和屋顶", "Jump, onto cars, fences and roofs")}</span></div>
        <div className="info"><kbd>Shift</kbd> <span>{tr("冲刺，短暂无敌，有冷却", "Dash: briefly invincible, on a cooldown")}</span></div>
        <div className="info"><kbd>1</kbd>–<kbd>4</kbd> <span>{tr("快速选择卡片", "Pick a card")}</span></div>
        <div className="info"><kbd>M</kbd> <span>{tr("打开大地图，看地形和事件", "Open the map: terrain and events")}</span></div>
        <div className="info"><kbd>Esc</kbd> <span>{tr("暂停、属性和道具", "Pause, stats and items")}</span></div>
      </div>
      )}
      <ul>
        <li>{tr("武器自动攻击。最多 5 把，选了就不能换；升级时可以强化已有武器，满级会觉醒。", "Weapons fire automatically. Up to 5, locked once picked; level-ups upgrade them, max level awakens them.")}</li>
        <li>{tr("道具改变玩法，最多 10 个，满了要丢一个才能拿新的。数值靠升级，可以一直加。", "Items change how you play: up to 10, and when full, drop one to take another. Growth comes from level-ups and has no limit.")}</li>
        <li><Rich text={tr("走近地图上标着「{excl}」的东西触发事件，选择会带来奖励或麻烦。小地图会指出它们的方向。", "Walk up to anything marked {excl} to trigger an event: choices bring rewards or trouble. The minimap points to them.")} /></li>
        <li>{tr("车、墙和树会挡住子弹。地面的怪只能绕路，会飞的猫却能追上屋顶。踩着大纸箱一层层跳上去。", "Cars, walls and trees stop bullets. Ground mobs have to walk around, but flying cats follow you onto roofs. Hop up the giant parcels to get there.")}</li>
        <li>{tr("限时任务、精英怪和楼梯上下的高低差都会改变战斗。每一小关 4 分钟后 Boss 登场，打倒它就带着武器和道具进入下一关。", "Timed missions, elites and stairs between levels change the fight. The boss arrives 4 minutes into each level; beat it to take your weapons and items on to the next.")}</li>
      </ul>
    </div>
  );
}

function Profiles(props: { store: ProfileStore; onSelect: (id: string) => void; onEdit: (p: Profile | null) => void; onDelete: (id: string) => void }) {
  const [confirm, setConfirm] = useState<string | null>(null);
  const L = (c: { zh: string; en: string } | undefined) => (c ? tr(c.zh, c.en) : "");
  return (
    <div className="profiles">
      {props.store.list.map((p, i) => {
        const on = p.id === props.store.active;
        const sp = SPECIES.find((s) => s.id === p.species);
        const col = COLORS[p.species][p.color] ?? COLORS[p.species][0];
        const bits = [`hat:${p.hat}`, `eyes:${p.eyes}`, `outfit:${p.outfit}`, `extra:${p.extra}`].filter((id) => !/:(none|normal)$/.test(id));
        return (
          <div key={p.id} className={`pcard info ${on ? "on" : ""}`} style={{ animationDelay: `${i * 0.05}s` }}>
            <div className="pc-av" style={{ background: col?.c }}>
              <Head of={p} s={60} />
            </div>
            <div className="pc-info">
              <b>{p.name || "???"}</b>
              <small>
                {L(sp)} · {L(col)}
              </small>
              <small className="pc-bits">{bits.length ? bits.map((id) => <Ico key={id} n={id} s={30} />) : "—"}</small>
            </div>
            <div className="pc-acts">
              {on ? (
                <span className="pc-badge">{tr("使用中", "Active")}</span>
              ) : (
                <Btn size="sm" onClick={() => props.onSelect(p.id)}>
                  {tr("使用", "Use")}
                </Btn>
              )}
              <Btn icon size="sm" sound="open" onClick={() => props.onEdit(p)} title={tr("编辑", "Edit")}>
                <Ico n="pencil" />
              </Btn>
              {props.store.list.length > 1 && (
                <Btn
                  size="sm"
                  icon={confirm !== p.id}
                  variant={confirm === p.id ? "danger" : "plain"}
                  sound={confirm === p.id ? "back" : "click"}
                  onClick={() => {
                    if (confirm === p.id) {
                      props.onDelete(p.id);
                      setConfirm(null);
                    } else setConfirm(p.id);
                  }}
                  title={tr("删除", "Delete")}
                >
                  {confirm === p.id ? tr("确定删除？", "Delete?") : <Ico n="trash" />}
                </Btn>
              )}
            </div>
          </div>
        );
      })}
      <Btn className="pc-new" sound="open" onClick={() => props.onEdit(null)}>
        ＋ {tr("新建角色", "New character")}
      </Btn>
    </div>
  );
}
