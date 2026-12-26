import { useEffect, useMemo, useState } from "react";
import { saveSettings, type RunStart, type Settings } from "../game/GameHost";
import { EVENT_ERRORS_BY_THEME } from "../game/content/events";
import type { Theme } from "../game/content/theme";
import type { MapMode } from "../game/simulation/mapgen";
import { tr } from "../i18n/lang";
import { Codex } from "./Codex";
import { Leaderboard } from "./Leaderboard";
import { Journey } from "./Journey";
import { loadRun } from "../game/runSave";
import { parseStageRef } from "../game/content/stages";
import { SettingsPanel } from "./Settings";
import { MAIN_CATS } from "./mainCats";
import { TREE_LEVEL } from "../game/content/talents";
import { treeOpen, waitingCats, type Meta } from "../game/meta";
import { COLORS, SPECIES, defaultProfile, type Profile, type ProfileStore } from "../game/render/avatar";
import { Btn, RedDot, Seg } from "./Button";
import { headPhoto } from "./avatarPhoto";
import { Ico, type IcoSize } from "./Ico";
import { IconCat } from "./IconCat";
import { PixelCloud } from "./PixelCloud";
import { Wallet } from "./Wallet";
import { sfx } from "./sfx";

type Panel = null | "ranks" | "settings" | "codex" | "profiles" | "restart";

const TITLE = "INHUMAN";

function Logo() {
  return (
    <h1 className="logo" aria-label={TITLE}>
      <span className="logo-cat"><IconCat /></span>
      <span className="logo-row">
        {["IN", "HUMAN"].map((word, wi) => (
          <span key={wi} className={`lword w${wi}`}>
            {word.split("").map((ch, i) => (
              <span key={i} className="lch" style={{ animationDelay: `${0.04 * (wi * 2 + i)}s` }}>
                {ch}
              </span>
            ))}
          </span>
        ))}
      </span>
      <span className="logo-sub"><span>{tr("简直不是人类 · 猫咪梗生存游戏", "A cat meme survival game")}</span></span>
    </h1>
  );
}

/** The navy sheet on the left: solid under the words, gone before the middle of the screen. */
function Backdrop() {
  return (
    <div className="menu-panel" aria-hidden>
      <PixelCloud className="c1" tops={[4, 4, 5, 7, 7, 8, 8, 8, 7, 5, 5, 6, 6, 5, 3, 3, 2, 1]} />
      <PixelCloud className="c2" tops={[11, 11, 10, 11, 9, 8, 8, 6, 5, 6, 6, 4, 3, 3, 4, 3, 2, 1, 2, 1, 1]} />
      {BITS.map(([x, y, size, color], i) => (
        <i key={i} style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, background: color, animationDelay: `${-i * 0.9}s` }} />
      ))}
    </div>
  );
}
const BITS: [x: number, y: number, size: number, color: string][] = [
  [13, 2, 9, "#4f7bd0"], [20, 5, 8, "#a06be0"], [8, 32, 8, "#52b8f5"], [66, 25, 10, "#ffdb14"], [5, 69, 9, "#44e0fc"], [4, 86, 8, "#3fb5a4"], [17, 93, 8, "#b99cf2"], [54, 8, 7, "#fb357b"], [60, 90, 8, "#44e0fc"],
];

/** A saved character's head, hat and all; a plain cat when there is none yet. */
function Head({ of, s }: { of: Profile | null; s: IcoSize }) {
  const src = useMemo(() => headPhoto(of ?? defaultProfile()), [of]);
  return src ? <img className={`gi s${s}`} src={src} alt="" /> : <Ico n="chonk" s={s} />;
}

interface Entry {
  icon: string;
  label: string;
  act: () => void;
  tag?: string;
  dot?: boolean;
  /** Not open yet; `tag` says when. */
  locked?: boolean;
}

/** An overlay on the running game (App.tsx keeps one GameHost for both), not a page of its own. */
export function MainMenu(props: {
  /** A run is starting: slide away and leave the game on screen. */
  leaving: boolean;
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
  onTalents: () => void;
  onTutorial: () => void;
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
  const go: Entry = at
    ? { icon: "play", label: tr("继续游戏", "Continue"), tag: at, act: () => start("stage", "cat", false, "resume") }
    : { icon: "play", label: tr("开始游戏", "Start game"), act: () => start("stage", "cat", false, "new") };
  const again: Entry | null = at ? { icon: "restart", label: tr("重新开始", "New run"), act: () => open("restart") } : null;
  const refuse = () => {
    sfx.wrong();
    document.querySelector(".mbtn.locked")?.animate([0, -7, 7, -4, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 280 });
  };
  // The KL stage is on hold (2026-12-24): no menu entry, code and content kept. Dev access: ?city&kl
  const rows: Entry[] = [
    treeOpen(props.meta)
      ? { icon: "cat_tree", label: tr("天赋树", "Skill Tree"), act: () => (sfx.open(), props.onTalents()) }
      : { icon: "cat_tree", label: tr("天赋树", "Skill Tree"), tag: `Lv ${TREE_LEVEL}`, locked: true, act: refuse },
    { icon: "paw", label: tr("猫猫小屋", "Cat Corner"), act: () => (sfx.open(), props.onBonds()), dot: waiting.length > 0 },
    { icon: "me", label: tr("我的角色", "My character"), act: () => open("profiles") },
  ];
  const tiles: Entry[] = [
    { icon: "target", label: tr("训练场", "Training"), act: () => start("proto", "cat", true) },
    { icon: "trophy", label: tr("排行榜", "Leaderboard"), act: () => open("ranks") },
    { icon: "book", label: tr("图鉴", "Inhumandex"), act: () => open("codex") },
    { icon: "help", label: tr("玩法", "How to play"), act: () => (sfx.start(), props.onTutorial()) },
    { icon: "gear", label: tr("设置", "Settings"), act: () => open("settings") },
  ];
  /** Everything the arrow keys walk through, top to bottom. */
  const items = [go, ...(again ? [again] : []), ...rows, ...tiles];
  const entry = (it: Entry, kind: "go" | "again" | "row" | "tile") => {
    const i = items.indexOf(it);
    return (
      <Btn
        key={it.icon}
        tile
        variant={kind === "go" ? "main" : "plain"}
        className={`mbtn ${kind} ${it.locked ? "locked" : ""} ${focus === i ? "focus" : ""}`}
        style={{ animationDelay: `${0.35 + i * 0.06}s` }}
        onMouseEnter={() => setFocus(i)}
        sound="none"
        onClick={it.act}
        aria-disabled={it.locked}
        title={kind === "again" ? it.label : undefined}
        aria-label={kind === "again" ? it.label : undefined}
      >
        <span className="mico">{it.icon === "me" ? <Head of={props.profile} s={30} /> : it.icon === "play" ? <PlayMark /> : <Ico n={it.icon} s={30} />}{it.dot && <RedDot />}{it.locked && <Ico n="lock" className="mlock" />}</span>
        {kind !== "again" && <b className="mtxt">{it.label}{it.tag && <i className="mtag">{it.tag}</i>}</b>}
        {((kind === "go" && !it.tag) || (kind === "row" && !it.locked)) && <Chevron n={kind === "go" ? 2 : 1} />}
      </Btn>
    );
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (props.leaving) return;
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
    <div className={`menu2 ${s.lang} ${props.leaving ? "leaving" : ""}`} inert={props.leaving}>
      <Backdrop />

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
          <div className="menu-go">
            {entry(go, "go")}
            {again && entry(again, "again")}
            <svg className="menu-shine" viewBox="0 0 48 48" aria-hidden><path d="M8 20L4 4M22 24L32 8M30 36L45 30" /></svg>
          </div>
          {rows.map((it) => entry(it, "row"))}
          <div className="menu-tiles">{tiles.map((it) => entry(it, "tile"))}</div>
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
              <h2>{panel === "restart" ? tr("从 1-1 重新开始？", "Start over from 1-1?") : panel === "settings" ? tr("设置", "Settings") : panel === "ranks" ? tr("排行榜", "Leaderboard") : panel === "profiles" ? tr("我的角色", "My characters") : tr("图鉴", "Inhumandex")}</h2>
              <Btn icon sound="back" onClick={() => setPanel(null)} aria-label={tr("关闭", "Close")} title={tr("关闭", "Close")}>
                ✕
              </Btn>
            </div>
            {panel === "restart" && saved && (
              <div className="askrun">
                <Journey at={saved} />
                <p>{tr(`现在这局打到 ${at}，重新开始就没有了。`, `This run has reached ${at}. Starting over wipes it.`)}</p>
                <div>
                  <Btn variant="danger" onClick={() => start("stage", "cat", false, "new")}>{tr("重新开始", "New run")}</Btn>
                  <Btn sound="back" onClick={() => setPanel(null)}>{tr("留着", "Keep it")}</Btn>
                </div>
              </div>
            )}
            {panel === "settings" && <SettingsPanel settings={s} onChange={change} />}
            {panel === "ranks" && <Leaderboard />}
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

const PlayMark = () => <svg className="mplay" viewBox="0 0 40 44" aria-hidden><path d="M6 6L34 22L6 38Z" /></svg>;
const Chevron = ({ n }: { n: number }) => <svg className="marrow" viewBox={`0 0 ${n * 14 + 4} 24`} style={{ width: n * 14 + 4 }} aria-hidden>{Array.from({ length: n }, (_, i) => <path key={i} d={`M${4 + i * 14} 4L${12 + i * 14} 12L${4 + i * 14} 20`} />)}</svg>;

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
