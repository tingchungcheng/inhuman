import { useEffect, useMemo, useRef, useState } from "react";
import { COLORS, EXTRAS, EYES, HATS, NAME_IDEAS, OUTFITS, SPECIES, buildAvatar, defaultProfile, type Choice, type Profile } from "../game/render/avatar";
import type { Settings } from "../game/GameHost";
import { getLang, tr } from "../i18n/lang";
import { AvatarPreview, type Focus } from "./avatarPreview";
import { Btn } from "./Button";
import { Ico, Rich } from "./Ico";
import { SettingsPanel } from "./Settings";
import { plainText } from "../game/render/icons";
import { sfx } from "./sfx";
import { buy, isUnlocked, lockOf, STAGE_NAMES, type Meta } from "../game/meta";
import { CAT_BY_ID } from "./mainCats";

interface Step {
  key: "species" | "color" | "hat" | "eyes" | "outfit" | "extra" | "name";
  zh: string;
  en: string;
  focus: Focus;
  hintZh: string;
  hintEn: string;
}

const STEPS: Step[] = [
  { key: "species", zh: "物种", en: "Species", focus: "full", hintZh: "你今天想当什么？", hintEn: "What do you want to be today?" },
  { key: "color", zh: "颜色", en: "Colour", focus: "full", hintZh: "选一个你喜欢的颜色", hintEn: "Pick a colour you like" },
  { key: "hat", zh: "头饰", en: "Headwear", focus: "head", hintZh: "越蠢越好", hintEn: "The sillier the better" },
  { key: "eyes", zh: "眼睛", en: "Eyes", focus: "face", hintZh: "灵魂之窗", hintEn: "Windows to the soul" },
  { key: "outfit", zh: "衣服", en: "Outfit", focus: "body", hintZh: "今天穿什么出门", hintEn: "What's today's look?" },
  { key: "extra", zh: "嘴巴 / 手上", en: "Mouth / hand", focus: "full", hintZh: "最后一点灵魂", hintEn: "One last bit of personality" },
  { key: "name", zh: "名字", en: "Name", focus: "full", hintZh: "大家要怎么叫你？", hintEn: "What should we call you?" },
];

/** Everything before the name. */
const LOOKS = STEPS.filter((s) => s.key !== "name").map((s) => s.key);

const label = (c: { zh: string; en: string }) => (getLang() === "en" ? c.en : c.zh);

export function CharacterCreator(props: { initial: Profile | null; settings: Settings; onSettings: (s: Settings) => void; onDone: (p: Profile) => void; onCancel?: () => void; meta: Meta; onMeta: (m: Meta) => void }) {
  const meta = props.meta;
  const { settings, onSettings } = props;
  const free = (slot: string, id: string) => isUnlocked(meta, `${slot}:${id}`);
  const [p, setP] = useState<Profile>(props.initial ?? defaultProfile());
  const [step, setStep] = useState(0);
  /** Steps with a tick: chosen, passed with Next, or filled in by Random. */
  const [done, setDone] = useState<ReadonlySet<Step["key"]>>(new Set());
  const [showSettings, setShowSettings] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<AvatarPreview | null>(null);
  const cur = STEPS[step]!;
  const model = useMemo(() => buildAvatar(p), [p]);

  useEffect(() => {
    if (!hostRef.current) return;
    let pv: AvatarPreview | null = null;
    try {
      pv = new AvatarPreview(hostRef.current);
    } catch {
      pv = null; // no WebGL
    }
    previewRef.current = pv;
    return () => {
      pv?.dispose();
      previewRef.current = null;
    };
  }, []);
  useEffect(() => previewRef.current?.setModel(model), [model]);
  useEffect(() => previewRef.current?.setFocus(cur.focus), [cur.focus]);

  const closeSettings = () => {
    sfx.back();
    setShowSettings(false);
  };
  useEffect(() => {
    if (!showSettings) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && closeSettings();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [showSettings]);

  const set = (patch: Partial<Profile>) => setP((old) => ({ ...old, ...patch }));
  /** A choice on the step that is open. */
  const pick = (patch: Partial<Profile>) => {
    set(patch);
    setDone((old) => new Set(old).add(cur.key));
  };
  const go = (d: number) => {
    let n = step + d;
    if (d > 0) {
      const ticked = new Set(done).add(cur.key);
      setDone(ticked);
      // nothing left to choose: straight to the name
      if (cur.key !== "name" && LOOKS.every((k) => ticked.has(k))) n = STEPS.length - 1;
    }
    if (n < 0) return;
    if (n >= STEPS.length) {
      sfx.start();
      props.onDone({ ...p, name: p.name.trim() || NAME_IDEAS[getLang()][0]! });
      return;
    }
    d > 0 ? sfx.open() : sfx.back();
    setStep(n);
  };
  const randomize = () => {
    const r = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]!;
    const species = r(SPECIES).id;
    setDone(new Set(LOOKS));
    setP((old) => ({
      ...old,
      species,
      color: Math.floor(Math.random() * COLORS[species].length),
      hat: r(HATS.filter((c) => free("hat", c.id))).id,
      eyes: r(EYES.filter((c) => free("eyes", c.id))).id,
      outfit: r(OUTFITS.filter((c) => free("outfit", c.id))).id,
      extra: r(EXTRAS.filter((c) => free("extra", c.id))).id,
    }));
  };

  const lockText = (id: string): string => {
    const l = lockOf(id);
    if (!l) return "";
    if (l.kind === "level") return tr(`{lock} 玩家 Lv${l.level}`, `{lock} Player Lv${l.level}`);
    if (l.kind === "cat" && meta.bestStage[l.cat] >= l.stage) return tr("{gift} 去猫猫小屋领取", "{gift} Claim it in the Cat Corner");
    if (l.kind === "cat") return tr(`{lock} ${CAT_BY_ID[l.cat].zh} 亲密度「${STAGE_NAMES[l.stage]!.zh}」`, `{lock} ${CAT_BY_ID[l.cat].name}: ${STAGE_NAMES[l.stage]!.en}`);
    if (l.kind === "promo") return tr("{lock} 大老板给你升职", "{lock} Get promoted by the Big Boss");
    return `{coin} ${l.price}`;
  };
  const grid = (list: Choice[], value: string, key: "hat" | "eyes" | "outfit" | "extra") => (
    <div className="cc-grid">
      {list.map((c, i) => {
        const id = `${key}:${c.id}`;
        const open = isUnlocked(meta, id);
        const l = lockOf(id);
        const buyable = !open && l?.kind === "coins" && meta.coins >= l.price;
        return (
          <Btn
            key={c.id}
            tile
            on={value === c.id}
            sound={open ? "click" : "none"}
            className={`cc-opt ${open ? "" : "locked"} ${buyable ? "buyable" : ""}`}
            style={{ animationDelay: `${i * 0.03}s` }}
            title={open ? undefined : plainText(lockText(id))}
            onClick={() => {
              if (open) return pick({ [key]: c.id });
              const after = buy(meta, id);
              if (after) {
                sfx.start();
                props.onMeta(after);
                pick({ [key]: c.id });
              } else sfx.back();
            }}
          >
            <Ico n={id} s={60} className="cc-ico" />
            <span>{label(c)}</span>
            {!open && <span className="lock"><Rich text={buyable ? tr(`解锁 {coin}${l?.kind === "coins" ? l.price : ""}`, `Unlock {coin}${l?.kind === "coins" ? l.price : ""}`) : lockText(id)} /></span>}
          </Btn>
        );
      })}
    </div>
  );

  return (
    <div className="cc">
      <div className="cc-stage">
        <div className="cc-bg" aria-hidden />
        <div className="cc-canvas" ref={hostRef} />
        <div className={`cc-spot ${cur.focus}`} aria-hidden />
        <div className="cc-nameplate sheet">
          <b>{p.name.trim() || "???"}</b>
          <small>{label(SPECIES.find((s) => s.id === p.species)!)}</small>
        </div>
        <div className="cc-tools">
          <Btn icon sound="open" onClick={() => setShowSettings(true)} aria-haspopup="dialog" aria-label={tr("设置", "Settings")} title={tr("设置", "Settings")}>
            <Ico n="gear" />
          </Btn>
          <div className={`cc-volume ${settings.muted ? "off" : ""}`}>
            <Btn icon variant="bare" onClick={() => onSettings({ ...settings, muted: !settings.muted })} aria-pressed={settings.muted} aria-label={tr("静音", "Mute")} title={settings.muted ? tr("打开声音", "Unmute") : tr("静音", "Mute")}>
              <Ico n={settings.muted ? "mute" : "sound"} />
            </Btn>
            <div className="slider">
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                aria-label={tr("音乐音量", "Music volume")}
                title={tr("音乐音量", "Music volume")}
                value={Math.round(settings.musicVolume * 100)}
                onChange={(e) => onSettings({ ...settings, musicVolume: Number(e.target.value) / 100, muted: false })}
              />
            </div>
          </div>
        </div>
        <div className="cc-drag"><Ico n="restart" /> {tr("拖动旋转", "Drag to rotate")}</div>
      </div>

      <div className="cc-panel">
        <div className="cc-head">
          <h2>{props.initial ? tr("编辑角色", "Edit character") : tr("创建你的角色", "Create your character")}</h2>
          <span className="cc-wallet"><Ico n="coin" /> {meta.coins}</span>
          <Btn size="sm" sound="start" onClick={randomize} title={tr("随机", "Randomise")}>
            <Ico n="dice" /> {tr("随机", "Random")}
          </Btn>
        </div>
        <div className="cc-steps">
          {STEPS.map((s, i) => (
            <Btn
              key={s.key}
              size="sm"
              on={i === step}
              className={`cc-step ${done.has(s.key) ? "done" : ""}`}
              onClick={() => setStep(i)}
            >
              <i>{done.has(s.key) ? "✓" : i + 1}</i>
              <span>{label(s)}</span>
            </Btn>
          ))}
        </div>

        <div className="cc-body" key={cur.key}>
          <h3>{label(cur)}</h3>
          <p className="cc-hint">{getLang() === "en" ? cur.hintEn : cur.hintZh}</p>

          {cur.key === "species" && (
            <div className="cc-grid big">
              {SPECIES.map((s, i) => (
                <Btn
                  key={s.id}
                  tile
                  on={p.species === s.id}
                  className="cc-opt"
                  style={{ animationDelay: `${i * 0.04}s` }}
                  onClick={() => pick({ species: s.id, color: 0 })}
                >
                  <Ico n={`species:${s.id}`} s={60} className="cc-ico" />
                  <span>{label(s)}</span>
                </Btn>
              ))}
            </div>
          )}
          {cur.key === "color" && (
            <div className="cc-swatches">
              {COLORS[p.species].map((c, i) => (
                <Btn
                  key={c.c}
                  tile
                  on={p.color === i}
                  className="cc-sw"
                  style={{ animationDelay: `${i * 0.03}s` }}
                  onClick={() => pick({ color: i })}
                >
                  <span className="dot" style={{ background: c.c }} />
                  <span>{label(c)}</span>
                </Btn>
              ))}
            </div>
          )}
          {cur.key === "hat" && grid(HATS, p.hat, "hat")}
          {cur.key === "eyes" && grid(EYES, p.eyes, "eyes")}
          {cur.key === "outfit" && grid(OUTFITS, p.outfit, "outfit")}
          {cur.key === "extra" && grid(EXTRAS, p.extra, "extra")}
          {cur.key === "name" && (
            <div className="cc-name">
              <input
                autoFocus
                maxLength={16}
                value={p.name}
                placeholder={tr("输入名字", "Type a name")}
                onChange={(e) => setP({ ...p, name: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && go(1)}
              />
              <div className="cc-ideas">
                {NAME_IDEAS[getLang()].map((n) => (
                  <Btn key={n} size="sm" onClick={() => set({ name: n })}>
                    {n}
                  </Btn>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="cc-foot">
          {props.onCancel && (
            <Btn sound="back" onClick={props.onCancel}>
              {tr("取消", "Cancel")}
            </Btn>
          )}
          <span className="sp" />
          <Btn sound="none" disabled={step === 0} onClick={() => go(-1)}>
            ‹ {tr("上一步", "Back")}
          </Btn>
          <Btn variant="main" sound="none" onClick={() => go(1)}>
            {step === STEPS.length - 1 ? tr("完成！", "Done!") : tr("下一步", "Next")} ›
          </Btn>
        </div>
      </div>

      {showSettings && (
        <div className="mpanel-wrap" onClick={(e) => e.target === e.currentTarget && closeSettings()}>
          <div className="mpanel sheet" role="dialog" aria-modal="true" aria-label={tr("设置", "Settings")}>
            <div className="mpanel-head">
              <h2>{tr("设置", "Settings")}</h2>
              <Btn icon autoFocus sound="none" onClick={closeSettings} aria-label={tr("关闭", "Close")} title={tr("关闭", "Close")}>
                ✕
              </Btn>
            </div>
            <SettingsPanel settings={settings} onChange={onSettings} />
          </div>
        </div>
      )}
    </div>
  );
}
