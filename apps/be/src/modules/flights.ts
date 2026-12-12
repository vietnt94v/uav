import { type RequestHandler, Router } from 'express';
import { z } from 'zod';
import type { Queryable } from '../db.ts';
import { notFound } from '../lib/errors.ts';
import { parse } from '../lib/validate.ts';
import { currentUserId } from '../middleware/auth.ts';

interface FlightRow {
  id: string;
  uav_id: string | null;
  room_id: string | null;
  model_id: string;
  uav_code: string;
  started_at: Date;
  ended_at: Date | null;
  end_reason: string | null;
  distance_m: number;
  duration_s: number;
  avg_speed: number;
  max_speed: number;
  max_alt: number;
  path_preview: [number, number][];
}

const toFlight = (f: FlightRow) => ({
  id: f.id,
  uavId: f.uav_id,
  roomId: f.room_id,
  modelId: f.model_id,
  uavCode: f.uav_code,
  startedAt: f.started_at,
  endedAt: f.ended_at,
  endReason: f.end_reason,
  distanceM: f.distance_m,
  durationS: f.duration_s,
  avgSpeed: f.avg_speed,
  maxSpeed: f.max_speed,
  maxAlt: f.max_alt,
  /** Simplified 2D flight path [[x, z], ...] for drawing thumbnails */
  pathPreview: f.path_preview,
});

const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
const idParam = z.object({ id: z.uuid() });

const FLIGHT_COLUMNS = `id, uav_id, room_id, model_id, uav_code, started_at, ended_at, end_reason,
  distance_m, duration_s, avg_speed, max_speed, max_alt, path_preview`;

/** Strava-style flight history. Users can only view their own flights. */
export function flightsRouter(db: Queryable, auth: RequestHandler): Router {
  const router = Router();
  router.use(['/me/flights', '/me/stats', '/flights'], auth);

  router.get('/me/flights', async (req, res) => {
    const userId = currentUserId(req);
    const { page, limit } = parse(pageQuery, req.query);
    const [items, total] = await Promise.all([
      db.query<FlightRow>(
        `SELECT ${FLIGHT_COLUMNS} FROM flights WHERE user_id = $1
         ORDER BY started_at DESC LIMIT $2 OFFSET $3`,
        [userId, limit, (page - 1) * limit],
      ),
      db.query<{ n: number }>('SELECT count(*)::int AS n FROM flights WHERE user_id = $1', [userId]),
    ]);
    res.json({ items: items.rows.map(toFlight), page, limit, total: total.rows[0]?.n ?? 0 });
  });

  router.get('/me/stats', async (req, res) => {
    const { rows } = await db.query<{
      flights: number;
      total_distance_m: number;
      total_duration_s: number;
      max_alt: number;
      max_speed: number;
      crashes: number;
    }>(
      `SELECT count(*)::int AS flights,
              coalesce(sum(distance_m), 0)::float8 AS total_distance_m,
              coalesce(sum(duration_s), 0)::float8 AS total_duration_s,
              coalesce(max(max_alt), 0)::float8 AS max_alt,
              coalesce(max(max_speed), 0)::float8 AS max_speed,
              count(*) FILTER (WHERE end_reason LIKE 'crash%' OR end_reason = 'out_of_bounds')::int AS crashes
       FROM flights WHERE user_id = $1`,
      [currentUserId(req)],
    );
    const s = rows[0]!;
    res.json({
      flights: s.flights,
      totalDistanceM: s.total_distance_m,
      totalDurationS: s.total_duration_s,
      maxAlt: s.max_alt,
      maxSpeed: s.max_speed,
      crashes: s.crashes,
    });
  });

  router.get('/flights/:id', async (req, res) => {
    const { id } = parse(idParam, req.params);
    const { rows } = await db.query<FlightRow>(`SELECT ${FLIGHT_COLUMNS} FROM flights WHERE id = $1 AND user_id = $2`, [
      id,
      currentUserId(req),
    ]);
    if (!rows[0]) throw notFound('flight');
    res.json(toFlight(rows[0]));
  });

  /** All flight points over time. The FE draws 2D using (x, z); y is altitude. */
  router.get('/flights/:id/path', async (req, res) => {
    const { id } = parse(idParam, req.params);
    const owner = await db.query('SELECT 1 FROM flights WHERE id = $1 AND user_id = $2', [id, currentUserId(req)]);
    if (!owner.rowCount) throw notFound('flight');
    const { rows } = await db.query<{ t_ms: number; x: number; y: number; z: number; speed: number; battery: number }>(
      'SELECT t_ms, x, y, z, speed, battery FROM flight_points WHERE flight_id = $1 ORDER BY t_ms',
      [id],
    );
    res.json({
      flightId: id,
      points: rows.map((p) => ({ t: p.t_ms, x: p.x, y: p.y, z: p.z, speed: p.speed, battery: p.battery })),
    });
  });

  return router;
}
