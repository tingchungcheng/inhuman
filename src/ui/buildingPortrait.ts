import * as THREE from "three";
import { Random } from "../game/core/Random";
import { buildBuilding } from "../game/render/city";
import { signatureBuilding } from "../game/simulation/stageMaps";
import type { BuildingId } from "../i18n/mapText";
import { photograph, type Subject } from "./photo";

const shots = new Map<string, string>();

function* vertices(geos: THREE.BufferGeometry[]): Iterable<THREE.Vector3> {
  for (const g of geos) {
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) yield new THREE.Vector3().fromBufferAttribute(p, i);
  }
}

const subject = (id: BuildingId): Subject => ({
  id,
  pose: (scene) => {
    const { solid, glow } = buildBuilding(signatureBuilding(id, () => 1), new Random(7));
    const lit = new THREE.MeshLambertMaterial({ vertexColors: true });
    const flat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const group = new THREE.Group().add(new THREE.Mesh(solid, lit), new THREE.Mesh(glow, flat));
    scene.add(group);
    return {
      points: vertices([solid, glow]),
      remove: () => {
        scene.remove(group);
        for (const x of [solid, glow, lit, flat]) x.dispose();
      },
    };
  },
});

/** Codex pictures of signature buildings: photos of the very models that stand on the map. */
export function buildingPortraits(ids: BuildingId[]): Record<string, string | undefined> {
  for (const [id, url] of photograph(ids.filter((id) => !shots.has(id)).map(subject))) shots.set(id, url);
  return Object.fromEntries(ids.map((id) => [id, shots.get(id)]));
}
