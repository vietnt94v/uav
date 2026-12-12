import { useMemo } from 'react';
import * as THREE from 'three';
import { terrainHeight, type MapData } from '@uav/shared';
import { PALETTE } from './palette.ts';

/** Ground beyond the map bounds so the horizon has no gaps */
const MARGIN = 600;
const CELL = 10;

export function Terrain({ map }: { map: MapData }) {
  const geometry = useMemo(() => {
    const size = map.bounds.width + MARGIN * 2;
    const seg = Math.round(size / CELL);
    const g = new THREE.PlaneGeometry(size, size, seg, seg);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, terrainHeight(map.mountain, pos.getX(i), pos.getZ(i)));
    }
    // Low-poly: split vertices so each triangle has one flat color
    const flat = g.toNonIndexed();
    g.dispose();
    const p = flat.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(p.count * 3);
    const grass = new THREE.Color(PALETTE.grass);
    const grassDark = new THREE.Color(PALETTE.grassDark);
    const rock = new THREE.Color(PALETTE.rock);
    const snow = new THREE.Color(PALETTE.snow);
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i += 3) {
      const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
      const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
      const z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      const jitter = (Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
      if (y > 150) c.copy(snow);
      else if (y > 95) c.copy(rock);
      else if (y > 2) c.copy(grassDark).lerp(rock, y / 95);
      else c.copy(grass).lerp(grassDark, Math.abs(jitter) * 0.25);
      for (let k = 0; k < 3; k++) colors.set([c.r, c.g, c.b], (i + k) * 3);
    }
    flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    flat.computeVertexNormals();
    return flat;
  }, [map]);

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors flatShading roughness={1} />
    </mesh>
  );
}
