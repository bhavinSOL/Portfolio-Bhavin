import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { chest, treasure, groundAt, easternTrail } from '../config/expedition';
import { useGame } from '../store';

function Chest({ final, bark }: { final: boolean; bark: T.Texture }) {
  const site = final ? treasure : chest,
    lid = useRef<T.Group>(null);
  const unlocked = useGame((s) => (final ? s.hasMap : s.found.length === 6)),
    open = useGame((s) => (final ? s.won : s.hasMap));
  useFrame((_, dt) => {
    if (lid.current)
      lid.current.rotation.x = T.MathUtils.damp(lid.current.rotation.x, open ? -1.77 : 0, 4, dt);
  });
  const trim = '#c4a05c';
  return (
    <group position={[site.x, groundAt(site.x, site.z) - 0.07, site.z]} name={site.name}>
      <mesh castShadow position={[0, 0.33, 0]}>
        <boxGeometry args={[1.5, 0.68, 0.97]} />
        <meshStandardMaterial map={bark} color="#ad8555" />
      </mesh>
      <group ref={lid} position={[0, 0.675, -0.48]}>
        <mesh castShadow position={[0, 0.12, 0.48]}>
          <boxGeometry args={[1.52, 0.25, 1]} />
          <meshStandardMaterial map={bark} color="#ca9861" />
        </mesh>
        {[-0.58, 0.58].map((x) => (
          <mesh key={x} position={[x, 0.12, 0.48]}>
            <boxGeometry args={[0.087, 0.27, 1.025]} />
            <meshStandardMaterial color={trim} metalness={0.65} roughness={0.4} />
          </mesh>
        ))}
      </group>
      {[-0.58, 0.58].map((x) => (
        <mesh key={x} position={[x, 0.33, 0]}>
          <boxGeometry args={[0.088, 0.69, 1]} />
          <meshStandardMaterial color={trim} metalness={0.6} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 0.53, 0.51]}>
        <boxGeometry args={[0.23, 0.24, 0.05]} />
        <meshStandardMaterial
          color={trim}
          emissive="#ff9d32"
          emissiveIntensity={unlocked ? 1.6 : 0.04}
        />
      </mesh>
      {open && (
        <group position={[0, 0.68, 0]}>
          <mesh rotation={final ? [0, 0, 0] : [0, 0, Math.PI / 2]} position={[0, 0.085, 0]}>
            {final ? (
              <icosahedronGeometry args={[0.29, 1]} />
            ) : (
              <cylinderGeometry args={[0.083, 0.083, 0.82, 24]} />
            )}
            <meshStandardMaterial
              color={final ? '#ffd366' : '#eed49e'}
              emissive={final ? '#ff8a11' : '#bb762b'}
              emissiveIntensity={final ? 2.4 : 0.54}
            />
          </mesh>
          {final &&
            Array.from({ length: 22 }, (_, i) => (
              <mesh
                key={i}
                position={[
                  Math.sin(i * 2.4) * 0.56,
                  0.026 + Math.sin(i) * 0.013,
                  Math.cos(i * 1.5) * 0.38,
                ]}
              >
                <cylinderGeometry args={[0.082, 0.082, 0.032, 10]} />
                <meshStandardMaterial color="#edb74a" metalness={0.5} emissive="#884718" />
              </mesh>
            ))}
        </group>
      )}
    </group>
  );
}
export function TreasureSites({ bark }: { bark: T.Texture }) {
  const gotMap = useGame((s) => s.hasMap);
  return (
    <>
      <Chest final={false} bark={bark} />
      <Chest final bark={bark} />
      {easternTrail.slice(1, -1).map((point, i) => {
        if (i === 1) return null;
        const x = point.x + 2.1,
          z = point.z;
        return (
          <group key={i} position={[x, groundAt(x, z), z]}>
            <mesh position={[0, 0.61, 0]} castShadow>
              <cylinderGeometry args={[0.095, 0.16, 1.57, 8]} />
              <meshStandardMaterial map={bark} />
            </mesh>
            <mesh position={[0, 1.49, 0]}>
              <octahedronGeometry args={[0.19]} />
              <meshStandardMaterial
                color="#c48c49"
                emissive="#ffa338"
                emissiveIntensity={gotMap ? 2 : 0.15}
              />
            </mesh>
          </group>
        );
      })}
    </>
  );
}
