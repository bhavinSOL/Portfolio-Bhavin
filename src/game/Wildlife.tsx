import { useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { groundAt, random, riverX, sites } from '../config/expedition';
import { useGame } from '../store';

export function Wildlife({ obstacles }: { obstacles: { x: number; z: number; r: number }[] }) {
  const fauna = useMemo(() => {
    const root = new T.Group(),
      rnd = random(721),
      matrix = new T.Object3D();
    const shape = new T.SphereGeometry(1, 10, 7),
      material = new T.MeshStandardMaterial({ roughness: 0.82 });
    const bodies = new T.InstancedMesh(shape, material, 380);
    bodies.frustumCulled = false;
    root.add(bodies);
    const wing = new T.BufferGeometry();
    wing.setAttribute(
      'position',
      new T.Float32BufferAttribute([0, 0, -0.1, 0.72, 0, -0.08, 0.48, 0, 0.16, 0, 0, 0.08], 3),
    );
    wing.setIndex([0, 1, 2, 0, 2, 3]);
    wing.computeVertexNormals();
    const feathers = new T.MeshLambertMaterial({ side: T.DoubleSide });
    const wings = new T.InstancedMesh(wing, feathers, 130);
    wings.frustumCulled = false;
    root.add(wings);
    const groups = [
      [-4.4, 6],
      [-28, -15],
      [-33, 21],
      [-12, 53],
      [44, 34],
      [70, -20],
      [81, -62],
      [-74, -55],
      [-50, 87],
    ]
      .map(([cx, cz]) => {
        // Test the entire grazing circle, including head and hoof clearance.
        for (let k = 0; k < 160; k++) {
          const r = Math.sqrt(k) * 1.15,
            x = cx + Math.cos(k * 2.4) * r,
            z = cz + Math.sin(k * 2.4) * r;
          if (Math.abs(riverX(z) - x) < 8 || sites.some((s) => Math.hypot(x - s.x, z - s.z) < 7))
            continue;
          if (obstacles.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + 2.6) ** 2)) continue;
          const y = groundAt(x, z);
          if (
            [0, 1, 2, 3, 4, 5, 6, 7].every(
              (j) =>
                Math.abs(y - groundAt(x + Math.sin(j * 0.785) * 2, z + Math.cos(j * 0.785) * 2)) < 0.68,
            )
          )
            return [x, z];
        }
        return [];
      })
      .filter((p) => p.length);
    const butterflies = Array.from({ length: 34 }, (_, i) => ({
      x: i < 9 ? -2 + rnd() * 5 : rnd() * 115 - 55,
      z: i < 9 ? rnd() * 12 : rnd() * 100 - 48,
      phase: rnd() * 8,
    }));
    const birds = Array.from({ length: 12 }, (_, i) => ({
      x: Math.cos(i * 2.4) * 55,
      z: Math.sin(i * 2.4) * 53,
      phase: rnd() * 6,
    }));
    const paint = new T.Color();
    function update(t: number, camera: T.Camera) {
      let bodyCount = 0,
        wingCount = 0;
      function piece(
        mesh: T.InstancedMesh,
        x: number,
        y: number,
        z: number,
        sx: number,
        sy: number,
        sz: number,
        angle: number,
        roll: number,
        color: string,
        tilt = 0,
      ) {
        const i = mesh === bodies ? bodyCount++ : wingCount++;
        matrix.position.set(x, y, z);
        matrix.scale.set(sx, sy, sz);
        matrix.rotation.set(tilt, angle, roll, 'YXZ');
        matrix.updateMatrix();
        mesh.setMatrixAt(i, matrix.matrix);
        mesh.setColorAt(i, paint.set(color));
      }
      groups.forEach(([x, z], i) => {
        if (Math.hypot(x - camera.position.x, z - camera.position.z) > 48) return;
        const a = t * 0.16 + i,
          px = x + Math.sin(a) * 1.55,
          pz = z + Math.cos(a) * 1.55;
        const y = groundAt(px, pz),
          heading = a + Math.PI / 2,
          alert = Math.hypot(px - camera.position.x, pz - camera.position.z) < 8;
        const coat = i % 2 ? '#935738' : '#ac704a';
        function oval(
          dx: number,
          dy: number,
          dz: number,
          w: number,
          h: number,
          d: number,
          color: string,
          tilt = 0,
        ) {
          piece(
            bodies,
            px + Math.cos(heading) * dx + Math.sin(heading) * dz,
            y + dy,
            pz - Math.sin(heading) * dx + Math.cos(heading) * dz,
            w,
            h,
            d,
            heading,
            0,
            color,
            tilt,
          );
        }
        oval(0, 0.73, 0, 0.19, 0.235, 0.49, coat);
        oval(0, 0.67, 0.045, 0.165, 0.164, 0.41, '#c49366');
        const nod = alert ? 0 : 0.21 * (1 + Math.sin(t * 0.75 + i));
        oval(0, 0.95 - nod * 0.42, 0.39, 0.126, 0.32, 0.15, coat, 0.41 + nod * 1.9);
        oval(0, 1.2 - nod, 0.55 + nod * 0.31, 0.119, 0.118, 0.2, coat, 0.15);
        oval(0, 1.15 - nod, 0.717 + nod * 0.31, 0.071, 0.06, 0.077, '#362a21');
        oval(0, 0.831, -0.461, 0.06, 0.13, 0.066, '#dec8a5', -0.57);
        for (const side of [-1, 1]) {
          oval(side * 0.104, 1.328 - nod, 0.51 + nod * 0.31, 0.052, 0.116, 0.04, coat, -0.34);
          oval(side * 0.099, 1.21 - nod, 0.62 + nod * 0.31, 0.022, 0.022, 0.021, '#181612');
          for (const end of [-1, 1]) {
            const dx = side * 0.115,
              dz = end * 0.295 + 0.055 * Math.sin(t * 3.7) * side * end;
            const ground =
              groundAt(
                px + Math.cos(heading) * dx + Math.sin(heading) * dz,
                pz - Math.sin(heading) * dx + Math.cos(heading) * dz,
              ) - y;
            const hoof = ground + 0.045 + 0.04 * Math.max(0, Math.cos(t * 3.7) * side * end);
            oval(dx, 0.54, dz, 0.06, 0.216, 0.085, coat);
            oval(dx, (hoof + 0.44) / 2, dz, 0.029, (0.44 - hoof) / 2 + 0.026, 0.032, '#6f432e');
            oval(dx, hoof, dz, 0.036, 0.046, 0.055, '#382922');
          }
          for (let k = 0; k < 5; k++)
            oval(
              side * 0.175,
              0.78 + 0.024 * (k % 2),
              -0.22 + k * 0.098,
              0.012,
              0.018,
              0.024,
              '#f1d4a2',
            );
        }
      });
      for (const animal of butterflies) {
        const a = t * 0.65 + animal.phase,
          x = animal.x + Math.sin(a * 1.7) * 1.2,
          z = animal.z + Math.cos(a) * 1.6;
        if (Math.hypot(x - camera.position.x, z - camera.position.z) > 27) continue;
        const y = groundAt(x, z) + 1.25 + Math.sin(a * 3) * 0.41;
        for (const side of [-1, 1])
          piece(
            wings,
            x,
            y,
            z,
            0.105 * side,
            0.1,
            0.28,
            a,
            side * Math.sin(t * 16 + animal.phase) * 1.19,
            animal.phase > 4 ? '#49c8e7' : '#e6a343',
          );
      }
      for (const bird of birds) {
        const a = t * 0.21 + bird.phase,
          x = bird.x + Math.sin(a) * 17,
          z = bird.z + Math.cos(a) * 17,
          y = 25 + Math.max(0, groundAt(x, z)) + Math.sin(a * 2) * 1.8;
        if (Math.hypot(x - camera.position.x, z - camera.position.z) > 65) continue;
        piece(bodies, x, y, z, 0.067, 0.074, 0.215, a - Math.PI / 2, 0, '#283c39');
        for (const side of [-1, 1])
          piece(
            wings,
            x,
            y,
            z,
            side * 0.78,
            1,
            1,
            a - Math.PI / 2,
            side * (0.1 + Math.sin(t * 6 + bird.phase) * 0.52),
            '#273731',
          );
      }
      for (const mesh of [bodies, wings]) {
        mesh.count = mesh === bodies ? bodyCount : wingCount;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
    return {
      root,
      update,
      dispose() {
        for (const resource of [shape, material, wing, feathers, bodies, wings]) resource.dispose();
      },
    };
  }, [obstacles]);
  useEffect(() => () => fauna.dispose(), [fauna]);
  useFrame(({ camera, clock }) => {
    if (useGame.getState().screen === 'play') fauna.update(clock.elapsedTime, camera);
  });
  return <primitive object={fauna.root} />;
}
