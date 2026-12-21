import * as THREE from "three";

/**
 * Accumulates many coloured boxes into one geometry (one draw call), which is
 * how the static city, trees and props are drawn.
 */
export class VoxelBuilder {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private c = new THREE.Color();

  constructor(private readonly jitter: () => number = Math.random) {}

  /** Axis-aligned box from its bottom-centre, optionally rotated around Y. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string | THREE.Color, rotY = 0, vary = 0.06): void {
    this.c.set(color);
    if (vary > 0) {
      const k = 1 + (this.jitter() - 0.5) * 2 * vary;
      this.c.multiplyScalar(k);
    }
    const r = this.c.r;
    const g = this.c.g;
    const b = this.c.b;
    const hw = w / 2;
    const hd = d / 2;
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const P = (px: number, py: number, pz: number): [number, number, number] => [
      x + px * cos + pz * sin,
      y + py,
      z - px * sin + pz * cos,
    ];
    const N = (nx: number, nz: number): [number, number, number] => [nx * cos + nz * sin, 0, -nx * sin + nz * cos];
    const faces: { v: [number, number, number][]; n: [number, number, number]; shade: number }[] = [
      { v: [P(-hw, h, -hd), P(-hw, h, hd), P(hw, h, hd), P(hw, h, -hd)], n: [0, 1, 0], shade: 1 },
      { v: [P(-hw, 0, hd), P(hw, 0, hd), P(hw, h, hd), P(-hw, h, hd)], n: N(0, 1), shade: 0.86 },
      { v: [P(hw, 0, -hd), P(-hw, 0, -hd), P(-hw, h, -hd), P(hw, h, -hd)], n: N(0, -1), shade: 0.8 },
      { v: [P(hw, 0, hd), P(hw, 0, -hd), P(hw, h, -hd), P(hw, h, hd)], n: N(1, 0), shade: 0.9 },
      { v: [P(-hw, 0, -hd), P(-hw, 0, hd), P(-hw, h, hd), P(-hw, h, -hd)], n: N(-1, 0), shade: 0.76 },
    ];
    for (const f of faces) {
      const [a, b2, c2, d2] = f.v as [[number, number, number], [number, number, number], [number, number, number], [number, number, number]];
      for (const v of [a, b2, c2, a, c2, d2]) {
        this.pos.push(v[0], v[1], v[2]);
        this.nor.push(f.n[0], f.n[1], f.n[2]);
        this.col.push(r * f.shade, g * f.shade, b * f.shade);
      }
    }
  }

  /** A single upward-facing quad (used for terrain tops). */
  quad(x0: number, z0: number, x1: number, z1: number, y: number, color: THREE.Color): void {
    const v: [number, number, number][] = [
      [x0, y, z0],
      [x0, y, z1],
      [x1, y, z1],
      [x0, y, z0],
      [x1, y, z1],
      [x1, y, z0],
    ];
    for (const p of v) {
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(0, 1, 0);
      this.col.push(color.r, color.g, color.b);
    }
  }

  /** Vertical wall quad facing (nx,nz) between heights y0..y1. */
  wall(ax: number, az: number, bx: number, bz: number, y0: number, y1: number, nx: number, nz: number, color: THREE.Color): void {
    const v: [number, number, number][] = [
      [ax, y0, az],
      [bx, y0, bz],
      [bx, y1, bz],
      [ax, y0, az],
      [bx, y1, bz],
      [ax, y1, az],
    ];
    // Wind the triangles so the face points along (nx,nz).
    const ex = bx - ax;
    const ez = bz - az;
    const cross = ez * nx - ex * nz; // sign of (edge × up) · n
    const order = cross < 0 ? [0, 1, 2, 3, 4, 5] : [0, 2, 1, 3, 5, 4];
    for (const i of order) {
      const p = v[i] as [number, number, number];
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(nx, 0, nz);
      this.col.push(color.r, color.g, color.b);
    }
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}
