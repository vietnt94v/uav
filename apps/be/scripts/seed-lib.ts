import { UAV_MODEL_LIST, cityFoothill, type Route, type Vec3 } from '@uav/shared';
import type { Queryable } from '../src/db.ts';
import { hashPassword } from '../src/lib/password.ts';

/** Static data from packages/shared: map, bot routes, UAV models. Safe to re-run. */
export async function seedStatic(db: Queryable): Promise<void> {
  const map = cityFoothill;
  await db.query(
    `INSERT INTO maps (id, name, bounds, data) VALUES ($1, $2, $3, $4)
     ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, bounds = EXCLUDED.bounds, data = EXCLUDED.data`,
    [map.id, map.name, JSON.stringify(map.bounds), JSON.stringify(map)],
  );
  for (const r of map.routes) {
    await db.query(
      `INSERT INTO routes (id, map_id, name, waypoints, loop) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, waypoints = EXCLUDED.waypoints, loop = EXCLUDED.loop`,
      [r.id, map.id, r.name, JSON.stringify(r.waypoints), r.loop],
    );
  }
  for (const m of UAV_MODEL_LIST) {
    await db.query(
      `INSERT INTO uav_models (id, name, mesh_key, size, collider_radius, max_speed, max_climb_rate, yaw_rate,
         acceleration, battery_capacity_s, drain_hover, drain_move, radar_radius)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, mesh_key = EXCLUDED.mesh_key, size = EXCLUDED.size,
         collider_radius = EXCLUDED.collider_radius, max_speed = EXCLUDED.max_speed,
         max_climb_rate = EXCLUDED.max_climb_rate, yaw_rate = EXCLUDED.yaw_rate, acceleration = EXCLUDED.acceleration,
         battery_capacity_s = EXCLUDED.battery_capacity_s, drain_hover = EXCLUDED.drain_hover,
         drain_move = EXCLUDED.drain_move, radar_radius = EXCLUDED.radar_radius`,
      [m.id, m.name, m.meshKey, JSON.stringify(m.size), m.colliderRadius, m.maxSpeed, m.maxClimbRate, m.yawRate,
        m.acceleration, m.batteryCapacityS, m.drainHover, m.drainMove, m.radarRadius],
    );
  }
}

interface SamplePoint extends Vec3 {
  t: number;
  speed: number;
  battery: number;
}

/** Generate flight points along a route, 2 points/second, constant speed. */
export function samplePath(route: Route, speed: number, drainPerSecond: number): SamplePoint[] {
  const wps = route.loop ? [...route.waypoints, route.waypoints[0]!] : route.waypoints;
  const points: SamplePoint[] = [];
  let t = 0;
  for (let i = 0; i < wps.length - 1; i++) {
    const a = wps[i]!;
    const b = wps[i + 1]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    const steps = Math.max(1, Math.round(len / (speed * 0.5)));
    for (let s = 0; s < steps; s++) {
      const k = s / steps;
      points.push({
        t,
        x: a.x + (b.x - a.x) * k,
        y: a.y + (b.y - a.y) * k,
        z: a.z + (b.z - a.z) * k,
        speed,
        battery: Math.max(0, 100 - (t / 1000) * drainPerSecond),
      });
      t += 500;
    }
  }
  return points;
}

/** Demo data: 2 accounts and a few sample flights so the FE has something to show. */
export async function seedDemo(db: Queryable): Promise<void> {
  const users: { username: string; displayName: string }[] = [
    { username: 'pilot1', displayName: 'Pilot 1' },
    { username: 'pilot2', displayName: 'Pilot 2' },
  ];
  for (const u of users) {
    await db.query(
      `INSERT INTO users (username, password_hash, display_name) VALUES ($1, $2, $3)
       ON CONFLICT (lower(username)) DO NOTHING`,
      [u.username, await hashPassword('123456'), u.displayName],
    );
  }
  const { rows } = await db.query<{ id: string }>(`SELECT id FROM users WHERE username = 'pilot1'`);
  const pilotId = rows[0]!.id;
  const existing = await db.query('SELECT 1 FROM flights WHERE user_id = $1 LIMIT 1', [pilotId]);
  if (existing.rowCount) return;

  const samples: { routeIdx: number; modelId: string; speed: number; endReason: string; daysAgo: number }[] = [
    { routeIdx: 0, modelId: 'standard', speed: 14, endReason: 'game_end', daysAgo: 3 },
    { routeIdx: 1, modelId: 'scout', speed: 20, endReason: 'crash_building', daysAgo: 2 },
    { routeIdx: 2, modelId: 'heavy', speed: 10, endReason: 'battery', daysAgo: 1 },
  ];
  for (const s of samples) {
    const route = cityFoothill.routes[s.routeIdx % cityFoothill.routes.length]!;
    const points = samplePath(route, s.speed, 0.3);
    let distance = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!;
      const b = points[i]!;
      distance += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    }
    const duration = (points.at(-1)?.t ?? 0) / 1000;
    const step = Math.max(1, Math.floor(points.length / 50));
    const preview = points.filter((_, i) => i % step === 0).map((p) => [Math.round(p.x), Math.round(p.z)]);

    const { rows: f } = await db.query<{ id: string }>(
      `INSERT INTO flights (user_id, model_id, uav_code, started_at, ended_at, end_reason,
         distance_m, duration_s, avg_speed, max_speed, max_alt, path_preview)
       VALUES ($1, $2, 'UAV-01', now() - make_interval(days => $3),
         now() - make_interval(days => $3) + make_interval(secs => $4), $5, $6, $4, $7, $7, $8, $9)
       RETURNING id`,
      [pilotId, s.modelId, s.daysAgo, duration, s.endReason, distance, duration ? distance / duration : 0,
        Math.max(...points.map((p) => p.y)), JSON.stringify(preview)],
    );
    const flightId = f[0]!.id;
    // Insert many points in one statement using unnest
    await db.query(
      `INSERT INTO flight_points (flight_id, t_ms, x, y, z, speed, battery)
       SELECT $1, * FROM unnest($2::int[], $3::real[], $4::real[], $5::real[], $6::real[], $7::real[])`,
      [flightId, points.map((p) => p.t), points.map((p) => p.x), points.map((p) => p.y), points.map((p) => p.z),
        points.map((p) => p.speed), points.map((p) => p.battery)],
    );
  }
}
