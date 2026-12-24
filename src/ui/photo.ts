import * as THREE from "three";

export interface PhotoStyle {
  size: number;
  /** Off for pixel art. */
  smooth: boolean;
  /** Direction the camera looks from. */
  view: THREE.Vector3;
  /** Empty edge, as a share of the picture. */
  margin: number;
  /** Last touches before the picture becomes a file. */
  finish: (photo: HTMLCanvasElement, id: string) => string;
}

/** Camera direction: from the front, a little to the side and above, so flat things show too. */
const VIEW = new THREE.Vector3(0.42, 0.55, 1).normalize();
const PLAIN: PhotoStyle = { size: 192, smooth: true, view: VIEW, margin: 0.04, finish: (c) => c.toDataURL() };

/** Orthographic camera that fits all these points in a square. */
function fit(points: Iterable<THREE.Vector3>, view: THREE.Vector3, margin: number): THREE.OrthographicCamera {
  const cam = new THREE.OrthographicCamera();
  cam.position.copy(view).multiplyScalar(60);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  const box = new THREE.Box3();
  for (const p of points) box.expandByPoint(p.applyMatrix4(cam.matrixWorldInverse));
  const mid = box.getCenter(new THREE.Vector3());
  const half = (Math.max(box.max.x - box.min.x, box.max.y - box.min.y) / 2) * (1 + margin);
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
export function photograph(subjects: Subject[], style: Partial<PhotoStyle> = {}): Map<string, string> {
  const { size, smooth, view, margin, finish } = { ...PLAIN, ...style };
  const out = new Map<string, string>();
  if (!subjects.length) return out;
  try {
    const renderer = new THREE.WebGLRenderer({ antialias: smooth, alpha: true });
    renderer.setPixelRatio(1);
    renderer.setSize(size, size, false);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight("#ffffff", "#8a7a9a", 2));
    const key = new THREE.DirectionalLight("#fff0d2", 2);
    key.position.set(-2, 4, 3);
    scene.add(key);
    for (const s of subjects) {
      const { points, remove } = s.pose(scene);
      renderer.render(scene, fit(points, view, margin));
      out.set(s.id, finish(renderer.domElement, s.id));
      remove();
    }
    renderer.dispose();
    renderer.forceContextLoss(); // browsers only allow a few 3D views at once
  } catch {
    // no WebGL
  }
  return out;
}
