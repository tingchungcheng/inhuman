import * as THREE from "three";
import { CharacterBatch, restPose, type Model, type Pose } from "../game/render/characters";
import { CAT_ENEMY_MODELS } from "../game/render/enemyModels";
import { mobGif } from "../game/render/weaponSprites";
import { photograph, type Subject } from "./photo";

const shots = new Map<string, string>();

function* corners(mesh: THREE.InstancedMesh): Iterable<THREE.Vector3> {
  const m = new THREE.Matrix4();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    for (let c = 0; c < 8; c++) yield new THREE.Vector3(c & 1 ? 0.5 : -0.5, c & 2 ? 0.5 : -0.5, c & 4 ? 0.5 : -0.5).applyMatrix4(m);
  }
}

/** A model facing the camera (`turn` in radians), standing still unless given a pose. */
export const subject = (id: string, model: Model, turn = 0, pose: Pose = restPose()): Subject => ({
  id,
  pose: (scene) => {
    const batch = new CharacterBatch(scene, 400);
    batch.begin();
    batch.draw(model, pose, 0, 0, 0, Math.PI / 2 + turn, 1);
    batch.end();
    return { points: corners(batch.mesh), remove: () => (scene.remove(batch.mesh), batch.dispose()) };
  },
});

/**
 * Codex pictures of cat stage enemies: the meme GIF the game uses, or else a
 * photo of the enemy's 3D model. A new enemy needs nothing here as long as it
 * has one of the two (tests/codex.test.ts checks). Without WebGL only the GIFs come back.
 */
export function enemyPortraits(ids: string[]): Record<string, string | undefined> {
  const todo = ids.filter((id) => CAT_ENEMY_MODELS[id] && !mobGif(id) && !shots.has(id));
  for (const [id, url] of photograph(todo.map((id) => subject(id, CAT_ENEMY_MODELS[id]!)))) shots.set(id, url);
  return Object.fromEntries(ids.map((id) => [id, mobGif(id) ?? shots.get(id)]));
}
