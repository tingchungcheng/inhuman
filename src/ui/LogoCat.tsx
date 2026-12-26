import { useEffect, useId, useRef, useState } from "react";
import { audio } from "../audio/engine";
import { tr } from "../i18n/lang";
import { Ico } from "./Ico";
import { EYE_WHITES, FACE, FUR, GLINTS, HEAD, BROWS, ICON_TILT, INK, LIDS, LID_LINES, PUPILS, RAY_DARK } from "./iconArt";
import { CatBody, type Bounds, type CatEvent } from "./logoCat";

type Face = "idle" | "held" | "happy" | "wink" | "tongue" | "huh" | "angry" | "dizzy" | "shades" | "sleep";

const FACE_PLAIN = FACE.slice(0, -1);
const [SMIRK] = FACE[FACE.length - 1];
const MOUTH: Record<Face, string> = {
  idle: SMIRK,
  shades: SMIRK,
  held: "M230 332H282V374H230Z",
  happy: "M200 330H216V346H248V330H264V346H296V330H312V362H200Z",
  wink: "M200 330H216V346H296V330H312V362H200Z",
  tongue: "M200 330H312V350H200Z",
  huh: "M240 338H272V366H240Z",
  angry: "M200 344H312V360H200ZM200 360H216V374H200ZM296 360H312V374H296Z",
  dizzy: "M200 348H228V334H256V348H284V334H312V350H284V364H256V350H228V364H200Z",
  sleep: "M236 340H276V354H236Z",
};
/** One eye's shape, drawn twice: the other eye is 184 to the right. */
const EYE = {
  happy: "M112 274V254H128V238H200V254H216V274H196V258H132V274Z",
  cross: "M126 222H146V238H162V222H182V242H166V262H182V284H162V268H146V284H126V262H142V242H126Z",
  dot: "M150 242H178V270H150Z",
};
const twice = (d: string) => (
  <>
    <path d={d} fill={INK} />
    <path d={d} fill={INK} transform="translate(184 0)" />
  </>
);

/** The icon's head with other faces. The plain one is the icon itself. */
function CatHead({ face }: { face: Face }) {
  const clip = useId();
  const shut = face === "happy" || face === "sleep";
  return (
    <svg className="iconcat" viewBox="46 34 420 420" aria-hidden>
      <clipPath id={clip}>
        <path d={EYE_WHITES} />
      </clipPath>
      <g transform={`rotate(${ICON_TILT} 256 244)`}>
        <path d={HEAD} transform="translate(16 20)" fill={INK} stroke={INK} strokeWidth="60" strokeLinejoin="round" />
        <path d={HEAD} fill="none" stroke="#fff" strokeWidth="60" strokeLinejoin="round" />
        <path d={HEAD} fill={FUR} stroke={INK} strokeWidth="20" strokeLinejoin="round" />
        {FACE_PLAIN.map(([d, fill]) => (
          <path key={d} d={d} fill={fill} />
        ))}
        {(face === "happy" || face === "tongue") && <path d="M92 296H132V318H92ZM380 296H420V318H380Z" fill="#ff8fab" />}
        {face === "angry" && <path d="M86 146H426V214H86Z" fill="#ff4b3e" opacity="0.55" />}
        {!shut && <path d={EYE_WHITES} fill="#fff" />}
        {(face === "held" || face === "huh") && twice(EYE.dot)}
        {face === "dizzy" && twice(EYE.cross)}
        {face === "happy" && twice(EYE.happy)}
        {face === "sleep" && <path d={LID_LINES} fill={INK} />}
        {(face === "idle" || face === "wink" || face === "tongue" || face === "angry") && (
          <g clipPath={`url(#${clip})`}>
            <g className="ic-pupils">
              <path d={PUPILS} fill={INK} />
              <path d={GLINTS} fill={RAY_DARK} />
            </g>
          </g>
        )}
        {face === "wink" && (
          <>
            <path d="M294 216H402V294H294Z" fill={FUR} />
            <path d={EYE.happy} fill={INK} transform="translate(184 0)" />
          </>
        )}
        {face === "idle" && (
          <g className="ic-lids">
            <path d={LIDS} fill={FUR} />
            <path d={LID_LINES} fill={INK} />
          </g>
        )}
        {face === "angry" ? (
          <path d="M100 190L228 226V256L100 220ZM412 190L284 226V256L412 220Z" fill={INK} />
        ) : face === "huh" ? (
          <path d="M104 200H224V226H104ZM288 170H408V194H288Z" fill={INK} />
        ) : face === "held" ? (
          <path d="M112 178H208V200H112ZM304 178H400V200H304Z" fill={INK} />
        ) : (
          !shut && <path d={BROWS} fill={INK} />
        )}
        <path d={MOUTH[face]} fill={INK} />
        {face === "held" && <path d="M242 356H270V374H242Z" fill="#ff6f91" />}
        {face === "tongue" && <path className="lc-tongue" d="M232 350H284V392H274V402H242V392H232Z" fill="#ff6f91" stroke={INK} strokeWidth="10" />}
        {face === "shades" && (
          <g className="lc-shades">
            <path d="M84 206H428V232H416V270H400V288H312V270H296V240H216V270H200V288H112V270H96V232H84Z" fill={INK} />
            <path d="M120 230H144V246H128V262H112V246H120ZM312 230H336V246H320V262H304V246H312Z" fill="#fff" />
          </g>
        )}
      </g>
    </svg>
  );
}

interface Puff {
  id: number;
  icon: string;
  x: number;
  y: number;
}

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

const TRICKS = ["spin", "wink", "tongue", "huh", "shades", "duck", "happy"] as const;
/** Pokes within POKE_MS of each other: this many annoy it, that many make it leave. */
const POKE_MS = 1100;
const ANNOYED = 5;
const FED_UP = 9;
const SLEEP_MS = 14000;
/** Holding still this long is a cuddle, moving further than DRAG_PX is a lift. */
const HOLD_MS = 420;
const DRAG_PX = 7;

/**
 * The cat head on the title, as a small companion: it watches the pointer, does
 * a different trick for every poke, can be stroked, carried and thrown, falls
 * asleep when nobody cares, and always hops back onto the title.
 */
export function LogoCat() {
  const seat = useRef<HTMLSpanElement>(null);
  const mover = useRef<HTMLSpanElement>(null);
  const head = useRef<HTMLSpanElement>(null);
  const [face, setFace] = useState<Face>("idle");
  const [say, setSay] = useState<{ text: string; left: boolean; id: number } | null>(null);
  const [puffs, setPuffs] = useState<Puff[]>([]);
  const [watching, setWatching] = useState(false);

  useEffect(() => {
    const seatEl = seat.current!;
    const moverEl = mover.current!;
    const headEl = head.current!;
    const logo = seatEl.closest(".logo")!;
    const room = seatEl.closest(".menu2")!;
    let mood: Face = "idle";
    let raf = 0;
    let last = 0;
    let nextId = 0;
    let faceTimer = 0;
    let sayTimer = 0;
    let holdTimer = 0;
    let purrTimer = 0;
    const puffTimers = new Set<number>();
    let bounds: Bounds = { l: 0, t: 0, r: 0, b: 0 };
    let pokes = 0;
    let lastPoke = 0;
    let lastTrick = "";
    let lastActive = performance.now();
    let sulking = false;
    let stroke = 0;
    let press: { id: number; x: number; y: number; dragging: boolean; purring: boolean; trail: [t: number, x: number, y: number][] } | null = null;

    const look = (f: Face, ms = 0) => {
      window.clearTimeout(faceTimer);
      mood = f;
      setFace(f);
      if (ms) faceTimer = window.setTimeout(() => look("idle"), ms);
    };
    const speak = (text: string, ms = 1300) => {
      window.clearTimeout(sayTimer);
      const r = headEl.getBoundingClientRect();
      setSay({ text, left: r.right + 40 + text.length * 9 > window.innerWidth, id: nextId++ });
      sayTimer = window.setTimeout(() => setSay(null), ms);
    };
    const puff = (icon: string, n = 1) => {
      const list = Array.from({ length: n }, (_, i): Puff => ({ id: nextId++, icon, x: (n === 1 ? Math.random() - 0.5 : i / (n - 1) - 0.5) * 90, y: Math.random() * 20 }));
      setPuffs((p) => [...p, ...list]);
      const timer = window.setTimeout(() => {
        puffTimers.delete(timer);
        setPuffs((p) => p.filter((q) => !list.includes(q)));
      }, 1000);
      puffTimers.add(timer);
    };
    const shakeTitle = () => {
      if (calm()) return;
      logo.querySelectorAll(".lch").forEach((el, i, all) => {
        const far = Math.abs(i - (all.length - 1) / 2);
        el.animate([{ transform: "none" }, { transform: `translateY(${0.1 - far * 0.015}em) scaleY(0.88)` }, { transform: "translateY(-0.05em)" }, { transform: "none" }], { duration: 340, delay: far * 32, easing: "ease-out" });
      });
    };

    const onEvent = (e: CatEvent) => {
      if (e === "bounce") {
        audio.play("strike", { rate: 0.75, gain: 0.9, vary: true });
        puff("star");
      } else if (e === "dizzy") {
        look("dizzy");
        speak(tr("我没事…", "I'm fine..."), 1100);
        puff("star", 3);
      } else if (e === "hop") audio.play("swing", { rate: 1.5, gain: 0.5, vary: true });
      else if (e === "peek") {
        look("huh");
        speak(tr("走了没？", "Gone yet?"));
      } else if (e === "land") {
        audio.play("plop", { rate: 0.85, gain: 0.8 });
        shakeTitle();
        if (sulking) {
          sulking = false;
          look("angry", 1600);
          speak(tr("哼，给你面子", "Fine. I live here."), 1700);
        } else if (mood === "held" || mood === "dizzy") look("happy", 900);
        else if (mood === "huh") look("idle");
      }
    };
    const cat = new CatBody(seatEl.offsetWidth, onEvent);

    const place = () => {
      moverEl.style.transform = `translate(${cat.x}px, ${cat.y}px)`;
      headEl.style.transform = `rotate(${cat.r}deg) scale(${1 + cat.squash}, ${1 - cat.squash})`;
      seatEl.dataset.mode = cat.mode;
      seatEl.classList.toggle("away", cat.away);
    };
    const frame = (now: number) => {
      let left = Math.min(0.05, (now - last) / 1000);
      last = now;
      while (left > 0) {
        const dt = Math.min(left, 1 / 120);
        cat.step(dt, bounds);
        left -= dt;
      }
      if (cat.still) cat.squash = 0;
      place();
      raf = cat.still ? 0 : requestAnimationFrame(frame);
    };
    /** Start moving, with the window measured afresh. */
    const run = () => {
      const s = seatEl.getBoundingClientRect();
      const w = room.getBoundingClientRect();
      const half = s.width / 2;
      const cx = s.left + half;
      const cy = s.top + s.height / 2;
      cat.setSize(s.width);
      bounds = { l: w.left + half - cx, t: w.top + half - cy, r: w.right - half - cx, b: w.bottom - half - cy };
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    /** Pointer position in pixels from the seat. */
    const at = (e: PointerEvent): [number, number] => {
      const s = seatEl.getBoundingClientRect();
      return [e.clientX - s.left - s.width / 2, e.clientY - s.top - s.height / 2];
    };

    const tall = () => seatEl.offsetWidth;
    const meow = (rate: number) => audio.play("meow", { rate, vary: true });
    const purr = () => {
      look("happy", 1500);
      puff("heart");
      audio.play("blip", { rate: 0.45, gain: 0.7 });
    };
    const poke = () => {
      const now = performance.now();
      pokes = now - lastPoke < POKE_MS ? pokes + 1 : 1;
      lastPoke = now;
      const flat = calm();
      if (mood === "sleep") {
        look("held", 700);
        speak(tr("？！", "?!"), 800);
        meow(1.5);
        if (!flat) cat.jump(tall() * 0.7, 0);
        run();
        return;
      }
      cat.press(7);
      run();
      if (pokes >= FED_UP) {
        pokes = 0;
        sulking = true;
        look("angry");
        speak(tr("我不干了！", "I quit!"), 1200);
        audio.play("zoom", { rate: 1.2 });
        if (flat) cat.wait(0.6);
        else cat.launch(700 + Math.random() * 700, -900 - Math.random() * 300);
        return;
      }
      if (pokes >= ANNOYED) {
        look("angry", 1300);
        puff("angry");
        audio.play("hiss");
        if (pokes === ANNOYED) speak(tr("再戳试试", "Do it. I dare you."), 1500);
        return;
      }
      // a quick poke in the middle of a trick only squashes it
      if (cat.mode !== "home") return;
      const trick = pick(TRICKS.filter((t) => t !== lastTrick && !(flat && (t === "spin" || t === "duck"))));
      lastTrick = trick;
      if (trick === "spin") {
        look("happy", 900);
        cat.jump(tall() * 0.95, Math.random() < 0.5 ? 1 : -1);
      } else if (trick === "duck") {
        look("held");
        cat.duck();
      } else if (trick === "wink") {
        look("wink", 1200);
        puff("heart");
        meow(1.15);
      } else if (trick === "tongue") {
        look("tongue", 1300);
        speak(tr("略略略", "Bleh"));
        audio.play("blip", { rate: 1.3 });
      } else if (trick === "huh") {
        look("huh", 1300);
        speak(tr("哈？", "Huh?"));
        meow(0.8);
      } else if (trick === "shades") {
        look("shades", 2200);
        audio.play("coins", { gain: 0.6 });
        window.setTimeout(() => cat.mode === "home" && puff("spark", 2), 420);
      } else {
        look("happy", 1200);
        speak(tr("喵～", "Meow!"));
        puff("heart", 3);
        meow(1.3);
      }
    };

    const down = (e: PointerEvent) => {
      if (press || (e.pointerType === "mouse" && e.button !== 0)) return;
      e.preventDefault();
      headEl.setPointerCapture(e.pointerId);
      const [x, y] = at(e);
      press = { id: e.pointerId, x, y, dragging: false, purring: false, trail: [[e.timeStamp, x, y]] };
      lastActive = performance.now();
      window.clearTimeout(holdTimer);
      if (cat.away) {
        lift(x, y); // caught in the air
        return;
      }
      holdTimer = window.setTimeout(() => {
        if (!press || press.dragging) return;
        press.purring = true;
        purr();
        purrTimer = window.setInterval(purr, 480);
      }, HOLD_MS);
    };
    const lift = (x: number, y: number) => {
      if (!press) return;
      window.clearTimeout(holdTimer);
      window.clearInterval(purrTimer);
      press.dragging = true;
      sulking = false;
      seatEl.classList.add("held");
      cat.grab(x, y);
      look("held");
      speak(pick([tr("放我下来！", "Put me down!"), tr("去哪？", "Where to?"), tr("我恐高！", "Not the heights!")]), 1500);
      meow(1.4);
      run();
    };
    const move = (e: PointerEvent) => {
      if (!press || e.pointerId !== press.id) return;
      const [x, y] = at(e);
      press.trail.push([e.timeStamp, x, y]);
      while (press.trail.length > 2 && e.timeStamp - press.trail[0][0] > 90) press.trail.shift();
      if (!press.dragging && Math.hypot(x - press.x, y - press.y) > DRAG_PX) lift(press.x, press.y);
      if (press.dragging) cat.pull(x, y);
    };
    const up = (e: PointerEvent) => {
      if (!press || e.pointerId !== press.id) return;
      const { dragging, purring, trail } = press;
      press = null;
      lastActive = performance.now();
      window.clearTimeout(holdTimer);
      window.clearInterval(purrTimer);
      seatEl.classList.remove("held");
      if (dragging) {
        const [t0, x0, y0] = trail[0];
        const [, x1, y1] = trail[trail.length - 1];
        // held still before letting go is no throw
        const s = Math.max(16, e.timeStamp - t0) / 1000;
        const still = calm() || e.type === "pointercancel";
        if (cat.release(still ? 0 : (x1 - x0) / s, still ? 0 : (y1 - y0) / s)) {
          speak(tr("啊啊啊啊", "AAAAAAH"), 1200);
          audio.play("zoom", { rate: 1.1 });
        } else look("huh");
        run();
      } else if (!purring && e.type === "pointerup") poke();
    };

    /** The eyes follow the mouse; moving it over the head strokes it. */
    const watch = (e: PointerEvent) => {
      lastActive = performance.now();
      if (e.pointerType !== "mouse") return setWatching(false);
      setWatching(true);
      const r = headEl.getBoundingClientRect();
      const dx = e.clientX - r.left - r.width / 2;
      const dy = e.clientY - r.top - r.height / 2;
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / 160);
      headEl.style.setProperty("--ex", `${-24 + (dx / d) * k * 24}px`);
      headEl.style.setProperty("--ey", `${(dy / d) * k * 16}px`);
      if (press || cat.mode !== "home" || !headEl.contains(e.target as Node)) {
        stroke = 0;
        return;
      }
      stroke += Math.abs(e.movementX) + Math.abs(e.movementY);
      if (stroke > r.width * 2.6 && mood !== "angry") {
        stroke = 0;
        purr();
      }
    };
    const key = () => (lastActive = performance.now());
    const bored = window.setInterval(() => {
      const idle = performance.now() - lastActive > SLEEP_MS;
      if (idle && mood === "idle" && cat.mode === "home") look("sleep");
      else if (!idle && mood === "sleep") look("huh", 700);
    }, 700);

    headEl.addEventListener("pointerdown", down);
    headEl.addEventListener("pointermove", move);
    headEl.addEventListener("pointerup", up);
    headEl.addEventListener("pointercancel", up);
    window.addEventListener("pointermove", watch);
    window.addEventListener("pointerdown", key);
    window.addEventListener("keydown", key);
    return () => {
      cancelAnimationFrame(raf);
      for (const t of [faceTimer, sayTimer, holdTimer, purrTimer, bored, ...puffTimers]) window.clearTimeout(t);
      headEl.removeEventListener("pointerdown", down);
      headEl.removeEventListener("pointermove", move);
      headEl.removeEventListener("pointerup", up);
      headEl.removeEventListener("pointercancel", up);
      window.removeEventListener("pointermove", watch);
      window.removeEventListener("pointerdown", key);
      window.removeEventListener("keydown", key);
    };
  }, []);

  return (
    <span className="logo-cat" ref={seat} data-face={face} data-mode="home" aria-hidden>
      <span className="lc-move" ref={mover}>
        <span className={`lc-head ${watching ? "watching" : ""}`} ref={head}>
          <CatHead face={face} />
        </span>
        {face === "sleep" && <span className="lc-zzz"><i>Z</i><i>Z</i><i>z</i></span>}
        {puffs.map((p) => (
          <span key={p.id} className="lc-puff" style={{ left: `calc(50% + ${p.x}%)`, top: `${p.y - 6}%` }}><Ico n={p.icon} s={30} /></span>
        ))}
        {say && <span key={say.id} className={`lc-say ${say.left ? "left" : ""}`}>{say.text}</span>}
      </span>
    </span>
  );
}
