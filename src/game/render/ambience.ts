import * as THREE from "three";
import type { Biome } from "../content/stages";
import { Random } from "../core/Random";
import { BOAT, floatAt, sinceBounce } from "../simulation/floats";
import type { World } from "../simulation/types";
import { ease } from "./quality";
import { CAMERA_YAW } from "./view";
import { VoxelBuilder } from "./voxelBuilder";

/**
 * Things that move about on a stage without taking part in the game: light
 * shafts and birds over the city, crocodiles in the river, a cat on a robot
 * vacuum. Presentation only, except that the player can bounce on what floats in
 * the river: its path is in simulation/floats.ts.
 */
export interface Ambience {
  group: THREE.Group;
  /** `wall` is real time in seconds, `time` the game's clock; `eye` is what the camera looks at. */
  update: (wall: number, eye: THREE.Vector3, time: number) => void;
  dispose: () => void;
}

type Draw = (solid: VoxelBuilder) => void;
type Move = (wall: number, eye: THREE.Vector3, time: number) => void;

class Kit {
  readonly group = new THREE.Group();
  readonly moves: Move[] = [];
  readonly trash: { dispose: () => void }[] = [];
  private mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  constructor(readonly rng: Random) {
    this.trash.push(this.mat);
  }
  model(draw: Draw, parent: THREE.Object3D = this.group): THREE.Mesh {
    const vb = new VoxelBuilder(() => this.rng.next());
    draw(vb);
    const geo = vb.build();
    this.trash.push(geo);
    const m = new THREE.Mesh(geo, this.mat);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  /** An empty that carries models. */
  body(): THREE.Group {
    const g = new THREE.Group();
    this.group.add(g);
    return g;
  }
}

// ------------------------------------------------------------ city

/** Long soft sunbeams that lean with the evening sun and drift across the streets. */
function lightShafts(k: Kit, n: number): void {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 128;
  const g = c.getContext("2d")!;
  const img = g.createImageData(32, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 32; x++) {
    const o = (y * 32 + x) * 4;
    const a = Math.sin(((x + 0.5) / 32) * Math.PI) ** 2 * Math.sin(((y + 0.5) / 128) * Math.PI) ** 0.8;
    img.data.set([255, 214, 140, a * 255], o);
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(1, 1);
  k.trash.push(tex, geo);
  for (let i = 0; i < n; i++) {
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false });
    k.trash.push(mat);
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = 8;
    m.userData.shaft = true;
    const width = k.rng.range(1.6, 4);
    const span = 34;
    const [offset, speed, phase, depth] = [(i / n) * span, k.rng.range(0.16, 0.34), k.rng.range(0, 6), k.rng.range(-7, 5)];
    m.scale.set(width, 26, 1);
    k.group.add(m);
    k.moves.push((wall, eye) => {
      // slides from the left of the view to the right, then starts over while it is invisible
      const u = (((offset + wall * speed) % span) + span) % span;
      const side = u - span / 2;
      m.position.set(eye.x + side * Math.cos(CAMERA_YAW) + depth * Math.sin(CAMERA_YAW), 5, eye.z - side * Math.sin(CAMERA_YAW) + depth * Math.cos(CAMERA_YAW));
      m.rotation.set(0, CAMERA_YAW, -0.72, "YXZ");
      mat.opacity = 0.2 * Math.sin((u / span) * Math.PI) * (0.7 + 0.3 * Math.sin(wall * 0.35 + phase));
    });
  }
}

/** Birds going home in a loose V. */
function birds(k: Kit, n: number, color: string, height: number, speed: number): void {
  const flock = k.body();
  const wings: [THREE.Object3D, THREE.Object3D, number][] = [];
  for (let i = 0; i < n; i++) {
    const b = new THREE.Group();
    const row = Math.ceil(i / 2);
    b.position.set(-row * 1.1, (i % 3) * 0.2, (i % 2 ? 1 : -1) * row * 0.9);
    flock.add(b);
    k.model((v) => v.box(0, 0, 0, 0.5, 0.14, 0.16, color, 0, 0), b);
    const [l, r] = [1, -1].map((s) => k.model((v) => v.box(0, 0.06, s * 0.28, 0.26, 0.05, 0.5, color, 0, 0), b));
    wings.push([l!, r!, i * 0.7]);
  }
  k.moves.push((wall) => {
    const u = ((wall * speed) % 130) - 65;
    flock.position.set(u, height, 18 * Math.sin(Math.floor((wall * speed) / 130) * 2.4) - u * 0.25);
    flock.rotation.y = 0.24;
    for (const [l, r, p] of wings) {
      const f = Math.sin(wall * 9 + p) * 0.6;
      l.rotation.x = -f;
      r.rotation.x = f;
    }
  });
}

// ------------------------------------------------------------ forest

const CROCS: [skin: string, belly: string, extra?: (v: VoxelBuilder) => void][] = [
  ["#58a845", "#d8e8a0"],
  ["#ff86c0", "#ffd9ea", (v) => { v.box(0.32, 0.36, 0.13, 0.12, 0.13, 0.22, "#1f2937", 0, 0); v.box(0.32, 0.36, -0.13, 0.12, 0.13, 0.22, "#1f2937", 0, 0); }], // sunglasses
  ["#3f9fee", "#cfe8ff"],
  ["#ffc928", "#fff2b8", (v) => { v.box(0.02, 0.38, 0, 0.3, 0.2, 0.26, "#ffffff", 0, 0); v.box(0.02, 0.58, 0, 0.22, 0.1, 0.2, "#e0533d", 0, 0); }], // little hat
  ["#9b63f0", "#e5d6ff"],
  ["#ff7a45", "#ffdcc4"],
  ["#f2efe6", "#ffffff"],
  ["#2fc4a5", "#c9f7ec"],
];

/** How far something is pushed under water after a bounce: down quickly, then it bobs back. */
const dunk = (since: number): number => (since > 1.6 ? 0 : Math.sin(since * 9) * Math.exp(-since * 3.2) * 0.42);

/** Friendly crocodiles in every colour, up and down the river; they dive under the bridges. */
function crocodiles(k: Kit, world: World): void {
  CROCS.forEach(([skin, belly, extra], i) => {
    const croc = k.body();
    const dark = new THREE.Color(skin).multiplyScalar(0.72);
    const body = k.model((v) => {
      v.box(0, 0, 0, 1.15, 0.28, 0.62, skin, 0, 0.04);
      for (let q = -2; q <= 2; q++) for (const z of [-0.14, 0.14]) v.box(q * 0.22, 0.28, z, 0.12, 0.1, 0.1, dark, 0, 0);
      for (const x of [-0.38, 0.38]) for (const z of [-0.4, 0.4]) v.box(x, 0.02, z, 0.26, 0.12, 0.26, dark, 0, 0);
      if (i === 5) { // a duckling hitching a ride
        v.box(-0.05, 0.36, 0, 0.32, 0.22, 0.26, "#ffe14d", 0, 0);
        v.box(0.1, 0.54, 0, 0.2, 0.2, 0.2, "#ffe14d", 0, 0);
        v.box(0.23, 0.58, 0, 0.1, 0.06, 0.12, "#ff8a2b", 0, 0);
      }
    }, croc);
    const head = new THREE.Group();
    head.position.set(0.55, 0, 0);
    croc.add(head);
    k.model((v) => {
      v.box(0.22, 0.02, 0, 0.5, 0.26, 0.5, skin, 0, 0.03);
      v.box(0.72, 0.1, 0, 0.62, 0.13, 0.34, skin, 0, 0.03);
      v.box(0.72, 0, 0, 0.6, 0.1, 0.32, belly, 0, 0);
      for (const z of [-0.14, 0.14]) {
        v.box(0.2, 0.27, z, 0.16, 0.16, 0.14, "#ffffff", 0, 0);
        v.box(0.27, 0.3, z, 0.06, 0.1, 0.08, "#111827", 0, 0);
        v.box(0.98, 0.22, z * 0.6, 0.08, 0.06, 0.07, dark, 0, 0);
      }
      extra?.(v);
    }, head);
    const tail = new THREE.Group();
    tail.position.set(-0.55, 0, 0);
    croc.add(tail);
    k.model((v) => {
      v.box(-0.26, 0.04, 0, 0.55, 0.22, 0.36, skin, 0, 0.03);
      v.box(-0.72, 0.07, 0, 0.45, 0.16, 0.2, dark, 0, 0.03);
      v.box(-0.45, 0.24, 0, 0.6, 0.1, 0.07, dark, 0, 0);
    }, tail);
    body.name = "croc";
    k.moves.push((wall, _eye, time) => {
      const f = floatAt(i, time);
      const push = dunk(sinceBounce(world, i, time));
      croc.visible = f.under < 1;
      croc.position.set(f.x, f.y + Math.sin(wall * 1.6 + i) * 0.04 - push, f.z);
      croc.rotation.set(0, f.yaw + Math.sin(wall * 1.3 + i) * 0.06, push * 0.5);
      head.rotation.y = Math.sin(wall * 2.1 + i) * 0.16;
      tail.rotation.y = Math.sin(wall * 3.2 + i) * 0.42;
    });
  });
}

/** Smoke from the kopitiam's kitchen. */
function smoke(k: Kit, x: number, y: number, z: number): void {
  const geo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
  k.trash.push(geo);
  for (let i = 0; i < 6; i++) {
    const mat = new THREE.MeshLambertMaterial({ color: "#ffffff", transparent: true, depthWrite: false });
    k.trash.push(mat);
    const m = new THREE.Mesh(geo, mat);
    k.group.add(m);
    k.moves.push((wall) => {
      const u = (wall * 0.22 + i / 6) % 1;
      m.position.set(x + Math.sin(u * 5 + i) * 0.3 + u * 1.1, y + u * 3, z);
      m.scale.setScalar(0.5 + u * 1.2);
      m.rotation.y = u * 2 + i;
      mat.opacity = 0.5 * (1 - u);
    });
  }
}

function butterflies(k: Kit): void {
  const colors = ["#ffd23f", "#ff86c0", "#6bb8ff", "#ff8a4d", "#ffffff", "#b58bff"];
  for (let i = 0; i < 14; i++) {
    const [hx, hz] = [k.rng.range(-36, 36), i % 3 ? k.rng.range(-34, -4) : k.rng.range(16, 36)];
    const b = k.body();
    const wings = [1, -1].map((s) => k.model((v) => v.box(0, 0, s * 0.13, 0.22, 0.04, 0.24, colors[i % colors.length]!, 0, 0), b));
    for (const w of wings) w.castShadow = false;
    const [p, r] = [k.rng.range(0, 6), k.rng.range(1.5, 3.5)];
    k.moves.push((wall) => {
      const a = wall * 0.45 + p;
      b.position.set(hx + Math.cos(a) * r, 3 + Math.sin(wall * 1.7 + p) * 0.4, hz + Math.sin(a * 1.4) * r);
      b.rotation.y = -a;
      const f = Math.sin(wall * 13 + p) * 0.9;
      wings[0]!.rotation.x = -f;
      wings[1]!.rotation.x = f;
    });
  }
}

/** A little boat with a lantern, taking its time. */
function sampan(k: Kit, world: World): void {
  const boat = k.body();
  k.model((v) => {
    v.box(0, 0, 0, 2.2, 0.3, 0.8, "#a8713f", 0, 0.04);
    for (const x of [-1.2, 1.2]) v.box(x, 0.12, 0, 0.5, 0.3, 0.55, "#8d5c30", 0, 0);
    v.box(0, 0.3, 0, 1.9, 0.05, 0.55, "#7d4f2a", 0, 0);
    for (const x of [-0.6, 0.6]) for (const z of [-0.32, 0.32]) v.box(x, 0.3, z, 0.07, 0.75, 0.07, "#7d4f2a", 0, 0);
    v.box(0, 1.02, 0, 1.5, 0.12, 0.95, "#d9b26a", 0, 0.03);
    // the skipper is asleep
    v.box(-0.95, 0.38, 0, 0.4, 0.26, 0.34, "#9aa3ad", 0, 0);
    v.box(-0.72, 0.5, 0, 0.28, 0.26, 0.3, "#b4bcc4", 0, 0);
    for (const z of [-0.1, 0.1]) v.box(-0.72, 0.75, z, 0.08, 0.1, 0.08, "#9aa3ad", 0, 0);
  }, boat);
  k.moves.push((wall, _eye, time) => {
    const f = floatAt(BOAT, time);
    const push = dunk(sinceBounce(world, BOAT, time));
    boat.position.set(f.x, f.y + Math.sin(wall * 1.1) * 0.04 - push * 0.6, f.z);
    boat.rotation.set(Math.sin(wall * 0.9) * 0.05 + push * 0.5, f.yaw, 0);
  });
}

// ------------------------------------------------------------ office

/** A cat riding a robot vacuum along the aisles. */
function vacuumCat(k: Kit, path: readonly (readonly [number, number])[], coat: string, speed: number, start: number): void {
  const g = k.body();
  k.model((v) => {
    v.box(0, 0.04, 0, 0.9, 0.18, 0.9, "#f4f6f8", 0, 0);
    v.box(0, 0.06, 0, 1.04, 0.12, 0.6, "#dbe2ea", 0, 0);
    v.box(0.3, 0.22, 0, 0.12, 0.04, 0.12, "#4ade80", 0, 0);
    v.box(-0.05, 0.22, 0, 0.44, 0.36, 0.34, coat, 0, 0.03);
    v.box(0.14, 0.5, 0, 0.36, 0.32, 0.38, coat, 0, 0.03);
    for (const z of [-0.12, 0.12]) {
      v.box(0.14, 0.82, z, 0.1, 0.12, 0.1, coat, 0, 0);
      v.box(0.33, 0.64, z, 0.03, 0.09, 0.07, "#1f2937", 0, 0);
    }
    v.box(-0.32, 0.3, 0, 0.1, 0.5, 0.1, coat, 0, 0);
  }, g);
  const legs = path.map((p, i) => {
    const q = path[(i + 1) % path.length]!;
    return { p, q, len: Math.hypot(q[0] - p[0], q[1] - p[1]) };
  });
  const total = legs.reduce((s, l) => s + l.len, 0);
  let turn = 0;
  let last = 0;
  k.moves.push((wall) => {
    let d = (wall * speed + start) % total;
    let i = 0;
    while (d > legs[i]!.len) d -= legs[i++]!.len;
    const { p, q, len } = legs[i]!;
    const u = d / len;
    g.position.set(p[0] + (q[0] - p[0]) * u, 0.15, p[1] + (q[1] - p[1]) * u);
    const want = Math.atan2(-(q[1] - p[1]), q[0] - p[0]);
    turn += Math.atan2(Math.sin(want - turn), Math.cos(want - turn)) * ease(0.12, Math.min(0.05, wall - last));
    last = wall;
    g.rotation.y = turn;
  });
}

function paperPlanes(k: Kit): void {
  for (let i = 0; i < 7; i++) {
    const g = k.body();
    k.model((v) => {
      for (const s of [-1, 1]) for (let q = 0; q < 4; q++) v.box(0.3 - q * 0.2, 0.06 + q * 0.01, s * (0.05 + q * 0.055), 0.22, 0.03, 0.07 + q * 0.1, q % 2 ? "#eef2f7" : "#ffffff", 0, 0);
      v.box(0, -0.08, 0, 0.7, 0.16, 0.04, "#dbe2ea", 0, 0);
    }, g);
    const [a, z0, h, sp, p] = [k.rng.range(-0.5, 0.5) + (i % 2 ? Math.PI : 0), k.rng.range(-32, 32), k.rng.range(2.6, 3.8), k.rng.range(2.2, 3.4), k.rng.range(0, 90)];
    k.moves.push((wall) => {
      const u = ((wall * sp + p) % 96) - 48;
      g.position.set(Math.cos(a) * u, h + Math.sin(wall * 0.9 + p) * 0.5, z0 + Math.sin(a) * u);
      g.rotation.set(Math.sin(wall * 0.9 + p) * 0.25, -a, Math.cos(wall * 0.9 + p) * 0.18, "YXZ");
    });
  }
}

export function buildAmbience(world: World): Ambience | null {
  if (world.mode !== "stage") return null;
  const biome: Biome = world.terrain.biome ?? "city";
  const k = new Kit(new Random(world.seed ^ 0xa3b1));
  if (biome === "city") {
    lightShafts(k, 9);
    birds(k, 7, "#4b3b52", 8, 2.6);
  } else if (biome === "forest") {
    crocodiles(k, world);
    sampan(k, world);
    butterflies(k);
    smoke(k, -12.6, 5.6, 11.5);
    birds(k, 5, "#fdfdfb", 8.5, 2);
  } else {
    vacuumCat(k, [[0.5, 20.5], [-19.5, 20.5], [-19.5, 0.5], [0.5, 0.5]], "#f39a3d", 1.7, 0);
    vacuumCat(k, [[0.5, 0.5], [20.5, 0.5], [20.5, -19.5], [0.5, -19.5]], "#4b5563", 2, 20);
    vacuumCat(k, [[20.5, 38], [20.5, 20.5], [38, 20.5], [20.5, 20.5]], "#f3ead7", 1.5, 8);
    paperPlanes(k);
  }
  return {
    group: k.group,
    update: (wall, eye, time) => k.moves.forEach((f) => f(wall, eye, time)),
    dispose: () => k.trash.forEach((d) => d.dispose()),
  };
}
