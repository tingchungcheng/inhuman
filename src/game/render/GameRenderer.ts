import * as THREE from "three";
import { WEAPON_BY_ID } from "../content/weapons";
import { MAP_HALF } from "../simulation/mapgen";
import { effectiveParams } from "../simulation/weapons";
import type { World } from "../simulation/types";
import { SpritePool, textMaterial, type TextMaterial } from "./textSprites";
import { MeshPool } from "./meshPool";
import { buildCity, grassUniforms, type CityVisual } from "./city";
import { heightAt } from "../simulation/terrain";

export type RenderMode = "pixel" | "3d";

const CAM_OFFSET = new THREE.Vector3(0, 25, 18);
const FOV = 36;
const SHADOW_EXTENT = 30;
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
  readonly camera: THREE.PerspectiveCamera;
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
  private city: CityVisual | null = null;
  private playerY = 0;
  private glowBox: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
  private builtFor: World | null = null;
  private tmpMatrix = new THREE.Matrix4();
  private tmpColor = new THREE.Color();
  private camTarget = new THREE.Vector3();

  constructor(container: HTMLElement, mode: RenderMode, pixelScale = 3) {
    this.container = container;
    this.mode = mode;
    this.pixelScale = pixelScale;
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 260);
    // Golden-hour KL: warm low sun, violet sky bounce, haze.
    this.scene.background = new THREE.Color("#2b2d52");
    this.scene.fog = new THREE.Fog("#5a4a6e", 38, 95);

    const hemi = new THREE.HemisphereLight("#b4c4ff", "#5a5060", 1.6);
    this.scene.add(hemi);
    this.sun = new THREE.DirectionalLight("#ffd3a1", 2.6);
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.02;
    const sc = this.sun.shadow.camera;
    sc.left = -SHADOW_EXTENT;
    sc.right = SHADOW_EXTENT;
    sc.top = SHADOW_EXTENT;
    sc.bottom = -SHADOW_EXTENT;
    sc.near = 1;
    sc.far = 120;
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
    this.player.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = true;
    });
    this.glowBox = new THREE.Mesh(this.boxGeom, new THREE.MeshBasicMaterial({ color: "#ffd54a", transparent: true, opacity: 0.3, depthWrite: false }));
    this.glowBox.visible = false;
    this.glowBox.renderOrder = 6;
    this.dynamicGroup.add(this.glowBox);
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
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    // Both modes get real sun shadows; pixel mode keeps them hard-edged.
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = this.mode === "3d" ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.sun.castShadow = true;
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
    this.camera.aspect = this.width / this.height;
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
    this.city?.dispose();
    this.flatPool.dispose();
    this.ringPool.dispose();
    this.boxPool.dispose();
  }

  get drawCalls(): number {
    return this.renderer.info.render.calls;
  }

  // ------------------------------------------------------------ static map

  private buildStatic(world: World): void {
    if (this.city) {
      this.staticGroup.remove(this.city.group);
      this.city.dispose();
    }
    this.staticGroup.clear();
    this.eventMarkers.clear();
    this.city = buildCity(world, true);
    this.staticGroup.add(this.city.group);

    // Building signs (text placeholders, readable from the camera)
    for (const b of world.buildings) {
      const tm = textMaterial(b.sign, { color: "#ffffff", bg: "rgba(12,14,28,0.85)", border: b.roof, size: 56 });
      const sign = new THREE.Sprite(tm.material);
      const h = 0.9;
      sign.scale.set(h * tm.aspect, h, 1);
      sign.position.set(b.rect.x, b.base + Math.min(b.height, 5) + 1.0, b.rect.z + b.rect.d / 2);
      sign.renderOrder = 15;
      this.staticGroup.add(sign);
    }
    for (const p of world.terrain.plateaus) {
      const tm = textMaterial(p.label, { color: "#e0f2fe", bg: "rgba(12,14,28,0.75)", border: "#0ea5e9", size: 48 });
      const sign = new THREE.Sprite(tm.material);
      sign.scale.set(0.7 * tm.aspect, 0.7, 1);
      sign.position.set(p.rect.x, p.height + 2.9, p.rect.z);
      sign.renderOrder = 15;
      this.staticGroup.add(sign);
    }

    // Map event markers
    for (const ev of world.mapEvents) {
      const g = new THREE.Group();
      g.position.set(ev.x, heightAt(world.terrain, ev.x, ev.z), ev.z);
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(ev.radius * 0.9, ev.radius, 5, 16, 1, true),
        new THREE.MeshBasicMaterial({ color: ev.def.color, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }),
      );
      pillar.position.y = 2.5;
      pillar.renderOrder = 5;
      const pad = new THREE.Mesh(this.circleGeom, new THREE.MeshBasicMaterial({ color: ev.def.color, transparent: true, opacity: 0.55, depthWrite: false }));
      pad.rotation.x = FLAT;
      pad.scale.setScalar(ev.radius);
      pad.position.y = 0.04;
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
    const T = world.terrain;
    const gy = (x: number, z: number) => Math.max(0, heightAt(T, x, z));
    const p = world.player;
    const px = lerp(p.px, p.x, alpha);
    const pz = lerp(p.pz, p.z, alpha);
    const time = world.time;
    const wall = performance.now() / 1000;

    // Smooth the floor height so stairs read as steps but the camera stays calm.
    const floor = gy(px, pz);
    this.playerY += (floor - this.playerY) * 0.35;

    // Camera follow with gentle smoothing, clamped to the arena.
    const tx = Math.max(-MAP_HALF + 6, Math.min(MAP_HALF - 6, px));
    const tz = Math.max(-MAP_HALF + 3, Math.min(MAP_HALF - 4, pz));
    this.camTarget.x += (tx - this.camTarget.x) * 0.15;
    this.camTarget.z += (tz - this.camTarget.z) * 0.15;
    this.camTarget.y += (this.playerY * 0.6 - this.camTarget.y) * 0.1;
    const shake = world.screenShake * 0.25;
    const sx = shake ? (Math.random() - 0.5) * shake : 0;
    const sz = shake ? (Math.random() - 0.5) * shake : 0;
    const ct = this.camTarget;
    this.camera.position.set(ct.x + CAM_OFFSET.x + sx, ct.y + CAM_OFFSET.y, ct.z + CAM_OFFSET.z + sz);
    this.camera.lookAt(ct.x + sx, ct.y, ct.z - 1 + sz);

    // Sun follows the view; snap to shadow texels to avoid shimmering.
    const texel = (SHADOW_EXTENT * 2) / 2048;
    const sxs = Math.round(ct.x / texel) * texel;
    const szs = Math.round(ct.z / texel) * texel;
    this.sun.position.set(sxs - 22, 30, szs - 16);
    this.sun.target.position.set(sxs, 0, szs);

    // Ambient motion: LRT train, swaying grass and water shimmer
    grassUniforms.uTime.value = wall;
    if (this.city) {
      const tp = this.city.trainPath;
      const len = tp.bz - tp.az;
      const u = ((wall * 6) % (len * 2)) / len;
      const forward = u <= 1;
      const k = forward ? u : 2 - u;
      this.city.train.position.set(tp.ax, tp.y, tp.az + len * k - 5);
      this.city.water.material.emissive.setRGB(0.02, 0.18 + Math.sin(wall * 1.5) * 0.03, 0.22);
    }

    // Player
    this.player.position.set(px, this.playerY, pz);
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

    // Buildings between the camera and the player fade out.
    const glowId = world.mission?.kind === "glowZone" ? world.mission.buildingId : -1;
    if (this.city) {
      for (const v of this.city.buildings) {
        const r = v.building.rect;
        const reach = (v.building.height + v.building.base - this.playerY) * (CAM_OFFSET.z / CAM_OFFSET.y) + 0.8;
        const front = r.z + r.d / 2;
        const occludes = Math.abs(px - r.x) < r.w / 2 + 1.2 && pz < front - 0.2 + 1.0 && pz > r.z - r.d / 2 - reach;
        const behind = pz < r.z - r.d / 2 + 0.2;
        const target = occludes && behind ? 0.28 : 1;
        const o = v.solid.material.opacity + (target - v.solid.material.opacity) * 0.2;
        v.solid.material.opacity = o;
        v.solid.material.depthWrite = o > 0.95;
        v.glow.material.opacity = o;
      }
      const gb = glowId >= 0 ? this.city.buildings.find((v) => v.building.id === glowId) : undefined;
      this.glowBox.visible = !!gb;
      if (gb) {
        const b = gb.building;
        this.glowBox.scale.set(b.rect.w + 0.3, b.height + 0.6, b.rect.d + 0.3);
        this.glowBox.position.set(b.rect.x, b.base + (b.height + 0.6) / 2, b.rect.z);
        this.glowBox.material.opacity = 0.18 + Math.sin(wall * 6) * 0.08;
      }
    }

    this.sprites.begin();
    this.overlaySprites.begin();
    this.flatPool.begin();
    this.ringPool.begin();
    this.boxPool.begin();

    let shadowCount = 0;
    const scaleV = new THREE.Vector3();
    const addShadow = (x: number, z: number, r: number) => {
      if (shadowCount >= 1200) return;
      this.tmpMatrix.makeRotationX(FLAT);
      this.tmpMatrix.scale(scaleV.set(r, r, r));
      this.tmpMatrix.setPosition(x, gy(x, z) + 0.03, z);
      this.shadows.setMatrixAt(shadowCount++, this.tmpMatrix);
    };
    const flat = (m: THREE.Mesh, x: number, z: number, lift: number) => {
      m.rotation.x = FLAT;
      m.position.set(x, gy(x, z) + lift, z);
    };

    // Mission glow area outline
    if (world.mission?.kind === "glowZone") {
      const b = world.buildings.find((x) => x.id === world.mission?.buildingId);
      if (b) {
        const pad = world.mission.zoneRadius;
        const m = this.flatPool.draw("#ffd54a", 0.25 + Math.sin(wall * 6) * 0.08, this.planeGeom);
        m.rotation.x = FLAT;
        m.scale.set(b.rect.w + pad * 2, b.rect.d + pad * 2, 1);
        m.position.set(b.rect.x, b.base + 0.05, b.rect.z);
      }
    }

    // Aura weapons around the player
    for (const w of world.weapons) {
      const def = WEAPON_BY_ID[w.id];
      if (def?.archetype !== "aura") continue;
      const eff = effectiveParams(world, w, def);
      const fill = this.flatPool.draw(def.color, 0.13 + Math.sin(wall * 5) * 0.04);
      fill.scale.setScalar(eff.area);
      flat(fill, px, pz, 0.06);
      fill.position.y = this.playerY + 0.06;
      const ring = this.ringPool.draw(def.color, 0.6);
      ring.scale.setScalar(eff.area);
      flat(ring, px, pz, 0.07);
      ring.position.y = this.playerY + 0.07;
      ring.rotation.z = wall;
      const ax = px + Math.cos(wall * 1.5) * eff.area * 0.8;
      const az = pz + Math.sin(wall * 1.5) * eff.area * 0.8;
      this.overlaySprites.draw(textMaterial(def.glyph, { color: def.color, outline: "#000", size: 40 }), ax, this.playerY + 0.5, az, 0.45);
    }

    // Zones
    for (const z of world.zones) {
      const fade = Math.min(1, z.life / 0.4);
      const m = this.flatPool.draw(z.color, 0.38 * fade);
      m.scale.setScalar(z.radius);
      flat(m, z.x, z.z, 0.06);
    }

    // Gems
    let gi = 0;
    for (const g of world.gems) {
      if (gi >= 400) break;
      this.tmpMatrix.makeRotationY(wall * 3 + g.id);
      const s = g.value >= 10 ? 1.6 : g.value >= 3 ? 1.2 : 0.9;
      this.tmpMatrix.scale(scaleV.set(s, s * 1.3, s));
      this.tmpMatrix.setPosition(g.x, gy(g.x, g.z) + 0.35 + Math.sin(wall * 4 + g.id) * 0.08, g.z);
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
      this.sprites.draw(tm, k.x, gy(k.x, k.z) + 0.6 + Math.sin(wall * 4 + k.id) * 0.1, k.z, k.kind === "chest" ? 0.85 : 0.6);
      addShadow(k.x, k.z, 0.4);
    }

    // Enemies (text placeholders)
    for (const e of world.enemies) {
      const x = lerp(e.px, e.x, alpha);
      const z = lerp(e.pz, e.z, alpha);
      const ey = gy(x, z) + (e.def.behavior === "swarm" ? 0.5 : 0);
      let color = e.def.color;
      if (e.elite || e.boss) color = "#ffd700";
      if (e.slowAmt > 0.5) color = "#9fe7ff";
      if (e.flashT > 0) color = "#ffffff";
      const outline = e.boss ? "#7a0000" : e.elite ? "#6b3d00" : e.burnT > 0 ? "#ff5a00" : "#000000";
      const tm: TextMaterial = textMaterial(e.label, { color, outline, size: e.boss || e.elite ? 64 : 52 });
      const h = e.boss ? 2.2 : e.elite ? 1.3 : 0.7 + e.radius * 0.8;
      const bob = Math.abs(Math.sin(wall * 8 + e.id)) * 0.08;
      const jitter = e.def.behavior === "charger" && e.state === 1 ? (Math.random() - 0.5) * 0.15 : 0;
      this.sprites.draw(tm, x + jitter, ey + h / 2 + 0.1 + bob, z, h);
      addShadow(x, z, e.radius);
      if (e.elite || e.boss) {
        const ring = this.ringPool.draw(e.boss ? "#ff3b3b" : "#ffd700", 0.75);
        ring.scale.setScalar(e.radius + 0.25);
        flat(ring, x, z, 0.06);
        ring.rotation.z = wall * 2;
        const ratio = Math.max(0, e.hp / e.maxHp);
        const w = e.boss ? 3 : 1.4;
        const bar = this.overlaySprites.draw(hpBar(ratio, e.boss), x, ey + h + 0.45, z, 0.16);
        bar.scale.set(w, 0.16, 1);
      }
    }

    // Player shots
    for (const s of world.shots) {
      const x = lerp(s.px, s.x, alpha);
      const z = lerp(s.pz, s.z, alpha);
      const base = gy(x, z);
      if (s.kind === "wave") {
        const ring = this.ringPool.draw(s.color, 0.8 * (s.life / s.maxLife) + 0.2);
        ring.scale.setScalar(s.radius);
        flat(ring, s.x, s.z, 0.12);
        if (s.glyph) {
          this.overlaySprites.draw(textMaterial(s.glyph, { color: s.color, outline: "#000", size: 48 }), s.x, base + 1.2, s.z - s.radius * 0.3, 0.6);
        }
        continue;
      }
      let y = base + 0.6;
      if (s.kind === "lob") {
        const t = 1 - s.life / s.maxLife;
        y = base + 0.5 + Math.sin(t * Math.PI) * 3;
        const tgt = this.ringPool.draw("#ff4444", 0.65);
        tgt.scale.setScalar(s.explodeRadius);
        flat(tgt, s.tx, s.tz, 0.07);
      } else if (s.kind === "fall") {
        const t = 1 - s.life / s.maxLife;
        y = base + 0.4 + (1 - t) * 9;
        const tgt = this.ringPool.draw("#ffffff", 0.55);
        tgt.scale.setScalar(s.explodeRadius * (0.4 + t * 0.6));
        flat(tgt, s.tx, s.tz, 0.07);
      } else if (s.kind === "orbit") {
        y = this.playerY + 0.7;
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
      this.sprites.draw(tm, x, gy(x, z) + 0.6, z, 0.55);
      addShadow(x, z, 0.2);
    }

    // Visual effects
    for (const fx of world.effects) {
      const t = 1 - fx.life / fx.maxLife;
      const base = gy(fx.x, fx.z);
      switch (fx.kind) {
        case "explosion":
        case "ring": {
          const fill = this.flatPool.draw(fx.color, 0.5 * (1 - t));
          fill.scale.setScalar(fx.radius * (0.5 + t * 0.5));
          flat(fill, fx.x, fx.z, 0.09);
          const ring = this.ringPool.draw("#ffffff", 0.85 * (1 - t));
          ring.scale.setScalar(fx.radius * (0.6 + t * 0.5));
          flat(ring, fx.x, fx.z, 0.1);
          break;
        }
        case "arc": {
          const geo = this.arcGeometry(fx.arc);
          const m = this.flatPool.draw(fx.color, 0.6 * (1 - t), geo);
          m.scale.setScalar(fx.radius);
          flat(m, fx.x, fx.z, 0.16);
          m.position.y = this.playerY + 0.16;
          m.rotation.z = -fx.angle;
          if (fx.text) {
            this.overlaySprites.draw(
              textMaterial(fx.text, { color: fx.color, outline: "#000", size: 44 }),
              fx.x + Math.cos(fx.angle) * fx.radius * 0.7,
              this.playerY + 0.8,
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
          m.position.set(fx.x + dx / 2, this.playerY + 0.4, fx.z + dz / 2);
          if (fx.text) {
            this.overlaySprites.draw(textMaterial(fx.text, { color: fx.color, outline: "#000", size: 44 }), fx.x + dx * 0.5, this.playerY + 1, fx.z + dz * 0.5, 0.5);
          }
          break;
        }
        case "strike": {
          const col = this.boxPool.draw(fx.color, 0.8 * (1 - t));
          col.scale.set(0.35, 8, 0.35);
          col.position.set(fx.x, base + 4, fx.z);
          const fill = this.flatPool.draw(fx.color, 0.4 * (1 - t));
          fill.scale.setScalar(fx.radius);
          flat(fill, fx.x, fx.z, 0.09);
          if (fx.text) {
            this.overlaySprites.draw(textMaterial(fx.text, { color: "#ffffff", bg: fx.color, size: 40 }), fx.x, base + 1.6 + t, fx.z, 0.5);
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
          m.position.set(fx.x + dx / 2, base + 0.05, fx.z + dz / 2);
          break;
        }
        case "text": {
          const tm = textMaterial(fx.text, { color: fx.color, outline: "#000000", size: fx.big ? 56 : 40 });
          const h = (fx.big ? 0.75 : 0.42) * (t < 0.15 ? 0.6 + t * 2.6 : 1);
          this.overlaySprites.draw(tm, fx.x, base + 1.4 + t * 1.2, fx.z, h);
          break;
        }
      }
    }

    // Dash trail
    if (p.dashT > 0) {
      const m = this.flatPool.draw("#8fd3ff", 0.45);
      m.scale.setScalar(0.6);
      flat(m, px - p.dashDirX * 0.6, pz - p.dashDirZ * 0.6, 0.06);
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

const hpBarCache = new Map<string, TextMaterial>();
/** Health bars as tiny canvas sprites so they always face the camera. */
function hpBar(ratio: number, boss: boolean): TextMaterial {
  const step = Math.round(ratio * 20);
  const key = `${step}|${boss}`;
  const hit = hpBarCache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 80;
  c.height = 8;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  ctx.fillStyle = "#000000cc";
  ctx.fillRect(0, 0, 80, 8);
  ctx.fillStyle = boss ? "#ff3b3b" : "#ffd700";
  ctx.fillRect(1, 1, (78 * step) / 20, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  const tm = { material: new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }), aspect: 10 };
  hpBarCache.set(key, tm);
  return tm;
}
