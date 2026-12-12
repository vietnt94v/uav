import { useLayoutEffect, useMemo, useRef } from 'react';
import type * as THREE from 'three';
import type { MapData } from '@uav/shared';
import { applyInstances, pick, type InstanceSpec } from './instancing.ts';
import { PALETTE } from './palette.ts';

const TRUNK_RATIO = 0.3;

export function Trees({ map }: { map: MapData }) {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const pineRef = useRef<THREE.InstancedMesh>(null);
  const roundRef = useRef<THREE.InstancedMesh>(null);

  const { trunks, pines, rounds } = useMemo(() => {
    const trunks: InstanceSpec[] = [];
    const pines: InstanceSpec[] = [];
    const rounds: InstanceSpec[] = [];
    map.trees.forEach((t, i) => {
      const trunkH = t.h * TRUNK_RATIO;
      // Sink the base 1m so trees do not float on slopes
      trunks.push({ position: [t.x, t.baseY + trunkH / 2 - 0.5, t.z], scale: [0.5, trunkH + 1, 0.5], color: PALETTE.trunk });
      const crownH = t.h - trunkH;
      const rot = (i * 2.399) % (Math.PI * 2);
      if (t.kind === 'pine') {
        pines.push({ position: [t.x, t.baseY + trunkH + crownH / 2, t.z], scale: [t.r, crownH, t.r], rotationY: rot, color: pick(PALETTE.pine, i) });
      } else {
        rounds.push({ position: [t.x, t.baseY + trunkH + crownH / 2, t.z], scale: [t.r, crownH / 2, t.r], rotationY: rot, color: pick(PALETTE.round, i) });
      }
    });
    return { trunks, pines, rounds };
  }, [map]);

  useLayoutEffect(() => {
    if (trunkRef.current) applyInstances(trunkRef.current, trunks);
    if (pineRef.current) applyInstances(pineRef.current, pines);
    if (roundRef.current) applyInstances(roundRef.current, rounds);
  }, [trunks, pines, rounds]);

  return (
    <>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, trunks.length]} castShadow>
        <cylinderGeometry args={[0.5, 0.6, 1, 5]} />
        <meshStandardMaterial flatShading roughness={1} />
      </instancedMesh>
      <instancedMesh ref={pineRef} args={[undefined, undefined, pines.length]} castShadow>
        <coneGeometry args={[1, 1, 6]} />
        <meshStandardMaterial flatShading roughness={1} />
      </instancedMesh>
      <instancedMesh ref={roundRef} args={[undefined, undefined, rounds.length]} castShadow>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial flatShading roughness={1} />
      </instancedMesh>
    </>
  );
}
