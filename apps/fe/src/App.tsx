import { useState } from 'react';
import { cityFoothill } from '@uav/shared';
import { MapScene } from './scene/MapScene.tsx';

const LEGEND: { color: string; label: string }[] = [
  { color: '#f0a030', label: 'Bãi cất cánh (5)' },
  { color: '#3cc47c', label: 'Trạm sạc (2)' },
  { color: '#ff4fa3', label: 'Lộ trình bot' },
];

export function App() {
  const [showRoutes, setShowRoutes] = useState(true);
  const map = cityFoothill;

  return (
    <div className="relative h-full w-full">
      <MapScene map={map} showRoutes={showRoutes} />

      <div className="pointer-events-none absolute left-4 top-4 w-72 rounded-lg bg-slate-900/75 p-4 text-sm text-slate-100 shadow-lg backdrop-blur">
        <h1 className="text-base font-semibold">{map.name}</h1>
        <p className="mt-1 text-slate-300">
          {map.bounds.width}m × {map.bounds.depth}m · trần bay {map.bounds.ceiling}m
        </p>
        <p className="text-slate-300">
          {map.buildings.length} tòa nhà · {map.trees.length} cây · {map.routes.length} lộ trình
        </p>
        <ul className="mt-3 space-y-1">
          {LEGEND.map((l) => (
            <li key={l.label} className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded-full" style={{ background: l.color }} />
              {l.label}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-400">Chuột trái: xoay · Chuột phải: kéo · Cuộn: phóng to</p>
        <label className="pointer-events-auto mt-3 flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={showRoutes} onChange={(e) => setShowRoutes(e.target.checked)} />
          Hiện lộ trình bot
        </label>
      </div>
    </div>
  );
}
