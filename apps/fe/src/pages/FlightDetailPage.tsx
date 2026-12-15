import { useQuery } from '@tanstack/react-query';
import type { Flight, FlightPath } from '@uav/shared';
import { Link, useParams } from 'react-router';
import { MapView } from '@/components/MapView';
import { Stat } from '@/components/Stat';
import { ErrorMessage, Loading } from '@/components/States';
import { api } from '@/lib/api';
import { endReasonInfo, formatDate, formatDistance, formatDuration } from '@/lib/format';

export function FlightDetailPage() {
  const { flightId } = useParams();
  const flight = useQuery({ queryKey: ['flights', flightId], queryFn: () => api<Flight>(`/flights/${flightId}`) });
  const path = useQuery({
    queryKey: ['flights', flightId, 'path'],
    queryFn: () => api<FlightPath>(`/flights/${flightId}/path`),
  });

  if (flight.isPending) return <Loading />;
  if (flight.error) return <ErrorMessage error={flight.error} />;

  const f = flight.data;
  const result = endReasonInfo(f.endReason);
  const points = path.data?.points ?? [];
  const first = points[0];
  const last = points.at(-1);

  return (
    <div className="space-y-6">
      <Link to="/history" className="text-sm text-sky-400 hover:underline">
        ← Flight history
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">
          {f.uavCode} · {f.modelId}
        </h1>
        <p className="text-slate-400">
          {formatDate(f.startedAt)} · <span className={result.color}>{result.label}</span>
        </p>
      </div>

      <div className="grid grid-cols-3 gap-4 md:grid-cols-5">
        <Stat label="Distance" value={formatDistance(f.distanceM)} />
        <Stat label="Duration" value={formatDuration(f.durationS)} />
        <Stat label="Avg speed" value={`${f.avgSpeed.toFixed(1)} m/s`} />
        <Stat label="Max speed" value={`${f.maxSpeed.toFixed(1)} m/s`} />
        <Stat label="Max altitude" value={`${Math.round(f.maxAlt)} m`} />
      </div>

      {path.error && <ErrorMessage error={path.error} />}
      <MapView className="mx-auto w-full max-w-2xl rounded-lg">
        <polyline
          points={points.map((p) => `${p.x},${p.z}`).join(' ')}
          fill="none"
          stroke="#f97316"
          strokeWidth={3}
          strokeLinejoin="round"
        />
        {first && <circle cx={first.x} cy={first.z} r={8} fill="#22c55e" />}
        {last && <circle cx={last.x} cy={last.z} r={8} fill="#ef4444" />}
      </MapView>
    </div>
  );
}
