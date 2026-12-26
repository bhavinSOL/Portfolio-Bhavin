import {
  AnimationClip,
  Quaternion,
  QuaternionKeyframeTrack,
  Vector3,
  VectorKeyframeTrack,
  type Object3D,
} from 'three';

// Build two looping clips from the explorer's T-pose before the mixer starts.
// Directions are in torso space (+Y toward the head, +Z toward the chest).
export function waterClips(model: Object3D) {
  model.updateMatrixWorld(true);
  const bone = (name: string) => model.getObjectByName('mixamorig' + name)!;
  const x = new Vector3(1, 0, 0),
    y = new Vector3(0, 1, 0);
  const turn = (axis: Vector3, a: number) => new Quaternion().setFromAxisAngle(axis, a);
  const rest = new Map<string, Quaternion>();
  model.traverse((node) => {
    if (node.name.startsWith('mixamorig'))
      rest.set(node.name.slice(9), node.getWorldQuaternion(new Quaternion()));
  });
  function clip(crawl: boolean) {
    const duration = crawl ? 1.48 : 2.14;
    const frames = Array.from({ length: 37 }, (_, i) => (i * duration) / 36);
    const values = new Map<string, number[]>(),
      hips: number[] = [];
    function key(name: string, q: Quaternion) {
      if (!values.has(name)) values.set(name, []);
      values.get(name)!.push(...q.normalize().toArray());
    }
    function bend(name: string, angle: number) {
      key(name, bone(name).quaternion.clone().multiply(turn(x, angle)));
    }
    // Aim each segment relative to its own bind axis. Cancel the parent's
    // swing for the forearm so that the elbow can lead the recovery.
    function aim(name: string, dir: Vector3, parent = new Quaternion()) {
      const bind = rest.get(name)!;
      const axis = y.clone().applyQuaternion(bind);
      const swing = new Quaternion().setFromUnitVectors(axis, dir.normalize());
      const local = bind
        .clone()
        .invert()
        .multiply(parent.clone().invert())
        .multiply(swing)
        .multiply(bind);
      key(name, bone(name).quaternion.clone().multiply(local));
      return swing;
    }
    for (const time of frames) {
      const phase = (time / duration) * 2 * Math.PI;
      const roll = Math.sin(phase) * (crawl ? 0.32 : 0.09);
      const pitch = crawl ? 1.26 + 0.035 * Math.cos(2 * phase) : 0.24;
      key('Hips', bone('Hips').quaternion.clone().multiply(turn(x, pitch)).multiply(turn(y, roll)));
      hips.push(0, -1, -((crawl ? 0.875 : 0.59) + 0.026 * Math.sin(phase * 2)) / 0.00481);
      bend('Spine1', crawl ? -0.075 : -0.05);
      bend('Neck', crawl ? -0.38 : -0.1);
      key(
        'Head',
        bone('Head')
          .quaternion.clone()
          .multiply(turn(x, crawl ? -0.41 : -0.07))
          .multiply(turn(y, -roll * 1.5)),
      );
      for (const [side, sign] of [
        ['Left', 1],
        ['Right', -1],
      ] as const) {
        const a = phase + (sign === 1 ? 0 : Math.PI);
        const sweep = Math.sin(a),
          reach = Math.cos(a);
        const arm = crawl
          ? new Vector3(sign * (0.21 + 0.44 * sweep * sweep), reach, 0.89 * sweep)
          : new Vector3(sign * 0.81, -0.55, 0.32 + 0.34 * sweep);
        const elbow = aim(side + 'Arm', arm);
        const recovery = Math.max(0, -sweep);
        const fore = crawl
          ? new Vector3(
              sign * (0.09 + 0.24 * recovery),
              Math.cos(a + 0.18) - 0.60 * recovery,
              Math.sin(a + 0.38) + 0.95 * recovery,
            )
          : new Vector3(sign * (0.22 + 0.45 * reach), -0.09 + 0.14 * reach, 1);
        aim(side + 'ForeArm', fore, elbow);
        bend(side + 'Hand', 0.08);
        const beat = crawl ? 3 * a : a;
        bend(side + 'UpLeg', crawl ? 0.13 + 0.19 * Math.sin(beat) : 0.79 + 0.31 * sweep);
        bend(side + 'Leg', crawl ? -0.19 - 0.18 * Math.cos(beat) : -1.14 + 0.38 * reach);
        bend(side + 'Foot', crawl ? -0.55 : -0.21 + 0.2 * sweep);
      }
    }
    return new AnimationClip(crawl ? 'Swim' : 'Tread', duration, [
      new VectorKeyframeTrack(bone('Hips').name + '.position', frames, hips),
      ...Array.from(
        values,
        ([name, rotations]) =>
          new QuaternionKeyframeTrack(bone(name).name + '.quaternion', frames, rotations),
      ),
    ]);
  }
  return [clip(true), clip(false)];
}
