import * as THREE from "three";

/**
 * Cuts a big static geometry into square tiles, so the parts of the map that
 * are off screen are skipped (three.js can only skip whole meshes). Triangles
 * are moved, never changed: the picture stays the same.
 */
export function splitTiles(geo: THREE.BufferGeometry, tile: number): THREE.BufferGeometry[] {
  const pos = geo.getAttribute("position");
  const tiles = new Map<string, number[]>();
  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const key = `${Math.floor(cx / tile)},${Math.floor(cz / tile)}`;
    let list = tiles.get(key);
    if (!list) tiles.set(key, (list = []));
    list.push(i);
  }
  return [...tiles.values()].map((starts) => {
    const out = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(geo.attributes) as [string, THREE.BufferAttribute][]) {
      const n = a.itemSize * 3;
      const data = new Float32Array(starts.length * n);
      starts.forEach((s, k) => data.set((a.array as Float32Array).subarray(s * a.itemSize, s * a.itemSize + n), k * n));
      out.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize));
    }
    out.computeBoundingSphere();
    return out;
  });
}

/** Sends only the instances in use to the graphics card, not the whole reserve. */
export function uploadInstances(mesh: THREE.InstancedMesh, count: number): void {
  mesh.count = count;
  if (count === 0) return;
  for (const a of [mesh.instanceMatrix, mesh.instanceColor]) {
    if (!a) continue;
    a.clearUpdateRanges();
    a.addUpdateRange(0, count * a.itemSize);
    a.needsUpdate = true;
  }
}
