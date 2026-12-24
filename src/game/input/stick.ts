/** Virtual joystick maths, kept apart from the DOM so it can be tested. */
export const STICK_RADIUS = 56; // css px from the centre to full tilt
const DEAD = 0.14; // of the radius: a resting thumb does not move the player
const FULL = 0.7; // full speed is reached before the rim, where thumbs get imprecise

export interface Point {
  x: number;
  y: number;
}

/** Finger offset from the stick's centre, turned into a direction of length 0..1. */
export function stickVector(dx: number, dy: number): Point {
  const d = Math.hypot(dx, dy);
  const k = d / STICK_RADIUS;
  if (k < DEAD) return { x: 0, y: 0 };
  const speed = Math.min(1, 0.35 + (0.65 * (k - DEAD)) / (FULL - DEAD));
  return { x: (dx / d) * speed, y: (dy / d) * speed };
}

/** A finger that slides past the rim drags the stick along, so turning back responds at once. */
export function dragCentre(centre: Point, finger: Point): Point {
  const dx = finger.x - centre.x;
  const dy = finger.y - centre.y;
  const d = Math.hypot(dx, dy);
  if (d <= STICK_RADIUS) return centre;
  const k = (d - STICK_RADIUS) / d;
  return { x: centre.x + dx * k, y: centre.y + dy * k };
}
