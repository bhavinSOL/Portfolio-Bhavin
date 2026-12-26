import { riverLevel, riverWidth, riverX } from '../config/expedition';

// Damped shallow-water height waves on a curvilinear channel. The render mesh,
// character and floating bodies all sample the same evolving surface.
export class RiverSimulation {
  readonly columns = 31;
  readonly rows = 577;
  readonly length = 288;
  readonly dz = this.length / (this.rows - 1);
  readonly height = new Float32Array(this.columns * this.rows);
  private readonly velocity = new Float32Array(this.height.length);
  private readonly dx = new Float32Array(this.rows);
  private readonly speedSquared = new Float32Array(this.height.length);
  private elapsed = 0;
  private accumulator = 0;
  revision = 0;
  constructor() {
    for (let j = 0; j < this.rows; j++) {
      const z = this.z(j);
      this.dx[j] = (2 * riverWidth(z)) / (this.columns - 1);
      for (let i = 0; i < this.columns; i++) {
        const u = (i * 2) / (this.columns - 1) - 1;
        this.speedSquared[j * this.columns + i] = 9.81 * (0.08 + 0.85 * (1 - u * u));
      }
    }
  }
  z(row: number) {
    return this.dz * row - this.length / 2;
  }
  x(col: number, row: number) {
    return riverX(this.z(row)) + ((2 * col) / (this.columns - 1) - 1) * riverWidth(this.z(row));
  }
  private column(x: number, z: number) {
    return (((x - riverX(z)) / riverWidth(z) + 1) * (this.columns - 1)) / 2;
  }
  contains(x: number, z: number) {
    return Math.abs(z) < this.length / 2 && Math.abs(x - riverX(z)) < riverWidth(z);
  }
  surface(x: number, z: number) {
    if (!this.contains(x, z)) return -Infinity;
    const col = this.column(x, z),
      row = (z + this.length / 2) / this.dz,
      i = Math.floor(col),
      j = Math.floor(row);
    const p = i + j * this.columns,
      u = col - i,
      v = row - j,
      h = this.height;
    return (
      riverLevel +
      (h[p] * (1 - u) + h[p + 1] * u) * (1 - v) +
      (h[p + this.columns] * (1 - u) + h[p + this.columns + 1] * u) * v
    );
  }
  disturb(x: number, z: number, strength: number) {
    if (!this.contains(x, z)) return;
    const i = Math.round(this.column(x, z)),
      j = Math.round((z + this.length / 2) / this.dz);
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const a = i + dx,
          b = j + dy;
        if (a <= 0 || b <= 0 || a >= this.columns - 1 || b >= this.rows - 1) continue;
        this.velocity[b * this.columns + a] += strength * Math.exp(-0.74 * (dx * dx + dy * dy));
      }
  }
  advance(dt: number) {
    this.accumulator += Math.min(dt, 0.1);
    const interval = 1 / 30;
    while (this.accumulator >= interval) {
      this.accumulator -= interval;
      this.elapsed += interval;
      this.disturb(
        riverX(42) + Math.sin(this.elapsed * 8) * 1.05,
        42,
        0.15 * Math.sin(this.elapsed * 17),
      );
      const h = this.height,
        vel = this.velocity,
        w = this.columns;
      for (let j = 1; j < this.rows - 1; j++) {
        const invX = 1 / (this.dx[j] * this.dx[j]);
        for (let i = 1; i < w - 1; i++) {
          const p = j * w + i;
          const lap =
            (h[p - 1] + h[p + 1] - 2 * h[p]) * invX +
            (h[p - w] + h[p + w] - 2 * h[p]) / (this.dz * this.dz);
          vel[p] = (vel[p] + this.speedSquared[p] * lap * interval) * 0.975;
        }
      }
      for (let p = w; p < h.length - w; p++) h[p] += vel[p] * interval;
      this.revision++;
    }
  }
}
