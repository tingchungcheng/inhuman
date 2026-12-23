import { useEffect, useRef, useState } from "react";
import { tr } from "../i18n/lang";

const TIPS: [string, string][] = [
  ["正在给猫咪梳毛……", "Brushing the cats..."],
  ["正在说服鳄鱼不要咬人……", "Convincing the croc not to bite..."],
  ["正在把黄瓜藏在你身后……", "Hiding cucumbers behind you..."],
  ["正在把桌上的东西推下去……", "Knocking things off the table..."],
  ["咖啡店阿伯正在泡 kopi……", "Kopitiam Uncle is making kopi..."],
  ["正在数 Tikus……", "Counting the tikus..."],
  ["正在充电激光笔……", "Charging the laser pointer..."],
  ["猴子在偷你的香蕉……", "A monkey is stealing your banana..."],
  ["正在加载不是人类的东西……", "Loading inhuman things..."],
];

/**
 * Animated loading bar. Progress is partly fake: it creeps towards 90% on its
 * own and only finishes once `ready` is true, so a fast load still shows the
 * animation and a slow one never looks stuck.
 */
export function LoadingScreen(props: { ready: boolean; onDone: () => void; overlay?: boolean; minMs?: number }) {
  const [pct, setPct] = useState(0);
  const [tip, setTip] = useState(() => Math.floor(Math.random() * TIPS.length));
  const [out, setOut] = useState(false);
  const start = useRef(performance.now());
  const done = useRef(false);
  const ready = useRef(props.ready);
  ready.current = props.ready;
  const onDone = useRef(props.onDone);
  onDone.current = props.onDone;

  useEffect(() => {
    let raf = 0;
    let p = 0;
    const minMs = props.minMs ?? 1400;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const elapsed = performance.now() - start.current;
      const canFinish = ready.current && elapsed > minMs;
      if (canFinish) p += (1 - p) * 0.18 + 0.004;
      else p += (0.9 - p) * (Math.random() < 0.12 ? 0.09 : 0.012); // stutter like a real loader
      p = Math.min(1, p);
      setPct(p);
      if (p >= 0.999 && !done.current) {
        done.current = true;
        setOut(true);
        setTimeout(() => onDone.current(), 380);
      }
    };
    raf = requestAnimationFrame(tick);
    const tipT = setInterval(() => setTip((t) => (t + 1) % TIPS.length), 1100);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(tipT);
    };
  }, [props.minMs]);

  const t = TIPS[tip]!;
  return (
    <div className={`loader ${props.overlay ? "overlay" : ""} ${out ? "out" : ""}`} role="progressbar" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className="ld-logo">
        <span>IN</span>
        <span className="w">HUMAN</span>
      </div>
      <div className="ld-sub">{tr("简直不是人类", "Simply not human")}</div>
      <div className="ld-track">
        <div className="ld-fill" style={{ width: `${pct * 100}%` }} />
        <div className="ld-runner" style={{ left: `${pct * 100}%` }}>
          <div className="ld-cat">
            <i className="ear l" />
            <i className="ear r" />
            <i className="tail" />
            <i className="leg a" />
            <i className="leg b" />
          </div>
        </div>
      </div>
      <div className="ld-row">
        <span className="ld-tip" key={tip}>
          {tr(t[0], t[1])}
        </span>
        <b>{Math.floor(pct * 100)}%</b>
      </div>
    </div>
  );
}
