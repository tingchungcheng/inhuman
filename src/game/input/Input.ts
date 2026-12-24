import type { InputState } from "../simulation/types";

/** Turns key presses and the on-screen controls into game actions. The simulation never sees DOM events. */
export class Input {
  private keys = new Set<string>();
  private dashQueued = false;
  private jumpQueued = false;
  private skillQueued = false;
  private stick = { x: 0, y: 0 };
  private jumpButton = false;
  private touched = false;
  onPause: (() => void) | null = null;
  onDebug: (() => void) | null = null;
  onMap: (() => void) | null = null;
  onNumber: ((n: number) => void) | null = null;

  private down = (e: KeyboardEvent) => {
    if (e.repeat) {
      if (["Space"].includes(e.code)) e.preventDefault();
      return;
    }
    this.keys.add(e.code);
    this.touched = false;
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
      this.dashQueued = true;
      e.preventDefault();
    }
    if (e.code === "Space") {
      this.jumpQueued = true;
      e.preventDefault();
    }
    if (e.code === "KeyQ") this.skillQueued = true;
    if (e.code === "Escape" || e.code === "KeyP") this.onPause?.();
    if (e.code === "KeyM") this.onMap?.();
    if (e.code === "F3" || e.code === "Backquote") {
      e.preventDefault();
      this.onDebug?.();
    }
    const m = e.code.match(/^Digit([1-9])$/);
    if (m) this.onNumber?.(Number(m[1]));
  };

  private up = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private blur = () => this.keys.clear();

  /** On-screen joystick, screen directions, length 0..1. */
  setStick(x: number, y: number): void {
    if (x || y) this.touched = true;
    this.stick.x = x;
    this.stick.y = y;
  }

  /** On-screen button: acts like one press of its key. */
  press(action: "jump" | "dash" | "skill"): void {
    this.touched = true;
    if (action === "jump") this.jumpQueued = true;
    else if (action === "dash") this.dashQueued = true;
    else this.skillQueued = true;
  }

  /** On-screen jump button, for as long as a finger rests on it. */
  holdJump(on: boolean): void {
    this.jumpButton = on;
  }

  attach(): void {
    window.addEventListener("keydown", this.down);
    window.addEventListener("keyup", this.up);
    window.addEventListener("blur", this.blur);
  }

  detach(): void {
    window.removeEventListener("keydown", this.down);
    window.removeEventListener("keyup", this.up);
    window.removeEventListener("blur", this.blur);
  }

  read(): InputState {
    const k = this.keys;
    let x = 0;
    let z = 0;
    if (k.has("KeyA") || k.has("ArrowLeft")) x -= 1;
    if (k.has("KeyD") || k.has("ArrowRight")) x += 1;
    if (k.has("KeyW") || k.has("ArrowUp")) z -= 1;
    if (k.has("KeyS") || k.has("ArrowDown")) z += 1;
    if (!x && !z) {
      x = this.stick.x;
      z = this.stick.y;
    }
    const dash = this.dashQueued;
    this.dashQueued = false;
    const jump = this.jumpQueued;
    this.jumpQueued = false;
    const skill = this.skillQueued;
    this.skillQueued = false;
    return { moveX: x, moveZ: z, dash, jump, skill, jumpHeld: k.has("Space") || this.jumpButton, touch: this.touched };
  }
}
