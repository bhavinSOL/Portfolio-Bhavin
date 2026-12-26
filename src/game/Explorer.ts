import { waterClips } from './swimming';
import { indexRanges } from './humanDetail';
import * as T from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

export function createExplorer(
  asset: Pick<GLTF, 'animations' | 'scene'>,
  pack: T.Group,
  detail: ArrayBuffer,
) {
  const root = new T.Group();
  root.name = 'Expedition leader';
  const model = clone(asset.scene);
  model.scale.setScalar(0.481);
  const clips = [...asset.animations, ...waterClips(model)];
  model.rotation.y = Math.PI;
  root.add(model);
  const mixer = new T.AnimationMixer(model);
  const actions = new Map(clips.map((c) => [c.name, mixer.clipAction(c)]));
  const skins: T.SkinnedMesh[] = [];
  model.traverse((part) => {
    if (!(part instanceof T.SkinnedMesh)) return;
    skins.push(part);
    part.frustumCulled = false;
    part.castShadow = true;
    part.receiveShadow = true;
    part.material = part.material.clone();
    part.material.color.multiplyScalar(1.07);
    part.material.roughness = 0.94;
    part.material.metalness = 0;
    if (part.material.name === 'Shoesmat') part.material.color.setRGB(0.21, 0.159, 0.119);
    if (part.material.name === 'Topmat') part.material.color.setRGB(0.62, 0.83, 0.71);
    part.material.normalScale.setScalar(0.85);
  });
  // Fit a rigid trekking pack in the human's bind pose. Parenting it to
  // the upper spine makes it follow breathing, bending, and jumping.
  const gear = pack.clone(true),
    gearMaterials: T.Material[] = [];
  gear.name = 'Trail pack';
  gear.scale.setScalar(0.74);
  gear.position.set(0, 0.97, 0.204);
  gear.traverse((object) => {
    if (!(object instanceof T.Mesh)) return;
    const m = (object.material = object.material.clone());
    m.name = 'Trail canvas';
    m.metalness = 0.075;
    m.roughness = 0.89;
    gearMaterials.push(m);
    object.castShadow = object.receiveShadow = true;
  });
  root.add(gear);
  root.updateMatrixWorld(true);
  model.getObjectByName('mixamorigSpine2')!.attach(gear);
  const levels: { mesh: T.Mesh; high: T.BufferGeometry; medium: T.BufferGeometry }[] = [];
  root.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh) || !mesh.geometry.index) return;
    const high = mesh.geometry as T.BufferGeometry;
    const range = indexRanges[high.index!.count + '_' + high.attributes.position.count];
    if (!range) return;
    const medium = new T.BufferGeometry();
    for (const [name, attribute] of Object.entries(high.attributes))
      medium.setAttribute(name, attribute);
    medium.setIndex(new T.BufferAttribute(new Uint16Array(detail, range[0] * 2, range[1]), 1));
    levels.push({ mesh, high, medium });
  });
  let close = true;
  function setDetail(projectedHeight: number) {
    const next = projectedHeight > (close ? 235 : 265);
    if (close === next) return;
    close = next;
    for (const { mesh, high, medium } of levels) mesh.geometry = close ? high : medium;
  }
  for (const phase of ['Launch', 'Land']) {
    const a = actions.get(phase)!;
    a.setLoop(T.LoopOnce, 1);
    a.clampWhenFinished = true;
  }
  let current = '',
    airborne = 0,
    landing = 0;
  function play(name: string, fade = 0.16) {
    const next = actions.get(name)!;
    if (current !== name) {
      if (current) actions.get(current)!.fadeOut(fade);
      next.reset().setEffectiveWeight(1).play();
      if (current) next.fadeIn(fade);
      current = name;
      root.userData.motion = name;
    }
    return next;
  }
  function reset() {
    mixer.stopAllAction();
    current = '';
    airborne = landing = 0;
    play('Idle');
    mixer.update(0);
  }
  reset();
  function animate(
    speed: number,
    grounded: boolean,
    launching: boolean,
    vertical: number,
    dt: number,
    swimming: boolean,
    paddling: boolean,
  ) {
    if (swimming) {
      landing = airborne = 0;
      if (paddling) play('Swim', 0.28).timeScale = T.MathUtils.clamp(speed / 1.9, 0.86, 1.44);
      else play('Tread', 0.31);
    } else if (launching) {
      landing = 0;
      play('Launch', 0.06).timeScale = 2.4;
    } else if (!grounded && (Math.abs(vertical) > 0.9 || airborne > 0)) {
      airborne += dt;
      landing = 0;
      if (airborne > 0.075 || vertical < -1.8) play('Air', 0.09).timeScale = 1.25;
    } else {
      if (airborne > 0.14) landing = 0.28;
      airborne = 0;
      if (landing > 0) {
        landing -= dt;
        play('Land', 0.065).timeScale = 3.45;
      } else if (speed > 3.15) {
        play('Run').timeScale = T.MathUtils.clamp(speed / 5.8, 0.84, 1.32);
      } else if (speed > 0.16) {
        play('Walk').timeScale = T.MathUtils.clamp(speed / 1.43, 0.62, 1.46);
      } else play('Idle');
    }
    mixer.update(dt);
  }
  function dispose() {
    levels.forEach((level) => level.medium.dispose());
    gearMaterials.forEach((m) => m.dispose());
    mixer.stopAllAction();
    mixer.uncacheRoot(model);
    for (const mesh of skins) {
      mesh.skeleton.dispose();
      (mesh.material as T.Material).dispose();
    }
  }
  return { root, animate, reset, dispose, setDetail };
}
