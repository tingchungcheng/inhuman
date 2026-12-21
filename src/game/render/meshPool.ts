import * as THREE from "three";

/** Pool of meshes that each own a material, so colour/opacity can vary per use. */
export class MeshPool {
  private meshes: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private used = 0;

  constructor(
    private readonly parent: THREE.Object3D,
    private readonly geometry: THREE.BufferGeometry,
    private readonly renderOrder = 1,
  ) {}

  begin(): void {
    this.used = 0;
  }

  draw(color: string, opacity: number, geometry?: THREE.BufferGeometry): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
    let m = this.meshes[this.used];
    if (!m) {
      const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
      m = new THREE.Mesh(this.geometry, mat);
      m.renderOrder = this.renderOrder;
      this.parent.add(m);
      this.meshes.push(m);
    }
    this.used++;
    m.geometry = geometry ?? this.geometry;
    m.material.color.set(color);
    m.material.opacity = opacity;
    m.visible = true;
    m.rotation.set(0, 0, 0);
    m.scale.set(1, 1, 1);
    return m;
  }

  end(): void {
    for (let i = this.used; i < this.meshes.length; i++) {
      const m = this.meshes[i];
      if (m) m.visible = false;
    }
  }

  dispose(): void {
    for (const m of this.meshes) m.material.dispose();
  }
}
