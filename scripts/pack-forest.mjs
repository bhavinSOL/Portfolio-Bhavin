import { NodeIO, Document } from '@gltf-transform/core';
import {
  KHRTextureTransform,
  ALL_EXTENSIONS,
  EXTMeshoptCompression,
  EXTTextureWebP,
} from '@gltf-transform/extensions';

import { MeshoptSimplifier as opt, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs/promises';
await Promise.all([opt.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const folder = '.asset-source/',
  out = 'public/models/';
await fs.mkdir(out, { recursive: true });
const models = [
  'pachira_aquatica_01',
  'island_tree_01',
  'island_tree_02',
  'rock_moss_set_01',
  'rock_moss_set_02',
  'fern_02',
];
const doc = new Document(),
  scene = doc.createScene(),
  buf = doc.createBuffer();
doc.createExtension(EXTTextureWebP).setRequired(true);
doc
  .createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
const textureCache = new Map();
async function packTexture(tex, width, opacity) {
  if (!tex) return null;
  const key = tex.getURI() + '-' + width;
  if (textureCache.has(key)) return textureCache.get(key);
  let img = sharp(tex.getImage()).resize(width, width).removeAlpha();
  if (opacity) {
    const a = await sharp(opacity).resize(width, width).greyscale().raw().toBuffer();
    img = sharp(await img.png().toBuffer()).joinChannel(a, {
      raw: { width, height: width, channels: 1 },
    });
  }
  const pixels = await img.webp({ quality: 84, alphaQuality: 90 }).toBuffer();
  const result = doc.createTexture().setImage(pixels).setMimeType('image/webp');
  textureCache.set(key, result);
  return result;
}
const acc = (type, array) => doc.createAccessor().setBuffer(buf).setType(type).setArray(array);
// The two island scans consist of individually tessellated 21-vertex leaves.
// Preserve complete leaves, widening the retained blades as density decreases.
function leaves(pr, near) {
  const count = pr.getAttribute('POSITION').getCount() / 21;
  const stride = near ? 13 : 57,
    scale = near ? 3.1 : 6;
  const keys = [4, 5, 2, 3, 12, 13],
    pos = [],
    uv = [],
    normal = [],
    indices = [];
  const pp = pr.getAttribute('POSITION'),
    nn = pr.getAttribute('NORMAL'),
    tt = pr.getAttribute('TEXCOORD_0');
  if (!Number.isInteger(count)) throw Error('Unexpected leaf topology');
  for (let i = 0; i < count; i += stride) {
    const offset = i * 21,
      center = pp.getElement(offset + 15, []),
      j = pos.length / 3;
    for (const k of keys) {
      pos.push(...pp.getElement(offset + k, []).map((v, h) => center[h] + (v - center[h]) * scale));
      normal.push(...nn.getElement(offset + k, []));
      uv.push(...tt.getElement(offset + k, []));
    }
    indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3, j + 2, j + 3, j + 4, j + 4, j + 3, j + 5);
  }
  return [
    new Uint32Array(indices),
    new Float32Array(pos),
    new Float32Array(normal),
    new Float32Array(uv),
  ];
}
function simplify(pr, target) {
  const pos = pr.getAttribute('POSITION').getArray(),
    raw = new Uint32Array(pr.getIndices().getArray());
  const ind =
    raw.length <= target * 3 ? raw : opt.simplify(raw, pos, 3, target * 3, 0.12, ['Prune'])[0];
  const [remap, size] = opt.compactMesh(ind);
  const arrays = ['POSITION', 'NORMAL', 'TEXCOORD_0'].map((name, i) => {
    const src = pr.getAttribute(name).getArray(),
      n = i === 2 ? 2 : 3,
      arr = new Float32Array(size * n);
    for (let j = 0; j < remap.length; j++)
      if (remap[j] < size) for (let k = 0; k < n; k++) arr[remap[j] * n + k] = src[j * n + k];
    return arr;
  });
  return [ind, ...arrays];
}
for (const model of models) {
  const dir = folder + model + '/',
    source = await io.read(dir + model + '.gltf'),
    root = source.getRoot(),
    materials = new Map();
  const island = model.startsWith('island'),
    rock = model.startsWith('rock'),
    fern = model.startsWith('fern');
  for (const src of root.listMaterials()) {
    const name = src.getName(),
      alpha = name.includes('leaves') || fern;
    const mat = doc
      .createMaterial(name)
      .setDoubleSided(alpha || src.getDoubleSided())
      .setMetallicFactor(0);
    mat.setBaseColorTexture(
      await packTexture(
        src.getBaseColorTexture(),
        alpha ? 1024 : 768,
        alpha ? dir + 'alpha.jpg' : null,
      ),
    );
    if (alpha) mat.setAlphaMode('MASK').setAlphaCutoff(0.32);
    mat
      .setNormalTexture(await packTexture(src.getNormalTexture(), alpha ? 256 : 512))
      .setNormalScale(alpha ? 0.42 : 0.82);
    mat.setMetallicRoughnessTexture(await packTexture(src.getMetallicRoughnessTexture(), 256));
    for (const field of ['BaseColor', 'Normal', 'MetallicRoughness']) {
      const ext = src['get' + field + 'TextureInfo']()?.getExtension('KHR_texture_transform');
      if (ext)
        mat['get' + field + 'TextureInfo']()?.setExtension(
          'KHR_texture_transform',
          doc
            .createExtension(KHRTextureTransform)
            .createTransform()
            .setScale(ext.getScale())
            .setOffset(ext.getOffset())
            .setRotation(ext.getRotation()),
        );
    }
    materials.set(src, mat);
  }
  let totals = [0, 0];
  for (const [i, mesh] of root.listMeshes().entries())
    for (const level of [0, 1]) {
      const near = level === 0;
      for (const [j, pr] of mesh.listPrimitives().entries()) {
        const name = model + '_' + i + '_' + j + '_' + level;
        const budget = island
          ? j === 0
            ? near
              ? 5100
              : 950
            : near
              ? 4400
              : 760
          : rock
            ? near
              ? 1350
              : 130
            : fern
              ? near
                ? 760
                : 160
              : i < 4
                ? near
                  ? 1300
                  : 285
                : near
                  ? 3200
                  : 740;
        const [idx, pos, norm, uv] = island && j === 1 ? leaves(pr, near) : simplify(pr, budget);
        totals[level] += idx.length / 3;
        const part = doc
          .createPrimitive()
          .setMaterial(materials.get(pr.getMaterial()))
          .setIndices(acc('SCALAR', pos.length / 3 < 65535 ? new Uint16Array(idx) : idx))
          .setAttribute('POSITION', acc('VEC3', pos))
          .setAttribute('NORMAL', acc('VEC3', norm))
          .setAttribute('TEXCOORD_0', acc('VEC2', uv));
        scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(part)));
      }
    }
  console.log(model, totals);
}

await io.write(out + 'rainforest.glb', doc);
console.log('rainforest.glb bytes', (await fs.stat(out + 'rainforest.glb')).size);
for (const name of ['forest_ground_04', 'forest_leaves_03'])
  for (const channel of ['Diffuse', 'nor_gl', 'Rough']) {
    await sharp(folder + name + '-' + channel + '.jpg')
      .resize(channel === 'Rough' ? 512 : 1024)
      .webp({ quality: 86 })
      .toFile(out + name + '-' + channel + '.webp');
  }
