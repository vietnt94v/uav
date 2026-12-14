import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { Flight, FlightStats, Page } from '@uav/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { Pagination } from '@/components/Pagination';
import { Stat } from '@/components/Stat';
import { Empty, ErrorMessage, Loading } from '@/components/States';
import { api } from '@/lib/api';
import { endReasonInfo, formatDate, formatDistance, formatDuration } from '@/lib/format';

const LIMIT = 20;

/** Strava-style list of my flights. */
export function HistoryPage() {
  const [page, setPage] = useState(1);
  const stats = useQuery({ queryKey: ['me', 'stats'], queryFn: () => api<FlightStats>('/me/stats') });
  const flights = useQuery({
    queryKey: ['me', 'flights', page],
    queryFn: () => api<Page<Flight>>(`/me/flights?page=${page}&limit=${LIMIT}`),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Flight history</h1>

      {stats.data && (
        <div className="grid grid-cols-3 gap-4 md:grid-cols-6">
          <Stat label="Flights" value={stats.data.flights} />
          <Stat label="Distance" value={formatDistance(stats.data.totalDistanceM)} />
          <Stat label="Flight time" value={formatDuration(stats.data.totalDurationS)} />
          <Stat label="Max altitude" value={`${Math.round(stats.data.maxAlt)} m`} />
          <Stat label="Max speed" value={`${stats.data.maxSpeed.toFixed(1)} m/s`} />
          <Stat label="Crashes" value={stats.data.crashes} />
        </div>
      )}

      {flights.isPending && <Loading />}
      {flights.error && <ErrorMessage error={flights.error} />}
      {flights.data?.items.length === 0 && <Empty>No flights yet.</Empty>}

      <ul className="space-y-2">
        {flights.data?.items.map((f) => {
          const result = endReasonInfo(f.endReason);
          return (
            <li key={f.id}>
              <Link to={`/history/${f.id}`} className="card flex items-center gap-4 hover:border-sky-500">
                <PathThumbnail path={f.pathPreview} />
                <div className="flex-1">
                  <p className="font-medium">
                    {f.uavCode} · {f.modelId}
                  </p>
                  <p className="text-sm text-slate-400">{formatDate(f.startedAt)}</p>
                </div>
                <div className="text-right text-sm">
                  <p>
                    {formatDistance(f.distanceM)} · {formatDuration(f.durationS)}
                  </p>
                  <p className={result.color}>{result.label}</p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>

      {flights.data && (
        <Pagination page={page} totalPages={Math.ceil(flights.data.total / LIMIT)} onChange={setPage} />
      )}
    </div>
  );
}

/** Small path preview, scaled to fit its own bounding box. */
function PathThumbnail({ path }: { path: [number, number][] }) {
  const xs = path.map((p) => p[0]);
  const zs = path.map((p) => p[1]);
  const minX = Math.min(...xs);
  const minZ = Math.min(...zs);
  const size = Math.max(Math.max(...xs) - minX, Math.max(...zs) - minZ, 1);
  const pad = size * 0.1;
  return (
    <svg viewBox={`${minX - pad} ${minZ - pad} ${size + 2 * pad} ${size + 2 * pad}`} className="h-12 w-12 rounded bg-slate-800">
      {path.length > 1 && (
        <polyline
          points={path.map((p) => p.join(',')).join(' ')}
          fill="none"
          stroke="#f97316"
          strokeWidth={size / 25}
        />
      )}
    </svg>
  );
}
