import { nextStep, updateFlow } from "../src/game/simulation/flow";
import { moveGround } from "../src/game/simulation/movement";
import { placePlayer } from "../src/game/simulation/player";
import { heightAt } from "../src/game/simulation/terrain";
import type { World } from "../src/game/simulation/types";

/** Walks a ground mob towards a player standing at `target`. */
export function walkTo(w: World, m: { x: number; z: number }, target: { x: number; z: number }, steps: number, done = () => false): void {
  placePlayer(w, target.x, target.z);
  updateFlow(w);
  for (let i = 0; i < steps && !done(); i++) {
    const to = nextStep(w, m.x, m.z);
    const dx = to.x - m.x;
    const dz = to.z - m.z;
    const d = Math.hypot(dx, dz) || 1;
    moveGround(w.terrain, m, (dx / d) * 0.05, (dz / d) * 0.05);
    w.solids.pushOut(m, 0.4, heightAt(w.terrain, m.x, m.z));
  }
}
