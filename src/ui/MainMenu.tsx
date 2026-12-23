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
import { enemyColor, weaponColor, enemyName, itemDesc, itemName, statLabel, weaponDesc, weaponGlyph, weaponName } from "../i18n/content";
import { SettingsPanel } from "./Settings";
import { MAIN_CATS } from "./mainCats";
import { MAX_LEVEL, xpToNextLevel, type Meta } from "../game/meta";
import { weaponGif } from "../game/render/weaponSprites";
import { COLORS, EXTRAS, EYES, HATS, OUTFITS, SPECIES, type Profile, type ProfileStore } from "../game/render/avatar";
import { setVolume, sfx } from "./sfx";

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
  onStart: (mode: MapMode, theme: Theme) => void;
  meta: Meta;
  onBonds: () => void;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  const [focus, setFocus] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const change = (s: Settings) => {
    saveSettings(s);
    setVolume(s.volume);
    props.onSettings(s);
  };
  useEffect(() => setVolume(props.settings.volume), [props.settings.volume]);

  const start = (mode: MapMode, theme: Theme) => {
    sfx.start();
    setLeaving(true);
    setTimeout(() => props.onStart(mode, theme), 450);
  };
  const open = (p: Panel) => {
    sfx.open();
    setPanel(p);
  };

  const items = [
    { icon: "▶", label: tr("开始游戏", "Start game"), sub: tr("猫咪梗关卡 · KL City District", "Cat meme stage · KL City District"), act: () => start("city", "cat"), big: true },
    { icon: "★", label: tr("KL 梗关卡", "KL meme stage"), sub: tr("原来的马来西亚梗", "The original Malaysian memes"), act: () => start("city", "kl") },
    { icon: "💗", label: tr("猫猫羁绊", "Cat bonds"), sub: tr("4 只主角猫的好感与奖励", "Affection and rewards of the 4 main cats"), act: () => (sfx.open(), props.onBonds()) },
    {
      icon: SPECIES.find((x) => x.id === props.profile?.species)?.icon ?? "☺",
      label: tr("我的角色", "My character"),
      sub: props.profile?.name || tr("还没创建", "Not created yet"),
      act: () => open("profiles"),
    },
    { icon: "◆", label: tr("测试区", "Test area"), sub: tr("视觉原型", "Visual prototype"), act: () => start("proto", "cat"), small: true },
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
    <div className={`menu2 ${leaving ? "leaving" : ""}`}>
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
        <span className="wallet-chip" title={tr(`玩家等级 ${props.meta.level} · 经验 ${props.meta.xp}/${xpToNextLevel(props.meta.level)}`, `Player level ${props.meta.level} · XP ${props.meta.xp}/${xpToNextLevel(props.meta.level)}`)}>
          <span>Lv <b>{props.meta.level}</b></span>
          <span className="mini-xp"><i style={{ width: `${props.meta.level >= MAX_LEVEL ? 100 : (props.meta.xp / xpToNextLevel(props.meta.level)) * 100}%` }} /></span>
          <span>🪙 <b>{props.meta.coins}</b></span>
        </span>
        {props.profile && (
          <button className="profchip" onMouseEnter={sfx.hover} onClick={() => open("profiles")} title={tr("切换 / 编辑角色", "Switch or edit character")}>
            <span className="pc-ico">{SPECIES.find((x) => x.id === props.profile!.species)?.icon}</span>
            <span className="pc-name">{props.profile.name}</span>
            <span className="pc-edit">✎</span>
          </button>
        )}
        <button
          className="langpill"
          onMouseEnter={sfx.hover}
          onClick={() => {
            sfx.click();
            change({ ...s, lang: s.lang === "zh" ? "en" : "zh" });
          }}
          aria-label={tr("切换语言", "Switch language")}
        >
          <span className={s.lang === "zh" ? "on" : ""}>中文</span>
          <span className={s.lang === "en" ? "on" : ""}>EN</span>
        </button>
        <button
          className="iconbtn2"
          onMouseEnter={sfx.hover}
          onClick={() => change({ ...s, volume: s.volume > 0 ? 0 : 0.6 })}
          aria-label={tr("声音", "Sound")}
          title={tr("声音", "Sound")}
        >
          {s.volume > 0 ? "🔊" : "🔇"}
        </button>
      </div>

      <div className="menu-main">
        <Logo />
        <p className="menu-tag">{tr("撑过 8 分钟，打倒「动物医院院长」。武器会自动攻击，你只要走位。", "Survive 8 minutes and defeat the Chief Vet. Weapons fire on their own: you just move.")}</p>
        <nav className="menu-nav">
          {items.map((it, i) => (
            <button
              key={i}
              className={`mbtn ${it.big ? "primary" : ""} ${it.small ? "small" : ""} ${focus === i ? "focus" : ""}`}
              style={{ animationDelay: `${0.5 + i * 0.08}s` }}
              onMouseEnter={() => {
                if (focus !== i) sfx.hover();
                setFocus(i);
              }}
              onClick={() => {
                sfx.click();
                it.act();
              }}
            >
              <span className="mico">{it.icon}</span>
              <span className="mtxt">
                <b>{it.label}</b>
                <small>{it.sub}</small>
              </span>
              <span className="marrow">›</span>
            </button>
          ))}
        </nav>
        <div className="menu-hint">
          <kbd>↑</kbd>
          <kbd>↓</kbd> {tr("选择", "select")} · <kbd>Enter</kbd> {tr("确认", "confirm")}
        </div>
      </div>

      <div className="maincats" aria-label={tr("主角猫", "Main cats")}>
        {MAIN_CATS.map((c, i) => (
          <figure key={c.id} className="mcat" style={{ animationDelay: `${0.9 + i * 0.12}s, ${i * 0.4}s`, cursor: "pointer" }} onMouseEnter={sfx.hover} onClick={() => (sfx.open(), props.onBonds())}>
            <img src={c.src} alt={c.name} />
            <figcaption>{c.name}</figcaption>
          </figure>
        ))}
      </div>

      <div className="menu-foot">
        {tr(
          `${EVENTS_BY_THEME.cat.length} 个猫咪事件 · ${EVENTS_BY_THEME.kl.length} 个 KL 事件`,
          `${EVENTS_BY_THEME.cat.length} cat events · ${EVENTS_BY_THEME.kl.length} KL events`,
        )}
        {[...EVENT_ERRORS_BY_THEME.cat, ...EVENT_ERRORS_BY_THEME.kl].length > 0 && (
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
          <div className="mpanel">
            <div className="mpanel-head">
              <h2>{panel === "settings" ? tr("设置", "Settings") : panel === "howto" ? tr("玩法", "How to play") : panel === "profiles" ? tr("我的角色", "My characters") : tr("图鉴", "Codex")}</h2>
              <button
                className="close"
                onClick={() => {
                  sfx.back();
                  setPanel(null);
                }}
                aria-label={tr("关闭", "Close")}
              >
                ✕
              </button>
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
  return (
    <div className="howto">
      <div className="keys">
        <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> {tr("移动（按屏幕方向）", "Move (screen directions)")}</div>
        <div><kbd>Space</kbd> / <kbd>Shift</kbd> {tr("冲刺，短暂无敌", "Dash, briefly invincible")}</div>
        <div><kbd>1</kbd>–<kbd>4</kbd> {tr("快速选择卡片", "Pick a card")}</div>
        <div><kbd>Esc</kbd> {tr("暂停、属性和道具", "Pause, stats and items")}</div>
      </div>
      <ul>
        <li>{tr("武器自动攻击。最多 5 把，选了就不能换；升级时可以强化已有武器，满级会觉醒。", "Weapons fire automatically. Up to 5, locked once picked; level-ups upgrade them, max level awakens them.")}</li>
        <li>{tr("道具最多 10 个，每个都有取舍。满了要丢一个才能拿新的。", "Up to 10 items, each with a trade-off. When full, drop one to take another.")}</li>
        <li>{tr("走进地图上发光的「！」触发事件，选择会带来奖励或麻烦。", "Walk into a glowing “!” to trigger an event: choices bring rewards or trouble.")}</li>
        <li>{tr("限时任务、精英怪和楼梯上下的高低差都会改变战斗。8 分钟时 Boss 登场。", "Timed missions, elites and stairs between levels change the fight. The boss arrives at 8:00.")}</li>
      </ul>
    </div>
  );
}

function Codex() {
  const [tab, setTab] = useState<"weapons" | "items" | "enemies">("weapons");
  const statLine = (stats: Partial<Record<StatKey, number>>) =>
    (Object.entries(stats) as [StatKey, number][]).map(([k, v]) => `${statLabel(k)} ${v > 0 ? "+" : ""}${v}`).join("  ");
  return (
    <div className="codex">
      <div className="tabs">
        {(["weapons", "items", "enemies"] as const).map((t) => (
          <button
            key={t}
            className={tab === t ? "on" : ""}
            onMouseEnter={sfx.hover}
            onClick={() => {
              sfx.click();
              setTab(t);
            }}
          >
            {t === "weapons" ? tr("武器", "Weapons") : t === "items" ? tr("道具", "Items") : tr("敌人", "Enemies")}
          </button>
        ))}
      </div>
      <div className="cgrid" key={tab}>
        {tab === "weapons" &&
          WEAPONS.map((w, i) => (
            <div key={w.id} className="ccard" style={{ borderColor: weaponColor(w), animationDelay: `${i * 0.025}s` }}>
              {weaponGif(w.id) ? <img className="cgif" src={weaponGif(w.id)} alt="" /> : <span className="cglyph" style={{ color: weaponColor(w) }}>{weaponGlyph(w)}</span>}
              <b>{weaponName(w)}</b>
              <small>{weaponDesc(w)}</small>
            </div>
          ))}
        {tab === "items" &&
          ITEMS.map((it, i) => (
            <div key={it.id} className={`ccard ${it.cursed ? "cursed" : ""}`} style={{ animationDelay: `${i * 0.025}s` }}>
              <b>{itemName(it)}</b>
              <small>{itemDesc(it)}</small>
              <small className="statline">{statLine(it.stats)}</small>
            </div>
          ))}
        {tab === "enemies" &&
          ENEMIES.map((e, i) => (
            <div key={e.id} className="ccard" style={{ borderColor: enemyColor(e), animationDelay: `${i * 0.025}s` }}>
              <span className="cdot" style={{ background: enemyColor(e) }} />
              <b>{enemyName(e)}</b>
              <small>
                HP {e.hp} · {tr("速度", "Speed")} {e.speed}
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
          <div key={p.id} className={`pcard ${on ? "on" : ""}`} style={{ animationDelay: `${i * 0.05}s` }}>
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
                <button
                  className="pc-use"
                  onClick={() => {
                    sfx.click();
                    props.onSelect(p.id);
                  }}
                >
                  {tr("使用", "Use")}
                </button>
              )}
              <button
                onClick={() => {
                  sfx.open();
                  props.onEdit(p);
                }}
                title={tr("编辑", "Edit")}
              >
                ✎
              </button>
              {props.store.list.length > 1 && (
                <button
                  className={confirm === p.id ? "pc-del sure" : "pc-del"}
                  onClick={() => {
                    if (confirm === p.id) {
                      sfx.back();
                      props.onDelete(p.id);
                      setConfirm(null);
                    } else setConfirm(p.id);
                  }}
                  title={tr("删除", "Delete")}
                >
                  {confirm === p.id ? tr("确定删除？", "Delete?") : "🗑"}
                </button>
              )}
            </div>
          </div>
        );
      })}
      <button
        className="pcard new"
        onClick={() => {
          sfx.open();
          props.onEdit(null);
        }}
      >
        <span className="pc-plus">＋</span>
        <b>{tr("新建角色", "New character")}</b>
      </button>
    </div>
  );
}
