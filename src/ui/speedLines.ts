const INK = "#14123a";

/** Wedges that run from the edges towards a point (0..1). `since`: seconds after the hit; below 0 they close in. */
export function drawSpeedLines(g: CanvasRenderingContext2D, w: number, h: number, f: { x: number; y: number }, since: number, color: string): void {
  const [cx, cy] = [w * f.x, h * f.y];
  const far = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 1.05;
  // the lines close in while the boss falls, jump back when it lands, and settle around it
  const hit = since < 0 ? 0 : Math.exp(-since * 3.5);
  const clear = Math.min(w, h) * (since < 0 ? 0.62 : 0.4 - 0.12 * hit);
  g.clearRect(0, 0, w, h);

  const shade = g.createRadialGradient(cx, cy, clear * 0.9, cx, cy, far);
  shade.addColorStop(0, "rgba(29, 21, 48, 0)");
  shade.addColorStop(0.5, "rgba(29, 21, 48, 0.55)");
  shade.addColorStop(1, "rgba(29, 21, 48, 0.85)");
  g.fillStyle = shade;
  g.fillRect(0, 0, w, h);

  const n = since < 0 ? 80 : 130;
  for (let i = 0; i < n; i++) {
    const a = ((i + Math.random()) / n) * Math.PI * 2;
    const wide = ((0.25 + Math.random() ** 2) * (1 + hit * 1.2) * Math.PI) / n;
    const tip = clear * (1 + Math.random() * 0.75);
    g.fillStyle = i % 5 === 0 ? color : i % 5 < 3 ? "#ffffff" : INK;
    g.globalAlpha = i % 5 === 0 ? 0.85 : 0.75;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * tip, cy + Math.sin(a) * tip);
    g.lineTo(cx + Math.cos(a - wide) * far, cy + Math.sin(a - wide) * far);
    g.lineTo(cx + Math.cos(a + wide) * far, cy + Math.sin(a + wide) * far);
    g.fill();
  }
  g.globalAlpha = 1;
}
