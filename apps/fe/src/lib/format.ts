import type { FlightEndReason } from '@uav/shared';

export const formatDuration = (s: number) => {
  const total = Math.round(s);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

export const formatDistance = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${Math.round(m)} m`);

export const formatDate = (iso: string) => new Date(iso).toLocaleString();

const END_REASONS: Record<FlightEndReason, { label: string; color: string }> = {
  landed: { label: 'Landed', color: 'text-emerald-400' },
  battery: { label: 'Battery empty', color: 'text-amber-400' },
  crash_building: { label: 'Crashed: building', color: 'text-red-400' },
  crash_tree: { label: 'Crashed: tree', color: 'text-red-400' },
  crash_powerline: { label: 'Crashed: power line', color: 'text-red-400' },
  crash_terrain: { label: 'Crashed: terrain', color: 'text-red-400' },
  crash_uav: { label: 'Crashed: UAV', color: 'text-red-400' },
  out_of_bounds: { label: 'Out of bounds', color: 'text-red-400' },
  disconnect: { label: 'Disconnected', color: 'text-slate-400' },
  game_end: { label: 'Match ended', color: 'text-slate-400' },
};

export const endReasonInfo = (reason: FlightEndReason | null) =>
  reason ? END_REASONS[reason] : { label: 'In progress', color: 'text-sky-400' };
