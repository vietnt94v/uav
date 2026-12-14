import { MapView } from '@/components/MapView';
import type { SimUav } from '@/play/mockSim';

/** Top-down map with every UAV; mine is the arrow, the circle is my radar range. */
export function Minimap({ uavs }: { uavs: SimUav[] }) {
  const me = uavs.find((u) => u.isMe);
  return (
    <MapView className="h-64 w-64 rounded-lg border border-slate-700">
      {me && <circle cx={me.x} cy={me.z} r={me.model.radarRadius} fill="#38bdf8" fillOpacity={0.08} stroke="#38bdf8" />}
      {uavs
        .filter((u) => !u.isMe)
        .map((u) => (
          <circle key={u.id} cx={u.x} cy={u.z} r={8} fill={u.status === 'flying' ? '#ff4fa3' : '#64748b'} />
        ))}
      {me && (
        // SVG rotation is clockwise, yaw is counterclockwise
        <polygon
          points="0,-16 10,12 -10,12"
          fill="#38bdf8"
          transform={`translate(${me.x} ${me.z}) rotate(${(-me.yaw * 180) / Math.PI})`}
        />
      )}
    </MapView>
  );
}
