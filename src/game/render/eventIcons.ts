import * as THREE from "three";
import type { EventDef } from "../content/types";
import { propFor, type PropCtx, type PropNode } from "./eventProps";
import { Kit, buildKit, disposeProp } from "./propKit";

/**
 * Small sticker pictures of map events, rendered from the same props that stand
 * in the world, so a new event gets its map icon for free.
 */

const SIZE = 128;
const PAD = 7; // white sticker edge
const POSE: PropCtx = { t: 0.35, near: 0, toPlayer: 0 };

export type EventIcons = ReadonlyMap<string, HTMLCanvasElement>;

function place(n: PropNode, parent: THREE.Object3D): void {
  if (n.only === "pixel") return;
  const pivot = new THREE.Group();
  pivot.position.set(...n.at);
  const o = new THREE.Group();
  pivot.add(o);
  parent.add(pivot);
  if (n.build) {
    const k = new Kit();
    n.build(k);
    o.add(buildKit(k, "3d"));
  }
  n.anim?.(o, POSE);
  for (const kid of n.kids ?? []) place(kid, o);
}

function sticker(src: CanvasImageSource): HTMLCanvasElement {
  const layer = () => {
    const c = document.createElement("canvas");
    c.width = c.height = SIZE;
    return { c, g: c.getContext("2d")! };
  };
  const flat = (color: string) => {
    const l = layer();
    l.g.drawImage(src, 0, 0, SIZE, SIZE);
    l.g.globalCompositeOperation = "source-in";
    l.g.fillStyle = color;
    l.g.fillRect(0, 0, SIZE, SIZE);
    return l.c;
  };
  const out = layer();
  const ring = (img: HTMLCanvasElement, r: number) => {
    for (let a = 0; a < 20; a++) out.g.drawImage(img, Math.cos((a / 20) * Math.PI * 2) * r, Math.sin((a / 20) * Math.PI * 2) * r);
  };
  ring(flat("#1d1530"), PAD + 3);
  ring(flat("#ffffff"), PAD);
  out.g.drawImage(src, 0, 0, SIZE, SIZE);
  return out.c;
}

export function renderEventIcons(defs: readonly EventDef[]): EventIcons {
  const icons = new Map<string, HTMLCanvasElement>();
  let gl: THREE.WebGLRenderer;
  try {
    gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch {
    return icons; // the maps fall back to a "!" marker
  }
  gl.setSize(SIZE, SIZE, false);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#ffffff", "#b8a8c8", 2.2));
  const sun = new THREE.DirectionalLight("#fff3dc", 2);
  sun.position.set(-3, 5, 4);
  scene.add(sun);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  const back = new THREE.Vector3(0.45, 0.5, 1).normalize();
  for (const def of defs) {
    if (icons.has(def.id)) continue;
    const root = new THREE.Group();
    for (const n of propFor(def).nodes) place(n, root);
    scene.add(root);
    root.updateMatrixWorld(true);
    // frame the prop as the camera sees it
    const box = new THREE.Box3().setFromObject(root);
    const mid = box.getCenter(new THREE.Vector3());
    cam.position.copy(mid).addScaledVector(back, 25);
    cam.lookAt(mid);
    cam.updateMatrixWorld(true);
    const seen = new THREE.Box3();
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const pos = (o.geometry as THREE.BufferGeometry).getAttribute("position");
      const m = new THREE.Matrix4().multiplyMatrices(cam.matrixWorldInverse, o.matrixWorld);
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) seen.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(m));
    });
    const c = seen.getCenter(new THREE.Vector3());
    const s = seen.getSize(new THREE.Vector3());
    const r = (Math.max(s.x, s.y, 0.1) / 2) * (SIZE / (SIZE - (PAD + 4) * 2));
    cam.left = c.x - r;
    cam.right = c.x + r;
    cam.top = c.y + r;
    cam.bottom = c.y - r;
    cam.updateProjectionMatrix();
    gl.render(scene, cam);
    icons.set(def.id, sticker(gl.domElement));
    scene.remove(root);
    disposeProp(root);
  }
  gl.dispose();
  gl.forceContextLoss();
  return icons;
}
