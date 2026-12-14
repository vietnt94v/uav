import { endReasonInfo } from '@/lib/format';
import type { SimUav } from '@/play/mockSim';

/** Shown when my UAV crashes or runs out of battery. A crash eliminates the player for the rest of the match. */
export function EndScreen({ uav, onLeave }: { uav: SimUav; onLeave: () => void }) {
  const reason = endReasonInfo(uav.status === 'battery_dead' ? 'battery' : uav.crashReason);
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/60">
      <div className="card space-y-3 text-center">
        <h2 className="text-2xl font-semibold text-red-400">Eliminated</h2>
        <p className={reason.color}>{reason.label}</p>
        <button className="btn" onClick={onLeave}>
          Leave match
        </button>
      </div>
    </div>
  );
}
