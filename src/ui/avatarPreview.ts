import * as THREE from "three";
import { CharacterBatch, restPose, type Model } from "../game/render/characters";

export type Focus = "full" | "head" | "face" | "body" | "mouth";

/** Camera framing per focus: [camera height, distance, look-at height, spotlight radius]. */
const FRAMES: Record<Focus, [number, number, number, number]> = {
  full: [1.5, 5.2, 0.78, 1.2],
  head: [2.0, 3.0, 1.36, 0.55],
  face: [1.4, 2.5, 1.16, 0.45],
  body: [1.1, 3.4, 0.72, 0.7],
  mouth: [1.3, 2.5, 1.08, 0.45],
};

/** Turntable preview of an avatar with drag-to-rotate and a moving spotlight. */
export class AvatarPreview {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  private batch: CharacterBatch;
  private spot: THREE.SpotLight;
  private hemi: THREE.HemisphereLight;
  private ring: THREE.Mesh;
  private model: Model | null = null;
  private raf = 0;
  private yaw = -0.5;
  private yawVel = 0;
  private dragging = false;
  private lastX = 0;
  private idleT = 0;
  private pop = 0;
  private focus: Focus = "full";
  private cur = { ...this.frameOf("full") };
  private resizeObs: ResizeObserver;
  private start = performance.now();

  constructor(private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(this.renderer.domElement);

    this.hemi = new THREE.HemisphereLight("#cfe0ff", "#5a4a6a", 1.4);
    this.scene.add(this.hemi);
    const key = new THREE.DirectionalLight("#fff0d2", 1.6);
    key.position.set(2, 4, 3);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight("#ff4fa3", 1.2);
    rim.position.set(-3, 2, -2);
    this.scene.add(rim);
    this.spot = new THREE.SpotLight("#ffffff", 40, 8, 0.4, 0.6, 1.2);
    this.spot.position.set(0, 4.2, 1.6);
    this.scene.add(this.spot, this.spot.target);

    // pedestal
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.16, 32), new THREE.MeshLambertMaterial({ color: "#1d2140" }));
    ped.position.y = -0.08;
    ped.receiveShadow = true;
    this.scene.add(ped);
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.025, 8, 64), new THREE.MeshBasicMaterial({ color: "#22e3ff" }));
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.y = 0.01;
    this.scene.add(this.ring);

    this.batch = new CharacterBatch(this.scene, 600);

    const el = this.renderer.domElement;
    el.style.touchAction = "none";
    el.addEventListener("pointerdown", this.onDown);
    window.addEventListener("pointermove", this.onMove);
    window.addEventListener("pointerup", this.onUp);
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(host);
    this.resize();
    this.raf = requestAnimationFrame(this.tick);
  }

  private frameOf(f: Focus) {
    const [h, d, look, r] = FRAMES[f];
    return { h, d, look, r };
  }

  setModel(m: Model): void {
    if (this.model) this.pop = 1;
    this.model = m;
  }

  setFocus(f: Focus): void {
    this.focus = f;
    // turn the face towards the camera when zooming on the head
    if (f !== "full" && f !== "body") this.yawVel = 0;
  }

  private onDown = (e: PointerEvent) => {
    this.dragging = true;
    this.lastX = e.clientX;
    this.idleT = 0;
  };
  private onMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastX;
    this.lastX = e.clientX;
    this.yaw += dx * 0.012;
    this.yawVel = dx * 0.012;
  };
  private onUp = () => {
    this.dragging = false;
  };

  private resize(): void {
    const r = this.host.getBoundingClientRect();
    this.renderer.setSize(r.width, r.height);
    this.camera.aspect = r.width / Math.max(1, r.height);
    this.camera.updateProjectionMatrix();
  }

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    const t = (now - this.start) / 1000;
    const dt = 1 / 60;
    // ease camera towards the focus frame
    const target = this.frameOf(this.focus);
    const k = 0.09;
    this.cur.h += (target.h - this.cur.h) * k;
    this.cur.d += (target.d - this.cur.d) * k;
    this.cur.look += (target.look - this.cur.look) * k;
    this.cur.r += (target.r - this.cur.r) * k;
    this.camera.position.set(0, this.cur.h, this.cur.d);
    this.camera.lookAt(0, this.cur.look, 0);
    this.spot.target.position.set(0, this.cur.look, 0);
    this.spot.angle = Math.atan(this.cur.r / 3.2) + 0.05;
    const focused = this.focus !== "full";
    this.hemi.intensity += ((focused ? 0.55 : 1.4) - this.hemi.intensity) * 0.08;

    if (!this.dragging) {
      this.idleT += dt;
      this.yawVel *= 0.94;
      this.yaw += this.yawVel;
      // after a while, drift back to a three-quarter view (front when zoomed)
      if (this.idleT > 1.2) {
        const rest = focused && this.focus !== "body" ? 0 : -0.5 + Math.sin(t * 0.5) * 0.35;
        const d = Math.atan2(Math.sin(rest - this.yaw), Math.cos(rest - this.yaw));
        this.yaw += d * 0.04;
      }
    }
    this.pop *= 0.88;
    this.ring.scale.setScalar(1 + Math.sin(t * 3) * 0.02);

    this.batch.begin();
    if (this.model) {
      const pose = restPose();
      pose.bob = Math.abs(Math.sin(t * 2.2)) * 0.03;
      pose.head = Math.sin(t * 1.3) * 0.06;
      pose.armL = Math.sin(t * 2.2) * 0.12;
      pose.armR = -0.25 - Math.sin(t * 4) * 0.35 * (0.5 + 0.5 * Math.sin(t * 0.7)); // waves now and then
      pose.armRRoll = -0.4;
      const s = 1 + this.pop * 0.18;
      // facing: sim angle where 0 = +x; camera looks down -z, so pi/2 faces the camera
      this.batch.draw(this.model, pose, 0, 0, 0, Math.PI / 2 - this.yaw, s);
    }
    this.batch.end();
    this.renderer.render(this.scene, this.camera);
  };

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.resizeObs.disconnect();
    window.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("pointerup", this.onUp);
    this.batch.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
