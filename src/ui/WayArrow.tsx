import { useEffect, useRef } from "react";
import type { GameHost } from "../game/GameHost";
import { wayTo } from "../game/map/way";
import { useTouch } from "./touch";

/** Room the arrow leaves at the edges, for the HUD and the thumbs: top, right, bottom, left. */
function edges(touch: boolean, W: number, H: number): [number, number, number, number] {
  if (!touch) return [134, 64, 114, 64];
  return H > W ? [222, 40, 250, 40] : [138, 172, 76, 72];
}

/**
 * Shows the way to the place the player is sent to (game/map/way.ts): it hangs
 * above the place when that is in view, and points there from the edge when not.
 */
export function WayArrow({ host }: { host: GameHost }) {
  const touch = useTouch();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const a = ref.current;
      const box = a?.offsetParent as HTMLElement | null;
      if (!a || !box) return;
      const way = wayTo(host.world, host.tracked);
      a.style.visibility = way ? "" : "hidden";
      if (!way) return;
      const at = host.onScreen(way.x, way.y, way.z);
      const px = at.x - box.offsetLeft;
      const py = at.y - box.offsetTop;
      const [top, right, bottom, left] = edges(touch, box.clientWidth, box.clientHeight);
      const r = box.clientWidth - right;
      const b = box.clientHeight - bottom;
      let x = px;
      let y = py;
      let turn = 0;
      if (px < left || px > r || py < top || py > b) {
        // out from the middle, as far as the edges allow
        const cx = (left + r) / 2;
        const cy = (top + b) / 2;
        const dx = px - cx;
        const dy = py - cy;
        const k = Math.min((r - left) / 2 / Math.max(1, Math.abs(dx)), (b - top) / 2 / Math.max(1, Math.abs(dy)));
        x = cx + dx * k;
        y = cy + dy * k;
        turn = Math.atan2(dy, dx) - Math.PI / 2;
      }
      a.style.transform = `translate(${x}px, ${y}px) rotate(${turn}rad)`;
      a.style.color = way.color;
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [host, touch]);
  return (
    <div className="way-arrow" ref={ref} aria-hidden>
      <svg width="54" height="54" viewBox="-27 -27 54 54"><path d="M0 20 L-18 -2 L-7 -2 L-7 -20 L7 -20 L7 -2 L18 -2 Z" /></svg>
    </div>
  );
}
