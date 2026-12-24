import * as THREE from "three";

/** A painted sky far behind the skyline: colour bands, long clouds and, over the city, a low sun. */
export class SkyBackdrop {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

  constructor(bands: readonly string[], sun: boolean) {
    const [W, H] = [320, 160];
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    const horizon = H * 0.74;
    const grad = g.createLinearGradient(0, 0, 0, horizon);
    bands.forEach((b, i) => grad.addColorStop(bands.length > 1 ? i / (bands.length - 1) : 0, b));
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    if (sun) {
      const [x, y] = [W * 0.5, horizon - 34];
      const halo = g.createRadialGradient(x, y, 4, x, y, 64);
      halo.addColorStop(0, "rgba(255,244,200,0.95)");
      halo.addColorStop(0.25, "rgba(255,214,140,0.55)");
      halo.addColorStop(1, "rgba(255,180,120,0)");
      g.fillStyle = halo;
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#fffbe6";
      g.beginPath();
      g.arc(x, y, 13, 0, Math.PI * 2);
      g.fill();
    }
    // flat-bottomed clouds, thinner towards the horizon
    for (let i = 0; i < 34; i++) {
      const r = (n: number) => { const s = Math.sin(i * 91.7 + n * 37.3) * 43758.5; return s - Math.floor(s); };
      const y = Math.floor(8 + r(1) * (horizon - 30));
      const w = 14 + r(2) * 46;
      const x = r(3) * W;
      g.fillStyle = sun ? (i % 2 ? "rgba(255,226,196,0.6)" : "rgba(255,170,150,0.5)") : "rgba(255,255,255,0.6)";
      for (let q = 0; q < 3; q++) g.fillRect(Math.floor(x + q * w * 0.12), y - q * 2, Math.floor(w * (1 - q * 0.28)), 2);
    }
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.magFilter = THREE.NearestFilter;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(320, 160), new THREE.MeshBasicMaterial({ map, fog: false, toneMapped: false }));
    this.mesh.frustumCulled = false;
  }

  /** Stands upright across the line of sight, beyond everything else. */
  place(toCamera: THREE.Vector3): void {
    const n = Math.hypot(toCamera.x, toCamera.z) || 1;
    const far = 80;
    this.mesh.position.set(-18 - (toCamera.x / n) * far, 38, -21 - (toCamera.z / n) * far);
    this.mesh.rotation.y = Math.atan2(toCamera.x, toCamera.z);
  }

  /** The pixel view tone-maps the finished picture, sky included: give it stronger colours to start from. */
  setPixel(on: boolean): void {
    if (on) this.mesh.material.color.setRGB(1.5, 0.95, 0.72);
    else this.mesh.material.color.setRGB(1, 1, 1);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.map?.dispose();
    this.mesh.material.dispose();
  }
}
