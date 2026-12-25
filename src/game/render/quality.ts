/** Picture quality: what each step of the setting costs and shows. Only the picture changes, never the rules. */
export type Quality = "low" | "medium" | "high";

export interface QualityLook {
  /** Side of the shadow map in pixels; 0 = only the round blobs under everyone's feet. */
  shadowMap: number;
  /** Full 3D: at most this many real pixels per css pixel. */
  maxPixelRatio: number;
  /** Full 3D: smooth edges. */
  antialias: boolean;
  /** Share of the grass that is drawn. */
  grass: number;
  /** Sunbeams over the city. */
  shafts: boolean;
}

export const QUALITY: Record<Quality, QualityLook> = {
  low: { shadowMap: 0, maxPixelRatio: 1, antialias: false, grass: 0, shafts: false },
  medium: { shadowMap: 1024, maxPixelRatio: 1.25, antialias: true, grass: 0.5, shafts: true },
  high: { shadowMap: 2048, maxPixelRatio: 2, antialias: true, grass: 1, shafts: true },
};

/** Frames per second the player can choose; 0 = as many as the screen shows. */
export const FPS_LIMITS = [30, 60, 120, 0] as const;
export type FpsLimit = (typeof FPS_LIMITS)[number];

/** A browser wakes the game up this much too early or late, in ms. */
const JITTER = 1.5;

/** Decides which screen refreshes get a new picture when the frame rate is limited. */
export class FramePacer {
  private due = 0;

  /** `now` in ms. True = draw this one. */
  ready(now: number, limit: number): boolean {
    if (limit <= 0) return true;
    const gap = 1000 / limit;
    if (now < this.due - JITTER) return false;
    // on time (or long overdue): count from here, else keep the rhythm so the average is right
    const late = now - this.due;
    this.due = late <= JITTER || late >= gap ? now + gap : this.due + gap;
    return true;
  }
}

/** Easing that covers `share` of the way in 1/60 s, at any frame rate. */
export const ease = (share: number, dt: number): number => 1 - (1 - share) ** (dt * 60);
