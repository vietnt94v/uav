import { Router } from 'express';
import type { MapData, UavModel } from '@uav/shared';
import type { Queryable } from '../db.ts';
import { notFound } from '../lib/errors.ts';

interface UavModelRow {
  id: string;
  name: string;
  mesh_key: string;
  size: UavModel['size'];
  collider_radius: number;
  max_speed: number;
  max_climb_rate: number;
  yaw_rate: number;
  acceleration: number;
  battery_capacity_s: number;
  drain_hover: number;
  drain_move: number;
  radar_radius: number;
}

/** Đổi tên cột snake_case trong DB sang camelCase giống type UavModel của packages/shared. */
export const toUavModel = (r: UavModelRow): UavModel => ({
  id: r.id as UavModel['id'],
  name: r.name,
  meshKey: r.mesh_key as UavModel['meshKey'],
  size: r.size,
  colliderRadius: r.collider_radius,
  maxSpeed: r.max_speed,
  maxClimbRate: r.max_climb_rate,
  yawRate: r.yaw_rate,
  acceleration: r.acceleration,
  batteryCapacityS: r.battery_capacity_s,
  drainHover: r.drain_hover,
  drainMove: r.drain_move,
  radarRadius: r.radar_radius,
});

export async function listUavModels(db: Queryable): Promise<UavModel[]> {
  const { rows } = await db.query<UavModelRow>('SELECT * FROM uav_models ORDER BY max_speed DESC');
  return rows.map(toUavModel);
}

/** API dữ liệu tĩnh: loại UAV và map. Không cần đăng nhập. */
export function catalogRouter(db: Queryable): Router {
  const router = Router();

  router.get('/uav-models', async (_req, res) => {
    res.json(await listUavModels(db));
  });

  router.get('/maps', async (_req, res) => {
    const { rows } = await db.query('SELECT id, name, bounds FROM maps ORDER BY id');
    res.json(rows);
  });

  /** Trả về MapData đầy đủ (cùng định dạng với packages/shared). */
  router.get('/maps/:id', async (req, res) => {
    const { rows } = await db.query<{ data: MapData }>('SELECT data FROM maps WHERE id = $1', [req.params.id]);
    if (!rows[0]) throw notFound('map');
    res.json(rows[0].data);
  });

  return router;
}
