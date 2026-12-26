import { createScenery } from './Scenery';
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { boleGeometry, frondGeometry, plantForest } from './forest';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  pathDistance,
  random,
  zones,
  riverX,
  riverWidth,
  extent,
  segments,
  groundAt,
  sites,
  chest,
  treasure,
  paths,
} from '../config/expedition';

type Batch = {
  geo: T.BufferGeometry;
  mat: T.Material;
  items: { matrix: T.Matrix4; color: T.Color }[];
  detail: boolean;
};
export function createEnvironment(images: Record<string, T.Texture>, source: T.Group) {
  const rng = random(8021),
    group = new T.Group(),
    batches = new Map<string, Batch>();
  const boxes: { x: number; y: number; z: number; w: number; h: number; d: number; rot: number }[] = [];
  const trunks: { x: number; y: number; z: number; r: number; h: number }[] = [];
  const door = new T.Group(),
    dummy = new T.Object3D();
  const painted = (opts: T.MeshStandardMaterialParameters = {}) =>
    new T.MeshStandardMaterial({ roughness: 0.94, ...opts });
  function texture(name: string, repeatX = 1, repeatY = 1) {
    const tex = images[name].clone();
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.colorSpace = T.SRGBColorSpace;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    return tex;
  }
  const bark = texture('bark', 2, 4),
    stone = texture('sandstone');
  function surface(map: T.Texture, amount: number) {
    // Derive reusable linear surface data from each local material's luminance.
    const size = 256,
      canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(map.image, 0, 0, size, size);
    const pixels = ctx.getImageData(0, 0, size, size).data;
    const luma = new Float32Array(size * size),
      normals = new Uint8Array(size * size * 4),
      rough = new Uint8Array(size * size * 4);
    for (let i = 0; i < luma.length; i++)
      luma[i] = (pixels[i * 4] + 2 * pixels[i * 4 + 1] + pixels[i * 4 + 2]) / 1020;
    for (let i = 0; i < luma.length; i++) {
      const x = i % size,
        y = Math.floor(i / size);
      const dx = (luma[y * size + ((x + size - 1) % size)] - luma[y * size + ((x + 1) % size)]) * 2;
      const dy = (luma[((y + 1) % size) * size + x] - luma[((y + size - 1) % size) * size + x]) * 2;
      const scale = 127 / Math.hypot(dx, dy, 1),
        r = 145 + 102 * luma[i];
      normals.set([128 + dx * scale, 128 + dy * scale, 128 + scale, 255], i * 4);
      rough.set([r, r, r, 255], i * 4);
    }
    function detail(values: Uint8Array) {
      const tex = new T.DataTexture(values, size, size);
      tex.flipY = true;
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.repeat.copy(map.repeat);
      tex.generateMipmaps = true;
      tex.minFilter = T.LinearMipmapLinearFilter;
      tex.magFilter = T.LinearFilter;
      tex.needsUpdate = true;
      return tex;
    }
    return painted({
      map,
      normalMap: detail(normals),
      normalScale: new T.Vector2(amount, amount),
      roughnessMap: detail(rough),
    });
  }
  const rockMat = surface(stone, 0.65);
  const woodMat = surface(bark, 0.75);
  function batch(key: string, geo: T.BufferGeometry, mat: T.Material, detail = false) {
    batches.set(key, { geo, mat, items: [], detail });
  }
  batch('stone', new RoundedBoxGeometry(1, 1, 1, 2, 0.075), rockMat);
  batch('wood', new T.BoxGeometry(), woodMat);
  batch('trunk', boleGeometry(), woodMat);
  batch('culm', new T.CylinderGeometry(0.81, 1, 1, 7, 1), painted({ map: bark, roughness: 0.54 }));
  const botany = new T.MeshLambertMaterial({
    map: texture('botanical'),
    alphaTest: 0.27,
    side: T.DoubleSide,
  });
  for (const [tile, name] of ['palm', 'fern', 'banana', 'sprig'].entries())
    batch(name, frondGeometry(tile), botany, name === 'sprig' || name === 'fern');
  for (const name of ['fern', 'banana', 'sprig'])
    batch('ground-' + name, batches.get(name)!.geo, botany, true);
  const understory = new T.MeshLambertMaterial({
    map: texture('understory'),
    alphaTest: 0.42,
    side: T.DoubleSide,
  });
  for (const [tile, name] of ['bracken', 'grass', 'ginger', 'ivy'].entries()) {
    const plane = new T.PlaneGeometry(1, 1),
      uv = plane.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        0.012 + (tile % 2) * 0.5 + uv.getX(i) * 0.476,
        (tile < 2 ? 0.52 : 0.012) + uv.getY(i) * 0.473,
      );
    plane.translate(0, name === 'ivy' ? -0.43 : 0.29, 0);
    const cross = plane.clone().rotateY(Math.PI / 2);
    const geo = name === 'ivy' ? plane : mergeGeometries([plane, cross]);
    if (geo !== plane) plane.dispose();
    cross.dispose();
    batch(name, geo, understory);
  }
  batch('vine', new T.CylinderGeometry(0.7, 1, 1, 5), painted());

  const sprays = [0, Math.PI / 3, (2 * Math.PI) / 3].map((angle, index) => {
    const plane = new T.PlaneGeometry(2.3, 1.9);
    plane.rotateX(0.43 + index * 0.16);
    plane.rotateY(angle);
    return plane;
  });
  const crown = mergeGeometries(sprays);
  sprays.forEach((plane) => plane.dispose());
  batch(
    'crown',
    crown,
    new T.MeshLambertMaterial({
      map: texture('canopy'),
      alphaTest: 0.43,
      side: T.DoubleSide,
    }),
  );
  batch('cloth', new T.ConeGeometry(1, 1, 4), painted({ side: T.DoubleSide }));
  // Folded broadleaf blades with a raised midrib and a drooping tip.
  const verts: number[] = [],
    inds: number[] = [],
    uv: number[] = [];
  for (let i = 0; i <= 6; i++) {
    const u = i / 6,
      w = Math.pow(Math.sin(Math.PI * u), 0.72) * 0.23 + 0.002,
      h = Math.sin(u * 2.8) * 0.34 - u * u * 0.16;
    verts.push(-w, h - w * 0.28, u, 0, h + 0.018, u, w, h - w * 0.31, u);
    uv.push(0, u, 0.5, u, 1, u);
    if (i < 6) {
      const n = i * 3;
      inds.push(n, n + 3, n + 1, n + 1, n + 3, n + 4, n + 1, n + 4, n + 2, n + 2, n + 4, n + 5);
    }
  }
  const leaf = new T.BufferGeometry();
  leaf.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  leaf.setIndex(inds);
  leaf.computeVertexNormals();
  leaf.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  const leaves = painted({ side: T.DoubleSide, roughness: 0.66, map: texture('leaf') });
  batch('leaf', leaf, leaves, true);
  function put(
    k: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    ry = 0,
    rz = 0,
    rx = 0,
  ) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz, 'YXZ');
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    const tint = new T.Color(color);
    if (k === 'crown') tint.lerp(new T.Color('#e9e7bd'), 0.72);
    if (['trunk', 'wood', 'stone', 'rock', 'leaf'].includes(k))
      tint.lerp(new T.Color('#f2efca'), k === 'leaf' ? 0.65 : 0.5);
    batches.get(k)!.items.push({
      matrix: dummy.matrix.clone(),
      color: tint.multiplyScalar(0.83 + rng() * 0.28),
    });
  }
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    wood = false,
    rot = 0,
    solid = true,
    color = wood ? '#75583c' : '#898473',
  ) {
    put(wood ? 'wood' : 'stone', x, y, z, w, h, d, color, rot);
    if (solid) boxes.push({ x, y, z, w, h, d, rot });
  }
  function boulder(x: number, y: number, z: number, w: number, h: number, d: number, solid = true) {
    scenery.rock(x, y, z, w, h, d);
    if (solid) trunks.push({ x, y: y + h * 0.35, z, r: Math.min(w, d) * 0.78, h: h * 1.35 });
  }
  const terrain = new T.PlaneGeometry(extent * 2, extent * 2, segments, segments);
  terrain.rotateX(-Math.PI / 2);
  const scenery = createScenery(source, terrain, images.groves);
  const pos = terrain.attributes.position,
    colors: number[] = [];
  const soil = new T.Color('#fff3d9'),
    forest = new T.Color('#acc196'),
    bed = new T.Color('#8b998c'),
    col = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      y = groundAt(x, z);
    pos.setY(i, y);
    col.copy(soil).lerp(forest, T.MathUtils.smoothstep(pathDistance(x, z) + rng() * 0.8, 1.2, 4.6));
    if (Math.abs(x - riverX(z)) < riverWidth(z) + 0.5) col.lerp(bed, 0.7);
    col.multiplyScalar(0.86 + rng() * 0.23);
    colors.push(col.r, col.g, col.b);
  }
  terrain.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  terrain.computeVertexNormals();
  function groundTexture(name: string) {
    const t = texture(name, 78, 78);
    if (!name.endsWith('Diffuse')) t.colorSpace = T.NoColorSpace;
    return t;
  }
  const earth = new T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>(
    terrain,
    painted({
      map: groundTexture('forest_ground_04-Diffuse'),
      normalMap: groundTexture('forest_ground_04-nor_gl'),
      normalScale: new T.Vector2(0.76, 0.76),
      roughnessMap: groundTexture('forest_ground_04-Rough'),
      vertexColors: true,
    }),
  );
  earth.material.userData.litter = ['Diffuse', 'nor_gl', 'Rough'].map((channel) =>
    groundTexture('forest_leaves_03-' + channel),
  );
  earth.name = 'Forest floor';
  earth.receiveShadow = true;
  // All heights stay resident. Share the immutable collision attributes but
  // select render triangles with a separate contiguous index buffer.
  earth.frustumCulled = false;
  earth.material.side = T.DoubleSide;
  earth.renderOrder = -3;
  group.add(earth);
  const floor = new T.BufferGeometry();
  for (const [name, attribute] of Object.entries(terrain.attributes))
    floor.setAttribute(name, attribute);
  const original = terrain.index!.array;
  const draw = new T.BufferAttribute(new Uint16Array(original.length), 1).setUsage(T.DynamicDrawUsage);
  floor.setIndex(draw);
  earth.geometry = floor;
  const tileSize = 12,
    tiles: { box: T.Box3; indices: Uint16Array }[] = [];
  const point = new T.Vector3();
  for (let row = 0; row < segments; row += tileSize)
    for (let col = 0; col < segments; col += tileSize) {
      const box = new T.Box3(),
        indices = new Uint16Array(tileSize * tileSize * 6);
      for (let j = 0; j <= tileSize; j++) {
        for (let i = 0; i <= tileSize; i++)
          box.expandByPoint(point.fromBufferAttribute(pos, (row + j) * (segments + 1) + col + i));
        const offset = ((row + j) * segments + col) * 6;
        if (j < tileSize)
          indices.set(original.subarray(offset, offset + 6 * tileSize), j * tileSize * 6);
      }
      tiles.push({ box, indices });
    }
  const terrainEye = new T.Vector3(Infinity, 0, 0),
    terrainAngle = new T.Quaternion();
  const terrainView = new T.Frustum(),
    terrainMatrix = new T.Matrix4();
  let lastWidth = 0,
    lastHorizon = 0;
  function updateTerrain(camera: T.Camera, horizon: number) {
    const eye = camera.position,
      width = camera.projectionMatrix.elements[0];
    if (
      lastWidth === width &&
      lastHorizon === horizon &&
      terrainEye.distanceToSquared(eye) < 1 &&
      terrainAngle.angleTo(camera.quaternion) < 0.07
    )
      return;
    terrainEye.copy(eye);
    terrainAngle.copy(camera.quaternion);
    lastWidth = width;
    lastHorizon = horizon;
    camera.updateMatrixWorld();
    terrainView.setFromProjectionMatrix(
      terrainMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    const padding = 3 + horizon * 0.08;
    for (const plane of terrainView.planes) plane.constant += padding;
    let cursor = 0;
    for (const { box, indices } of tiles) {
      const d = box.distanceToPoint(eye);
      // The footprint around the player, including all neighboring seams,
      // never depends on frustum planes, occlusion or vegetation visibility.
      if (d > 16 && (d > horizon + 4 || !terrainView.intersectsBox(box))) continue;
      draw.array.set(indices, cursor);
      cursor += indices.length;
    }
    floor.setDrawRange(0, cursor);
    draw.clearUpdateRanges();
    draw.addUpdateRange(0, cursor);
    draw.needsUpdate = true;
  }
  const ground = groundAt;
  const groves = plantForest(put, ground, trunks, scenery);
  // Bake broad canopy shade and root contact into the terrain for every tier.
  const surfaceColors = terrain.getAttribute('color');
  for (const tree of groves) {
    const shadeRadius = tree.radius * 1.65;
    const minX = Math.max(0, Math.floor(((tree.x - shadeRadius + extent) * segments) / (extent * 2))),
      maxX = Math.min(segments, Math.ceil(((tree.x + shadeRadius + extent) * segments) / (extent * 2)));
    const minZ = Math.max(0, Math.floor(((tree.z - shadeRadius + extent) * segments) / (extent * 2))),
      maxZ = Math.min(segments, Math.ceil(((tree.z + shadeRadius + extent) * segments) / (extent * 2)));
    for (let j = minZ; j <= maxZ; j++)
      for (let i = minX; i <= maxX; i++) {
        const k = j * (segments + 1) + i,
          dist = Math.hypot(pos.getX(k) - tree.x, pos.getZ(k) - tree.z);
        const attenuation = 1 - 0.34 * Math.max(0, 1 - dist / shadeRadius);
        surfaceColors.setXYZ(
          k,
          surfaceColors.getX(k) * attenuation,
          surfaceColors.getY(k) * attenuation,
          surfaceColors.getZ(k) * attenuation,
        );
      }
  }
  for (let i = 0; i < 970; i++) {
    const x = rng() * 248 - 124,
      z = rng() * 248 - 124,
      pd = pathDistance(x, z);
    if (pd < 5.5 || sites.some((v) => Math.hypot(x - v.x, z - v.z) < 7)) continue;
    const scale = 0.25 + rng() * 1.75;
    boulder(x, ground(x, z) - scale * 0.19, z, scale * (1 + rng() * 0.4), scale * 0.69, scale * 0.96);
  }
  for (const [x, z, size] of [
    [-3.65, 9.8, 1.23],
    [3.75, 4.5, 1.37],
    [-4.4, 2.9, 1.64],
    [4.7, 9.8, 0.82],
    [-3.5, 13.3, 0.79],
  ]) {
    boulder(x, ground(x, z) - size * 0.06, z, size, size * 0.74, size * 0.81);
  }
  for (const s of zones) {
    const { x, z } = s,
      y = ground(x, z);
    // All interaction objects stand in front of the structures, on the trail.
    block(x, y + 0.4, z, 1.0, 1.12, 0.93, false, 0, true, '#777462');
    block(x, y + 1.03, z, 1.27, 0.18, 1.16, false, 0, false);
    if (s.form === 'gate' || s.form === 'temple') {
      const rows = s.form === 'temple' ? 2 : 1;
      for (let row = 0; row < rows; row++) {
        const dz = z - 3 - row * 3.8;
        for (const side of [-1, 1]) {
          const px = x + side * 2.55;
          const bottom =
            Math.min(
              ...[-1.08, 0, 1.08].flatMap((dx) => [-1.15, 0, 1.15].map((d) => ground(px + dx, dz + d))),
            ) - 0.32;
          block(px, (bottom + y + 0.78) / 2, dz, 2.15, y + 0.78 - bottom, 2.25);
          for (let n = 0; n < 6; n++)
            block(
              px,
              y + 1.12 + n * 0.78,
              dz,
              1.55 - (n % 2) * 0.07,
              0.815,
              1.7,
              false,
              (rng() - 0.5) * 0.035,
            );
          block(px, y + 5.63, dz, 2.05, 0.67, 2.12);
          for (let n = 0; n < 4; n++)
            put('stone', px, y + 1.65 + n * 0.95, dz + 0.88, 0.45, 0.45, 0.09, '#a49770', 0, 0.785);
        }
        block(x, y + 6.12, dz, 7.35, 0.6, 2.18);
        block(x, y + 6.57, dz, 7.94, 0.32, 2.43, false, 0, false, '#697449');
        for (let j = -4; j <= 4; j++)
          put('stone', x + j * 0.71, y + 6.15, dz + 1.11, 0.21, 0.21, 0.08, '#b6a777', 0, 0.785);
        for (const side of [-1, 1]) {
          put('ivy', x + side * 2.65, y + 6.61, dz + 1.21, 2.84, 2.6, 1, '#c4dcb1');
          put('ivy', x + side * 3.46, y + 5.72, dz, 2.21, 2.9, 1, '#c4e4af', (side * Math.PI) / 2);
          put('ivy', x + side * 2.58, y + 1.64, dz + 0.93, 1.52, 0.86, 1, '#8fb17d');
          put(
            'ginger',
            x + side * 3.4,
            ground(x + side * 3.4, dz + 1.67),
            dz + 1.67,
            1.75,
            1.73,
            1.7,
            '#cfdbb1',
            0.58,
          );
        }
        put('ivy', x - 0.25, y + 6.64, dz + 1.24, 3.16, 1.42, 1, '#bbd691');
      }
    } else if (s.form === 'workshop' || s.form === 'camp' || s.form === 'lookout') {
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          const px = x + sx * 2.6,
            pz = z - 4 + sz * 1.7,
            base = Math.min(y - 0.35, ground(px, pz) - 0.4);
          const top = y + (s.form === 'lookout' ? 1.7 : 3.15);
          block(px, (base + top) / 2, pz, 0.33, top - base, 0.33, true);
        }
      if (s.form === 'lookout') {
        block(x, y + 0.09, z - 4, 6.1, 0.48, 4.2, true);
        for (const side of [-1, 1]) block(x + 2.6 * side, y + 1.47, z - 4, 0.16, 0.16, 3.6, true);
        block(x, y + 1.47, z - 5.8, 5.5, 0.2, 0.18, true);
      } else {
        put(
          'cloth',
          x,
          y + 3.88,
          z - 4,
          5.6,
          2.4,
          4.8,
          s.form === 'camp' ? '#ac9266' : '#736348',
          Math.PI / 4,
        );
        block(x + 1.4, y + 0.52, z - 4, 1.5, 1.29, 0.83, true);
        if (s.form === 'workshop') {
          block(x, y + 1.75, z - 5.8, 5.5, 4, 0.35);
          for (const side of [-1, 1]) block(x + 1.78 * side, y + 1.53, z - 2.1, 1.72, 3.6, 0.56);
          block(x, y + 3.58, z - 2.1, 5.7, 0.48, 0.69);
          const slab = new T.Mesh(new T.BoxGeometry(1.8, 3.4, 0.4), rockMat.clone());
          slab.material.color.set('#807761');
          slab.position.set(x, y + 1.7, z - 2.1);
          door.add(slab);
        }
      }
    } else {
      for (let i = 0; i < 7; i++) {
        const a = (i * Math.PI) / 6;
        boulder(x + Math.cos(a) * 3.6, y + Math.sin(a) * 3.5, z - 4, 1.8, 1.7, 3.3, i < 2 || i > 4);
      }
      block(x, y + 1, z - 5.5, 2, 2, 0.55, true);
    }
  }
  const trailRng = random(117);
  function clump(x: number, z: number, kind: string, size: number) {
    if (Math.abs(x - riverX(z)) < riverWidth(z) + 0.4) return;
    if (kind === 'bracken' || (kind === 'grass' && trailRng() < 0.35)) {
      scenery.fern(x, z, size * 0.51);
      return;
    }
    const tint = kind === 'grass' ? '#96b675' : '#c8dfa4';
    put(kind, x, ground(x, z) - 0.06, z, size * 1.35, size, size * 1.25, tint, trailRng() * Math.PI);
  }
  for (const path of paths)
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i],
        dx = b.x - a.x,
        dz = b.z - a.z,
        length = Math.hypot(dx, dz);
      for (let k = 0; k < length; k += 0.72) {
        for (const sign of [-1, 1]) {
          const side = sign * (1.95 + trailRng() * 2.86),
            x = a.x + (dx * k + side * dz) / length,
            z = a.z + (dz * k - side * dx) / length;
          if (sites.some((s) => Math.hypot(s.x - x, s.z - z) < 2.5)) continue;
          const type = trailRng();
          clump(
            x,
            z,
            type < 0.13 ? 'ginger' : type < 0.61 ? 'bracken' : 'grass',
            (0.55 + trailRng() * 1.4) * Math.min(1, Math.abs(side) / 3),
          );
        }
      }
    }
  for (const side of [-1, 1])
    for (let z = -110; z < 110; z += 1.2 + trailRng() * 3.6) {
      const species = trailRng();
      const count = 1 + Math.floor(trailRng() * 4);
      for (let i = 0; i < count; i++) {
        const pz = z + trailRng() * 2.2,
          x = riverX(pz) + side * (riverWidth(pz) + 0.62 + trailRng() * 2.8);
        if (pathDistance(x, pz) < 3.1) continue;
        const type = i === 0 ? species : trailRng();
        clump(
          x,
          pz,
          type < 0.14 ? 'ginger' : type < 0.6 ? 'grass' : 'bracken',
          0.53 + trailRng() * 1.25,
        );
      }
    }
  for (let i = 0; i < 47; i++) {
    const z = 2 + rng() * 12,
      x = (rng() - 0.5) * 3.2;
    put(
      'stone',
      x,
      ground(x, z) - 0.073,
      z,
      0.36 + rng() * 0.82,
      0.225,
      0.34 + rng() * 0.48,
      '#918c70',
      rng() * 0.84,
    );
  }
  for (const z of zones) {
    for (const side of [-1, 1]) {
      const bx = z.x + side * 4.7,
        bz = z.z - 1.4;
      put('crown', bx, ground(bx, bz) + 0.35, bz, 1.6, 0.8, 1.3, '#658055', side * 1.2);
    }
  }
  // Layer plants around wet banks, shaded hollows and the backs of ruins.
  // Keep the banks irregular, with sight lines at bridges and along trails.
  const understoryRand = random(5786);
  function patch(x: number, z: number, radius: number, count: number) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.4 + understoryRand() * 0.8,
        r = radius * Math.sqrt(understoryRand());
      const px = x + Math.sin(a) * r,
        pz = z + Math.cos(a) * r;
      if (pathDistance(px, pz) < 1.78 || sites.some((v) => Math.hypot(px - v.x, pz - v.z) < 3.1))
        continue;
      if (Math.abs(px - riverX(pz)) < riverWidth(pz) + 0.24) continue;
      const h = (1 - (0.45 * r) / radius) * (0.7 + understoryRand() * 1.9);
      const n = understoryRand();
      if (n < 0.06) scenery.sapling(px, pz, h * 1.55);
      else if (n < 0.16) scenery.fern(px, pz, h * 0.44);
      else
        put(
          n < 0.2 ? 'ginger' : n < 0.52 ? 'grass' : 'bracken',
          px,
          ground(px, pz) - 0.04,
          pz,
          h * 1.36,
          h,
          h * 1.12,
          '#c0d7a1',
          understoryRand() * 6.28,
        );
    }
  }
  for (const side of [-1, 1])
    for (let z = -119; z <= 119; z += 3.4 + understoryRand() * 4.6) {
      const x = riverX(z) + side * (riverWidth(z) + 1.35 + understoryRand() * 2);
      patch(x, z, 4.1, 18);
      if (pathDistance(x, z) > 4.5 && understoryRand() < 0.56)
        scenery.sapling(x, z, 3.1 + understoryRand() * 3.5);
    }
  for (let i = 0; i < 560; i++)
    patch(understoryRand() * 238 - 119, understoryRand() * 238 - 119, 4.7, 11);
  for (const side of [-1, 1]) {
    for (const z of [3, 7, 12]) patch(side * (3.6 + understoryRand() * 1.1), z, 2.4, 17);
    for (const z of [-40, -32, -22, -12, 6, 48, 62, 77]) {
      const x = riverX(z) + side * (riverWidth(z) + 6 + understoryRand() * 2);
      if (pathDistance(x, z) > 4.8)
        scenery.canopy(x, z, 9 + understoryRand() * 6, understoryRand() * 6.28);
    }
  }
  // Two trails cross the ravine on solid masonry spans.
  boulder(riverX(42), 0.5, 44.6, 4.3, 6.3, 3.2);
  for (const bz of [18.5, 30.5]) {
    const bx = riverX(bz),
      by = 1.35;
    for (const side of [-1, 1]) {
      const px = bx + side * 5,
        base = Math.min(ground(px, bz - 2.5), ground(px, bz + 2.5), ground(px, bz)) - 0.75;
      block(px, (base + by) / 2, bz, 1.75, by - base, 4.86);
    }
    block(bx, by - 0.02, bz, 12, 0.48, 5);
    for (const side of [-1, 1])
      for (let j = -2; j <= 2; j++) block(bx + j * 2.2, by + 0.54, bz + side * 2.45, 2.11, 0.88, 0.33);
  }
  for (const point of [chest, treasure]) {
    const y = ground(point.x, point.z);
    boxes.push({ x: point.x, y: y + 0.43, z: point.z, w: 1.5, h: 0.86, d: 1, rot: 0 });
    for (const side of [-1, 1]) {
      const px = point.x + side * 3.3,
        pz = point.z - 1.7;
      block(px, y - 0.05, pz, 1.65, 0.64, 1.65);
      for (let layer = 0; layer < (point === treasure ? 6 : 3); layer++)
        block(px, y + 0.65 + layer * 0.81, pz, 1.15, 0.85, 1.15);
    }
    if (point === treasure) {
      for (let k = 0; k < 11; k++) {
        const a = (k * Math.PI) / 10,
          px = point.x + Math.cos(a) * 6.4,
          pz = point.z - Math.sin(a) * 5.6;
        boulder(px, ground(px, pz) - 0.3, pz, 2.35, 3.8 + Math.sin(a) * 3, 2.85);
      }
    }
  }
  // Compact each material into one draw. Keep immutable placement data
  // separate so visibility never depends on the previous frame's subset.
  const trunkLod = new T.CylinderGeometry(0.66, 1, 1, 7, 1);
  const groups: {
    mesh: T.InstancedMesh;
    transforms: Float32Array;
    colors: Float32Array;
    bounds: T.Sphere[];
    small: boolean;
    geo: T.BufferGeometry;
  }[] = [];
  for (const [kind, b] of batches) {
    const items = b.items;
    if (!items.length) continue;
    const mesh = new T.InstancedMesh(b.geo, b.mat, items.length);
    mesh.name = kind;
    const small = [
      'bracken',
      'grass',
      'ginger',
      'leaf',
      'ground-fern',
      'ground-banana',
      'ground-sprig',
    ].includes(kind);
    const bounds: T.Sphere[] = [];
    b.geo.computeBoundingSphere();
    items.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
      bounds.push(b.geo.boundingSphere!.clone().applyMatrix4(matrix));
    });
    const transforms = mesh.instanceMatrix.array.slice() as Float32Array;
    const colors = mesh.instanceColor!.array.slice() as Float32Array;
    mesh.userData.placements = transforms;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.castShadow = !b.detail && !small;
    if (kind === 'trunk') mesh.userData.lod = [b.geo, trunkLod];
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor!.setUsage(T.DynamicDrawUsage);
    groups.push({ mesh, transforms, colors, bounds, small, geo: b.geo });
    group.add(mesh);
  }
  const view = new T.Frustum(),
    projection = new T.Matrix4();
  const lastEye = new T.Vector3(Infinity, 0, 0),
    lastTurn = new T.Quaternion();
  let oldRange = 0,
    oldAspect = 0;
  function updateBatches(camera: T.Camera, horizon: number, near: number) {
    if (
      oldRange === horizon &&
      oldAspect === camera.projectionMatrix.elements[0] &&
      lastEye.distanceToSquared(camera.position) < 0.55 &&
      lastTurn.angleTo(camera.quaternion) < 0.068
    )
      return;
    oldAspect = camera.projectionMatrix.elements[0];
    oldRange = horizon;
    lastEye.copy(camera.position);
    lastTurn.copy(camera.quaternion);
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    for (const { mesh, transforms, colors, bounds, small, geo } of groups) {
      const limit = small ? near : horizon;
      const out = mesh.instanceMatrix.array,
        tints = mesh.instanceColor!.array;
      if (mesh.name === 'trunk') mesh.geometry = horizon <= 52 ? trunkLod : geo;
      let count = 0;
      for (let i = 0; i < bounds.length; i++) {
        const bound = bounds[i],
          radius = bound.radius;
        const d2 = bound.center.distanceToSquared(camera.position);
        if (d2 > (limit + radius) ** 2) continue;
        let rejected = false;
        const pad = horizon > 52 && mesh.castShadow && d2 < 625 ? 17 : 1.15 + 0.07 * Math.sqrt(d2);
        for (const plane of view.planes)
          if (plane.distanceToPoint(bound.center) < -radius - pad) {
            rejected = true;
            break;
          }
        if (rejected) continue;
        for (let j = 0; j < 16; j++) out[count * 16 + j] = transforms[i * 16 + j];
        for (let j = 0; j < 3; j++) tints[count * 3 + j] = colors[i * 3 + j];
        count++;
      }
      mesh.visible = count > 0;
      mesh.count = count;
      if (count) {
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(0, count * 16);
        mesh.instanceColor!.clearUpdateRanges();
        mesh.instanceColor!.addUpdateRange(0, count * 3);
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor!.needsUpdate = true;
      }
    }
  }
  scenery.build();
  group.add(scenery.group);
  group.add(door);
  return { group, terrain, boxes, trunks, door, scenery, updateTerrain, updateBatches };
}
