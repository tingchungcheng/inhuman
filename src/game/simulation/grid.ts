/** Uniform spatial hash for enemy queries. Rebuilt every tick. */
export class SpatialGrid {
  private cells = new Map<number, number[]>();
  constructor(private readonly cellSize: number) {}

  private key(cx: number, cz: number): number {
    return (cx + 512) * 1024 + (cz + 512);
  }

  clear(): void {
    this.cells.clear();
  }

  insert(index: number, x: number, z: number): void {
    const k = this.key(Math.floor(x / this.cellSize), Math.floor(z / this.cellSize));
    let cell = this.cells.get(k);
    if (!cell) {
      cell = [];
      this.cells.set(k, cell);
    }
    cell.push(index);
  }

  /** Calls `fn` with indices of items in cells overlapping the circle. */
  query(x: number, z: number, radius: number, fn: (index: number) => void): void {
    const s = this.cellSize;
    const x0 = Math.floor((x - radius) / s);
    const x1 = Math.floor((x + radius) / s);
    const z0 = Math.floor((z - radius) / s);
    const z1 = Math.floor((z + radius) / s);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const cell = this.cells.get(this.key(cx, cz));
        if (cell) for (const i of cell) fn(i);
      }
    }
  }
}
