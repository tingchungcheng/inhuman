import * as THREE from "three";
import { Random } from "../core/Random";
import { WEAPON_BY_ID } from "../content/weapons";
import { MAP_HALF } from "../simulation/mapgen";
import { effectiveParams } from "../simulation/weapons";
import type { World } from "../simulation/types";
import { SpritePool, textMaterial, type TextMaterial } from "./textSprites";
import { MeshPool } from "./meshPool";

export type RenderMode = "pixel" | "3d";

const VIEW_HEIGHT = 19; // world units visible vertically
const CAM_OFFSET = new THREE.Vector3(0, 20, 17);
const FLAT = -Math.PI / 2;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Three.js presentation adapter. Reads the simulation's world state and never
 * writes to it. Pixel 2.5D renders to a low-resolution canvas that the browser
 * upscales with nearest-neighbour filtering; Full 3D renders at native resolution
 * with anti-aliasing and real shadows.
 */
export class GameRenderer {
  mode: RenderMode;
  pixelScale: number;
  renderer!: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.OrthographicCamera;
  private container: HTMLElement;
  private width = 1;
  private height = 1;
  private sun: THREE.DirectionalLight;

  private staticGroup = new THREE.Group();
  private dynamicGroup = new THREE.Group();
  private player: THREE.Group;
  private playerBody: THREE.Mesh;
  private sprites: SpritePool;
  private overlaySprites: SpritePool;
  private flatPool: MeshPool;
  private ringPool: MeshPool;
  private boxPool: MeshPool;
  private shadows: THREE.InstancedMesh;
  private gems: THREE.InstancedMesh;
  private arcGeoms = new Map<number, THREE.BufferGeometry>();
  private circleGeom = new THREE.CircleGeometry(1, 28);
  private ringGeom = new THREE.RingGeometry(0.86, 1, 40);
  private planeGeom = new THREE.PlaneGeometry(1, 1);
  private boxGeom = new THREE.BoxGeometry(1, 1, 1);
  private eventMarkers = new Map<number, THREE.Group>();
  private buildingMeshes = new Map<number, THREE.Mesh<THREE.BoxGeometry, THREE.MeshLambertMaterial>>();
  private builtFor: World | null = null;
  private tmpMatrix = new THREE.Matrix4();
  private tmpColor = new THREE.Color();
  private camTarget = new THREE.Vector3();

  constructor(container: HTMLElement, mode: RenderMode, pixelScale = 3) {
    this.container = container;
    this.mode = mode;
    this.pixelScale = pixelScale;
    this.camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
    this.scene.background = new THREE.Color("#1b2233");
    this.scene.fog = null;

    const hemi = new THREE.HemisphereLight("#dfe8ff", "#4a4036", 1.4);
    this.scene.add(hemi);
    this.sun = new THREE.DirectionalLight("#fff1d6", 1.6);
    this.sun.position.set(-12, 30, 10);
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -24;
    sc.right = 24;
    sc.top = 24;
    sc.bottom = -24;
    sc.near = 1;
    sc.far = 80;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.scene.add(this.staticGroup);
    this.scene.add(this.dynamicGroup);

    // Player: chunky voxel figure
    this.player = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.7, 0.42), new THREE.MeshLambertMaterial({ color: "#2f7de1" }));
    body.position.y = 0.55;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.42), new THREE.MeshLambertMaterial({ color: "#f2c49b" }));
    head.position.y = 1.12;
    head.castShadow = true;
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.46), new THREE.MeshLambertMaterial({ color: "#1d1d1d" }));
    hair.position.y = 1.36;
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 0.34), new THREE.MeshLambertMaterial({ color: "#26324a" }));
    legs.position.y = 0.11;
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshLambertMaterial({ color: "#e0a77f" }));
    nose.position.set(0.25, 1.1, 0);
    this.player.add(body, head, hair, legs, nose);
    this.playerBody = body;
    this.player.scale.setScalar(1.25);
    this.dynamicGroup.add(this.player);

    this.flatPool = new MeshPool(this.dynamicGroup, this.circleGeom, 2);
    this.ringPool = new MeshPool(this.dynamicGroup, this.ringGeom, 3);
    this.boxPool = new MeshPool(this.dynamicGroup, this.boxGeom, 4);
    this.sprites = new SpritePool(this.dynamicGroup, 10);
    this.overlaySprites = new SpritePool(this.dynamicGroup, 20);

    this.shadows = new THREE.InstancedMesh(
      new THREE.CircleGeometry(1, 12),
      new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.28, depthWrite: false }),
      1200,
    );
    this.shadows.renderOrder = 1;
    this.shadows.frustumCulled = false;
    this.dynamicGroup.add(this.shadows);

    this.gems = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshBasicMaterial({ color: "#ffffff" }),
      400,
    );
    this.gems.frustumCulled = false;
    this.dynamicGroup.add(this.gems);

    this.createRenderer();
  }

  // ------------------------------------------------------------ lifecycle

  private createRenderer(): void {
    const aa = this.mode === "3d";
    this.renderer = new THREE.WebGLRenderer({ antialias: aa, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = this.mode === "3d";
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.sun.castShadow = this.mode === "3d";
    const canvas = this.renderer.domElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    canvas.style.imageRendering = this.mode === "pixel" ? "pixelated" : "auto";
    this.container.prepend(canvas);
    this.applySize();
  }

  /** Switching modes recreates the WebGL context but keeps the scene and simulation untouched. */
  setMode(mode: RenderMode, pixelScale = this.pixelScale): void {
    if (mode === this.mode && pixelScale === this.pixelScale) return;
    const recreate = mode !== this.mode;
    this.mode = mode;
    this.pixelScale = pixelScale;
    if (recreate) {
      this.renderer.domElement.remove();
      this.renderer.dispose();
      this.createRenderer();
      this.staticGroup.traverse((o) => {
        if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = mode === "3d";
      });
    } else {
      this.applySize();
    }
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.applySize();
  }

  private applySize(): void {
    const aspect = this.width / this.height;
    this.camera.left = (-VIEW_HEIGHT * aspect) / 2;
    this.camera.right = (VIEW_HEIGHT * aspect) / 2;
    this.camera.top = VIEW_HEIGHT / 2;
    this.camera.bottom = -VIEW_HEIGHT / 2;
    this.camera.updateProjectionMatrix();
    if (this.mode === "pixel") {
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(Math.ceil(this.width / this.pixelScale), Math.ceil(this.height / this.pixelScale), false);
    } else {
      this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      this.renderer.setSize(this.width, this.height, false);
    }
  }

  dispose(): void {
    this.renderer.domElement.remove();
    this.renderer.dispose();
    this.flatPool.dispose();
    this.ringPool.dispose();
    this.boxPool.dispose();
  }

  get drawCalls(): number {
    return this.renderer.info.render.calls;
  }

  // ------------------------------------------------------------ static map

  private buildStatic(world: World): void {
    this.staticGroup.clear();
    this.eventMarkers.clear();
    this.buildingMeshes.clear();
    const shadows = this.mode === "3d";
    const rng = new Random(world.seed ^ 0x5eed);

    // Ground texture with roads and sidewalks
    const size = 1024;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas unavailable");
    const S = size / (MAP_HALF * 2);
    const toC = (v: number) => (v + MAP_HALF) * S;
    ctx.fillStyle = "#5f7d4f";
    ctx.fillRect(0, 0, size, size);
    // grass speckle
    for (let i = 0; i < 2500; i++) {
      ctx.fillStyle = rng.chance(0.5) ? "#56744a" : "#698a57";
      ctx.fillRect(rng.int(0, size), rng.int(0, size), 4, 4);
    }
    // Roads: a loose grid through the city
    ctx.fillStyle = "#3d3f45";
    const roadsX = [-20 + rng.range(-4, 4), 0, 20 + rng.range(-4, 4)];
    const roadsZ = [-20 + rng.range(-4, 4), 0, 20 + rng.range(-4, 4)];
    const roadW = 4.5 * S;
    for (const rx of roadsX) ctx.fillRect(toC(rx) - roadW / 2, 0, roadW, size);
    for (const rz of roadsZ) ctx.fillRect(0, toC(rz) - roadW / 2, size, roadW);
    ctx.strokeStyle = "#e9d66b";
    ctx.lineWidth = 3;
    ctx.setLineDash([16, 16]);
    for (const rx of roadsX) {
      ctx.beginPath();
      ctx.moveTo(toC(rx), 0);
      ctx.lineTo(toC(rx), size);
      ctx.stroke();
    }
    for (const rz of roadsZ) {
      ctx.beginPath();
      ctx.moveTo(0, toC(rz));
      ctx.lineTo(size, toC(rz));
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // Plaza in the centre
    ctx.fillStyle = "#b9ab8f";
    ctx.fillRect(toC(-6), toC(-6), 12 * S, 12 * S);
    ctx.strokeStyle = "#a09276";
    ctx.lineWidth = 2;
    for (let i = -6; i <= 6; i += 2) {
      ctx.beginPath();
      ctx.moveTo(toC(i), toC(-6));
      ctx.lineTo(toC(i), toC(6));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(toC(-6), toC(i));
      ctx.lineTo(toC(6), toC(i));
      ctx.stroke();
    }
    // Sidewalk around each building
    for (const b of world.buildings) {
      const r = b.rect;
      ctx.fillStyle = "#a7a39a";
      ctx.fillRect(toC(r.x - r.w / 2 - 1), toC(r.z - r.d / 2 - 1), (r.w + 2) * S, (r.d + 2) * S);
    }
    const groundTex = new THREE.CanvasTexture(canvas);
    groundTex.colorSpace = THREE.SRGBColorSpace;
    groundTex.magFilter = THREE.NearestFilter;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(MAP_HALF * 2, MAP_HALF * 2),
      new THREE.MeshLambertMaterial({ map: groundTex }),
    );
    ground.rotation.x = FLAT;
    ground.receiveShadow = shadows;
    this.staticGroup.add(ground);

    // Outside the arena
    const outside = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400),
      new THREE.MeshLambertMaterial({ color: "#2c3a2c" }),
    );
    outside.rotation.x = FLAT;
    outside.position.y = -0.02;
    this.staticGroup.add(outside);

    // Boundary barriers
    const barrierMat = new THREE.MeshLambertMaterial({ color: "#d8d8d8" });
    const stripeMat = new THREE.MeshLambertMaterial({ color: "#d94b3d" });
    for (let i = -MAP_HALF; i < MAP_HALF; i += 2) {
      for (const [x, z] of [
        [i + 1, -MAP_HALF - 0.4],
        [i + 1, MAP_HALF + 0.4],
        [-MAP_HALF - 0.4, i + 1],
        [MAP_HALF + 0.4, i + 1],
      ] as const) {
        const m = new THREE.Mesh(this.boxGeom, (i / 2) % 2 === 0 ? barrierMat : stripeMat);
        m.scale.set(Math.abs(z) > MAP_HALF ? 2 : 0.6, 0.8, Math.abs(z) > MAP_HALF ? 0.6 : 2);
        m.position.set(x, 0.4, z);
        m.castShadow = shadows;
        this.staticGroup.add(m);
      }
    }

    // Buildings
    for (const b of world.buildings) {
      const r = b.rect;
      const mat = new THREE.MeshLambertMaterial({ color: b.color, emissive: "#000000" });
      const box = new THREE.Mesh(this.boxGeom, mat);
      box.scale.set(r.w, b.height, r.d);
      box.position.set(r.x, b.height / 2, r.z);
      box.castShadow = shadows;
      box.receiveShadow = shadows;
      this.staticGroup.add(box);
      this.buildingMeshes.set(b.id, box as THREE.Mesh<THREE.BoxGeometry, THREE.MeshLambertMaterial>);

      const roof = new THREE.Mesh(this.boxGeom, new THREE.MeshLambertMaterial({ color: b.roof }));
      roof.scale.set(r.w + 0.3, 0.3, r.d + 0.3);
      roof.position.set(r.x, b.height + 0.15, r.z);
      roof.castShadow = shadows;
      this.staticGroup.add(roof);

      // Windows / shutters on the camera-facing side
      const winMat = new THREE.MeshLambertMaterial({ color: "#2b3a55", emissive: "#1a2238" });
      const floors = Math.max(1, Math.floor(b.height / 1.6));
      const cols = Math.max(1, Math.floor(r.w / 1.4));
      for (let f = 0; f < floors; f++) {
        for (let c = 0; c < cols; c++) {
          if (rng.chance(0.15)) continue;
          const win = new THREE.Mesh(this.boxGeom, winMat);
          win.scale.set(0.6, 0.55, 0.05);
          win.position.set(r.x - r.w / 2 + (c + 0.5) * (r.w / cols), 0.8 + f * 1.6, r.z + r.d / 2 + 0.03);
          this.staticGroup.add(win);
        }
      }

      // Sign
      const tm = textMaterial(b.sign, { color: "#ffffff", bg: "rgba(20,20,30,0.85)", border: b.roof, size: 56 });
      const sign = new THREE.Sprite(tm.material);
      const h = 0.9;
      sign.scale.set(h * tm.aspect, h, 1);
      sign.position.set(r.x, b.height + 1.0, r.z);
      sign.renderOrder = 15;
      this.staticGroup.add(sign);
    }

    // Trees and food stall props in open areas
    const trunk = new THREE.MeshLambertMaterial({ color: "#6b4a2b" });
    const leaf = new THREE.MeshLambertMaterial({ color: "#2f6b34" });
    for (let i = 0; i < 40; i++) {
      const x = rng.range(-MAP_HALF + 2, MAP_HALF - 2);
      const z = rng.range(-MAP_HALF + 2, MAP_HALF - 2);
      if (Math.hypot(x, z) < 8) continue;
      if (world.buildings.some((b) => Math.abs(x - b.rect.x) < b.rect.w / 2 + 1.5 && Math.abs(z - b.rect.z) < b.rect.d / 2 + 1.5)) continue;
      const t = new THREE.Mesh(this.boxGeom, trunk);
      t.scale.set(0.25, 0.8, 0.25);
      t.position.set(x, 0.4, z);
      const l = new THREE.Mesh(this.boxGeom, leaf);
      l.scale.set(1.1, 0.9, 1.1);
      l.position.set(x, 1.2, z);
      t.castShadow = l.castShadow = shadows;
      this.staticGroup.add(t, l);
    }

    this.buildSkyline();

    // Map event markers
    for (const ev of world.mapEvents) {
      const g = new THREE.Group();
      g.position.set(ev.x, 0, ev.z);
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(ev.radius * 0.9, ev.radius, 5, 16, 1, true),
        new THREE.MeshBasicMaterial({ color: ev.def.color, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
      );
      pillar.position.y = 2.5;
      pillar.renderOrder = 5;
      const pad = new THREE.Mesh(this.circleGeom, new THREE.MeshBasicMaterial({ color: ev.def.color, transparent: true, opacity: 0.5, depthWrite: false }));
      pad.rotation.x = FLAT;
      pad.scale.setScalar(ev.radius);
      pad.position.y = 0.03;
      const tm = textMaterial(`！${ev.def.mapLabel}`, { color: "#1a1a1a", bg: ev.def.color, border: "#ffffff", size: 56 });
      const label = new THREE.Sprite(tm.material);
      label.scale.set(0.95 * tm.aspect, 0.95, 1);
      label.position.y = 2.6;
      label.renderOrder = 16;
      g.add(pillar, pad, label);
      this.staticGroup.add(g);
      this.eventMarkers.set(ev.id, g);
    }
  }

  /** Petronas Twin Towers + Menara KL silhouettes just beyond the north edge. */
  private buildSkyline(): void {
    const mat = new THREE.MeshLambertMaterial({ color: "#c9d3e0", emissive: "#223" });
    const dark = new THREE.MeshLambertMaterial({ color: "#7f8da3" });
    const tower = (x: number, z: number) => {
      const g = new THREE.Group();
      const tiers: [number, number][] = [
        [2.2, 14],
        [1.9, 8],
        [1.5, 5],
        [1.1, 3],
        [0.7, 2],
      ];
      let y = 0;
      for (const [r, h] of tiers) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 8), mat);
        m.position.y = y + h / 2;
        y += h;
        g.add(m);
      }
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.25, 6, 6), dark);
      spire.position.y = y + 3;
      g.add(spire);
      g.position.set(x, 0, z);
      return g;
    };
    const twin = new THREE.Group();
    twin.add(tower(-3.2, 0), tower(3.2, 0));
    const bridge = new THREE.Mesh(this.boxGeom, dark);
    bridge.scale.set(4.2, 0.6, 0.8);
    bridge.position.set(0, 15, 0);
    twin.add(bridge);
    twin.position.set(-12, 0, -MAP_HALF - 9);
    this.staticGroup.add(twin);

    const kl = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.1, 22, 10), mat);
    shaft.position.y = 11;
    const pod = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 8), new THREE.MeshLambertMaterial({ color: "#9fb4cf" }));
    pod.scale.y = 0.7;
    pod.position.y = 23;
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.3, 8, 6), dark);
    antenna.position.y = 29;
    kl.add(shaft, pod, antenna);
    kl.position.set(16, 0, -MAP_HALF - 8);
    this.staticGroup.add(kl);

    // Generic skyline blocks around the arena
    const rng = new Random(77);
    const blockMat = new THREE.MeshLambertMaterial({ color: "#3e4a5e" });
    for (let i = 0; i < 70; i++) {
      const side = i % 4;
      const along = rng.range(-MAP_HALF - 10, MAP_HALF + 10);
      const out = MAP_HALF + rng.range(4, 14);
      const x = side === 0 ? along : side === 1 ? along : side === 2 ? -out : out;
      const z = side === 0 ? -out : side === 1 ? out : along;
      if (side === 0 && ((x > -18 && x < -6) || (x > 12 && x < 20))) continue;
      const h = side === 1 ? rng.range(1, 3) : rng.range(4, 14);
      const m = new THREE.Mesh(this.boxGeom, blockMat);
      m.scale.set(rng.range(3, 6), h, rng.range(3, 6));
      m.position.set(x, h / 2, z);
      this.staticGroup.add(m);
    }
  }

  private arcGeometry(arc: number): THREE.BufferGeometry {
    const key = Math.round((arc * 180) / Math.PI);
    let g = this.arcGeoms.get(key);
    if (!g) {
      g = new THREE.RingGeometry(0.25, 1, 24, 1, -arc / 2, arc);
      this.arcGeoms.set(key, g);
    }
    return g;
  }

  // ------------------------------------------------------------ per frame

  render(world: World, alpha: number): void {
    if (this.builtFor !== world) {
      this.buildStatic(world);
      this.builtFor = world;
    }
    const p = world.player;
    const px = lerp(p.px, p.x, alpha);
    const pz = lerp(p.pz, p.z, alpha);
    const time = world.time;

    // Camera follow with gentle smoothing, clamped to the arena.
    const tx = Math.max(-MAP_HALF + 8, Math.min(MAP_HALF - 8, px));
    const tz = Math.max(-MAP_HALF + 4, Math.min(MAP_HALF - 2, pz));
    this.camTarget.x += (tx - this.camTarget.x) * 0.2;
    this.camTarget.z += (tz - this.camTarget.z) * 0.2;
    const shake = world.screenShake * 0.25;
    const sx = shake ? (Math.random() - 0.5) * shake : 0;
    const sz = shake ? (Math.random() - 0.5) * shake : 0;
    this.camera.position.set(this.camTarget.x + CAM_OFFSET.x + sx, CAM_OFFSET.y, this.camTarget.z + CAM_OFFSET.z + sz);
    this.camera.lookAt(this.camTarget.x + sx, 0, this.camTarget.z + sz);
    this.sun.position.set(this.camTarget.x - 12, 30, this.camTarget.z + 10);
    this.sun.target.position.set(this.camTarget.x, 0, this.camTarget.z);

    // Player
    this.player.position.set(px, 0, pz);
    this.player.rotation.y = -p.facing;
    const blink = p.invulnT > 0 && Math.floor(time * 20) % 2 === 0;
    this.player.visible = !blink || p.dashT > 0;
    (this.playerBody.material as THREE.MeshLambertMaterial).emissive.set(p.hurtFlashT > 0 ? "#aa0000" : "#000000");

    // Event markers
    for (const ev of world.mapEvents) {
      const g = this.eventMarkers.get(ev.id);
      if (!g) continue;
      g.visible = !ev.used;
      const label = g.children[2];
      if (label) label.position.y = 2.6 + Math.sin(time * 3 + ev.id) * 0.15;
    }

    // Mission glow building
    const glowId = world.mission?.kind === "glowZone" ? world.mission.buildingId : -1;
    for (const [id, mesh] of this.buildingMeshes) {
      mesh.material.emissive.set(id === glowId ? "#ffcc33" : "#000000");
      mesh.material.emissiveIntensity = id === glowId ? 0.5 + Math.sin(time * 6) * 0.3 : 1;
    }

    this.sprites.begin();
    this.overlaySprites.begin();
    this.flatPool.begin();
    this.ringPool.begin();
    this.boxPool.begin();

    // Player label + shadow list
    let shadowCount = 0;
    const addShadow = (x: number, z: number, r: number) => {
      if (shadowCount >= 1200) return;
      this.tmpMatrix.makeRotationX(FLAT);
      this.tmpMatrix.scale(new THREE.Vector3(r, r, r));
      this.tmpMatrix.setPosition(x, 0.02, z);
      this.shadows.setMatrixAt(shadowCount++, this.tmpMatrix);
    };
    addShadow(px, pz, 0.45);

    // Mission glow area outline
    if (world.mission?.kind === "glowZone") {
      const b = world.buildings.find((x) => x.id === world.mission?.buildingId);
      if (b) {
        const pad = world.mission.zoneRadius;
        const m = this.flatPool.draw("#ffd54a", 0.22 + Math.sin(time * 6) * 0.08, this.planeGeom);
        m.rotation.x = FLAT;
        m.scale.set(b.rect.w + pad * 2, b.rect.d + pad * 2, 1);
        m.position.set(b.rect.x, 0.04, b.rect.z);
      }
    }

    // Aura weapons around the player
    for (const w of world.weapons) {
      const def = WEAPON_BY_ID[w.id];
      if (def?.archetype !== "aura") continue;
      const eff = effectiveParams(world, w, def);
      const fill = this.flatPool.draw(def.color, 0.13 + Math.sin(time * 5) * 0.04);
      fill.rotation.x = FLAT;
      fill.scale.setScalar(eff.area);
      fill.position.set(px, 0.05, pz);
      const ring = this.ringPool.draw(def.color, 0.55);
      ring.rotation.x = FLAT;
      ring.scale.setScalar(eff.area);
      ring.position.set(px, 0.06, pz);
      ring.rotation.z = time;
      this.overlaySprites.draw(textMaterial(def.glyph, { color: def.color, outline: "#000", size: 40 }), px + Math.cos(time * 1.5) * eff.area * 0.8, 0.5, pz + Math.sin(time * 1.5) * eff.area * 0.8, 0.45);
    }

    // Zones
    for (const z of world.zones) {
      const fade = Math.min(1, z.life / 0.4);
      const m = this.flatPool.draw(z.color, 0.35 * fade);
      m.rotation.x = FLAT;
      m.scale.setScalar(z.radius);
      m.position.set(z.x, 0.05, z.z);
    }

    // Gems
    let gi = 0;
    for (const g of world.gems) {
      if (gi >= 400) break;
      this.tmpMatrix.makeRotationY(time * 3 + g.id);
      const s = g.value >= 10 ? 1.6 : g.value >= 3 ? 1.2 : 0.9;
      this.tmpMatrix.scale(new THREE.Vector3(s, s * 1.3, s));
      this.tmpMatrix.setPosition(g.x, 0.35 + Math.sin(time * 4 + g.id) * 0.08, g.z);
      this.gems.setMatrixAt(gi, this.tmpMatrix);
      this.tmpColor.set(g.value >= 10 ? "#ff4fd8" : g.value >= 3 ? "#4fd1ff" : "#6dff8a");
      this.gems.setColorAt(gi, this.tmpColor);
      gi++;
    }
    this.gems.count = gi;
    this.gems.instanceMatrix.needsUpdate = true;
    if (this.gems.instanceColor) this.gems.instanceColor.needsUpdate = true;

    // Pickups
    for (const k of world.pickups) {
      const label = k.kind === "heal" ? "鸡饭" : k.kind === "chest" ? "宝箱" : "磁铁";
      const bg = k.kind === "heal" ? "#7CFC00" : k.kind === "chest" ? "#ffd700" : "#4fc3f7";
      const tm = textMaterial(label, { color: "#1a1a1a", bg, border: "#ffffff", size: 48 });
      this.sprites.draw(tm, k.x, 0.6 + Math.sin(time * 4 + k.id) * 0.1, k.z, k.kind === "chest" ? 0.85 : 0.6);
      addShadow(k.x, k.z, 0.4);
    }

    // Enemies
    for (const e of world.enemies) {
      const x = lerp(e.px, e.x, alpha);
      const z = lerp(e.pz, e.z, alpha);
      let color = e.def.color;
      if (e.elite || e.boss) color = "#ffd700";
      if (e.slowAmt > 0.5) color = "#9fe7ff";
      if (e.flashT > 0) color = "#ffffff";
      const outline = e.boss ? "#7a0000" : e.elite ? "#6b3d00" : e.burnT > 0 ? "#ff5a00" : "#000000";
      const tm: TextMaterial = textMaterial(e.label, { color, outline, size: e.boss || e.elite ? 64 : 52 });
      const h = e.boss ? 2.2 : e.elite ? 1.3 : 0.7 + e.radius * 0.8;
      const bob = Math.abs(Math.sin(time * 8 + e.id)) * 0.08;
      // Charger telegraph: shake while winding up
      const jitter = e.def.behavior === "charger" && e.state === 1 ? (Math.random() - 0.5) * 0.15 : 0;
      this.sprites.draw(tm, x + jitter, h / 2 + 0.1 + bob, z, h);
      addShadow(x, z, e.radius);
      if (e.elite || e.boss) {
        const ring = this.ringPool.draw(e.boss ? "#ff3b3b" : "#ffd700", 0.7);
        ring.rotation.x = FLAT;
        ring.rotation.z = time * 2;
        ring.scale.setScalar(e.radius + 0.25);
        ring.position.set(x, 0.05, z);
        // HP bar
        const ratio = Math.max(0, e.hp / e.maxHp);
        const w = e.boss ? 3 : 1.4;
        const bg = this.boxPool.draw("#000000", 0.6);
        bg.scale.set(w, 0.12, 0.05);
        bg.position.set(x, h + 0.45, z);
        bg.lookAt(this.camera.position.x, bg.position.y + (this.camera.position.y - bg.position.y), this.camera.position.z);
        const fg = this.boxPool.draw(e.boss ? "#ff3b3b" : "#ffd700", 0.95);
        fg.scale.set(w * ratio, 0.1, 0.06);
        fg.quaternion.copy(bg.quaternion);
        const offset = new THREE.Vector3(-(w * (1 - ratio)) / 2, 0, 0.01).applyQuaternion(bg.quaternion);
        fg.position.set(x + offset.x, h + 0.45 + offset.y, z + offset.z);
      }
    }

    // Player shots
    for (const s of world.shots) {
      const x = lerp(s.px, s.x, alpha);
      const z = lerp(s.pz, s.z, alpha);
      if (s.kind === "wave") {
        const ring = this.ringPool.draw(s.color, 0.8 * (s.life / s.maxLife) + 0.2);
        ring.rotation.x = FLAT;
        ring.scale.setScalar(s.radius);
        ring.position.set(s.x, 0.1, s.z);
        if (s.glyph) {
          this.overlaySprites.draw(textMaterial(s.glyph, { color: s.color, outline: "#000", size: 48 }), s.x, 1.2, s.z - s.radius * 0.3, 0.6);
        }
        continue;
      }
      let y = 0.6;
      if (s.kind === "lob") {
        const t = 1 - s.life / s.maxLife;
        y = 0.5 + Math.sin(t * Math.PI) * 3;
        const tgt = this.ringPool.draw("#ff4444", 0.6);
        tgt.rotation.x = FLAT;
        tgt.scale.setScalar(s.explodeRadius);
        tgt.position.set(s.tx, 0.06, s.tz);
      } else if (s.kind === "fall") {
        const t = 1 - s.life / s.maxLife;
        y = 0.4 + (1 - t) * 9;
        const tgt = this.ringPool.draw("#ffffff", 0.5);
        tgt.rotation.x = FLAT;
        tgt.scale.setScalar(s.explodeRadius * (0.4 + t * 0.6));
        tgt.position.set(s.tx, 0.06, s.tz);
      }
      const size = s.kind === "dashby" ? 1.4 : s.kind === "orbit" ? 0.7 : Math.max(0.42, Math.min(1.2, s.radius * 1.3));
      const tm = textMaterial(s.glyph, { color: s.color, outline: "#000000", size: 48 });
      this.sprites.draw(tm, x, y, z, size);
      if (s.kind !== "fall") addShadow(x, z, Math.max(0.15, size * 0.35));
    }

    // Enemy bullets: pill-shaped so they read clearly as danger
    for (const b of world.enemyBullets) {
      const x = lerp(b.px, b.x, alpha);
      const z = lerp(b.pz, b.z, alpha);
      const tm = textMaterial(b.glyph, { color: "#ffffff", bg: b.color, border: "#2a0010", size: 40 });
      this.sprites.draw(tm, x, 0.55, z, 0.55);
      addShadow(x, z, 0.2);
    }

    // Visual effects
    for (const fx of world.effects) {
      const t = 1 - fx.life / fx.maxLife;
      switch (fx.kind) {
        case "explosion":
        case "ring": {
          const fill = this.flatPool.draw(fx.color, 0.45 * (1 - t));
          fill.rotation.x = FLAT;
          fill.scale.setScalar(fx.radius * (0.5 + t * 0.5));
          fill.position.set(fx.x, 0.08, fx.z);
          const ring = this.ringPool.draw("#ffffff", 0.8 * (1 - t));
          ring.rotation.x = FLAT;
          ring.scale.setScalar(fx.radius * (0.6 + t * 0.5));
          ring.position.set(fx.x, 0.09, fx.z);
          break;
        }
        case "arc": {
          const geo = this.arcGeometry(fx.arc);
          const m = this.flatPool.draw(fx.color, 0.55 * (1 - t), geo);
          m.rotation.x = FLAT;
          m.rotation.z = -fx.angle;
          m.scale.setScalar(fx.radius);
          m.position.set(fx.x, 0.15, fx.z);
          if (fx.text) {
            this.overlaySprites.draw(
              textMaterial(fx.text, { color: fx.color, outline: "#000", size: 44 }),
              fx.x + Math.cos(fx.angle) * fx.radius * 0.7,
              0.8,
              fx.z + Math.sin(fx.angle) * fx.radius * 0.7,
              0.5,
            );
          }
          break;
        }
        case "beam": {
          const dx = fx.x2 - fx.x;
          const dz = fx.z2 - fx.z;
          const len = Math.hypot(dx, dz);
          const m = this.flatPool.draw(fx.color, 0.85 * (1 - t), this.planeGeom);
          m.rotation.x = FLAT;
          m.rotation.z = -Math.atan2(dz, dx);
          m.scale.set(len, fx.radius * 2 * (1 - t * 0.5), 1);
          m.position.set(fx.x + dx / 2, 0.3, fx.z + dz / 2);
          if (fx.text) {
            this.overlaySprites.draw(textMaterial(fx.text, { color: fx.color, outline: "#000", size: 44 }), fx.x + dx * 0.5, 0.9, fx.z + dz * 0.5, 0.5);
          }
          break;
        }
        case "strike": {
          const col = this.boxPool.draw(fx.color, 0.8 * (1 - t));
          col.scale.set(0.35, 8, 0.35);
          col.position.set(fx.x, 4, fx.z);
          const fill = this.flatPool.draw(fx.color, 0.4 * (1 - t));
          fill.rotation.x = FLAT;
          fill.scale.setScalar(fx.radius);
          fill.position.set(fx.x, 0.08, fx.z);
          if (fx.text) {
            this.overlaySprites.draw(textMaterial(fx.text, { color: "#ffffff", bg: fx.color, size: 40 }), fx.x, 1.6 + t, fx.z, 0.5);
          }
          break;
        }
        case "dashline": {
          const dx = fx.x2 - fx.x;
          const dz = fx.z2 - fx.z;
          const len = Math.hypot(dx, dz);
          const m = this.flatPool.draw(fx.color, 0.25 + 0.2 * Math.sin(t * 20), this.planeGeom);
          m.rotation.x = FLAT;
          m.rotation.z = -Math.atan2(dz, dx);
          m.scale.set(len, fx.radius * 2, 1);
          m.position.set(fx.x + dx / 2, 0.04, fx.z + dz / 2);
          break;
        }
        case "text": {
          const tm = textMaterial(fx.text, { color: fx.color, outline: "#000000", size: fx.big ? 56 : 40 });
          const h = (fx.big ? 0.75 : 0.42) * (t < 0.15 ? 0.6 + t * 2.6 : 1);
          this.overlaySprites.draw(tm, fx.x, 1.4 + t * 1.2, fx.z, h);
          break;
        }
      }
    }

    // Dash trail
    if (p.dashT > 0) {
      const m = this.flatPool.draw("#8fd3ff", 0.4);
      m.rotation.x = FLAT;
      m.scale.setScalar(0.6);
      m.position.set(px - p.dashDirX * 0.6, 0.05, pz - p.dashDirZ * 0.6);
    }

    this.shadows.count = shadowCount;
    this.shadows.instanceMatrix.needsUpdate = true;
    this.sprites.end();
    this.overlaySprites.end();
    this.flatPool.end();
    this.ringPool.end();
    this.boxPool.end();

    this.renderer.render(this.scene, this.camera);
  }
}
