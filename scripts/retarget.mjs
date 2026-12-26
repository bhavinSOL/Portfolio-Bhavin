// Bake world-space changes relative to the two T-poses. This transfers rotations,
// while the target keeps its bone lengths and the game retains horizontal motion.
import { NodeIO } from '@gltf-transform/core';
import { EXTTextureWebP } from '@gltf-transform/extensions';
import sharp from 'sharp';
import { Matrix4, Quaternion } from 'three';
const io = new NodeIO().registerExtensions([EXTTextureWebP]),
  read = (name) => io.read('.asset-source/' + name + '.glb');
const [dst, reference] = await Promise.all(['Remy', 'base'].map(read));
const root = dst.getRoot(),
  buffer = root.listBuffers()[0];
dst.createExtension(EXTTextureWebP).setRequired(true);
const higher = new Set(root.listMaterials().map((m) => m.getBaseColorTexture()));
for (const tex of root.listTextures()) {
  const width = higher.has(tex) ? 1024 : 512;
  const encoded = await sharp(tex.getImage())
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 87 })
    .toBuffer();
  tex.setImage(encoded).setMimeType('image/webp').setURI('');
}
for (const m of root.listMaterials()) {
  if (m.getName() === 'Topmat') m.setBaseColorFactor([0.38, 0.55, 0.46, 1]);
  if (m.getName() === 'Bottommat') m.setBaseColorFactor([0.62, 0.55, 0.39, 1]);
  if (m.getAlphaMode() === 'BLEND') m.setAlphaMode('MASK').setAlphaCutoff(0.32).setDoubleSided(true);
}
const refSkin = reference.getRoot().listSkins()[0];
const inverse = new Map(
  refSkin.listJoints().map((node, i) => {
    const mat = new Matrix4().fromArray(refSkin.getInverseBindMatrices().getElement(i, []));
    return [node.getName(), new Quaternion().setFromRotationMatrix(mat.extractRotation(mat))];
  }),
);
const names = {
  pelvis: 'Hips',
  spine_01: 'Spine',
  spine_02: 'Spine1',
  spine_03: 'Spine2',
  neck_01: 'Neck',
  Head: 'Head',
};
for (const side of ['l', 'r'])
  for (const [a, b] of Object.entries({
    clavicle: 'Shoulder',
    upperarm: 'Arm',
    lowerarm: 'ForeArm',
    hand: 'Hand',
    thigh: 'UpLeg',
    calf: 'Leg',
    foot: 'Foot',
    ball: 'ToeBase',
  }))
    names[a + '_' + side] = (side === 'l' ? 'Left' : 'Right') + b;
for (const side of ['l', 'r'])
  for (const digit of ['index', 'middle', 'pinky', 'ring', 'thumb'])
    for (let i = 1; i <= 3; i++) {
      const name =
        (side === 'l' ? 'Left' : 'Right') + 'Hand' + digit[0].toUpperCase() + digit.slice(1) + i;
      const key = digit + '_0' + i + '_' + side;
      if (inverse.has(key) && root.listNodes().some((n) => n.getName() === 'mixamorig:' + name))
        names[key] = name;
    }
const joint = (s) => root.listNodes().find((n) => n.getName() === 'mixamorig:' + s);
const world = (n) => new Quaternion().fromArray(n.getWorldRotation()).normalize();
const pose = new Map(Object.values(names).map((name) => [name, world(joint(name))]));
const turn = new Quaternion();
const accessor = (type, values) =>
  dst.createAccessor().setBuffer(buffer).setType(type).setArray(new Float32Array(values));
for (const a of root.listAnimations()) if (a.getName() === 'TPose') a.dispose();
for (const [src, name] of [
  ['Idle_relaxed', 'Idle'],
  ['Walk_forwards', 'Walk'],
  ['Run_jog_forwards', 'Run'],
  ['Jump_take_off', 'Launch'],
  ['Jump_in_the_air', 'Air'],
  ['Jump_landing', 'Land'],
]) {
  const doc = await read(src),
    r = doc.getRoot(),
    sample = r.listAnimations()[0].listChannels();
  const source = (key) => r.listNodes().find((n) => n.getName() === key);
  const frames = sample[0].getSampler().getInput().getArray();
  const values = new Map(Object.keys(names).map((k) => [k, []])),
    hips = [];
  const clip = dst.createAnimation(name),
    input = accessor('SCALAR', frames);
  for (let i = 0; i < frames.length; i++) {
    for (const ch of sample) {
      const arr = ch.getSampler().getOutput();
      if (arr.getCount() !== frames.length) throw Error('Inconsistent frame count');
      const value = arr.getElement(i, []);
      if (ch.getTargetPath() === 'rotation') ch.getTargetNode().setRotation(value);
    }
    for (const [key, target] of Object.entries(names)) {
      const bone = joint(target);
      const rotation = world(bone.getParentNode())
        .invert()
        .multiply(turn)
        .multiply(world(source(key)))
        .multiply(inverse.get(key))
        .multiply(turn.clone().invert())
        .multiply(pose.get(target))
        .normalize();
      const q = rotation.toArray();
      bone.setRotation(q);
      values.get(key).push(...q);
    }
    const hip = joint('Hips');
    hip.setTranslation([0, -1, -209]);
    const lowest = Math.min(
      ...['Left', 'Right'].flatMap((s) => [
        joint(s + 'ToeBase').getWorldTranslation()[1] - 0.041,
        joint(s + 'Foot').getWorldTranslation()[1] - 0.246,
      ]),
    );
    const sourcePosition = sample
      .find((c) => c.getTargetPath() === 'translation')
      .getSampler()
      .getOutput()
      .getElement(i, []);
    const standing = 209 - lowest * 100;
    const y =
      name === 'Air'
        ? 194
        : name === 'Run'
          ? Math.max(standing, 190 + 110 * (sourcePosition[2] - 0.92))
          : standing;
    hips.push(sourcePosition[0] * 95, -1, -y);
  }
  function track(node, path, type, values) {
    const sampler = dst.createAnimationSampler().setInput(input).setOutput(accessor(type, values));
    clip
      .addSampler(sampler)
      .addChannel(
        dst.createAnimationChannel().setSampler(sampler).setTargetNode(node).setTargetPath(path),
      );
  }
  for (const [key, target] of Object.entries(names))
    track(joint(target), 'rotation', 'VEC4', values.get(key));
  track(joint('Hips'), 'translation', 'VEC3', hips);
  console.log(name, frames.length, Math.min(...hips.filter((_, i) => i % 3 === 2)), Math.max(...hips));
}
for (const n of Object.values(names)) {
  const node = joint(n);
  node.setRotation(world(node.getParentNode()).invert().multiply(pose.get(n)).toArray());
}
joint('Hips').setTranslation([-0.042, -1.416, -209.15]);
root.getAsset().copyright =
  'Mixamo Remy for use in The Lost World. Motion clips by Quaternius and KinemIQ (CC0).';
await io.write('public/models/expedition-leader.glb', dst);
