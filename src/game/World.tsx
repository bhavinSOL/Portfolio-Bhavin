import {
  Component,
  Suspense,
  lazy,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import { Canvas, useFrame, useThree, useLoader } from '@react-three/fiber';
import { Physics, CuboidCollider, useRapier } from '@react-three/rapier';
import { SkyCycle } from './SkyCycle';
import { Wildlife } from './Wildlife';
import { TreasureSites } from './TreasureSites';
import { Sparkles, useGLTF } from '@react-three/drei';
import * as T from 'three';
import { useGame } from '../store';
import { createEnvironment } from './environment';
import { Player } from './Player';
import { River } from './River';
import { RiverSimulation } from './riverSimulation';
import { materialNames, materialUrls } from './assets';
import { zones, groundAt } from '../config/expedition';
const ranges = { Low: 16, Medium: 26, High: 40, Ultra: 55 };
const AmbientOcclusion = lazy(() => import('./AmbientOcclusion'));
const limits = { Low: 0.7, Medium: 1, High: 1.4, Ultra: 1.8 };
function Relics() {
  const group = useRef<T.Group>(null);
  useFrame(({ clock }) => {
    for (const [i, m] of (group.current?.children || []).entries()) {
      m.rotation.y = clock.elapsedTime * 0.46 + i;
      m.position.y = groundAt(zones[i].x, zones[i].z) + 1.445;
    }
  });
  return (
    <group ref={group}>
      {zones.map((z) => (
        <group key={z.id} position={[z.x, groundAt(z.x, z.z) + 1.445, z.z]}>
          <mesh position={[0, -0.27, 0]}>
            <cylinderGeometry args={[0.14, 0.22, 0.13, 12]} />
            <meshStandardMaterial color="#99784a" metalness={0.58} roughness={0.45} />
          </mesh>
          <mesh>
            <octahedronGeometry args={[0.27, 0]} />
            <meshStandardMaterial
              color="#dfbb70"
              metalness={0.6}
              roughness={0.24}
              emissive="#bc7f28"
              emissiveIntensity={2.1}
            />
          </mesh>
          <mesh rotation={[0.4, 0, 0.4]}>
            <torusGeometry args={[0.35, 0.013, 6, 32]} />
            <meshStandardMaterial color="#edd09b" emissive="#d2a557" emissiveIntensity={0.45} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
function LandscapeColliders({ env }: { env: ReturnType<typeof createEnvironment> }) {
  const { world, rapier } = useRapier();
  useLayoutEffect(() => {
    const descriptors = rapier.ColliderDesc;
    const terrain = world.createCollider(
      descriptors.trimesh(
        env.terrain.attributes.position.array as Float32Array,
        new Uint32Array(env.terrain.index!.array),
      ),
    );
    const shapes = [terrain];
    for (const b of env.boxes) {
      const desc = descriptors.cuboid(b.w / 2, b.h / 2, b.d / 2).setTranslation(b.x, b.y, b.z);
      desc.setRotation({ x: 0, y: Math.sin(b.rot / 2), z: 0, w: Math.cos(b.rot / 2) });
      shapes.push(world.createCollider(desc));
    }
    for (const t of env.trunks)
      shapes.push(
        world.createCollider(descriptors.cylinder(t.h / 2, t.r).setTranslation(t.x, t.y, t.z)),
      );
    return () => {
      for (const collider of shapes) if (collider.isValid()) world.removeCollider(collider, false);
    };
  }, [env, world, rapier]);
  return null;
}
const bundles = ['/models/expedition-leader.glb', '/models/rainforest.glb', '/models/trekking.glb'];
// Start all local assets together while the title screen is still up.
useGLTF.preload(bundles, false, true);
useLoader.preload(T.TextureLoader, materialUrls);
function Scene() {
  const [leader, forest, pack] = useGLTF(bundles, false, true);
  const textures = useLoader(T.TextureLoader, materialUrls);
  const images = useMemo(
    () =>
      Object.fromEntries(
        materialNames.map((name, i) => {
          textures[i].colorSpace =
            name.endsWith('nor_gl') || name.endsWith('Rough') ? T.NoColorSpace : T.SRGBColorSpace;
          return [name, textures[i]];
        }),
      ),
    [textures],
  );
  const env = useMemo(() => createEnvironment(images, forest.scene), [images, forest.scene]),
    river = useMemo(() => new RiverSimulation(), [env]),
    quality = useGame((s) => s.prefs.quality),
    found = useGame((s) => s.found),
    session = useGame((s) => s.session);
  const timing = useRef({ time: 0, count: 0 }),
    lastLod = useRef(-100),
    { gl, scene, camera, setDpr } = useThree();
  useEffect(() => {
    let cancelled = false;
    async function prepare() {
      if (useGame.getState().screen !== 'loading') return;
      scene.traverse((object) => {
        if (object instanceof T.Mesh) {
          const mats = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of mats)
            for (const map of [
              material.map,
              material.normalMap,
              material.roughnessMap,
              ...(material.userData.litter ?? []),
            ])
              if (map) gl.initTexture(map);
        }
      });
      try {
        await gl.compileAsync(scene, camera);
      } catch {
        gl.compile(scene, camera);
      }
      // Wait for actual frames at the restored position, including the instance uploads.
      for (let frame = 0; frame < 2; frame++)
        await new Promise((resolve) => requestAnimationFrame(resolve));
      if (!cancelled && useGame.getState().screen === 'loading')
        useGame.getState().set({ ready: true, screen: 'play' });
    }
    void prepare().catch(() => {
      if (!cancelled) switchToAtlas();
    });
    return () => {
      cancelled = true;
    };
  }, [env, session, gl, scene, camera]);
  useEffect(() => {
    setDpr(Math.min(devicePixelRatio, limits[quality]));
  }, [quality, setDpr]);
  useEffect(
    () => () => {
      const mats = new Set<T.Material>(),
        geos = new Set<T.BufferGeometry>();
      env.group.traverse((o) => {
        if (o instanceof T.Mesh) {
          geos.add(o.geometry);
          for (const geometry of o.userData.lod ?? []) geos.add(geometry);
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach((m) => mats.add(m));
          if (o instanceof T.InstancedMesh) o.dispose();
        }
      });
      mats.forEach((m) => {
        for (const v of Object.values(m)) if (v instanceof T.Texture) v.dispose();
        for (const t of m.userData.litter ?? []) t.dispose();
        m.dispose();
      });
      geos.forEach((g) => g.dispose());
    },
    [env],
  );
  useFrame(({ camera, clock }, dt) => {
    const stamp = clock.elapsedTime;
    env.scenery.update(camera, quality);
    env.door.position.y = T.MathUtils.damp(
      env.door.position.y,
      found.includes('workshop') ? -3.6 : 0,
      2.6,
      Math.min(dt, 0.15),
    );
    timing.current.time += dt;
    timing.current.count++;
    if (stamp - lastLod.current > 0.24) {
      lastLod.current = stamp;
      const horizon = quality === 'Low' ? 52 : quality === 'Medium' ? 65 : 80;
      for (const tile of env.tiles)
        tile.visible = tile.geometry.boundingSphere!.distanceToPoint(camera.position) < horizon + 4;
      env.group.children.forEach((m) => {
        if (m instanceof T.InstancedMesh) {
          const distance = m.boundingSphere!.center.distanceTo(camera.position);
          const local = m.userData.lowPlant;
          m.visible = distance < m.boundingSphere!.radius + (local ? ranges[quality] + 10 : horizon);
          if (m.userData.lod)
            m.geometry =
              m.userData.lod[quality === 'Low' || distance > m.boundingSphere!.radius + 12 ? 1 : 0];
          if (local) {
            m.count = Math.ceil(m.userData.capacity * (quality === 'Low' ? 0.8 : 1));
          }
        }
      });
    }
    if (timing.current.time > 1.5) {
      const fps = Math.round(timing.current.count / timing.current.time);
      useGame.getState().set({ frames: fps });
      const cap = Math.min(devicePixelRatio, limits[quality]),
        now = gl.getPixelRatio();
      if (fps < 28 && now > 0.65) setDpr(Math.max(0.65, now - 0.13));
      else if (fps > 55 && now < cap) setDpr(Math.min(cap, now + 0.04));
      timing.current = { time: 0, count: 0 };
    }
  });
  return (
    <>
      <SkyCycle basin={images.basin} />
      <TreasureSites bark={images.bark} />
      <Wildlife obstacles={env.trunks} />
      <primitive object={env.group} />
      <River simulation={river} basin={images.basin} bark={images.bark} />

      <Relics />
      {(quality === 'High' || quality === 'Ultra') && gl.extensions.has('EXT_color_buffer_float') && (
        <Suspense fallback={null}>
          <AmbientOcclusion />
        </Suspense>
      )}
      {quality !== 'Low' && (
        <Sparkles
          count={quality === 'Medium' ? 100 : 230}
          position={[-8, 3, 10]}
          scale={[100, 7, 95]}
          size={2.3}
          speed={0.24}
          opacity={0.82}
          color="#ffdc7b"
        />
      )}
      <LandscapeColliders env={env} />
      {!found.includes('workshop') && (
        <CuboidCollider
          args={[0.9, 1.7, 0.2]}
          position={[zones[1].x, groundAt(zones[1].x, zones[1].z) + 1.7, zones[1].z - 2.1]}
        />
      )}
      <Player river={river} asset={leader} pack={pack.scene} />
    </>
  );
}
function switchToAtlas() {
  useGame.getState().set({ screen: 'atlas', fallback: true, ready: true, near: null });
  if (document.pointerLockElement) document.exitPointerLock();
}
class RenderBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    switchToAtlas();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
export default function World() {
  const quality = useGame((s) => s.prefs.quality),
    screen = useGame((s) => s.screen);
  return (
    <RenderBoundary>
      <Canvas
        shadows={quality === 'Low' ? false : 'soft'}
        frameloop={
          screen === 'play' || screen === 'loading' || screen === 'reveal' || screen === 'unseal'
            ? 'always'
            : 'demand'
        }
        dpr={Math.min(devicePixelRatio, limits[quality])}
        gl={{ antialias: quality !== 'Low', powerPreference: 'high-performance', alpha: false }}
        camera={{ fov: 59, near: 0.08, far: 185 }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', () => {
            // Three.js releases the context deliberately when leaving gameplay.
            if (gl.domElement.isConnected && useGame.getState().screen !== 'intro') switchToAtlas();
          });
          gl.toneMapping = T.ACESFilmicToneMapping;
        }}
      >
        <Suspense fallback={null}>
          <Physics gravity={[0, -20, 0]} paused={screen !== 'play'} timeStep={1 / 60}>
            <Scene />
          </Physics>
        </Suspense>
      </Canvas>
    </RenderBoundary>
  );
}
