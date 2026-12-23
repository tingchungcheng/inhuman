import { useEffect, useMemo, useRef, useState } from "react";
import { COLORS, EXTRAS, EYES, HATS, NAME_IDEAS, OUTFITS, SPECIES, buildAvatar, defaultProfile, type Choice, type Profile } from "../game/render/avatar";
import { getLang, tr } from "../i18n/lang";
import { AvatarPreview, type Focus } from "./avatarPreview";
import { sfx } from "./sfx";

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
  { key: "color", zh: "颜色", en: "Colour", focus: "full", hintZh: "选一个肤色 / 毛色", hintEn: "Pick a skin or fur colour" },
  { key: "hat", zh: "头饰", en: "Headwear", focus: "head", hintZh: "越蠢越好", hintEn: "The sillier the better" },
  { key: "eyes", zh: "眼睛", en: "Eyes", focus: "face", hintZh: "灵魂之窗", hintEn: "Windows to the soul" },
  { key: "outfit", zh: "衣服", en: "Outfit", focus: "body", hintZh: "今天穿什么出门", hintEn: "What are you wearing out?" },
  { key: "extra", zh: "嘴巴 / 手上", en: "Mouth / hand", focus: "mouth", hintZh: "最后一点灵魂", hintEn: "A final touch of soul" },
  { key: "name", zh: "名字", en: "Name", focus: "full", hintZh: "大家要怎么叫你？", hintEn: "What should everyone call you?" },
];

const label = (c: { zh: string; en: string }) => (getLang() === "en" ? c.en : c.zh);

export function CharacterCreator(props: { initial: Profile | null; onDone: (p: Profile) => void; onCancel?: () => void }) {
  const [p, setP] = useState<Profile>(props.initial ?? defaultProfile());
  const [step, setStep] = useState(0);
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

  const set = (patch: Partial<Profile>) => {
    sfx.click();
    setP((old) => ({ ...old, ...patch }));
  };
  const go = (d: number) => {
    const n = step + d;
    if (n < 0) return;
    if (n >= STEPS.length) {
      sfx.start();
      props.onDone({ ...p, name: p.name.trim() || NAME_IDEAS[0]! });
      return;
    }
    d > 0 ? sfx.open() : sfx.back();
    setStep(n);
  };
  const randomize = () => {
    const r = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]!;
    const species = r(SPECIES).id;
    sfx.start();
    setP((old) => ({
      ...old,
      species,
      color: Math.floor(Math.random() * COLORS[species].length),
      hat: r(HATS).id,
      eyes: r(EYES).id,
      outfit: r(OUTFITS).id,
      extra: r(EXTRAS).id,
    }));
  };

  const grid = (list: Choice[], value: string, key: "hat" | "eyes" | "outfit" | "extra") => (
    <div className="cc-grid">
      {list.map((c, i) => (
        <button
          key={c.id}
          className={`cc-opt ${value === c.id ? "on" : ""}`}
          style={{ animationDelay: `${i * 0.03}s` }}
          onMouseEnter={sfx.hover}
          onClick={() => set({ [key]: c.id } as Partial<Profile>)}
        >
          <span className="cc-ico">{c.icon}</span>
          <span>{label(c)}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="cc">
      <div className="cc-stage">
        <div className="cc-bg" aria-hidden />
        <div className="cc-canvas" ref={hostRef} />
        <div className={`cc-spot ${cur.focus}`} aria-hidden />
        <div className="cc-nameplate">
          <b>{p.name.trim() || "???"}</b>
          <small>{label(SPECIES.find((s) => s.id === p.species)!)}</small>
        </div>
        <div className="cc-drag">⟲ {tr("拖动旋转", "Drag to rotate")}</div>
      </div>

      <div className="cc-panel">
        <div className="cc-head">
          <h2>{props.initial ? tr("编辑角色", "Edit character") : tr("创建你的角色", "Create your character")}</h2>
          <button className="cc-dice" onClick={randomize} onMouseEnter={sfx.hover} title={tr("随机", "Randomise")}>
            🎲 {tr("随机", "Random")}
          </button>
        </div>
        <div className="cc-steps">
          {STEPS.map((s, i) => (
            <button
              key={s.key}
              className={`cc-step ${i === step ? "on" : ""} ${i < step ? "done" : ""}`}
              onClick={() => {
                sfx.click();
                setStep(i);
              }}
            >
              <i>{i < step ? "✓" : i + 1}</i>
              <span>{label(s)}</span>
            </button>
          ))}
        </div>

        <div className="cc-body" key={cur.key}>
          <h3>{label(cur)}</h3>
          <p className="cc-hint">{getLang() === "en" ? cur.hintEn : cur.hintZh}</p>

          {cur.key === "species" && (
            <div className="cc-grid big">
              {SPECIES.map((s, i) => (
                <button
                  key={s.id}
                  className={`cc-opt ${p.species === s.id ? "on" : ""}`}
                  style={{ animationDelay: `${i * 0.04}s` }}
                  onMouseEnter={sfx.hover}
                  onClick={() => set({ species: s.id, color: 0 })}
                >
                  <span className="cc-ico">{s.icon}</span>
                  <span>{label(s)}</span>
                </button>
              ))}
            </div>
          )}
          {cur.key === "color" && (
            <div className="cc-swatches">
              {COLORS[p.species].map((c, i) => (
                <button
                  key={c.c}
                  className={`cc-sw ${p.color === i ? "on" : ""}`}
                  style={{ animationDelay: `${i * 0.03}s` }}
                  onMouseEnter={sfx.hover}
                  onClick={() => set({ color: i })}
                >
                  <span className="dot" style={{ background: c.c }} />
                  <span>{label(c)}</span>
                </button>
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
                {NAME_IDEAS.map((n) => (
                  <button key={n} onClick={() => set({ name: n })} onMouseEnter={sfx.hover}>
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="cc-foot">
          {props.onCancel && (
            <button className="cc-ghost" onClick={props.onCancel}>
              {tr("取消", "Cancel")}
            </button>
          )}
          <span className="sp" />
          <button className="cc-ghost" disabled={step === 0} onClick={() => go(-1)}>
            ‹ {tr("上一步", "Back")}
          </button>
          <button className="cc-next" onClick={() => go(1)} onMouseEnter={sfx.hover}>
            {step === STEPS.length - 1 ? tr("完成！", "Done!") : tr("下一步", "Next")} ›
          </button>
        </div>
      </div>
    </div>
  );
}
