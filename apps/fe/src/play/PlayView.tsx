import { useFrame } from '@react-three/fiber';
import { cityFoothill, terrainHeight } from '@uav/shared';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { BufferAttribute, BufferGeometry, type Group, Line, LineBasicMaterial, Quaternion, Vector3 } from 'three';
import { useShallow } from 'zustand/react/shallow';
import { usePlayStore } from '@/play/playStore';
import { MapScene } from '@/scene/MapScene';

const map = cityFoothill;
const UP = new Vector3(0, 1, 0);
/** Camera position relative to my UAV: 3m above, 8m behind */
const CAMERA_OFFSET = new Vector3(0, 3, 8);
/** Propeller speed while flying (rad/s) */
const PROP_SPIN = 60;
/** Trail: a new point every 1m flown, up to 20km of flight */
const TRAIL_STEP = 1;
const TRAIL_MAX_POINTS = 20_000;
/** Rotor corners in order front-left, front-right, back-right, back-left; diagonal rotors spin the same way */
const ROTORS: [number, number][] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

const getUav = (id: string) => usePlayStore.getState().uavs.find((u) => u.id === id);

/** 3D view of the match. memo: PlayPage re-renders on every tick, the map must not. */
export const PlayView = memo(function PlayView() {
  const ids = usePlayStore(useShallow((s) => s.uavs.map((u) => u.id)));
  return (
    <MapScene map={map} showRoutes={false}>
      {ids.map((id) => (
        <Drone key={id} id={id} />
      ))}
    </MapScene>
  );
});

/** One UAV. Moves smoothly between simulation ticks; the camera follows mine. */
function Drone({ id }: { id: string }) {
  const ref = useRef<Group>(null);
  const rotors = useRef<(Group | null)[]>([]);
  const trail = useTrail();
  const [start] = useState(() => getUav(id)); // starting position only
  // A bot UAV becomes mine when I pick it mid-match, so read these from the store
  const isMe = usePlayStore((s) => s.uavs.find((u) => u.id === id)?.isMe);
  const model = usePlayStore((s) => s.uavs.find((u) => u.id === id)?.model);

  useFrame(({ camera }, dt) => {
    const uav = getUav(id);
    const group = ref.current;
    if (!uav || !group) return;

    const smooth = 1 - Math.exp(-12 * dt);
    group.position.lerp(new Vector3(uav.x, uav.y, uav.z), smooth);
    group.quaternion.slerp(new Quaternion().setFromAxisAngle(UP, uav.yaw), smooth);

    // Propellers spin only while flying; neighbours turn opposite ways like a real quadcopter
    if (uav.status === 'flying') {
      rotors.current.forEach((p, i) => p && (p.rotation.y += (i % 2 === 0 ? 1 : -1) * PROP_SPIN * dt));
      trail.add(uav.x, uav.y, uav.z);
    }

    if (uav.isMe) {
      camera.position.copy(CAMERA_OFFSET).applyQuaternion(group.quaternion).add(group.position);
      // Keep the camera above the mountain slope
      const ground = terrainHeight(map.mountain, camera.position.x, camera.position.z);
      camera.position.y = Math.max(camera.position.y, ground + 1);
      camera.lookAt(group.position.x, group.position.y + 1, group.position.z);
    }
  });

  if (!start || !model) return null;
  const r = model.colliderRadius;
  const color = isMe ? '#38bdf8' : '#ff4fa3';
  trail.line.material.color.set(color);
  return (
    <>
      <primitive object={trail.line} />
      <group ref={ref} position={[start.x, start.y, start.z]} rotation={[0, start.yaw, 0]}>
        <mesh position={[0, r * 0.4, 0]} castShadow>
          <boxGeometry args={[r * 0.8, r * 0.4, r * 1.2]} />
          <meshStandardMaterial color={color} />
        </mesh>
        {ROTORS.map(([x, z], i) => (
          <group
            key={i}
            ref={(g) => {
              rotors.current[i] = g;
            }}
            position={[x * r * 0.7, r * 0.7, z * r * 0.7]}
          >
            {/* Two crossed blades */}
            <mesh castShadow>
              <boxGeometry args={[r * 0.9, r * 0.03, r * 0.1]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
              <boxGeometry args={[r * 0.9, r * 0.03, r * 0.1]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
          </group>
        ))}
      </group>
    </>
  );
}

/**
 * Thin line along the path flown. Kept for the whole flight.
 * The buffer is allocated once; each new point only moves the draw range.
 */
function useTrail() {
  const line = useMemo(() => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(TRAIL_MAX_POINTS * 3), 3));
    geometry.setDrawRange(0, 0);
    const l = new Line(geometry, new LineBasicMaterial());
    l.frustumCulled = false; // bounds change as points are added
    return l;
  }, []);
  // Free GPU memory when the UAV leaves the scene
  useEffect(() => () => (line.geometry.dispose(), line.material.dispose()), [line]);
  const count = useRef(0);
  const last = useRef(new Vector3(Infinity, 0, 0));

  const add = (x: number, y: number, z: number) => {
    if (count.current >= TRAIL_MAX_POINTS || last.current.distanceTo(new Vector3(x, y, z)) < TRAIL_STEP) return;
    last.current.set(x, y, z);
    const positions = line.geometry.getAttribute('position') as BufferAttribute;
    positions.setXYZ(count.current, x, y, z);
    positions.needsUpdate = true;
    count.current++;
    line.geometry.setDrawRange(0, count.current);
  };
  return { line, add };
}
