import { cityFoothill } from '@uav/shared';
import type { ReactNode } from 'react';

const map = cityFoothill;
const { width, depth } = map.bounds;

/**
 * Top-down 2D map drawn with SVG. SVG units are meters: x to the east, z to the south (north is up).
 * Put paths or markers as children, using the same (x, z) coordinates.
 */
export function MapView({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <svg viewBox={`${-width / 2} ${-depth / 2} ${width} ${depth}`} className={className}>
      <rect x={-width / 2} y={-depth / 2} width={width} height={depth} fill="#1e293b" />
      {/* Mountains: everything north of the mountain foot */}
      <rect x={-width / 2} y={-depth / 2} width={width} height={map.mountain.footZ + depth / 2} fill="#233b2c" />
      {map.roads.map((r, i) => (
        <line key={i} x1={r.from.x} y1={r.from.z} x2={r.to.x} y2={r.to.z} stroke="#334155" strokeWidth={r.width} />
      ))}
      {map.lakes.map((l, i) => (
        <circle key={i} cx={l.x} cy={l.z} r={l.r} fill="#1e4e79" />
      ))}
      {map.buildings.map((b) => (
        <rect key={b.id} x={b.x - b.w / 2} y={b.z - b.d / 2} width={b.w} height={b.d} fill="#475569" />
      ))}
      {map.pads.map((p) => (
        <circle key={p.id} cx={p.x} cy={p.z} r={p.r} fill={p.kind === 'launch' ? '#f0a030' : '#3cc47c'} />
      ))}
      {children}
    </svg>
  );
}
