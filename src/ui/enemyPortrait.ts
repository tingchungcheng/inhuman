import * as THREE from "three";
import { CAT_ENEMY_MODELS } from "../game/render/catModels";
import { CharacterBatch, restPose, type Model } from "../game/render/characters";
import { mobGif } from "../game/render/weaponSprites";

const SIZE = 192;
const shots = new Map<string, string>();

/** Camera direction: from the front, a little to the side and above, so flat mobs show too. */
const VIEW = new THREE.Vector3(0.42, 0.55, 1).normalize();

/** Orthographic camera that fits every box of the drawn model in a square. */
function fit(mesh: THREE.InstancedMesh, view: THREE.Vector3, margin: number): THREE.OrthographicCamera {
  const cam = new THREE.OrthographicCamera();
  cam.position.copy(view).multiplyScalar(20);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  const box = new THREE.Box3();
  const m = new THREE.Matrix4();
  const v = new THREE.Vector3();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    m.premultiply(cam.matrixWorldInverse);
    for (let c = 0; c < 8; c++) box.expandByPoint(v.set(c & 1 ? 0.5 : -0.5, c & 2 ? 0.5 : -0.5, c & 4 ? 0.5 : -0.5).applyMatrix4(m));
  }
  const mid = box.getCenter(new THREE.Vector3());
  const half = (Math.max(box.max.x - box.min.x, box.max.y - box.min.y) / 2) * (1 + margin);
  Object.assign(cam, { left: mid.x - half, right: mid.x + half, top: mid.y + half, bottom: mid.y - half, near: 0.1, far: 50 });
  cam.updateProjectionMatrix();
  return cam;
}

/** Takes photos of models: one picture per `shoot`, valid until the next one. */
export function photoStudio(size: number, smooth: boolean, view: THREE.Vector3, margin: number, use: (shoot: (model: Model, turn?: number) => HTMLCanvasElement) => void): void {
  const renderer = new THREE.WebGLRenderer({ antialias: smooth, alpha: true });
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#ffffff", "#8a7a9a", 2));
  const key = new THREE.DirectionalLight("#fff0d2", 2);
  key.position.set(-2, 4, 3);
  scene.add(key);
  const batch = new CharacterBatch(scene, 400);
  try {
    use((model, turn = 0) => {
      batch.begin();
      batch.draw(model, restPose(), 0, 0, 0, Math.PI / 2 + turn, 1);
      batch.end();
      renderer.render(scene, fit(batch.mesh, view, margin));
      return renderer.domElement;
    });
  } finally {
    batch.dispose();
    renderer.dispose();
    renderer.forceContextLoss(); // browsers only allow a few 3D views at once
  }
}

/**
 * Codex pictures of cat stage enemies: the meme GIF the game uses, or else a
 * photo of the enemy's 3D model. A new enemy needs nothing here as long as it
 * has one of the two (tests/codex.test.ts checks). Without WebGL only the GIFs come back.
 */
export function enemyPortraits(ids: string[]): Record<string, string | undefined> {
  const todo = ids.flatMap((id): [string, Model][] => {
    const model = CAT_ENEMY_MODELS[id];
    return model && !mobGif(id) && !shots.has(id) ? [[id, model]] : [];
  });
  if (todo.length) {
    try {
      photoStudio(SIZE, true, VIEW, 0.04, (shoot) => todo.forEach(([id, model]) => shots.set(id, shoot(model).toDataURL())));
    } catch {
      // no WebGL
    }
  }
  return Object.fromEntries(ids.map((id) => [id, mobGif(id) ?? shots.get(id)]));
}
