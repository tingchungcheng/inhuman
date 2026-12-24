import { useState, type ButtonHTMLAttributes, type ComponentProps, type ReactNode } from "react";
import { sfx } from "./sfx";
import { isTouch } from "./touch";
import { tr } from "../i18n/lang";

/**
 * The game's only button. Every screen uses it, so shape, states and sounds
 * stay the same everywhere (tests/ui.test.ts fails on a raw <button>).
 *
 * - main:   the one thing to do next on a screen (yellow)
 * - plain:  everything else (cream)
 * - danger: throws something away (red)
 * - bare:   a clickable picture, no face of its own
 * `on` marks the current choice (cyan). Colours live in ui.css.
 */
export interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "main" | "plain" | "danger" | "bare";
  size?: "sm" | "md" | "lg";
  /** Square button that holds a single icon. Give it a title. */
  icon?: boolean;
  /** Big selectable block (cards, lists) instead of a one-line button. */
  tile?: boolean;
  on?: boolean;
  /** Click sound; "none" when the handler plays its own. */
  sound?: "click" | "open" | "back" | "start" | "none";
  /** Keyboard shortcut shown on the button. */
  hint?: string | number;
}

export function Btn({ variant = "plain", size = "md", icon, tile, on, sound = "click", hint, className = "", onClick, onMouseEnter, children, ...rest }: BtnProps) {
  const cls = ["btn", variant, size, icon && "icon", tile && "tile", on && "on", className].filter(Boolean).join(" ");
  return (
    <button
      type="button"
      {...rest}
      className={cls}
      onMouseEnter={(e) => {
        if (!isTouch()) sfx.hover(); // a tap also sends a fake hover
        onMouseEnter?.(e);
      }}
      onClick={(e) => {
        if (sound !== "none") sfx[sound]();
        onClick?.(e);
      }}
    >
      {hint !== undefined && <kbd>{hint}</kbd>}
      {children}
    </button>
  );
}

/** Red dot: a reward is waiting to be claimed. Its parent must be positioned. */
export function RedDot() {
  return <i className="reddot" role="img" aria-label={tr("有奖励可领", "Reward waiting")} />;
}

/** One-of-many switch: language, render mode, codex tabs. */
export function Seg<T extends string | number>(props: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; label?: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={props.label}>
      {props.options.map((o) => (
        <Btn key={String(o.v)} size="sm" role="radio" aria-checked={props.value === o.v} on={props.value === o.v} onClick={() => props.onChange(o.v)}>
          {o.label}
        </Btn>
      ))}
    </div>
  );
}

/** Numbered answers, shared by map events and story scenes. */
export function OptionList(props: { options: ReactNode[]; onChoose: (i: number) => void; sound?: BtnProps["sound"] }) {
  return (
    <div className="options">
      {props.options.map((o, i) => (
        <Btn
          key={i}
          tile
          hint={i + 1}
          sound={props.sound}
          style={{ animationDelay: `${i * 0.07}s` }}
          onClick={(e) => {
            e.stopPropagation();
            props.onChoose(i);
          }}
        >
          <span>{o}</span>
        </Btn>
      ))}
    </div>
  );
}

/** For things that cannot be undone: the first press asks, the second does it. */
export function ConfirmBtn({ ask, children, onClick, ...rest }: ComponentProps<typeof Btn> & { ask: ReactNode }) {
  const [asking, setAsking] = useState(false);
  return (
    <Btn {...rest} variant={asking ? "danger" : rest.variant ?? "plain"} onBlur={() => setAsking(false)} onClick={(e) => (asking ? onClick?.(e) : setAsking(true))}>
      {asking ? ask : children}
    </Btn>
  );
}
