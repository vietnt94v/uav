import { Line } from '@react-three/drei';
import type { MapData } from '@uav/shared';
import { PALETTE } from './palette.ts';

/** Draw bot routes to check the layout */
export function Routes({ map }: { map: MapData }) {
  return (
    <>
      {map.routes.map((r) => {
        const pts = r.waypoints.map((p) => [p.x, p.y, p.z] as [number, number, number]);
        if (r.loop && pts[0]) pts.push(pts[0]);
        return <Line key={r.id} points={pts} color={PALETTE.route} lineWidth={2} dashed dashSize={6} gapSize={4} />;
      })}
    </>
  );
}
