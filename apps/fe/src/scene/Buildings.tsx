import { useLayoutEffect, useMemo, useRef } from 'react';
import type * as THREE from 'three';
import type { MapData } from '@uav/shared';
import { applyInstances, pick, type InstanceSpec } from './instancing.ts';
import { PALETTE } from './palette.ts';

/** Mái nhà dân nằm trong chiều cao h của khối va chạm, để hình vẽ khớp với va chạm ở BE */
const HOUSE_ROOF_H = 3;

export function Buildings({ map }: { map: MapData }) {
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const roofRef = useRef<THREE.InstancedMesh>(null);

  const { bodies, roofs } = useMemo(() => {
    const bodies: InstanceSpec[] = [];
    const roofs: InstanceSpec[] = [];
    map.buildings.forEach((b, i) => {
      const color = pick(PALETTE[b.kind], i);
      if (b.kind === 'house') {
        const bodyH = b.h - HOUSE_ROOF_H;
        bodies.push({ position: [b.x, bodyH / 2, b.z], scale: [b.w, bodyH, b.d], color });
        roofs.push({
          position: [b.x, bodyH + HOUSE_ROOF_H / 2, b.z],
          scale: [b.w, HOUSE_ROOF_H, b.d],
          color: pick(['#9b4a3c', '#7d3f35', '#a85b45'], i),
        });
      } else {
        bodies.push({ position: [b.x, b.h / 2, b.z], scale: [b.w, b.h, b.d], color });
      }
    });
    return { bodies, roofs };
  }, [map]);

  useLayoutEffect(() => {
    if (bodyRef.current) applyInstances(bodyRef.current, bodies);
    if (roofRef.current) applyInstances(roofRef.current, roofs);
  }, [bodies, roofs]);

  return (
    <>
      <instancedMesh ref={bodyRef} args={[undefined, undefined, bodies.length]} castShadow receiveShadow>
        <boxGeometry />
        <meshStandardMaterial flatShading roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={roofRef} args={[undefined, undefined, roofs.length]} castShadow>
        {/* Chóp 4 cạnh xoay 45° trong geometry để cạnh đáy song song tường, phủ vừa hộp 1x1 */}
        <coneGeometry args={[Math.SQRT1_2, 1, 4, 1, false, Math.PI / 4]} />
        <meshStandardMaterial flatShading roughness={0.9} />
      </instancedMesh>
    </>
  );
}
