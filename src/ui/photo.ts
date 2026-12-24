import * as THREE from "three";

const SIZE = 192;

/** Camera direction: from the front, a little to the side and above, so flat things show too. */
const VIEW = new THREE.Vector3(0.42, 0.55, 1).normalize();

/** Orthographic camera that fits all these points in a square. */
function fit(points: Iterable<THREE.Vector3>): THREE.OrthographicCamera {
  const cam = new THREE.OrthographicCamera();
  cam.position.copy(VIEW).multiplyScalar(60);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  const box = new THREE.Box3();
  for (const p of points) box.expandByPoint(p.applyMatrix4(cam.matrixWorldInverse));
  const mid = box.getCenter(new THREE.Vector3());
  const half = (Math.max(box.max.x - box.min.x, box.max.y - box.min.y) / 2) * 1.04;
  Object.assign(cam, { left: mid.x - half, right: mid.x + half, top: mid.y + half, bottom: mid.y - half, near: 0.1, far: 120 });
  cam.updateProjectionMatrix();
  return cam;
}

export interface Subject {
  id: string;
  /** Puts it in the scene; returns the points to fit in the picture, and how to remove it. */
  pose: (scene: THREE.Scene) => { points: Iterable<THREE.Vector3>; remove: () => void };
}

/** Takes one picture of each subject. Returns nothing without WebGL. */
export function photograph(subjects: Subject[]): Map<string, string> {
  const out = new Map<string, string>();
  if (!subjects.length) return out;
  try {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(1);
    renderer.setSize(SIZE, SIZE, false);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight("#ffffff", "#8a7a9a", 2));
    const key = new THREE.DirectionalLight("#fff0d2", 2);
    key.position.set(-2, 4, 3);
    scene.add(key);
    for (const s of subjects) {
      const { points, remove } = s.pose(scene);
      renderer.render(scene, fit(points));
      out.set(s.id, renderer.domElement.toDataURL());
      remove();
    }
    renderer.dispose();
    renderer.forceContextLoss(); // browsers only allow a few 3D views at once
  } catch {
    // no WebGL
  }
  return out;
}
