import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { wireSpanPoints, type MapData } from '@uav/shared';
import { applyInstances, type InstanceSpec } from './instancing.ts';
import { PALETTE } from './palette.ts';

const WIRE_SEGMENTS = 16;

export function PowerLines({ map }: { map: MapData }) {
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const armRef = useRef<THREE.InstancedMesh>(null);

  const { poles, arms, wireGeometry } = useMemo(() => {
    const poles: InstanceSpec[] = [];
    const arms: InstanceSpec[] = [];
    const verts: number[] = [];
    for (const line of map.powerLines) {
      const spread = Math.max(...line.wireOffsets.map(Math.abs)) * 2 + 0.6;
      line.poles.forEach((p, i) => {
        poles.push({ position: [p.x, p.y + line.poleHeight / 2, p.z], scale: [1, line.poleHeight, 1], color: PALETTE.pole });
        // Cross-arm perpendicular to the line
        const next = line.poles[i + 1] ?? line.poles[i - 1]!;
        const angle = Math.atan2(next.x - p.x, next.z - p.z);
        arms.push({ position: [p.x, p.y + line.poleHeight - 0.5, p.z], scale: [spread, 0.25, 0.25], rotationY: angle, color: PALETTE.pole });
      });
      for (let s = 0; s + 1 < line.poles.length; s++) {
        for (const off of line.wireOffsets) {
          const pts = wireSpanPoints(line, s, off, WIRE_SEGMENTS);
          for (let k = 0; k + 1 < pts.length; k++) {
            const a = pts[k]!;
            const b = pts[k + 1]!;
            verts.push(a.x, a.y, a.z, b.x, b.y, b.z);
          }
        }
      }
    }
    const wireGeometry = new THREE.BufferGeometry();
    wireGeometry.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    return { poles, arms, wireGeometry };
  }, [map]);

  useLayoutEffect(() => {
    if (poleRef.current) applyInstances(poleRef.current, poles);
    if (armRef.current) applyInstances(armRef.current, arms);
  }, [poles, arms]);

  return (
    <>
      <instancedMesh ref={poleRef} args={[undefined, undefined, poles.length]} castShadow>
        <cylinderGeometry args={[0.2, 0.3, 1, 6]} />
        <meshStandardMaterial flatShading />
      </instancedMesh>
      <instancedMesh ref={armRef} args={[undefined, undefined, arms.length]} castShadow>
        <boxGeometry />
        <meshStandardMaterial flatShading />
      </instancedMesh>
      {/* Thin wires, hard to see from afar: an intentional "trap" when flying along the highway */}
      <lineSegments geometry={wireGeometry}>
        <lineBasicMaterial color={PALETTE.wire} />
      </lineSegments>
    </>
  );
}
