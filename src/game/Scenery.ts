import { groveViews } from './groveViews';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as T from 'three';
import { extent, segments, groundAt, random } from '../config/expedition';
import type { Quality } from '../store';

type Species = 'canopy' | 'sapling' | 'fern' | 'rock';
type Template = {
  kind: Species;
  shapes: T.Mesh[][];
  bounds: T.Box3;
  batches: T.InstancedMesh[][];
  capacity: number;
};
type Placement = {
  template: Template;
  matrix: T.Matrix4;
  bounds: T.Sphere;
  tint: T.Color;
  near: boolean;
};
type Chunk = { x: number; z: number; items: Placement[] };
const settings = { Low: [10, 52, 23], Medium: [14, 63, 30], High: [19, 74, 39], Ultra: [25, 80, 48] };
const cellSize = 16;
export function createScenery(source: T.Group, terrain: T.PlaneGeometry, atlas: T.Texture) {
  const group = new T.Group();
  group.name = 'Rainforest chunks';
  const models = new Map<string, Template>(),
    chunks = new Map<string, Chunk>(),
    rand = random(27314);
  const templates = new Map<string, T.Mesh>();
  source.traverse((o) => {
    if (o instanceof T.Mesh) templates.set(o.name, o);
  });
  // At distance, use pre-rendered orthographic views of the same mesh.
  // Both planes retain the source model's origin and vertical extent.
  const leaves = new T.MeshLambertMaterial({ map: atlas, side: T.DoubleSide, alphaTest: 0.22 });
  function distant(id: keyof typeof groveViews) {
    const { r, h, base, slot, views } = groveViews[id];
    const planes = [0, 1].map((side) => {
      const index = slot + (side % views);
      const plane = new T.PlaneGeometry(r * 2, h - base);
      const uv = plane.attributes.uv;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(
          i,
          ((index % 4) + 0.004 + uv.getX(i) * 0.992) / 4,
          (3 - Math.floor(index / 4) + 0.004 + uv.getY(i) * 0.992) / 4,
        );
      plane.translate(0, (h + base) * 0.5, 0);
      plane.rotateY((side * Math.PI) / 2);
      return plane;
    });
    const geometry = mergeGeometries(planes);
    planes.forEach((g) => g.dispose());
    return new T.Mesh(geometry, leaves);
  }
  function type(id: string, kind: Species, partNames: string[]) {
    const bounds = new T.Box3();
    const shapes = [0, 1].map((level) =>
      partNames.map((name) => {
        const mesh = templates.get(name + '_' + level);
        if (!mesh) throw Error('Missing mesh ' + name);
        mesh.geometry.computeBoundingBox();
        bounds.union(mesh.geometry.boundingBox!);
        return mesh;
      }),
    );
    if (kind !== 'rock') shapes.push([distant(id as keyof typeof groveViews)]);
    models.set(id, { kind, bounds, shapes, batches: [], capacity: 0 });
  }
  for (const i of [1, 2])
    type(
      'island' + i,
      'canopy',
      [0, 1, 2].map((j) => 'island_tree_0' + i + '_0_' + j),
    );
  for (let i = 0; i < 4; i++) {
    type(
      'pachira' + i,
      'sapling',
      [i, i + 4].map((j) => 'pachira_aquatica_01_' + j + '_0'),
    );
    type('fern' + i, 'fern', ['fern_02_' + i + '_0']);
  }
  for (let i = 0; i < 13; i++)
    type('rock' + i, 'rock', ['rock_moss_set_0' + (i < 6 ? 1 : 2) + '_' + (i < 6 ? i : i - 6) + '_0']);
  function place(
    id: string,
    x: number,
    y: number,
    z: number,
    height: number,
    rotation: number,
    width?: number,
    depth?: number,
  ) {
    const template = models.get(id)!,
      box = template.bounds,
      size = box.getSize(new T.Vector3());
    const sy = height / size.y,
      sx = width ? width / size.x : sy,
      sz = depth ? depth / size.z : sy;
    const matrix = new T.Matrix4().makeRotationY(rotation).scale(new T.Vector3(sx, sy, sz));
    const center = box.getCenter(new T.Vector3());
    const base =
      template.kind === 'rock' ? new T.Vector3(center.x, box.min.y, center.z) : new T.Vector3(0, 0, 0);
    base.applyMatrix4(matrix);
    matrix.setPosition(x - base.x, y - base.y, z - base.z);
    const bounds = box.getBoundingSphere(new T.Sphere()).applyMatrix4(matrix);
    const cx = Math.floor(x / cellSize),
      cz = Math.floor(z / cellSize),
      key = cx + ',' + cz;
    if (!chunks.has(key))
      chunks.set(key, { x: (cx + 0.5) * cellSize, z: (cz + 0.5) * cellSize, items: [] });
    const tint = new T.Color(1, 0.96 + rand() * 0.13, 0.82 + rand() * 0.2).multiplyScalar(
      0.79 + rand() * 0.38,
    );
    chunks.get(key)!.items.push({ template, matrix, bounds, tint, near: false });
    template.capacity++;
  }
  function canopy(x: number, z: number, h: number, angle: number) {
    const variant = rand() < 0.52 ? 1 : 2;
    place('island' + variant, x, groundAt(x, z) - h * 0.04, z, h, angle);
  }
  function sapling(x: number, z: number, h: number) {
    place(
      'pachira' + Math.floor(rand() * 4),
      x,
      groundAt(x, z) - h * 0.048,
      z,
      h,
      rand() * Math.PI * 2,
    );
  }
  function fern(x: number, z: number, h: number) {
    place('fern' + Math.floor(rand() * 4), x, groundAt(x, z) - 0.045, z, h, rand() * Math.PI * 2);
  }
  function rock(x: number, y: number, z: number, w: number, h: number, d: number) {
    place(
      'rock' + Math.floor(rand() * 13),
      x,
      y - h * 0.86,
      z,
      h * 1.91,
      rand() * Math.PI * 2,
      w * 2,
      d * 2,
    );
  }
  const batches: T.InstancedMesh[] = [];
  function build() {
    for (const [name, type] of models) {
      type.batches = type.shapes.map((shapes, level) =>
        shapes.map((mesh) => {
          const source = mesh.material as T.MeshStandardMaterial;
          const material = level
            ? new T.MeshLambertMaterial({
                map: source.map,
                color: source.color,
                side: source.side,
                alphaTest: source.alphaTest,
              })
            : source.clone();
          if (material instanceof T.MeshStandardMaterial) material.roughness = 0.94;
          if (material.alphaTest) material.alphaTest = level ? 0.24 : 0.37;
          if (material.map) material.map.anisotropy = 4;
          const m = new T.InstancedMesh(mesh.geometry, material, type.capacity);
          m.name = name + (level === 2 ? ' distant canopy' : level ? ' distant' : ' close');
          m.count = 0;
          m.frustumCulled = false;
          m.receiveShadow = true;
          m.castShadow = !level && type.kind !== 'fern';
          m.instanceMatrix.setUsage(T.DynamicDrawUsage);
          m.instanceColor = new T.InstancedBufferAttribute(
            new Float32Array(type.capacity * 3),
            3,
          ).setUsage(T.DynamicDrawUsage);
          group.add(m);
          batches.push(m);
          return m;
        }),
      );
    }
  }
  // A conservative terrain test. Only hide an entire bounding sphere when
  // every vertex surrounding its projected footprint lies above the sightline.
  const heights = terrain.attributes.position,
    step = (2 * extent) / segments;
  function hidden(eye: T.Vector3, b: T.Sphere) {
    if (b.radius > 3) return false;
    const r = b.radius * 0.55;
    const x = eye.x * 0.45 + b.center.x * 0.55,
      z = eye.z * 0.45 + b.center.z * 0.55;
    const top = eye.y * 0.45 + b.center.y * 0.55 + r + 0.15;
    const x0 = Math.floor((x - r + extent) / step),
      x1 = Math.ceil((x + r + extent) / step);
    const z0 = Math.floor((z - r + extent) / step),
      z1 = Math.ceil((z + r + extent) / step);
    for (let j = z0; j <= z1; j++)
      for (let i = x0; i <= x1; i++) if (heights.getY(j * (segments + 1) + i) <= top) return false;
    return true;
  }
  const last = new T.Vector3(Infinity, 0, 0),
    orientation = new T.Quaternion(),
    view = new T.Frustum(),
    vp = new T.Matrix4();
  let previous = '',
    lastZoom = 0;
  function update(camera: T.Camera, quality: Quality, force = false) {
    const eye = camera.position,
      zoom = camera.projectionMatrix.elements[0];
    if (
      !force &&
      previous === quality &&
      lastZoom === zoom &&
      last.distanceToSquared(eye) < 0.32 &&
      orientation.angleTo(camera.quaternion) < 0.065
    )
      return;
    previous = quality;
    lastZoom = zoom;
    last.copy(eye);
    orientation.copy(camera.quaternion);
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    const [detail, far, small] = settings[quality];
    for (const batch of batches) batch.count = 0;
    for (const chunk of chunks.values()) {
      if ((chunk.x - eye.x) ** 2 + (chunk.z - eye.z) ** 2 > (far + 34) ** 2) continue;
      for (const item of chunk.items) {
        const { template, bounds, matrix, tint } = item;
        const distance = bounds.center.distanceTo(eye) - bounds.radius;
        const range = template.kind === 'fern' ? small : template.kind === 'sapling' ? small + 15 : far;
        if (distance > range) continue;
        if (
          distance > 3 &&
          view.planes.some((p) => p.distanceToPoint(bounds.center) < -bounds.radius - 2.6)
        )
          continue;
        if (distance > 14 && hidden(eye, bounds)) continue;
        // A broad canopy can enclose the camera while the trunk is far away.
        // Use the root for detail selection and the sphere for visibility.
        // Use projected coverage, not just the distance to a large bounding sphere.
        const scale =
          template.kind === 'canopy'
            ? 0.68
            : template.kind === 'rock'
              ? 0.76
              : template.kind === 'fern'
                ? 0.43
                : 0.52;
        const threshold = detail * scale;
        const rangeToRoot =
          template.kind === 'canopy'
            ? Math.hypot(eye.x - matrix.elements[12], eye.z - matrix.elements[14])
            : distance + bounds.radius * 0.65;
        item.near = rangeToRoot < threshold + (item.near ? 0.85 : 0);
        const beyond =
          template.kind === 'canopy'
            ? detail * 1.4
            : template.kind === 'sapling'
              ? detail * 1.07
              : detail * 0.9;
        const level = template.batches.length === 3 && rangeToRoot > beyond + 1 ? 2 : item.near ? 0 : 1;
        for (const batch of template.batches[level]) {
          const cache = batch.userData.visibleItems ?? (batch.userData.visibleItems = []);
          if (cache[batch.count] !== item) {
            batch.userData.dirty = true;
            cache[batch.count] = item;
            batch.setMatrixAt(batch.count, matrix);
            batch.setColorAt(batch.count, tint);
          }
          batch.count++;
        }
      }
    }
    for (const batch of batches) {
      batch.visible = batch.count > 0;
      if (batch.visible && batch.userData.dirty) {
        batch.userData.dirty = false;
        batch.instanceMatrix.clearUpdateRanges();
        batch.instanceColor!.clearUpdateRanges();
        batch.instanceMatrix.addUpdateRange(0, batch.count * 16);
        batch.instanceColor!.addUpdateRange(0, batch.count * 3);
        batch.instanceMatrix.needsUpdate = true;
        batch.instanceColor!.needsUpdate = true;
      }
    }
  }
  return { group, canopy, fern, sapling, rock, update, build };
}
