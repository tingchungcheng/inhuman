import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import type { GameHost, UiState } from "../game/GameHost";
import { CAT_ITEM_ICON } from "../game/content/catSkin";
import { ENEMY_BY_ID } from "../game/content/enemies";
import { BOSSES, LEVELS, STAGES, levelDef, levelTag } from "../game/content/stages";
import { ITEMS, ITEM_BY_ID, MAX_ITEMS } from "../game/content/items";
import { RARITY_COLOR, REDS, itemRarity, weaponRarity } from "../game/content/rarity";
import { MAIN_WEAPONS, MAX_WEAPONS, MAX_WEAPON_LEVEL, WEAPONS, WEAPON_BY_ID } from "../game/content/weapons";
import { weaponGif } from "../game/render/weaponSprites";
import { EMPTY_LOADOUT, countGear, place, randomLoadout, remove, setLevel, type GearKind, type Loadout } from "../game/simulation/loadout";
import { redDesc, redName } from "../game/simulation/progression";
import type { Foe, TrainingOptions } from "../game/simulation/training";
import { enemyColor, enemyName, itemDesc, itemName, weaponAwaken, weaponDesc, weaponGlyph, weaponName } from "../i18n/content";
import { tr } from "../i18n/lang";
import { Btn, Seg } from "./Button";
import { enemyPortraits } from "./enemyPortrait";
import { Ico } from "./Ico";
import { RedSticker } from "./RedSticker";
import { sfx } from "./sfx";
import { forTouch, isTouch, useTouch } from "./touch";
import { wipeTo } from "./wipe";

interface Gear {
  kind: GearKind;
  id: string;
}
interface Drag extends Gear {
  /** Slot it was picked up from; undefined = from the library. */
  from?: number;
  x: number;
  y: number;
  over: string;
}

const HOLD_MS = 220; // on a touch screen a press must rest this long to pick a card up; a quicker move scrolls
const SLOP = 5; // px the pointer must travel before a press becomes a drag

function info(g: Gear): { name: string; desc: string; color: string } {
  if (g.kind === "weapon") {
    const d = WEAPON_BY_ID[g.id]!;
    return { name: weaponName(d), desc: `${weaponDesc(d)} ${weaponAwaken(d)}`, color: RARITY_COLOR[weaponRarity(g.id)] };
  }
  if (g.kind === "item") {
    const d = ITEM_BY_ID[g.id]!;
    return { name: itemName(d), desc: itemDesc(d), color: RARITY_COLOR[itemRarity(g.id)] };
  }
  return { name: redName(g.id), desc: forTouch(redDesc(g.id)), color: RARITY_COLOR.red };
}

function GearPic({ kind, id }: Gear) {
  if (kind === "weapon") {
    const gif = weaponGif(id);
    return gif ? <img src={gif} alt="" draggable={false} /> : <span className="tp-ico">{weaponGlyph(WEAPON_BY_ID[id]!).slice(0, 1)}</span>;
  }
  if (kind === "red") return <RedSticker id={id} />;
  return <Ico n={CAT_ITEM_ICON[id] ?? "gift"} s={40} className="tp-ico" />;
}

/** All bosses with their level; a click calls one into the arena. */
function BossCards({ on, onCall }: { on: string | null; onCall: (id: string) => void }) {
  const pics = useMemo(() => enemyPortraits(BOSSES), []);
  const list = STAGES.filter((s) => s.build).flatMap((s) => LEVELS.map((level) => ({ stage: s.id, level })));
  return list.map((ref) => {
    const id = levelDef(ref).boss;
    const def = ENEMY_BY_ID[id]!;
    return (
      <Btn key={id} tile on={on === id} aria-pressed={on === id} className="tp-card boss" style={{ "--rar": enemyColor(def) } as CSSProperties} onClick={() => onCall(id)}>
        {pics[id] ? <img src={pics[id]} alt="" draggable={false} /> : <Ico n="skull" s={40} className="tp-ico" />}
        <span>{enemyName(def)}</span>
        <em>{levelTag(ref)}</em>
      </Btn>
    );
  });
}

/** What lies under the pointer: a slot ("weapon:2"), "loadout", "panel", or "field" (the game itself). */
function dropAt(x: number, y: number): string {
  const el = document.elementFromPoint(x, y);
  return el?.closest<HTMLElement>("[data-drop]")?.dataset.drop ?? "field";
}

export function TrainingPanel({ ui, host, open, onOpen, onQuit }: { ui: UiState; host: GameHost; open: boolean; onOpen: (v: boolean) => void; onQuit: () => void }) {
  const t = ui.training!;
  const touch = useTouch();
  const { loadout, options } = t;
  const [tab, setTab] = useState<GearKind | "boss">("weapon");
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hover, setHover] = useState<Gear | null>(null);
  const [note, setNote] = useState("");
  const press = useRef<(Gear & { from?: number; x: number; y: number; moved: boolean; armed: boolean }) | null>(null);
  const live = useRef(loadout);
  live.current = loadout;

  useEffect(() => {
    if (!note) return;
    const id = window.setTimeout(() => setNote(""), 3500);
    return () => window.clearTimeout(id);
  }, [note]);

  const commit = (l: Loadout) => host.updateTraining({ loadout: l });
  const setOptions = (o: Partial<TrainingOptions>) => host.updateTraining({ options: { ...options, ...o } });

  const equip = (g: Gear, slot?: number, from?: number) => {
    const r = place(live.current, g.kind, g.id, slot, from);
    if (r.note === "full") {
      sfx.back();
      setNote(tr("格子满了：把它拖到想换掉的那一格上。", "Slots are full. Drag it onto the one you want to replace."));
      return;
    }
    if (r.note === "mainSwapped") setNote(tr("主角猫一次只能带一只，已经换掉原来那只。", "Only one main cat at a time, so the other one went for a nap."));
    else if (g.kind === "red" && g.id === "ninelives" && options.invincible) setNote(tr("九条命要关掉「无敌」，被打倒才会触发。", "Nine Lives only kicks in when you get knocked out, so turn off Invincible."));
    else if (g.kind === "red" && g.id !== "ninelives") setNote(isTouch() ? tr("装好了：点红色按钮释放。", "Equipped! Tap the red button to unleash it.") : tr("装好了：按 Q 释放。", "Equipped! Press Q to unleash it."));
    commit(r.loadout);
  };
  const unequip = (g: Gear, at?: number) => commit(remove(live.current, g.kind, g.id, at));

  const drop = (d: Drag) => {
    const [kind, n] = d.over.split(":");
    if (kind === d.kind && n !== undefined) {
      sfx.click();
      equip(d, Number(n), d.from);
    } else if (d.from !== undefined) {
      if (d.over === "loadout" || n !== undefined) return;
      sfx.back();
      unequip(d, d.from);
    } else if (d.over !== "panel") {
      sfx.click();
      equip(d);
    }
  };
  const dropRef = useRef(drop);
  dropRef.current = drop;

  // the pointer can leave the panel, so a drag is followed on the whole window
  useEffect(() => {
    // once a card is picked up, the finger moves the card and not the list
    const holdScroll = (e: TouchEvent) => {
      if (press.current?.armed && e.cancelable) e.preventDefault();
    };
    const onMove = (e: PointerEvent) => {
      const p = press.current;
      if (!p?.armed) return;
      if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < SLOP) return;
      p.moved = true;
      setDrag({ kind: p.kind, id: p.id, from: p.from, x: e.clientX, y: e.clientY, over: dropAt(e.clientX, e.clientY) });
    };
    const end = (e: PointerEvent) => {
      const p = press.current;
      press.current = null;
      setDrag(null);
      // give the keyboard back to the game, or Space (jump) would press the button again
      (document.activeElement as HTMLElement | null)?.blur?.();
      if (!p?.moved) return;
      // a drag that ends on its own button would also click it
      const eat = (c: MouseEvent) => (c.stopPropagation(), c.preventDefault());
      window.addEventListener("click", eat, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener("click", eat, { capture: true }), 0);
      if (e.type === "pointerup") dropRef.current({ kind: p.kind, id: p.id, from: p.from, x: e.clientX, y: e.clientY, over: dropAt(e.clientX, e.clientY) });
    };
    window.addEventListener("touchmove", holdScroll, { passive: false });
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return () => {
      window.removeEventListener("touchmove", holdScroll);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  }, []);

  const grab = (g: Gear, from?: number) => (e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    const p = { ...g, from, x: e.clientX, y: e.clientY, moved: false, armed: e.pointerType === "mouse" };
    press.current = p;
    if (p.armed) return;
    setHover(g);
    window.setTimeout(() => {
      if (press.current !== p) return;
      p.armed = p.moved = true;
      setDrag({ kind: g.kind, id: g.id, from, x: p.x, y: p.y, over: dropAt(p.x, p.y) });
    }, HOLD_MS);
  };
  const show = (g: Gear) => ({ onPointerEnter: () => setHover(g), onPointerLeave: () => !isTouch() && setHover(null) });

  const slot = (kind: GearKind, i: number, id: string | undefined, empty: string) => {
    const key = `${kind}:${i}`;
    const cls = ["tp-slot", kind, id ? "" : "empty", drag?.kind === kind ? "can" : "", drag?.kind === kind && drag.over === key ? "over" : "", drag && drag.from === i && drag.kind === kind ? "lifted" : ""].filter(Boolean).join(" ");
    if (!id) {
      return (
        <div key={key} className={cls} data-drop={key}>
          {empty}
        </div>
      );
    }
    const g = { kind, id };
    const it = info(g);
    return (
      <Btn key={key} variant="bare" sound="back" className={cls} data-drop={key} style={{ "--rar": it.color } as CSSProperties} aria-label={tr(`拿掉 ${it.name}`, `Remove ${it.name}`)} onPointerDown={grab(g, i)} onClick={() => unequip(g, i)} {...show(g)}>
        <GearPic {...g} />
      </Btn>
    );
  };

  const callBoss = (id: string) => {
    // on a small screen the panel would cover half of the show
    if (window.matchMedia("(max-width: 860px), (max-height: 500px)").matches) onOpen(false);
    host.callBoss(id);
  };
  const library: Gear[] = tab === "boss" ? [] : tab === "weapon" ? WEAPONS.map((w) => ({ kind: tab, id: w.id })) : tab === "item" ? ITEMS.map((x) => ({ kind: tab, id: x.id })) : REDS.map((r) => ({ kind: tab, id: r.id }));
  const about = drag ?? hover;
  const maxed = loadout.weapons.length > 0 && loadout.weapons.every((w) => w.level >= MAX_WEAPON_LEVEL);
  const foes: { v: Foe; label: string }[] = [
    { v: "dummy", label: tr("站桩", "Dummies") },
    { v: "crowd", label: tr("怪群", "Horde") },
    { v: "elite", label: tr("精英", "Elite") },
    { v: "boss", label: "Boss" },
  ];

  const maps: { v: TrainingOptions["map"]; label: string }[] = [
    { v: "yard", label: tr("空地", "Yard") },
    { v: 1, label: tr("都市", "City") },
    { v: 2, label: tr("森林", "Forest") },
    { v: 4, label: tr("办公室", "Office") },
  ];

  if (!open && ui.bossIntro) return null;
  if (!open) {
    return (
      <Btn className="tp-open" variant="main" sound="open" onClick={() => onOpen(true)}>
        ‹ {tr("换搭配", "Loadout")}
      </Btn>
    );
  }
  return (
    <aside className={`tpanel ${drag ? "dragging" : ""}`} data-drop="panel">
      <div className="tp-head">
        <h2>{tr("训练场", "Training ground")}</h2>
        <Btn size="sm" sound="back" onClick={onQuit}><Ico n="home" /> {tr("主菜单", "Menu")}</Btn>
        <Btn icon size="sm" sound="back" title={tr("收起", "Hide")} onClick={() => onOpen(false)}>›</Btn>
      </div>

      <section className="tp-build" data-drop="loadout">
        <div className="tp-row">
          <h3>{tr("武器", "Weapons")} <small>{loadout.weapons.length}/{MAX_WEAPONS}</small></h3>
          <h3>{tr("红色", "Ult")}</h3>
        </div>
        <div className="tp-weapons">
          {Array.from({ length: MAX_WEAPONS }, (_, i) => {
            const w = loadout.weapons[i];
            return (
              <div key={i} className="tp-cell">
                {slot("weapon", i, w?.id, "+")}
                <div className={`tp-lv ${w ? "" : "off"}`}>
                  <Btn variant="bare" disabled={!w || w.level <= 1} aria-label={tr("降级", "Level down")} onClick={() => w && commit(setLevel(loadout, w.id, w.level - 1))}>−</Btn>
                  <b>{w ? (w.level >= MAX_WEAPON_LEVEL ? "★" : w.level) : ""}</b>
                  <Btn variant="bare" disabled={!w || w.level >= MAX_WEAPON_LEVEL} aria-label={tr("升级", "Level up")} onClick={() => w && commit(setLevel(loadout, w.id, w.level + 1))}>+</Btn>
                </div>
              </div>
            );
          })}
          <div className="tp-cell">{slot("red", 0, loadout.red ?? undefined, "+")}</div>
        </div>
        <h3>{tr("道具", "Items")} <small>{loadout.items.length}/{MAX_ITEMS}</small></h3>
        <div className="tp-items">{Array.from({ length: MAX_ITEMS }, (_, i) => slot("item", i, loadout.items[i], "+"))}</div>
        <div className="tp-acts">
          <Btn size="sm" disabled={loadout.weapons.length === 0} onClick={() => commit({ ...loadout, weapons: loadout.weapons.map((w) => ({ ...w, level: maxed ? 1 : MAX_WEAPON_LEVEL })) })}>
            {maxed ? tr("全部 1 级", "All Lv 1") : tr("★ 全部满级", "★ Max all")}
          </Btn>
          <Btn size="sm" onClick={() => commit(randomLoadout())}><Ico n="dice" /> {tr("随机", "Random")}</Btn>
          <Btn size="sm" sound="back" onClick={() => commit(EMPTY_LOADOUT)}>{tr("清空", "Clear")}</Btn>
        </div>
      </section>

      <Seg
        value={tab}
        label={tr("分类", "Category")}
        options={[
          { v: "weapon", label: `${tr("武器", "Weapons")} ${WEAPONS.length}` },
          { v: "item", label: `${tr("道具", "Items")} ${ITEMS.length}` },
          { v: "red", label: `${tr("红色", "Ult")} ${REDS.length}` },
          { v: "boss", label: `Boss ${BOSSES.length}` },
        ]}
        onChange={setTab}
      />
      <div className={`tp-lib ${tab}`} key={tab}>
        {library.map((g) => {
          const it = info(g);
          const n = countGear(loadout, g.kind, g.id);
          const on = n > 0;
          const stacks = g.kind === "item"; // a click adds another copy instead of taking it off
          return (
            <Btn key={g.id} tile on={on} aria-pressed={stacks ? undefined : on} className={`tp-card ${drag?.id === g.id && drag.kind === g.kind ? "lifted" : ""}`} style={{ "--rar": it.color } as CSSProperties} onPointerDown={grab(g)} onClick={() => (on && !stacks ? unequip(g) : equip(g))} {...show(g)}>
              <GearPic {...g} />
              <span>{it.name}</span>
              {g.kind === "weapon" && MAIN_WEAPONS.includes(g.id) && <em>{tr("主角猫", "Main cat")}</em>}
              {stacks && on && <b className="tp-n">×{n}</b>}
            </Btn>
          );
        })}
        {tab === "boss" && <BossCards on={options.foe === "boss" ? options.boss : null} onCall={callBoss} />}
      </div>
      <p className={`tp-about ${note ? "note" : ""}`} aria-live="polite">
        {note ? note : about ? (
          <>
            <b>{info(about).name}</b> {info(about).desc}
          </>
        ) : (
          tab === "boss" ? tr("点一个 Boss，它就会登场。", "Pick a boss and it makes its entrance.") : tab === "item"
            ? tr("同一个道具可以叠加：再点一次就多一个。点上面的格子拿掉一个。", "Items stack! Click again to add another. Click a slot above to take one off.")
            : touch
              ? tr("点一下装上，再点一下拿掉。按住不放可以拖到想要的格子。", "Tap to equip, tap again to remove. Hold to drag it onto a slot.")
              : tr("拖到上面的格子，或直接拖进画面里。从格子拖出来就是拿掉。", "Drag onto a slot above or straight into the game. Drag out of a slot to remove.")
        )}
      </p>

      <section className="tp-foes">
        <Seg value={options.foe} label={tr("对手", "Opponents")} options={foes} onChange={(foe) => (foe === "boss" ? (setTab("boss"), callBoss(options.boss)) : setOptions({ foe }))} />
        <Seg value={options.map} label={tr("地图", "Map")} options={maps} onChange={(map) => map !== options.map && wipeTo(() => host.changeMap(map))} />
        <div className="tp-acts">
          <Btn size="sm" on={options.invincible} aria-pressed={options.invincible} onClick={() => setOptions({ invincible: !options.invincible })}>{options.invincible ? "✓ " : ""}{tr("无敌", "Invincible")}</Btn>
          <Btn size="sm" on={options.fastRed} aria-pressed={options.fastRed} onClick={() => setOptions({ fastRed: !options.fastRed })}>{options.fastRed ? "✓ " : ""}{tr("红色 3 秒冷却", "3 s ult cooldown")}</Btn>
        </div>
      </section>

      {drag && (
        <div className={`tp-ghost ${drag.from !== undefined && (drag.over === "field" || drag.over === "panel") ? "away" : ""}`} style={{ left: drag.x, top: drag.y, "--rar": info(drag).color } as CSSProperties}>
          <GearPic kind={drag.kind} id={drag.id} />
          <span>{info(drag).name}</span>
        </div>
      )}
    </aside>
  );
}
