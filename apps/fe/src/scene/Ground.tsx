import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { MapData } from '@uav/shared';
import { applyInstances, type InstanceSpec } from './instancing.ts';
import { PALETTE } from './palette.ts';

/** Roads, lake, pads: flat planes on the ground, no collision */
export function Ground({ map }: { map: MapData }) {
  const roadRef = useRef<THREE.InstancedMesh>(null);
  const markRef = useRef<THREE.InstancedMesh>(null);

  const { roads, marks } = useMemo(() => {
    const roads: InstanceSpec[] = [];
    const marks: InstanceSpec[] = [];
    for (const r of map.roads) {
      const dx = r.to.x - r.from.x;
      const dz = r.to.z - r.from.z;
      // Extend by half the width so intersections are seamless
      const len = Math.hypot(dx, dz) + r.width;
      const angle = Math.atan2(dx, dz);
      const cx = (r.from.x + r.to.x) / 2;
      const cz = (r.from.z + r.to.z) / 2;
      const hw = r.kind === 'highway';
      roads.push({
        position: [cx, hw ? 0.06 : 0.04, cz],
        scale: [r.width, 0.1, len],
        rotationY: angle,
        color: hw ? PALETTE.highway : PALETTE.street,
      });
      if (hw) {
        // Dashed center line
        const n = Math.floor(len / 12);
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n;
          marks.push({
            position: [r.from.x + dx * t, 0.12, r.from.z + dz * t],
            scale: [0.3, 0.02, 5],
            rotationY: angle,
            color: PALETTE.laneMark,
          });
        }
      }
    }
    return { roads, marks };
  }, [map]);

  useLayoutEffect(() => {
    if (roadRef.current) applyInstances(roadRef.current, roads);
    if (markRef.current) applyInstances(markRef.current, marks);
  }, [roads, marks]);

  return (
    <>
      <instancedMesh ref={roadRef} args={[undefined, undefined, roads.length]} receiveShadow>
        <boxGeometry />
        <meshStandardMaterial roughness={1} />
      </instancedMesh>
      <instancedMesh ref={markRef} args={[undefined, undefined, marks.length]}>
        <boxGeometry />
        <meshBasicMaterial />
      </instancedMesh>
      {map.lakes.map((l, i) => (
        <mesh key={i} position={[l.x, 0.08, l.z]} rotation-x={-Math.PI / 2} receiveShadow>
          <circleGeometry args={[l.r, 20]} />
          <meshStandardMaterial color={PALETTE.water} roughness={0.2} metalness={0.1} flatShading />
        </mesh>
      ))}
      {map.pads.map((p) => (
        <group key={p.id} position={[p.x, p.y + 0.1, p.z]}>
          <mesh rotation-x={-Math.PI / 2} receiveShadow>
            <ringGeometry args={[p.r * 0.75, p.r, 24]} />
            <meshBasicMaterial color={p.kind === 'launch' ? PALETTE.padLaunch : PALETTE.padCharge} side={THREE.DoubleSide} />
          </mesh>
          <mesh rotation-x={-Math.PI / 2} position-y={-0.02}>
            <circleGeometry args={[p.r * 0.75, 24]} />
            <meshStandardMaterial color="#3a3f47" />
          </mesh>
          {/* Marker pole so it is easy to spot from afar */}
          <mesh position-y={4}>
            <cylinderGeometry args={[0.15, 0.15, 8, 6]} />
            <meshBasicMaterial color={p.kind === 'launch' ? PALETTE.padLaunch : PALETTE.padCharge} transparent opacity={0.7} />
          </mesh>
        </group>
      ))}
    </>
  );
}
