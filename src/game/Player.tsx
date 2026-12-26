import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  RigidBody,
  CapsuleCollider,
  useRapier,
  useBeforePhysicsStep,
  type RapierRigidBody,
  type RapierCollider,
} from '@react-three/rapier';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createExplorer } from './Explorer';
import { MathUtils, Vector3, Quaternion, Euler } from 'three';
import {
  spawn,
  sites,
  zones,
  groundAt,
  riverX,
  playLimit,
  regionAt,
  objective,
  type Landmark,
} from '../config/expedition';
import { input, pause, useGame } from '../store';
import { chime, environmentAudio, step } from './audio';

import type { RiverSimulation } from './riverSimulation';
export function Player({
  river,
  asset,
  pack,
}: {
  pack: GLTF['scene'];
  river: RiverSimulation;
  asset: Pick<GLTF, 'animations' | 'scene'>;
}) {
  const body = useRef<RapierRigidBody>(null),
    shape = useRef<RapierCollider>(null);
  const explorer = useMemo(() => createExplorer(asset, pack), [asset, pack]);
  const jumpDelay = useRef(0);
  useEffect(() => () => explorer.dispose(), [explorer]);
  const cameraRig = useMemo(
    () => ({
      pivot: new Vector3(),
      offset: new Vector3(),
      orbit: new Quaternion(),
      rotation: new Euler(),
      distance: 3.7,
    }),
    [],
  );
  const { world, rapier } = useRapier(),
    { camera, gl } = useThree();
  const ctrl = useRef<ReturnType<typeof world.createCharacterController> | null>(null);
  const vel = useRef({ x: 0, y: 0, z: 0 }),
    walk = useRef(0),
    lastStep = useRef(0),
    ticks = useRef(0);
  const wet = useRef(false),
    wakeClock = useRef(0);
  const session = useGame((s) => s.session);
  useEffect(() => {
    const state = useGame.getState();
    const saved = sites.find((site) => site.id === state.checkpoint);
    const { x, z } = saved ? { x: saved.x, z: saved.z + 2.75 } : spawn;
    const p = { x, y: groundAt(x, z) + 0.96, z };
    state.set({ position: { x, z }, target: null, near: null });
    body.current?.setTranslation(p, true);
    body.current?.setNextKinematicTranslation(p);
    vel.current = { x: 0, y: 0, z: 0 };
    walk.current = 0;
    explorer.root.rotation.y = 0;
    jumpDelay.current = 0;
    explorer.reset();
    wet.current = false;
    cameraRig.distance = 3.7;
    lastStep.current = 0;
    input.yaw = 0;
    input.pitch = -0.16;
    input.reset();
  }, [session]);
  useLayoutEffect(() => {
    const c = world.createCharacterController(0.025);
    c.enableAutostep(0.48, 0.18, true);
    c.enableSnapToGround(0.45);
    c.setMaxSlopeClimbAngle(0.91);
    ctrl.current = c;
    input.yaw = 0;
    input.pitch = -0.16;
    input.reset();
    const target = gl.domElement;
    let dragging = false,
      px = 0,
      py = 0;
    function rotate(dx: number, dy: number) {
      const n = useGame.getState().prefs.sensitivity * 0.0022;
      input.yaw -= dx * n;
      input.pitch = MathUtils.clamp(input.pitch - dy * n, -1.32, 1.32);
    }
    function move(e: PointerEvent) {
      if (useGame.getState().screen !== 'play') return;
      if (document.pointerLockElement) rotate(e.movementX, e.movementY);
      else if (dragging) rotate(e.clientX - px, e.clientY - py);
      px = e.clientX;
      py = e.clientY;
    }
    function down(e: PointerEvent) {
      if (useGame.getState().screen !== 'play') return;
      dragging = true;
      px = e.clientX;
      py = e.clientY;
      if (e.pointerType === 'mouse' && useGame.getState().prefs.lock && !document.pointerLockElement) {
        try {
          target.requestPointerLock?.()?.catch(() => {});
        } catch {}
      }
    }
    function up() {
      dragging = false;
    }
    function lock() {
      if (!document.pointerLockElement) pause();
    }
    function key(e: KeyboardEvent) {
      const s = useGame.getState();
      if (s.screen !== 'play' || s.panel) return;
      if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code))
        e.preventDefault();
      input.keys.add(e.code);
      if (e.code === 'Space' && !e.repeat) input.jump = true;
      if (e.code === 'KeyE' && s.target && !e.repeat) {
        chime();
        s.interact();
        input.reset();
      }
    }
    const release = (e: KeyboardEvent) => {
        input.keys.delete(e.code);
      },
      blur = () => {
        input.reset();
        pause();
      };
    document.addEventListener('pointerlockchange', lock);
    target.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', release);
    window.addEventListener('blur', blur);
    return () => {
      world.removeCharacterController(c);
      ctrl.current = null;
      window.removeEventListener('blur', blur);
      document.removeEventListener('pointerlockchange', lock);
      target.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', release);
    };
  }, [world, gl]);
  useBeforePhysicsStep(() => {
    const s = useGame.getState(),
      c = ctrl.current,
      b = body.current,
      coll = shape.current;
    if (!c || !b || !coll || s.screen !== 'play') return;
    const dt = 1 / 60,
      p = b.translation(),
      k = input.keys,
      v = vel.current;
    input.yaw += ((k.has('ArrowLeft') ? 1 : 0) - (k.has('ArrowRight') ? 1 : 0)) * dt * 1.7;
    let f = Number(k.has('KeyW') || k.has('ArrowUp')) - Number(k.has('KeyS') || k.has('ArrowDown')),
      r = Number(k.has('KeyD')) - Number(k.has('KeyA'));
    const len = Math.max(1, Math.hypot(f, r));
    f /= len;
    r /= len;
    const surface = river.surface(p.x, p.z);
    const immersion = MathUtils.clamp((surface - (p.y - 0.86)) / 1.72, 0, 1);
    const inWater = immersion > 0.015;
    const speed = (k.has('ShiftLeft') || k.has('ShiftRight') ? 5.85 : 2.32) * (1 - immersion * 0.56);
    const current = -0.65 * immersion;
    v.x = MathUtils.damp(
      v.x,
      (r * Math.cos(input.yaw) - f * Math.sin(input.yaw)) * speed +
        current * 0.143 * Math.cos(p.z * 0.055),
      12,
      dt,
    );
    v.z = MathUtils.damp(
      v.z,
      (-f * Math.cos(input.yaw) - r * Math.sin(input.yaw)) * speed + current,
      12,
      dt,
    );
    const acceleration = -20 + 34 * immersion - v.y * immersion * 4.4;
    if (input.jump && !jumpDelay.current && c.computedGrounded() && !inWater) jumpDelay.current = 7;
    const launch = jumpDelay.current > 0 && --jumpDelay.current === 0;
    v.y = launch ? 7 : input.jump && immersion > 0.32 ? 3.2 : Math.max(-20, v.y + acceleration * dt);
    if (inWater) {
      wakeClock.current += dt;
      if (!wet.current || (wakeClock.current > 0.3 && Math.hypot(v.x, v.z) > 0.28)) {
        river.disturb(p.x, p.z, !wet.current ? Math.min(1.65, 0.32 + Math.abs(v.y) * 0.19) : 0.42);
        if (!wet.current) step('water');
        wakeClock.current = 0;
      }
    }
    wet.current = inWater;
    input.jump = false;
    c.computeColliderMovement(coll, { x: v.x * dt, y: v.y * dt, z: v.z * dt });
    const d = c.computedMovement();
    if (c.computedGrounded() && v.y < 0) v.y = 0;
    b.setNextKinematicTranslation({
      x: MathUtils.clamp(p.x + d.x, -playLimit, playLimit),
      y: p.y + d.y,
      z: MathUtils.clamp(p.z + d.z, -playLimit, playLimit),
    });
    if (c.computedGrounded()) walk.current += Math.hypot(d.x, d.z);
    if (walk.current - lastStep.current > 1.72) {
      lastStep.current = walk.current;
      step(inWater ? 'water' : s.near ? 'stone' : 'earth');
    }
    if (++ticks.current % 10 === 0) {
      let nearest = zones[0] as (typeof zones)[number],
        dist = Infinity;
      for (const z of zones) {
        const d = Math.hypot(p.x - z.x, p.z - z.z);
        if (d < dist) {
          dist = d;
          nearest = z;
        }
      }
      const near = dist < 3.5 ? nearest : null;
      let target: Landmark | null = near;
      const next = objective(s.found, s.hasMap, s.won);
      if (
        next &&
        (next.form === 'chest' || next.form === 'treasure') &&
        Math.hypot(p.x - next.x, p.z - next.z) < 3.8
      )
        target = next;
      s.set({
        near,
        target,
        position: { x: p.x, z: p.z },
        region: target?.name ?? (dist < 9 ? nearest.name : regionAt(p.x, p.z)),
        heading: ((Math.round((-input.yaw * 180) / Math.PI) % 360) + 360) % 360,
      });
      environmentAudio(Math.abs(p.x - riverX(p.z)), near);
    }
  });
  useFrame((_, dt) => {
    if (body.current) {
      const p = body.current.translation();
      const v = vel.current,
        speed = Math.hypot(v.x, v.z),
        rig = cameraRig;
      const grounded = ctrl.current?.computedGrounded() ?? false;
      const onFoot = grounded || wet.current;
      explorer.root.position.set(p.x, p.y - 0.887, p.z);
      if (speed > 0.16) {
        const yaw = Math.atan2(-v.x, -v.z);
        const delta = yaw - explorer.root.rotation.y;
        explorer.root.rotation.y +=
          Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * 16));
      }
      explorer.animate(speed, onFoot, jumpDelay.current > 0, v.y, Math.min(dt, 0.09));
      if (useGame.getState().screen === 'reveal') {
        const targetYaw = Math.atan2(p.x - zones[1].x, p.z - zones[1].z + 2.1);
        input.yaw +=
          Math.atan2(Math.sin(targetYaw - input.yaw), Math.cos(targetYaw - input.yaw)) *
          (1 - Math.exp(-dt * 7));
        input.pitch = MathUtils.damp(input.pitch, 0.13, 6, dt);
      }
      rig.pivot.set(p.x, p.y + 0.49, p.z);
      rig.orbit.setFromEuler(
        rig.rotation.set(MathUtils.clamp(input.pitch, -1.09, 0.6), input.yaw, 0, 'YXZ'),
      );
      rig.offset.set(0.57, 0.34, 3.6).applyQuaternion(rig.orbit);
      const length = rig.offset.length();
      rig.offset.normalize();
      // Retract the follow camera before it enters a tree, a wall or the terrain.
      const ray = new rapier.Ray(rig.pivot, rig.offset);
      const hit = world.castRay(
        ray,
        length + 0.16,
        true,
        undefined,
        undefined,
        shape.current ?? undefined,
        body.current,
      );
      const safe = hit ? Math.max(0.4, hit.timeOfImpact - 0.19) : length;
      rig.distance = Math.min(safe, MathUtils.damp(rig.distance, safe, 8, dt));
      camera.position.copy(rig.pivot).addScaledVector(rig.offset, rig.distance);
      camera.position.y = Math.max(
        camera.position.y,
        groundAt(camera.position.x, camera.position.z) + 0.15,
        river.surface(camera.position.x, camera.position.z) + 0.14,
      );
      camera.quaternion.copy(rig.orbit);
    }
  });
  return (
    <>
      <primitive object={explorer.root} />
      <RigidBody
        ref={body}
        type="kinematicPosition"
        position={[spawn.x, groundAt(spawn.x, spawn.z) + 1.04, spawn.z]}
        colliders={false}
      >
        <CapsuleCollider ref={shape} args={[0.53, 0.33]} />
      </RigidBody>
    </>
  );
}
