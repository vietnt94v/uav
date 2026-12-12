import { OrbitControls, Sky } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import type { MapData } from '@uav/shared';
import { Buildings } from './Buildings.tsx';
import { Ground } from './Ground.tsx';
import { PALETTE } from './palette.ts';
import { PowerLines } from './PowerLines.tsx';
import { Routes } from './Routes.tsx';
import { Terrain } from './Terrain.tsx';
import { Trees } from './Trees.tsx';

const SUN: [number, number, number] = [300, 400, 200];
const SHADOW_EXTENT = 600;

interface Props {
  map: MapData;
  showRoutes: boolean;
}

/** 3D map scene with a free camera to inspect the layout (map view mode) */
export function MapScene({ map, showRoutes }: Props) {
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ position: [-420, 260, 620], fov: 55, near: 0.5, far: 4000 }}>
      <color attach="background" args={[PALETTE.sky]} />
      <fog attach="fog" args={[PALETTE.fog, 700, 2200]} />
      <Sky sunPosition={SUN} turbidity={4} rayleigh={1.2} />
      <hemisphereLight args={['#dfefff', '#6b7f5a', 0.9]} />
      <directionalLight
        position={SUN}
        intensity={2.2}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0005}
        shadow-camera-left={-SHADOW_EXTENT}
        shadow-camera-right={SHADOW_EXTENT}
        shadow-camera-top={SHADOW_EXTENT}
        shadow-camera-bottom={-SHADOW_EXTENT}
        shadow-camera-near={10}
        shadow-camera-far={1500}
      />

      <Terrain map={map} />
      <Ground map={map} />
      <Buildings map={map} />
      <Trees map={map} />
      <PowerLines map={map} />
      {showRoutes && <Routes map={map} />}

      <OrbitControls makeDefault target={[0, 20, 0]} maxPolarAngle={Math.PI / 2.05} minDistance={10} maxDistance={1600} />
    </Canvas>
  );
}
