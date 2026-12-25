import { useEffect, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import type { GameHost, UiState } from "../game/GameHost";
import { STICK_RADIUS, dragCentre, stickVector, type Point } from "../game/input/stick";
import { redName } from "../game/simulation/progression";
import { tr } from "../i18n/lang";
import { Btn } from "./Button";
import { RedSticker } from "./RedSticker";

/**
 * On-screen controls: a joystick that appears under the left thumb, and jump,
 * dash and red power buttons under the right one. They act on pointerdown, not
 * on click, so they work while another finger holds the stick.
 * `active` is false behind cards and windows: the controls hide, but a thumb
 * that stays on the stick keeps steering when play goes on.
 */
export function TouchControls({ ui, host, active }: { ui: UiState; host: GameHost; active: boolean }) {
  const zone = useRef<HTMLDivElement>(null);
  const base = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const held = useRef<{ id: number; centre: Point } | null>(null);

  useEffect(() => {
    const show = (finger: Point | null) => {
      const h = held.current;
      const b = base.current;
      const k = knob.current;
      const z = zone.current;
      if (!b || !k || !z) return;
      b.classList.toggle("held", !!h);
      if (!h || !finger) {
        b.style.left = b.style.top = k.style.transform = "";
        host.setStick(0, 0);
        return;
      }
      const r = z.getBoundingClientRect();
      b.style.left = `${h.centre.x - r.left}px`;
      b.style.top = `${h.centre.y - r.top}px`;
      const dx = finger.x - h.centre.x;
      const dy = finger.y - h.centre.y;
      k.style.transform = `translate(${dx}px, ${dy}px)`;
      const v = stickVector(dx, dy);
      host.setStick(v.x, v.y);
    };
    const down = (e: PointerEvent) => {
      if (held.current) return;
      const at = { x: e.clientX, y: e.clientY };
      held.current = { id: e.pointerId, centre: at };
      show(at);
    };
    const move = (e: PointerEvent) => {
      const h = held.current;
      if (!h || e.pointerId !== h.id) return;
      const at = { x: e.clientX, y: e.clientY };
      h.centre = dragCentre(h.centre, at);
      show(at);
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== held.current?.id) return;
      held.current = null;
      show(null);
    };
    const drop = () => {
      held.current = null;
      show(null);
    };
    const z = zone.current;
    z?.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("blur", drop);
    return () => {
      drop();
      z?.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("blur", drop);
    };
  }, [host]);

  const press = (action: "jump" | "dash" | "skill") => (e: ReactPointerEvent) => {
    e.preventDefault();
    host.press(action);
    if (action !== "jump") return;
    // held down, it keeps an item that can fly in the air; the finger may slide off the button
    const finger = e.pointerId;
    host.holdJump(true);
    const end = (u: PointerEvent) => {
      if (u.pointerId !== finger) return;
      host.holdJump(false);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };
  const red = ui.red;
  const redReady = !!red && red.cd <= 0;
  const turn = (ready: number) => ({ "--ready": `${Math.max(0, Math.min(1, ready)) * 360}deg` }) as CSSProperties;

  return (
    <div className={`touchpad ${active ? "" : "away"}`} style={{ "--stick": `${STICK_RADIUS * 2}px` } as CSSProperties}>
      <div className="tc-zone" ref={zone}>
        <div className="tc-stick" ref={base}>
          <div className="tc-knob" ref={knob} />
        </div>
      </div>
      {!red && (
        // a boss may ask for this key, so it is always in its place
        <Btn sound="none" className="tc-btn tc-red none" aria-label={tr("大招（还没有红色能力）", "Power (no red power yet)")} aria-disabled onPointerDown={press("skill")}>
          <b className="q">Q</b>
          <span>{tr("大招", "Power")}</span>
        </Btn>
      )}
      {red && (
        <Btn sound="none" className={`tc-btn tc-red ${redReady ? "ready" : ""} ${red.passive ? "passive" : ""}`} style={turn(1 - red.cd / red.max)} aria-label={redName(red.id)} aria-disabled={red.passive || !redReady} onPointerDown={press("skill")}>
          <RedSticker id={red.id} />
          {red.cd > 0 && <b>{Math.ceil(red.cd)}</b>}
          <span>{red.passive ? tr("自动", "Auto") : tr("大招", "Power")}</span>
        </Btn>
      )}
      <Btn sound="none" className={`tc-btn tc-dash ${ui.dashReady >= 1 ? "ready" : ""}`} style={turn(ui.dashReady)} aria-label={tr("冲刺", "Dash")} onPointerDown={press("dash")}>
        <svg viewBox="0 0 32 32" aria-hidden><path d="M5 6l10 10L5 26M16 6l10 10-10 10" /></svg>
        {ui.dashMax > 1 && <b>{ui.dashes}</b>}
        <span>{tr("冲刺", "Dash")}</span>
      </Btn>
      <Btn sound="none" variant="main" className="tc-btn tc-jump" aria-label={tr("跳跃", "Jump")} onPointerDown={press("jump")}>
        <svg viewBox="0 0 32 32" aria-hidden><path d="M6 17L16 7l10 10M16 8v18" /></svg>
        <span>{tr("跳", "Jump")}</span>
      </Btn>
    </div>
  );
}
