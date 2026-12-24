import { useSyncExternalStore } from "react";

/**
 * Is the player using a touch screen right now? Starts from the device's main
 * pointer and follows what is really used: a tap turns touch on, the mouse or a
 * key press turns it off. `body.touch` carries it to the CSS.
 */
let touch = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
const listeners = new Set<() => void>();

function set(on: boolean): void {
  if (on === touch) return;
  touch = on;
  document.body.classList.toggle("touch", on);
  for (const fn of listeners) fn();
}

if (typeof window !== "undefined") {
  document.body.classList.toggle("touch", touch);
  window.addEventListener("pointerdown", (e) => set(e.pointerType !== "mouse"), { capture: true });
  window.addEventListener("keydown", (e) => {
    // an on-screen keyboard also sends keys while a name is typed
    if (!(e.target instanceof HTMLInputElement)) set(false);
  });
  // iOS only shows :active styles on pages that listen for touches
  document.addEventListener("touchstart", () => {}, { passive: true });
}

export const isTouch = () => touch;

export function useTouch(): boolean {
  return useSyncExternalStore((fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, isTouch);
}

/** Descriptions of the red powers name the Q key; on a touch screen they name the red button. */
export function forTouch(text: string): string {
  return touch ? text.replace(/^按 Q：/, "点红色按钮：").replace(/^Press Q:/, "Tap the red button:") : text;
}
