import * as THREE from "three";
import { COLORS, buildAvatar, defaultProfile } from "../src/game/render/avatar";
import { CharacterBatch, restPose, type Pose } from "../src/game/render/characters";
import { CAT_PLAYER_MODEL } from "../src/game/render/catModels";
import { HdCat } from "../src/game/render/hdCat";
import { catFur } from "../src/game/render/hdHero";

/** Side-by-side page: the voxel cat and the sculpted cat doing the same moves. */
const view = document.getElementById("view")!;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
view.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color("#ffe2ad");
const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
scene.add(new THREE.HemisphereLight("#e6efff", "#a07a58", 1.5));
const sun = new THREE.DirectionalLight("#fff0d2", 3);
sun.position.set(-3, 5, 4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 });
scene.add(sun);
const rim = new THREE.DirectionalLight("#ffd0a0", 1.6);
rim.position.set(3, 3, -4);
scene.add(rim);
const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshLambertMaterial({ color: "#ffd28a" }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
const batch = new CharacterBatch(scene, 400);
const cat = new HdCat(16);
scene.add(cat.group);
cat.setEnvironment(renderer);

const state = { act: "idle", col: 0, focus: "all" };
let yaw = 0.45;
let voxel = CAT_PLAYER_MODEL;
const pick = (id: string, items: [string, string][], key: "act" | "focus") => {
  const el = document.getElementById(id)!;
  for (const [v, label] of items) {
    const b = document.createElement("button");
    b.textContent = label;
    b.setAttribute("aria-pressed", String(state[key] === v));
    b.addEventListener("click", () => {
      state[key] = v;
      el.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      if (key === "focus") layout();
    });
    el.append(b);
  }
};
pick("acts", [["idle", "站着"], ["walk", "走路"], ["attack", "攻击"]], "act");
pick("focus", [["all", "新旧一起"], ["new", "只看新的"], ["face", "看脸"]], "focus");
const cols = document.getElementById("cols")!;
COLORS.cat.forEach((c, i) => {
  const b = document.createElement("button");
  b.className = "sw";
  b.style.background = c.c;
  b.title = c.zh;
  b.setAttribute("aria-label", c.zh);
  b.addEventListener("click", () => setColor(i));
  cols.append(b);
});
function setColor(i: number): void {
  state.col = i;
  voxel = i === 0 ? CAT_PLAYER_MODEL : buildAvatar({ ...defaultProfile(), color: i });
  cat.setColors(catFur(COLORS.cat[i]!.c));
}
setColor(0);

let drag: number | null = null;
view.addEventListener("pointerdown", (e) => ((drag = e.clientX), view.setPointerCapture(e.pointerId)));
view.addEventListener("pointermove", (e) => {
  if (drag === null) return;
  yaw += (e.clientX - drag) * 0.01;
  drag = e.clientX;
});
view.addEventListener("pointerup", () => (drag = null));

const tags = [document.getElementById("t0")!, document.getElementById("t1")!];
let gap = 0.85;
function layout(): void {
  const w = view.clientWidth;
  const h = view.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const all = state.focus === "all";
  gap = all ? 0.62 : 0;
  const half = Math.tan((13 * Math.PI) / 180);
  const face = state.focus === "face";
  const d = Math.max((face ? 0.48 : 1.05) / half, (all ? 1.3 : face ? 0.45 : 0.75) / half / camera.aspect);
  const look = face ? 1.17 : 0.84;
  camera.position.set(0, look + d * 0.17, d);
  camera.lookAt(0, look, 0);
  camera.updateProjectionMatrix();
  tags[0]!.hidden = !all;
  const at = (x: number) => `${((new THREE.Vector3(x, look, 0).project(camera).x + 1) / 2) * 100}%`;
  camera.updateMatrixWorld();
  tags[0]!.style.left = at(-gap);
  tags[1]!.style.left = at(gap);
}
new ResizeObserver(layout).observe(view);
layout();

/** The same poses the game uses. */
function poseAt(t: number, phase: number, moving: number): Pose {
  const p = restPose();
  const s = Math.sin(phase);
  p.legL = -s * 0.75 * moving;
  p.legR = s * 0.75 * moving;
  p.armL = s * 0.6 * moving;
  p.armR = -s * 0.6 * moving;
  p.bob = Math.abs(Math.cos(phase)) * 0.06 * moving + Math.sin(t * 2.2) * 0.006 * (1 - moving);
  p.lean = 0.12 * moving;
  if (state.act === "attack") {
    const k = Math.min(1, (t % 0.9) / 0.24);
    if (t % 0.9 < 0.4) {
      p.armR = -2.6 + 2.2 * k;
      p.armRRoll = -0.4 + 0.7 * k;
      p.twist = -0.35 + 0.6 * k;
      p.lean += 0.12;
    }
  }
  return p;
}
export function draw(t: number): void {
  const moving = state.act === "walk" ? 1 : 0;
  const phase = t * 9;
  const pose = poseAt(t, phase, moving);
  const facing = Math.PI / 2 - yaw;
  batch.begin();
  if (state.focus === "all") batch.draw(voxel, pose, -gap, 0, 0, facing, 1);
  batch.end();
  cat.update(pose, { phase, moving, time: t }, gap, 0, 0, facing, 1);
  renderer.render(scene, camera);
}
const w = window as unknown as { __demo: object; __still?: boolean };
w.__demo = { draw, state, layout, setColor, cat, setYaw: (v: number) => (yaw = v) };
const loop = (now: number) => {
  requestAnimationFrame(loop);
  if (!w.__still) draw(now / 1000);
};
requestAnimationFrame(loop);
