import { useFrame } from '@react-three/fiber';
import { cityFoothill, terrainHeight } from '@uav/shared';
import { memo, useRef, useState } from 'react';
import { type Group, Quaternion, Vector3 } from 'three';
import { useShallow } from 'zustand/react/shallow';
import { usePlayStore } from '@/play/playStore';
import { MapScene } from '@/scene/MapScene';

const map = cityFoothill;
const UP = new Vector3(0, 1, 0);
/** Camera position relative to my UAV: 3m above, 8m behind */
const CAMERA_OFFSET = new Vector3(0, 3, 8);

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
  return (
    <group ref={ref} position={[start.x, start.y, start.z]} rotation={[0, start.yaw, 0]}>
      <mesh position={[0, r * 0.4, 0]} castShadow>
        <boxGeometry args={[r * 0.8, r * 0.4, r * 1.2]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <mesh key={`${x},${z}`} position={[x * r * 0.7, r * 0.65, z * r * 0.7]} castShadow>
            <cylinderGeometry args={[r * 0.45, r * 0.45, r * 0.08]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
        )),
      )}
    </group>
  );
}
