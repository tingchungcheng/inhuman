import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { CAT_IDS, GIFTS, claim, giftBond, giftsLeft, giveGift, markRead, storyOpen, waitingCats, waitingStages, SOULMATE_COINS, STAGE_AT, STAGE_NAMES, STAGE_REWARDS, stageOf, type CatId, type GiftId, type Meta, type Reward } from "../game/meta";
import { getLang, tr } from "../i18n/lang";
import { statEffectText } from "../i18n/content";
import { BOND_LINES } from "./bondLines";
import { Btn, RedDot } from "./Button";
import { ACT_MS, actSteps } from "./catActs";
import type { Expr } from "./catFaces";
import { CatFigure, CatHead, CatHug, YarnWrap, catBox, spotsOf } from "./CatFigure";
import { CatFx, GiftComic, gladOf } from "./GiftComic";
import { CAT_ROOM, GIFT_NAME, NATURE, TOYS, TOY_SPOT, dayPart, type L, type Move, type Reaction, type ToyId, type ToyReaction } from "./catRoom";
import { ROOM_PIC, cozyArtReady, loadCozyArt } from "./cozyArt";
import { STORIES } from "./catStories";
import { decoLabel } from "./decoLabel";
import { Ico, Rich } from "./Ico";
import { CAT_BY_ID } from "./mainCats";
import { sfx } from "./sfx";
import { Wallet } from "./Wallet";

const VOICE: Record<CatId, number> = { happy: 1.35, banana: 1.5, handshake: 1, sigma: 0.75 };
const say = (l: L) => tr(l[0], l[1]);
const any = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)]!;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** How each cat says thank you once the comic is over. */
const THANKS: Record<CatId, Move> = { happy: "hop", banana: "squash", handshake: "nod", sigma: "still" };
/** How far the cat trusts you, in three steps, for its resting face. */
const tier = (stage: number) => (stage < 2 ? 0 : stage < 4 ? 1 : 2);
/** Left alone this long at night, it goes back to sleep. */
const SLEEPY_MS = 25000;
/** The walk to another room; the same as in cozy.css. */
const WALK_MS = 850;

function rewardText(r: Reward): string {
  if (r.kind === "coins") return "";
  if (r.kind === "deco") return decoLabel(r.id);
  return tr(`每局开局：${statEffectText(r.stat, r.v)}`, `Every run: ${statEffectText(r.stat, r.v)}`);
}

/** Five hearts for the bond level; the next one fills up slowly. */
function Hearts({ aff, s }: { aff: number; s: 20 | 30 }) {
  const st = stageOf(aff);
  const next = STAGE_AT[st + 1];
  const part = next === undefined ? 0 : (aff - STAGE_AT[st]!) / (next - STAGE_AT[st]!);
  return (
    <span className="cz-hearts">
      {[0, 1, 2, 3, 4].map((i) => (
        <i key={i}>
          <Ico n="heart" s={s} />
          <span style={{ width: `${(i < st ? 1 : i === st ? part : 0) * 100}%` }}><Ico n="heart" s={s} /></span>
        </i>
      ))}
    </span>
  );
}

interface Now {
  n: number;
  r: Reaction;
  toy?: ToyId;
  act?: ToyReaction["act"];
}
type Tab = "bond" | "traits" | "story";

/** The cat corner: the four main cats at home. Time spent together, not a place to get stronger. */
export function BondScreen(props: { meta: Meta; onMeta: (m: Meta) => void; onBack: () => void }) {
  const m = props.meta;
  const en = getLang() === "en";
  const [sel, setSel] = useState<CatId>(() => waitingCats(m)[0] ?? "happy");
  const [tab, setTab] = useState<Tab>("bond");
  const part = dayPart(new Date().getHours());
  const [asleep, setAsleep] = useState(part === "night");
  const [now, setNow] = useState<Now | null>(null);
  const [talk, setTalk] = useState<{ lines: L[]; i: number; story?: boolean }>(() => ({ lines: CAT_ROOM[sel].idle[part].lines, i: 0 }));
  const [shown, setShown] = useState(0);
  const [picking, setPicking] = useState(false);
  /** The bond stage whose reward is shown, and how far down the card its row is. */
  const [tip, setTip] = useState<{ st: number; y: number } | null>(null);
  const card = useRef<HTMLElement>(null);
  const showTip = (st: number, row: Element) => {
    const [a, b] = [row.getBoundingClientRect(), card.current!.getBoundingClientRect()];
    setTip({ st, y: a.top + a.height / 2 - b.top });
  };
  const [comic, setComic] = useState<{ gift: GiftId; bond: number; aff: number; stage: number; up: boolean } | null>(null);
  const [ready, setReady] = useState(cozyArtReady);
  useEffect(() => {
    let on = true;
    void loadCozyArt().then(() => on && setReady(true));
    return () => {
      on = false;
    };
  }, []);
  /** The rooms stand next to each other in one long house, and the camera goes along it to room `at`. */
  const [house, setHouse] = useState<{ at: number; rooms: Record<number, CatId> }>(() => ({ at: 0, rooms: { 0: sel } }));
  useEffect(() => {
    if (Object.keys(house.rooms).length < 2) return;
    // the rooms behind the camera go once it has arrived
    const t = window.setTimeout(() => setHouse((h) => ({ at: h.at, rooms: { [h.at]: h.rooms[h.at]! } })), WALK_MS + 60);
    return () => window.clearTimeout(t);
  }, [house]);
  const cam = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  // the cat stays the same element, so that its face can change over; the movement starts anew
  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "";
  }, [now]);
  const stage = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const count = useRef(0);
  const flying = useRef<Animation | null>(null);

  const cat = CAT_BY_ID[sel];
  const room = CAT_ROOM[sel];
  const aff = m.affection[sel];
  const lv = stageOf(aff);
  const next = STAGE_AT[lv + 1];
  const waiting = waitingStages(m, sel);
  const left = giftsLeft(m, sel);
  const text = say(talk.lines[talk.i] ?? ["", ""]);
  const toysOf = (c: CatId): ToyId[] => [CAT_ROOM[c].own, "banana", "yarn", "fish"];
  const spotOf = (id: ToyId, c = sel) => TOY_SPOT[id === CAT_ROOM[c].own ? "own" : (id as "banana" | "yarn" | "fish")];

  useEffect(() => setShown(0), [talk]);
  useEffect(() => {
    if (shown >= text.length) return;
    const t = window.setTimeout(() => {
      if (shown % 3 === 0) sfx.blip(VOICE[sel]);
      setShown((n) => n + 1);
    }, 30);
    return () => window.clearTimeout(t);
  }, [shown, text.length, sel]);

  const stop = () => {
    window.clearTimeout(timer.current);
    flying.current?.cancel();
    flying.current = null;
    setNow(null);
  };
  useEffect(() => stop, []);

  /** The one way a cat reacts to anything. `quiet` = it does this by itself and says nothing. */
  const react = (r: Reaction, toy?: ToyId, quiet = false) => {
    stop();
    setAsleep(false);
    const act = toy ? (r as ToyReaction).act : undefined;
    const ms = act ? ACT_MS[act] : 2600;
    setNow({ n: ++count.current, r, toy, act });
    if (!quiet) setTalk({ lines: [any(r.warm && lv >= 3 ? [...r.lines, ...r.warm] : r.lines)], i: 0 });
    const el = toy && stage.current?.querySelector(`[data-toy="${toy}"]`);
    if (el && act && !calm()) {
      const home = spotOf(toy);
      const u = stage.current!.clientWidth / 1783;
      flying.current = el.animate(
        actSteps(act, home, spotsOf(sel)).map((p) => ({
          offset: p.t,
          transform: `translate(${(p.x - home[0]) * u}px, ${(p.y - home[1]) * u}px) rotate(${p.r ?? 0}deg) scale(${p.s ?? 1})`,
          zIndex: p.behind ? 2 : 4,
          opacity: p.gone ? 0 : 1,
          easing: "ease-in-out",
        })),
        { duration: ms },
      );
    }
    timer.current = window.setTimeout(() => setNow(null), ms);
  };

  const play = (id: ToyId) => {
    sfx.click();
    react(room.toys[id]!, id);
  };
  const poke = () => {
    if (lv < 2) sfx.click();
    else sfx.right();
    react(any(lv < 2 ? room.poke.shy : room.poke.pet));
  };

  // things it gets up to by itself; which ones depends on the time of day
  const busy = now !== null || picking || comic !== null || talk.story;
  useEffect(() => {
    if (busy || asleep) return;
    const t = window.setTimeout(
      () => {
        if (part === "night") return setAsleep(true);
        const toy = any(toysOf(sel));
        if (part === "day" && Math.random() < 0.5) react(room.toys[toy]!, toy, true);
        else react(room.idle[part], undefined, true);
      },
      part === "night" ? SLEEPY_MS : 8000 + Math.random() * 5000,
    );
    return () => window.clearTimeout(t);
  }, [busy, asleep, sel, talk]);

  const pick = (c: CatId, way = Math.sign(CAT_IDS.indexOf(c) - CAT_IDS.indexOf(sel))) => {
    if (c === sel) return;
    stop();
    setHouse((h) => ({ at: h.at + way, rooms: { ...h.rooms, [h.at + way]: c } }));
    if (!calm()) cam.current?.animate([{ transform: "none" }, { transform: "scale(1.07)", offset: 0.45 }, { transform: "none" }], { duration: WALK_MS, easing: "ease-in-out" });
    setSel(c);
    setAsleep(part === "night");
    setTalk({ lines: Math.random() < 0.5 || part === "night" ? CAT_ROOM[c].idle[part].lines : [any(BOND_LINES[c][stageOf(m.affection[c])]!)], i: 0 });
  };
  const step = (d: number) => {
    sfx.open();
    pick(CAT_IDS[(CAT_IDS.indexOf(sel) + d + CAT_IDS.length) % CAT_IDS.length]!, d);
  };

  const forward = () => {
    if (shown < text.length) return setShown(text.length);
    sfx.click();
    if (talk.i + 1 < talk.lines.length) return setTalk({ ...talk, i: talk.i + 1 });
    const pool = BOND_LINES[sel].slice(0, lv + 1).flat().filter((l) => l !== talk.lines[talk.i]);
    setAsleep(false);
    setTalk({ lines: [any(pool)], i: 0 });
  };

  const take = (st: number) => {
    const after = claim(m, sel, st);
    if (!after) return;
    if (after.coins > m.coins) sfx.coins();
    else sfx.levelup();
    props.onMeta(after);
  };
  const give = (id: GiftId) => {
    const after = giveGift(m, sel, id);
    if (!after) return sfx.wrong();
    sfx.coins();
    stop();
    setAsleep(false);
    setPicking(false);
    const st = stageOf(after.affection[sel]);
    setComic({ gift: id, bond: giftBond(sel, id), aff: after.affection[sel], stage: st, up: st > lv });
    props.onMeta(after); // saved at once; the comic only shows it
  };
  const read = (ch: number) => {
    sfx.open();
    stop();
    setTalk({ lines: STORIES[sel][ch]!.text, i: 0, story: true });
    props.onMeta(markRead(m, sel, ch));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (comic) return;
      if (e.code === "Escape") picking ? setPicking(false) : props.onBack();
      else if (!picking && e.code === "ArrowLeft") step(-1);
      else if (!picking && e.code === "ArrowRight") step(1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const fresh = STORIES[sel].some((_, i) => storyOpen(m, sel, i) && !m.read[sel].includes(i));
  const favourite = GIFTS.find((g) => g.loves === sel)!.id;
  const found = m.gifts.tried[sel].includes(favourite);

  return (
    <div className={`cz ${sel}`} style={{ "--cat": cat.color } as CSSProperties}>
      <div className="cz-view">
        <div className="cz-cam" ref={cam}>
          <div className="cz-house" style={{ "--at": house.at } as CSSProperties}>
            {ready && Object.entries(house.rooms).map(([k, c]) => {
              const slot = Number(k);
              const here = slot === house.at;
              const act = here ? now : null;
              const dozing = here ? asleep : part === "night";
              return (
                <div className={`cz-stage ${c}`} ref={here ? stage : undefined} key={slot} style={{ "--slot": slot } as CSSProperties} inert={!here}>
                  <img className="cz-room" src={ROOM_PIC[c]} alt="" decoding="sync" draggable={false} />
                  <Weather cat={c} />
                  {act?.act === "party" && <div className="cz-disco" aria-hidden />}
                  <Rug />
                  <img className={`cz-glow ${act || dozing ? "off" : ""}`} src={CAT_BY_ID[c].portrait} style={catBox(c)} alt="" />
                  <div ref={here ? body : undefined} className={`cz-cat ${dozing ? "asleep" : ""} ${act ? `mv-${act.r.move}` : ""} ${act?.act ? `act-${act.act}` : ""}`} style={catBox(c)}>
                    <CatFigure cat={c} mood={act ? act.r.face : dozing ? "asleep" : CAT_ROOM[c].mood[tier(stageOf(m.affection[c]))]!} />
                    {act?.act === "tangle" && <YarnWrap cat={c} />}
                    <Btn variant="bare" sound="none" className="cz-touch" onClick={poke} aria-label={tr(`摸摸${CAT_BY_ID[c].zh}`, `Pet ${CAT_BY_ID[c].name}`)} />
                  </div>
                  {toysOf(c).map((id) => {
                    const [x, y] = spotOf(id, c);
                    return (
                      <Btn key={id} data-toy={id} variant="bare" sound="none" className={`cz-toy ${act?.toy === id ? "used" : ""}`} style={{ "--x": x, "--y": y, "--w": TOYS[id].w } as CSSProperties} onClick={() => play(id)} aria-label={say(TOYS[id].name)} title={say(TOYS[id].name)}>
                        <img src={TOYS[id].src} alt="" draggable={false} decoding="sync" />
                        <Dashes />
                      </Btn>
                    );
                  })}
                  {!act && !dozing && <MoodSign cat={c} mood={CAT_ROOM[c].mood[tier(stageOf(m.affection[c]))]!} />}
                  {act?.act === "hug" && !calm() && <div key={`h${act.n}`} className={`cz-cat cz-hug mv-${act.r.move}`} style={catBox(c)}><CatHug cat={c} /></div>}
                  {(act || dozing) && <div key={`f${act?.n ?? 0}`} className="cz-fxat" style={catBox(c)}><CatFx kind={act ? act.r.fx : "zzz"} loop={!act} /></div>}
                </div>
              );
            })}
          </div>
        </div>
        <div className="vn-dlg cz-dlg" onClick={forward}>
          <div className="vn-name">{en ? cat.name : cat.zh}</div>
          <div className="vn-box sheet">
            <p>
              {text.slice(0, shown)}
              <span className="ghost">{text.slice(shown)}</span>
            </p>
            {shown >= text.length && <span className="vn-next">▼</span>}
          </div>
        </div>
      </div>

      <header className="bond-top cz-top">
        <Btn sound="back" onClick={props.onBack}>‹ <span>{tr("返回", "Back")}</span></Btn>
        <h2><Ico n="paw" s={48} /> {tr("猫猫小屋", "Cat Corner")} <Ico n="night_cat" s={48} /></h2>
        <Wallet meta={m} onMeta={props.onMeta} />
      </header>

      <nav className="cz-cats">
        {CAT_IDS.map((c) => (
          <Btn key={c} tile on={c === sel} sound="open" onClick={() => pick(c)} aria-label={CAT_BY_ID[c].name}>
            <CatHead cat={c} />
            {waitingStages(m, c).length > 0 && <RedDot />}
            <span className="nm">{en ? CAT_BY_ID[c].name : CAT_BY_ID[c].zh}<Hearts aff={m.affection[c]} s={20} /></span>
          </Btn>
        ))}
      </nav>

      <section className="cz-panel sheet" ref={card}>
        <div className="cz-id">
          <CatHead cat={sel} key={sel} />
          <div>
            <b>{en ? cat.name : cat.zh}</b>
            <small>{en ? cat.tagEn : cat.tagZh}</small>
            <span className="st">{en ? STAGE_NAMES[lv]!.en : STAGE_NAMES[lv]!.zh}</span>
          </div>
          <Btn className="cz-gift" sound="open" disabled={left <= 0} title={left <= 0 ? tr("今天已经收过礼物了", "Already got a present today") : undefined} onClick={() => setPicking(true)}>
            <Ico n="gift_purple" s={60} />
            {left > 0 ? tr("送礼", "Gift") : tr("明天再来", "Tomorrow")}
            {left > 0 && <em>{left}</em>}
          </Btn>
        </div>
        <div className="cz-bond">
          <Hearts aff={aff} s={30} />
          <span className="lvl"><b>{tr("亲密度", "Bond")}</b> {lv} / 5</span>
          <div className="cz-bar" title={next === undefined ? tr("满了！", "Maxed out!") : `${aff} / ${next}`}><i style={{ width: `${next === undefined ? 100 : ((aff - STAGE_AT[lv]!) / (next - STAGE_AT[lv]!)) * 100}%` }} /></div>
        </div>
        <div className="cz-tabs" role="tablist">
          {([["bond", "paw", tr("亲密度", "Bond")], ["traits", "sparkle", tr("个性", "Traits")], ["story", "book", tr("故事", "Story")]] as const).map(([id, icon, name]) => (
            <Btn key={id} role="tab" aria-selected={tab === id} className={tab === id ? "now" : ""} sound="open" onClick={() => setTab(id)}>
              <Ico n={icon} s={30} /> {name}
              {id === "bond" && waiting.length > 0 && <RedDot />}
              {id === "story" && fresh && <em>{tr("新", "New")}</em>}
            </Btn>
          ))}
        </div>
        <div className="cz-body" key={`${sel}${tab}`} onScroll={() => setTip(null)}>
          {tab === "bond" && (
            <ol className="bond-ladder">
              {STAGE_REWARDS[sel].map((_, i) => {
                const st = i + 1;
                const got = m.claimed[sel].includes(st);
                const ready = waiting.includes(st);
                return (
                  <li key={st} className={`info ${got ? "got" : ready ? "ready" : ""} ${tip?.st === st ? "open" : ""}`} onMouseEnter={(e) => showTip(st, e.currentTarget)} onMouseLeave={() => setTip(null)}>
                    <Btn variant="bare" className="cz-row" aria-describedby={tip?.st === st ? "cz-tip" : undefined} onClick={(e) => showTip(st, e.currentTarget.parentElement!)} onFocus={(e) => showTip(st, e.currentTarget.parentElement!)} onBlur={() => setTip(null)}>
                      <Ico n={got ? "heart" : ready ? "gift" : "lock"} s={30} /> {en ? STAGE_NAMES[st]!.en : STAGE_NAMES[st]!.zh}
                      {!ready && <small>{STAGE_AT[st]}</small>}
                    </Btn>
                    {ready && <Btn variant="main" size="sm" sound="none" onClick={() => take(st)}>{tr("领取", "Claim")}<RedDot /></Btn>}
                  </li>
                );
              })}
            </ol>
          )}
          {tab === "traits" && (
            <div className="cz-traits">
              <div className="info">
                {NATURE.map((n, i) => (
                  <p key={i}><span>{say(n)}</span><span className="paws">{[0, 1, 2, 3, 4].map((j) => <Ico key={j} n="paw" className={j < room.nature[i]! ? "on" : ""} />)}</span></p>
                ))}
              </div>
              <div className="info">
                <p><span>{tr("最爱的礼物", "Favourite gift")}</span><b>{found ? <><Ico n={favourite} s={30} /> {say(GIFT_NAME[favourite])}</> : "???"}</b></p>
                <p><span>{tr("自己的玩具", "Own toy")}</span><b><img src={TOYS[room.own].src} alt="" /> {say(TOYS[room.own].name)}</b></p>
                {room.habit.map((h, i) => <p key={i}><span>{tr("习惯", "Habit")}</span><b>{lv > i ? say(h) : "???"}</b></p>)}
              </div>
              {STAGE_REWARDS[sel].map((r, i) => r.kind === "perk" && (
                <div key={i} className={`info perk ${m.claimed[sel].includes(i + 1) && lv > i ? "got" : ""}`}>
                  <Ico n={m.claimed[sel].includes(i + 1) && lv > i ? "paw" : "lock"} s={30} />
                  <span>{tr("被动", "Passive")}</span>
                  <b>{tr(`每局开局：${statEffectText(r.stat, r.v)}`, `Every run: ${statEffectText(r.stat, r.v)}`)}</b>
                </div>
              ))}
            </div>
          )}
          {tab === "story" && (
            <div className="cz-story">
              {STORIES[sel].map((s, i) => {
                const open = storyOpen(m, sel, i);
                return (
                  <Btn key={i} tile disabled={!open} sound="none" on={talk.story && talk.lines === s.text} onClick={() => read(i)}>
                    <Ico n={open ? "book" : "lock"} s={30} />
                    <span>{open ? say(s.title) : "???"}</span>
                    {open && !m.read[sel].includes(i) && <em>{tr("新", "New")}</em>}
                    {!open && <small>{en ? STAGE_NAMES[i]!.en : STAGE_NAMES[i]!.zh}</small>}
                  </Btn>
                );
              })}
            </div>
          )}
        </div>
        {tip && tab === "bond" && <RewardTip cat={sel} st={tip.st} y={tip.y} aff={aff} got={m.claimed[sel].includes(tip.st)} />}
      </section>

      {picking && (
        <div className="overlay cz-pick" onClick={() => setPicking(false)}>
          <div className="modal sheet" onClick={(e) => e.stopPropagation()}>
            <h2>{tr(`送${cat.zh}什么？`, `What does ${cat.name} get?`)}</h2>
            <div className="cz-gifts">
              {GIFTS.map((g) => {
                const known = m.gifts.tried[sel].includes(g.id);
                return (
                  <Btn key={g.id} sound="none" disabled={m.coins < g.price} onClick={() => give(g.id)}>
                    <Ico n={g.id} s={60} />
                    <b>{say(GIFT_NAME[g.id])}</b>
                    <span className="up"><Ico n="heart" /> {known || g.id === "tuna" ? `+${giftBond(sel, g.id)}` : "+?"}</span>
                    <span><Ico n="coin" /> {g.price}</span>
                  </Btn>
                );
              })}
            </div>
            <Btn sound="back" onClick={() => setPicking(false)}>{tr("再想想", "Not now")}</Btn>
          </div>
        </div>
      )}
      {comic && (
        <GiftComic
          cat={sel}
          {...comic}
          onDone={() => {
            const line = room.gifts[comic.gift];
            setComic(null);
            react({ move: THANKS[sel], face: gladOf(sel, comic.bond), fx: "heart", lines: [line] });
          }}
        />
      )}
    </div>
  );
}

/** What a bond stage gives, in a small speech box next to its row. */
function RewardTip({ cat, st, y, aff, got }: { cat: CatId; st: number; y: number; aff: number; got: boolean }) {
  const r = STAGE_REWARDS[cat][st - 1]!;
  const left = STAGE_AT[st]! - aff;
  return (
    <div className="cz-tip" id="cz-tip" role="tooltip" key={st} style={{ "--y": `${y}px` } as CSSProperties}>
      <b>{tr(STAGE_NAMES[st]!.zh, STAGE_NAMES[st]!.en)}</b>
      {r.kind === "coins" ? <p><Ico n="coin" s={48} /> {r.v}</p> : <p><Rich text={rewardText(r)} /></p>}
      {st === 5 && <p><Ico n="coin" s={48} /> {SOULMATE_COINS}</p>}
      <small>{r.kind === "deco" && `${tr("限定装饰", "Exclusive look")} · `}{got ? tr("已领取", "Claimed") : left > 0 ? tr(`还差 ${left} 点亲密度`, `${left} more bond to go`) : tr("可以领取了！", "Ready to claim!")}</small>
      <svg viewBox="0 0 15 18" aria-hidden><path d="M0 0L14 9L0 18Z" fill="#0b0b45" stroke="#fff" strokeWidth="3.4" paintOrder="stroke" strokeLinejoin="round" /><path d="M-4 2.200L9 9L-4 15.800Z" fill="#f5f5fd" /></svg>
    </div>
  );
}

/** The fluffy round rug the cat sits on. */
const FLUFF = (rx: number, ry: number, n: number) => "M" + Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2;
  const r = 1 + (i % 2 ? 0.012 : -0.004) + ((i * 7) % 5) * 0.003;
  return `${Math.round((430 + Math.cos(a) * rx * r) / 3) * 3} ${Math.round((130 + Math.sin(a) * ry * r) / 3) * 3}`;
}).join("L") + "Z";
const [RUG, RUG_IN] = [FLUFF(415, 112, 150), FLUFF(215, 50, 90)];
const TUFTS = Array.from({ length: 46 }, (_, i) => {
  const [a, d] = [i * 2.4, 0.62 + ((i * 37) % 30) / 100];
  return `M${Math.round((430 + Math.cos(a) * 415 * d) / 3) * 3} ${Math.round((128 + Math.sin(a) * 110 * d) / 3) * 3}h${6 + (i % 3) * 5}`;
}).join("");
const Rug = () => (
  <svg className="cz-rug" viewBox="0 0 860 270" aria-hidden>
    <path d={RUG} className="lip" transform="translate(0 12)" />
    <path d={RUG} className="top" />
    <path d={TUFTS} className="tuft" />
    <path d={RUG_IN} className="in" transform="translate(0 -4)" />
  </svg>
);

/** What a resting cat thinks, in a bubble next to its head, and three strokes that ask for a tap. */
function MoodSign({ cat, mood }: { cat: CatId; mood: Expr }) {
  return (
    <div className="cz-mood" key={cat} aria-hidden>
      <svg viewBox="0 0 106 92"><path d="M52 6C82 6 98 20 98 40C98 52 92 60 84 65L90 82L68 72Q60 74 52 74C22 74 8 60 8 40C8 20 22 6 52 6Z" fill="#fff" stroke="#14123a" strokeWidth="5" strokeLinejoin="round" />
        {mood === "annoyed" ? <path d="M30 41h.1M53 41h.1M76 41h.1" stroke="#14123a" strokeWidth="11" strokeLinecap="round" /> : <path d="M53 63C22 42 30 20 43 21Q51 22 53 30Q55 22 63 21C76 20 84 42 53 63Z" fill="#ff4f9a" />}
      </svg>
      <Dashes />
    </div>
  );
}

/** Three yellow strokes next to something that wants to be touched. */
const Dashes = () => (
  <svg className="cz-dash" viewBox="0 0 46 52" aria-hidden>
    <g stroke="#8a4f14" strokeWidth="2.2" strokeLinejoin="round"><path d="M3 22 5 2l12 1-3 20z" fill="#ffe680" /><path d="M18 27 32 7l10 8-16 17z" fill="#ffdc55" /><path d="M25 39l20-9 4 11-22 7z" fill="#ffe680" /><path d="M7.5 5l4 .4-1.4 9zM32 11.500l3 2.400-7 7z" fill="#fff" stroke="none" /></g>
  </svg>
);

/** What goes on outside: everyone has their own night. */
function Weather({ cat }: { cat: CatId }) {
  return (
    <svg className={`cz-sky ${cat}`} viewBox="0 0 288 262" aria-hidden>
      <clipPath id="cz-pane"><path d="M4 258V116A132 113 0 0 1 134 4V98H4ZM154 4A132 113 0 0 1 284 98H154ZM4 116H134V256H4ZM154 116H284V256H154Z" /></clipPath>
      <g clipPath="url(#cz-pane)">
        {cat === "banana" && Array.from({ length: 26 }, (_, i) => <path key={i} className="rain" d={`M${(i * 53) % 310} -40l-7 26`} style={{ animationDelay: `${-((i * 0.37) % 1.1)}s` }} />)}
        {cat === "happy" && [[70, 70, "#ffd91a"], [215, 60, "#ff8fba"], [205, 150, "#44e0fc"]].map(([x, y, c], i) => (
          <g key={i} transform={`translate(${x} ${y})`}><g className="boom" stroke={c as string} style={{ animationDelay: `${i * 1.1}s` }}>{Array.from({ length: 10 }, (_, j) => <path key={j} d="M0 -14V-36" transform={`rotate(${j * 36})`} />)}</g></g>
        ))}
        {(cat === "sigma" || cat === "handshake") && [0, 1].map((i) => <path key={i} className="shoot" d="M0 0L46 -20" style={{ animationDelay: `${i * 3.4}s`, translate: `${230 - i * 120}px ${20 + i * 40}px` } as CSSProperties} />)}
      </g>
    </svg>
  );
}
