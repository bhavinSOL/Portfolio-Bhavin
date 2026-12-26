import type { createScenery } from './Scenery';
import * as T from 'three';
import { random, pathDistance, riverX, riverWidth, sites } from '../config/expedition';

export const species = [
  'kapok',
  'strangler fig',
  'rain tree',
  'ironwood',
  'feather palm',
  'tree fern',
  'bamboo',
  'wild banana',
] as const;
type Put = (
  kind: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
  ry?: number,
  rz?: number,
  rx?: number,
) => void;
type Collider = { x: number; y: number; z: number; r: number; h: number };
type Place = { x: number; y: number; z: number };

// Rooted geometry is tapered, fluted and slightly asymmetric along its length.
export function boleGeometry() {
  const g = new T.CylinderGeometry(0.66, 1, 1, 12, 6);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5,
      a = Math.atan2(p.getZ(i), p.getX(i));
    const flute = 1 + 0.065 * Math.sin(5 * a + t * 1.4) + 0.035 * Math.cos(3 * a - t);
    p.setXYZ(i, p.getX(i) * flute, p.getY(i), p.getZ(i) * flute);
  }
  g.computeVertexNormals();
  return g;
}

// The blade follows the central stem out from its attachment point. Folding the
// strip along the midrib gives each frond a silhouette from below and from above.
export function frondGeometry(tile: number) {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const left = (tile % 2) * 0.5,
    bottom = tile < 2 ? 0.5 : 0;
  const rows = tile === 3 ? 3 : tile === 1 ? 5 : 8;
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    for (let side = -1; side <= 1; side++) {
      positions.push(
        side * 0.32,
        Math.sin(t * Math.PI) * 0.29 - t * t * 0.18 - Math.abs(side) * 0.09,
        t,
      );
      uv.push(left + 0.006 + (side + 1) * 0.244, bottom + 0.006 + t * 0.488);
    }
    if (row < rows) {
      const n = row * 3;
      indices.push(n, n + 3, n + 1, n + 1, n + 3, n + 4, n + 1, n + 4, n + 2, n + 2, n + 4, n + 5);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function plantForest(
  put: Put,
  ground: (x: number, z: number) => number,
  colliders: Collider[],
  scenery: ReturnType<typeof createScenery>,
) {
  const rand = random(9152),
    canopies: { x: number; z: number; radius: number }[] = [];
  const green = ['#a5c68f', '#93ab76', '#acc696', '#879e73'];
  function branch(start: Place, end: Place, r: number, kind = 'trunk', shade = '#928976') {
    const dx = end.x - start.x,
      dy = end.y - start.y,
      dz = end.z - start.z;
    const length = Math.hypot(dx, dy, dz);
    put(
      kind,
      (start.x + end.x) / 2,
      (start.y + end.y) / 2,
      (start.z + end.z) / 2,
      r,
      length,
      r,
      shade,
      Math.atan2(dx, dz),
      0,
      Math.atan2(Math.hypot(dx, dz), dy),
    );
  }
  function rosette(p: Place, kind: string, size: number, count: number) {
    const turn = rand() * Math.PI * 2;
    for (let j = 0; j < count; j++) {
      const a = turn + j * 2.39996,
        l = size * (0.7 + rand() * 0.55);
      put(
        kind,
        p.x,
        p.y,
        p.z,
        l * (kind === 'banana' ? 0.83 : 1),
        l,
        l,
        green[j % 4],
        a,
        (rand() - 0.5) * 0.3,
        -0.15 - rand() * 0.68,
      );
    }
  }
  function plant(x: number, z: number, s: number, height?: number) {
    const y = ground(x, z),
      h =
        height ??
        (s < 4
          ? 11 + rand() * 11
          : s === 5
            ? 2.4 + rand() * 3
            : s === 7
              ? 2.5 + rand() * 2.5
              : 6 + rand() * 6);
    const r =
      (s < 4 ? h * 0.043 : s === 6 ? 0.09 : s === 7 ? 0.19 : h * 0.025) * (0.79 + rand() * 0.38);
    const angle = rand() * Math.PI * 2,
      lean = h * (s === 4 ? 0.14 : 0.055);
    if (s < 4 && (height !== undefined || s === 2 || rand() < 0.33)) {
      const scale = h * 0.77;
      scenery.canopy(x, z, scale, angle);
      colliders.push({ x, y: y + scale * 0.31, z, h: scale * 0.7, r: scale * 0.04 });
      canopies.push({ x, z, radius: scale * 0.37 });
      return;
    }
    const root = { x, y: y - Math.max(0.38, r * 0.85), z };
    const bend = {
      x: x + Math.sin(angle) * lean * 0.35,
      y: y + h * 0.57,
      z: z + Math.cos(angle) * lean * 0.35,
    };
    const tip = {
      x: x + Math.sin(angle + 0.55) * lean,
      y: y + h,
      z: z + Math.cos(angle + 0.55) * lean,
    };
    const shade = s === 6 ? '#7a8755' : s === 0 ? '#b7ae98' : '#8b816d';
    if (s === 6) {
      for (let j = 0; j < 8; j++) {
        const a = j * 2.4,
          dist = rand() * 0.79,
          sx = x + Math.cos(a) * dist,
          sz = z + Math.sin(a) * dist;
        const base = { x: sx, y: ground(sx, sz) - 0.32, z: sz },
          end = {
            x: sx + Math.cos(a) * 1.25,
            y: y + h * (0.65 + rand() * 0.5),
            z: sz + Math.sin(a) * 1.25,
          };
        branch(base, end, r, 'culm', shade);
        for (let k = 1; k < 4; k++) {
          const t = 0.36 + k * 0.15;
          rosette(
            { x: sx + (end.x - sx) * t, y: base.y + (end.y - base.y) * t, z: sz + (end.z - sz) * t },
            'sprig',
            1.48,
            3,
          );
        }
      }
    } else {
      branch(root, bend, r, 'trunk', shade);
      branch(bend, tip, r * 0.72, 'trunk', shade);
      if (s < 4) {
        // Intersect each buttress with the local hillside at its own root tip.
        const roots = s < 2 ? 7 : 4;
        for (let j = 0; j < roots; j++) {
          const a = angle + (j * 6.283) / roots + rand() * 0.28,
            spread = r * (1.8 + rand() * 1.8);
          const tx = x + Math.sin(a) * spread,
            tz = z + Math.cos(a) * spread;
          branch(
            { x: tx, y: ground(tx, tz) - r * 0.4, z: tz },
            { x: x + 0.18 * Math.sin(a), y: y + r * (1.5 + rand() * 2.1), z: z + 0.18 * Math.cos(a) },
            r * 0.52,
          );
        }
        const limbs = s === 2 ? 7 : s === 3 ? 4 : 6;
        for (let j = 0; j < limbs; j++) {
          const a = angle + j * 2.39996,
            span = h * (s === 2 ? 0.34 : s === 3 ? 0.13 : 0.23) * (0.75 + rand() * 0.6);
          const along = rand() * 0.57;
          const fork = {
            x: bend.x + (tip.x - bend.x) * along,
            y: bend.y + (tip.y - bend.y) * along,
            z: bend.z + (tip.z - bend.z) * along,
          };
          const elbow = {
            x: fork.x + Math.sin(a) * span * 0.53,
            y: fork.y + h * 0.135,
            z: fork.z + Math.cos(a) * span * 0.53,
          };
          const end = {
            x: tip.x + Math.sin(a) * span,
            y: y + h * (0.84 + rand() * 0.19),
            z: tip.z + Math.cos(a) * span,
          };
          branch(fork, elbow, r * 0.57);
          branch(elbow, end, r * 0.39);
          put(
            'crown',
            end.x,
            end.y,
            end.z,
            span * 0.96,
            h * (s === 2 ? 0.085 : 0.13),
            span * 0.87,
            '#91a875',
            a,
          );
          if (s === 1 && j % 2 === 0) {
            const gy = ground(end.x, end.z);
            branch({ x: end.x + 0.15, y: gy - 0.34, z: end.z }, end, 0.075, 'vine', '#69634b');
          }
        }
        put('crown', tip.x, tip.y, tip.z, h * 0.17, h * 0.14, h * 0.17, '#b1c092', angle);
      } else
        rosette(
          tip,
          s === 4 ? 'palm' : s === 5 ? 'fern' : 'banana',
          s === 4 ? h * 0.38 : s === 5 ? h * 0.56 : h * 0.7,
          s === 7 ? 9 : 13,
        );
    }
    colliders.push({ x, y: y + h * 0.34, z, r: s === 6 ? 0.48 : r * 0.84, h: h * 0.74 });
    canopies.push({ x, z, radius: s < 4 ? h * 0.24 : h * 0.28 });
  }
  // Hand-placed silhouettes frame the first sightline; the forest beyond uses
  // moisture and seeded variation to form spatially distinct groves.
  plant(-6.2, 8, 1, 15);
  plant(7.3, 8.5, 4, 9);
  plant(5.8, 11.4, 2, 13);
  plant(-4.9, 14.8, 0, 18);
  plant(1.9, -12, 2, 15);
  plant(-7.9, -12, 0, 21);
  for (const [x, z, h] of [
    [-3.9, 6.3, 3.7],
    [4.5, 6.9, 3.9],
    [-5.3, 10.8, 4.2],
    [3.5, 12.4, 2.6],
    [-4.6, -3, 5.1],
    [4.6, -4, 5.7],
  ])
    scenery.sapling(x, z, h);
  plant(-7.9, 4.4, 5, 3.8);
  plant(6.7, -3, 0, 19);
  plant(-8, 12.3, 7, 4.1);
  plant(7.9, 1.2, 6, 7.2);
  plant(-12, -6, 2, 16);
  plant(-11, 17, 3, 17);
  for (let i = 0; i < 1180; i++) {
    const x = rand() * 254 - 127,
      z = rand() * 254 - 127;
    if (
      pathDistance(x, z) < 5.5 ||
      Math.abs(x - riverX(z)) < 5.6 ||
      sites.some((v) => Math.hypot(x - v.x, z - v.z) < 8)
    )
      continue;
    const nearWater = Math.abs(x - riverX(z)) < 13;
    const variety = nearWater
      ? [4, 5, 6, 7]
      : z > 52
        ? [1, 4, 5, 7]
        : x > 45
          ? [0, 2, 3, 5, 6]
          : z < -40
            ? [0, 1, 2, 3, 5]
            : [0, 1, 2, 3, 4, 5, 6, 7];
    plant(x, z, variety[Math.floor(rand() * variety.length)]);
  }
  for (let i = 0; i < 3150; i++) {
    const x = rand() * 242 - 121,
      z = rand() * 242 - 121,
      dist = pathDistance(x, z);
    if (dist < 1.95 || Math.abs(x - riverX(z)) < riverWidth(z) + 0.65) continue;
    if (i % 6 === 0) {
      scenery.sapling(x, z, 1.6 + rand() * 3.4);
      continue;
    }
    if (i % 3 === 0) {
      scenery.fern(x, z, 0.35 + rand() * 0.65);
      continue;
    }
    const y = ground(x, z) - 0.1,
      kind = i % 5 === 0 ? 'banana' : i % 3 === 0 ? 'sprig' : 'fern';
    rosette({ x, y, z }, 'ground-' + kind, 0.55 + rand() * 1.45, 4 + Math.floor(rand() * 4));
  }
  return canopies;
}
