import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FramePacer, ease } from "../src/game/render/quality";
import { splitTiles, uploadInstances } from "../src/game/render/tiles";
import { gpuFrom } from "../src/ui/gpu";

/** Pictures drawn in ten seconds on a screen of `hz`. */
function drawn(hz: number, limit: number): number {
  const p = new FramePacer();
  let n = 0;
  for (let i = 0; i < hz * 10; i++) if (p.ready(5000 + (i * 1000) / hz + (i % 3) * 0.3, limit)) n++;
  return n / 10;
}

describe("frame rate limit", () => {
  it("keeps the average at the limit on any screen", () => {
    for (const hz of [60, 75, 120, 144, 165, 240]) for (const limit of [30, 60, 120]) {
      const want = Math.min(hz, limit);
      expect(Math.abs(drawn(hz, limit) - want), `${limit} on ${hz} Hz`).toBeLessThan(want * 0.06);
    }
  });

  it("a 60 limit never drops frames on a screen of 60, even one a little off", () => {
    for (const hz of [59.94, 60, 60.3]) expect(drawn(hz, 60)).toBeGreaterThan(59.5);
  });

  it("0 draws every refresh", () => expect(drawn(144, 0)).toBe(144));

  it("eases as far in a second at 30 as at 144", () => {
    const left = (fps: number) => (1 - ease(0.12, 1 / fps)) ** fps;
    expect(left(30)).toBeCloseTo(left(144), 8);
    expect(ease(0.12, 1 / 60)).toBeCloseTo(0.12, 8);
  });
});

describe("map tiles", () => {
  it("keep every triangle", () => {
    const geo = new THREE.BufferGeometry();
    const pos = Array.from({ length: 9 * 200 }, (_, i) => ((i * 7919) % 800) / 10 - 40);
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    const parts = splitTiles(geo, 16);
    const triangles = (g: THREE.BufferGeometry) => {
      const a = Array.from(g.getAttribute("position").array);
      return Array.from({ length: a.length / 9 }, (_, i) => a.slice(i * 9, i * 9 + 9).join());
    };
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.flatMap(triangles).sort()).toEqual(triangles(geo).sort());
  });

  it("only the instances in use are uploaded", () => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 1000);
    uploadInstances(m, 5);
    uploadInstances(m, 7);
    expect(m.count).toBe(7);
    expect(m.instanceMatrix.updateRanges).toEqual([{ start: 0, count: 7 * 16 }]);
  });
});

describe("graphics card check", () => {
  it("knows drawing by processor from a real card", () => {
    expect(gpuFrom("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)")).toBe("processor");
    expect(gpuFrom("ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)")).toBe("processor");
    expect(gpuFrom("ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)")).toBe("card");
    expect(gpuFrom("ANGLE Metal Renderer: Apple M2")).toBe("card");
    expect(gpuFrom("")).toBe("card");
    expect(gpuFrom(null)).toBe("none");
  });
});
