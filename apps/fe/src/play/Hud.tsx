import { cityFoothill, terrainHeight } from '@uav/shared';
import type { SimUav } from '@/play/mockSim';

/** Compass heading in degrees: 0 = north, 90 = east */
const heading = (yaw: number) => Math.round((((-yaw * 180) / Math.PI) % 360) + 360) % 360;

export function Hud({ uav }: { uav: SimUav }) {
  const altitude = uav.y - terrainHeight(cityFoothill.mountain, uav.x, uav.z);
  const batteryColor = uav.battery > 50 ? 'text-emerald-400' : uav.battery > 20 ? 'text-amber-400' : 'text-red-400';

  return (
    <div className="grid grid-cols-6 gap-4 rounded-lg bg-slate-900/80 px-4 py-3 text-center">
      <HudItem label="Altitude" value={`${altitude.toFixed(1)} m`} />
      <HudItem label="Speed" value={`${uav.speed.toFixed(1)} m/s`} />
      <HudItem label="Battery" value={`${Math.ceil(uav.battery)}%`} className={batteryColor} />
      <HudItem label="Heading" value={`${heading(uav.yaw)}°`} />
      <HudItem label="Position x / y / z" value={`${Math.round(uav.x)} / ${Math.round(uav.y)} / ${Math.round(uav.z)}`} />
      <HudItem label="Status" value={uav.status} />
    </div>
  );
}

function HudItem({ label, value, className = '' }: { label: string; value: string; className?: string }) {
  return (
    <div>
      <p className="text-xs text-slate-400">{label}</p>
      <p className={`font-mono text-lg ${className}`}>{value}</p>
    </div>
  );
}
