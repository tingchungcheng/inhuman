import { useEffect, useRef, useState } from "react";
import { GameHost, saveSettings, type Settings } from "../game/GameHost";
import { EVENTS_BY_THEME, EVENT_ERRORS_BY_THEME } from "../game/content/events";
import type { Theme } from "../game/content/theme";
import { WEAPONS } from "../game/content/weapons";
import { ITEMS } from "../game/content/items";
import { ENEMIES } from "../game/content/enemies";
import type { StatKey } from "../game/content/types";
import type { MapMode } from "../game/simulation/mapgen";
import { tr } from "../i18n/lang";
import { enemyColor, weaponColor, enemyName, itemDesc, itemName, statsText, weaponDesc, weaponGlyph, weaponName } from "../i18n/content";
import { SettingsPanel } from "./Settings";
import { MAIN_CATS } from "./mainCats";
import type { Meta } from "../game/meta";
import { weaponGif } from "../game/render/weaponSprites";
import { COLORS, EXTRAS, EYES, HATS, OUTFITS, SPECIES, type Profile, type ProfileStore } from "../game/render/avatar";
import { Btn, Seg } from "./Button";
import { Wallet } from "./Wallet";
import { sfx } from "./sfx";
import { useTouch } from "./touch";

type Panel = null | "settings" | "howto" | "codex" | "profiles";

const TITLE = "INHUMAN";

/** The game plays itself behind the menu (attract mode). */
function DemoBackground(props: { settings: Settings }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    let host: GameHost | null = null;
    try {
      host = new GameHost(ref.current, { ...props.settings, screenShake: false }, 20261221, "city", { demo: true, theme: "cat" });
    } catch {
      host = null; // no WebGL: the CSS skyline below still shows
    }
    return () => host?.dispose();
    // The demo is created once; it ignores later settings changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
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

export function MainMenu(props: {
  settings: Settings;
  profile: Profile | null;
  profiles: ProfileStore;
  onEditProfile: (p: Profile | null) => void;
  onSelectProfile: (id: string) => void;
  onDeleteProfile: (id: string) => void;
  onSettings: (s: Settings) => void;
  onStart: (mode: MapMode, theme: Theme, training: boolean) => void;
  meta: Meta;
  onBonds: () => void;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  const [focus, setFocus] = useState(0);
  const change = (s: Settings) => {
    saveSettings(s);
    props.onSettings(s);
  };

  const start = (mode: MapMode, theme: Theme, training = false) => {
    sfx.start();
    props.onStart(mode, theme, training);
  };
  const open = (p: Panel) => {
    sfx.open();
    setPanel(p);
  };

  const items = [
    { icon: "▶", label: tr("开始游戏", "Start game"), sub: tr("猫咪梗关卡", "Cat meme stage"), act: () => start("city", "cat"), big: true },
    // The KL stage is on hold (2026-12-24): no menu entry, code and content kept. Dev access: ?city&kl
    { icon: "🐾", label: tr("猫猫小屋", "Cat corner"), sub: tr("4 只主角猫的亲密度与奖励", "Your bond with the 4 main cats"), act: () => (sfx.open(), props.onBonds()) },
    {
      icon: SPECIES.find((x) => x.id === props.profile?.species)?.icon ?? "☺",
      label: tr("我的角色", "My character"),
      sub: props.profile?.name || tr("还没创建", "Not created yet"),
      act: () => open("profiles"),
    },
    { icon: "🎯", label: tr("训练场", "Training"), sub: tr("自由搭配，马上试", "Try any loadout"), act: () => start("proto", "cat", true), small: true },
    { icon: "▤", label: tr("图鉴", "Codex"), sub: tr(`${WEAPONS.length} 武器 · ${ITEMS.length} 道具`, `${WEAPONS.length} weapons · ${ITEMS.length} items`), act: () => open("codex"), small: true },
    { icon: "?", label: tr("玩法", "How to play"), sub: tr("操作与规则", "Controls and rules"), act: () => open("howto"), small: true },
    { icon: "⚙", label: tr("设置", "Settings"), sub: tr("语言 · 画面 · 声音", "Language · graphics · sound"), act: () => open("settings"), small: true },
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
            <span>{SPECIES.find((x) => x.id === props.profile!.species)?.icon}</span>
            <span className="pc-name">{props.profile.name}</span>
          </Btn>
        )}
        <Seg value={s.lang} label={tr("语言", "Language")} options={[{ v: "zh", label: "中文" }, { v: "en", label: "EN" }]} onChange={(lang) => change({ ...s, lang })} />
        <Btn icon onClick={() => change({ ...s, muted: !s.muted })} aria-pressed={s.muted} aria-label={tr("静音", "Mute")} title={s.muted ? tr("打开声音", "Unmute") : tr("静音", "Mute")}>
          {s.muted ? "🔇" : "🔊"}
        </Btn>
      </div>

      <div className="menu-main">
        <Logo />
        <p className="menu-tag">{tr("撑过 8 分钟，打倒「动物医院院长」。武器会自动攻击，你只要走位。", "Survive 8 minutes and defeat the Chief Vet. Weapons fire on their own: you just move.")}</p>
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
              <span className="mico">{it.icon}</span>
              <span className="mtxt">
                <b>{it.label}</b>
                <small>{it.sub}</small>
              </span>
              <span className="marrow">›</span>
            </Btn>
          ))}
        </nav>
        <div className="menu-hint">
          <kbd>↑</kbd>
          <kbd>↓</kbd> {tr("选择", "select")} · <kbd>Enter</kbd> {tr("确认", "confirm")}
        </div>
      </div>

      <div className="maincats" aria-label={tr("主角猫", "Main cats")}>
        {MAIN_CATS.map((c, i) => (
          <Btn key={c.id} variant="bare" sound="open" className="mcat" style={{ animationDelay: `${0.9 + i * 0.12}s, ${i * 0.4}s` }} onClick={props.onBonds}>
            <img src={c.src} alt="" />
            <span className="cap">{s.lang === "en" ? c.name : c.zh}</span>
          </Btn>
        ))}
      </div>

      <div className="menu-foot">
        {tr(
          `${EVENTS_BY_THEME.cat.length} 个猫咪事件`,
          `${EVENTS_BY_THEME.cat.length} cat events`,
        )}
        {EVENT_ERRORS_BY_THEME.cat.length > 0 && (
          <span className="warn"> · {tr("事件文件有错误（看控制台）", "event files have errors (see console)")}</span>
        )}
      </div>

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
          <div className="mpanel sheet">
            <div className="mpanel-head">
              <h2>{panel === "settings" ? tr("设置", "Settings") : panel === "howto" ? tr("玩法", "How to play") : panel === "profiles" ? tr("我的角色", "My characters") : tr("图鉴", "Codex")}</h2>
              <Btn icon sound="back" onClick={() => setPanel(null)} aria-label={tr("关闭", "Close")} title={tr("关闭", "Close")}>
                ✕
              </Btn>
            </div>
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
        <li>{tr("道具最多 10 个，每个都有取舍。满了要丢一个才能拿新的。", "Up to 10 items, each with a trade-off. When full, drop one to take another.")}</li>
        <li>{tr("走近地图上标着「❗」的东西触发事件，选择会带来奖励或麻烦。小地图会指出它们的方向。", "Walk up to anything marked ❗ to trigger an event: choices bring rewards or trouble. The minimap points to them.")}</li>
        <li>{tr("车、墙和树会挡住子弹。地面的怪只能绕路，会飞的猫却能追上屋顶。踩着大纸箱一层层跳上去。", "Cars, walls and trees stop bullets. Ground mobs have to walk around, but flying cats follow you onto roofs. Hop up the giant parcels to get there.")}</li>
        <li>{tr("限时任务、精英怪和楼梯上下的高低差都会改变战斗。8 分钟时 Boss 登场。", "Timed missions, elites and stairs between levels change the fight. The boss arrives at 8:00.")}</li>
      </ul>
    </div>
  );
}

function Codex() {
  const [tab, setTab] = useState<"weapons" | "items" | "enemies">("weapons");
  const statLine = (stats: Partial<Record<StatKey, number>>) =>
    statsText(stats);
  return (
    <div className="codex">
      <Seg
        value={tab}
        options={[
          { v: "weapons", label: tr("武器", "Weapons") },
          { v: "items", label: tr("道具", "Items") },
          { v: "enemies", label: tr("敌人", "Enemies") },
        ]}
        onChange={setTab}
      />
      <div className="cgrid" key={tab}>
        {tab === "weapons" &&
          WEAPONS.map((w, i) => (
            <div key={w.id} className="ccard info" style={{ borderLeftColor: weaponColor(w), animationDelay: `${i * 0.025}s` }}>
              {weaponGif(w.id) ? <img className="cgif" src={weaponGif(w.id)} alt="" /> : <span className="cglyph" style={{ color: weaponColor(w) }}>{weaponGlyph(w)}</span>}
              <b>{weaponName(w)}</b>
              <small>{weaponDesc(w)}</small>
            </div>
          ))}
        {tab === "items" &&
          ITEMS.map((it, i) => (
            <div key={it.id} className={`ccard info ${it.cursed ? "cursed" : ""}`} style={{ animationDelay: `${i * 0.025}s` }}>
              <b>{itemName(it)}</b>
              <small>{itemDesc(it)}</small>
              <small className="statline">{statLine(it.stats)}</small>
            </div>
          ))}
        {tab === "enemies" &&
          ENEMIES.map((e, i) => (
            <div key={e.id} className="ccard info" style={{ borderLeftColor: enemyColor(e), animationDelay: `${i * 0.025}s` }}>
              <span className="cdot" style={{ background: enemyColor(e) }} />
              <b>{enemyName(e)}</b>
              <small>
                HP {e.hp} · {tr("速度", "Speed")} {e.speed}
                {e.hover !== undefined && ` · ${tr("会飞", "flies")}`}
              </small>
            </div>
          ))}
      </div>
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
        const bits = [HATS.find((x) => x.id === p.hat), EYES.find((x) => x.id === p.eyes), OUTFITS.find((x) => x.id === p.outfit), EXTRAS.find((x) => x.id === p.extra)]
          .filter((x) => x && x.id !== "none" && x.id !== "normal")
          .map((x) => x!.icon)
          .join(" ");
        return (
          <div key={p.id} className={`pcard info ${on ? "on" : ""}`} style={{ animationDelay: `${i * 0.05}s` }}>
            <div className="pc-av" style={{ background: col?.c }}>
              <span>{sp?.icon}</span>
            </div>
            <div className="pc-info">
              <b>{p.name || "???"}</b>
              <small>
                {L(sp)} · {L(col)}
              </small>
              <small className="pc-bits">{bits || "—"}</small>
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
                ✎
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
                  {confirm === p.id ? tr("确定删除？", "Delete?") : "🗑"}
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
