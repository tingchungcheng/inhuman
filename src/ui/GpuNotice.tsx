import { useState } from "react";
import { tr } from "../i18n/lang";
import { Btn } from "./Button";
import { Ico } from "./Ico";
import { gpu, markNoticeSeen, noticeSeen } from "./gpu";

/**
 * Told once before the first game when the browser draws without the graphics
 * card: the game is slow then. If it cannot draw at all, the notice stays.
 */
export function GpuNotice(props: { low: boolean; onLow: () => void }) {
  const [state] = useState(gpu);
  const [open, setOpen] = useState(state === "none" || (state === "processor" && !noticeSeen()));
  if (!open) return null;
  const close = () => {
    markNoticeSeen();
    setOpen(false);
  };
  return (
    <div className="mpanel-wrap gpu-notice" role="alertdialog" aria-labelledby="gpu-title">
      <div className="mpanel sheet ask">
        <div className="mpanel-head">
          <h2 id="gpu-title"><Ico n="warn" s={30} /> {tr("浏览器没有用显卡", "Your graphics card is napping")}</h2>
        </div>
        <div className="askrun">
          <p>
            {state === "none"
              ? tr("现在画不出 3D 画面，游戏开不了。", "The browser cannot draw 3D right now, so the game cannot start.")
              : tr("现在靠处理器画 3D，会很卡。", "The processor is drawing all the 3D by itself, so the game will be slow.")}
          </p>
          <ol>
            <li>{tr("打开浏览器的设置，找到「系统」", "Open the browser's settings and find “System”")}</li>
            <li>{tr("打开「图形加速」（也叫「硬件加速」）", "Turn on “graphics acceleration” (or “hardware acceleration”)")}</li>
            <li>{tr("重新启动浏览器", "Restart the browser")}</li>
          </ol>
          <div>
            {state === "processor" && !props.low && (
              <Btn variant="main" onClick={() => (props.onLow(), close())}>{tr("先用低画质", "Use low quality for now")}</Btn>
            )}
            {state === "none" ? (
              <Btn variant="main" onClick={() => window.location.reload()}>{tr("再试一次", "Try again")}</Btn>
            ) : (
              <Btn sound="back" onClick={close}>{tr("知道了", "Got it")}</Btn>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
