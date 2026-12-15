import { randomInt } from 'node:crypto';
import { type RequestHandler, Router } from 'express';
import { z } from 'zod';
import type { MapData, Route, Vec3 } from '@uav/shared';
import { type Db, type Queryable, withTransaction } from '../db.ts';
import { conflict, forbidden, notFound } from '../lib/errors.ts';
import { generateRoomCode } from '../lib/roomCode.ts';
import { parse } from '../lib/validate.ts';
import { currentUserId } from '../middleware/auth.ts';

export const DEFAULT_MAP_ID = 'city-foothill';
/** Every room always has exactly this many UAVs: players + bots */
export const UAVS_PER_ROOM = 5;

type RoomStatus = 'waiting' | 'playing' | 'finished';

interface RoomRow {
  id: string;
  code: string;
  host_id: string;
  map_id: string;
  status: RoomStatus;
  max_players: number;
  created_at: Date;
  started_at: Date | null;
  ended_at: Date | null;
}

interface UavRow {
  id: string;
  code: string;
  model_id: string;
  controller: 'bot' | 'player';
  user_id: string | null;
  route_id: string | null;
  status: string;
  battery: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

interface MemberRow {
  user_id: string;
  username: string;
  display_name: string;
  uav_id: string | null;
  joined_at: Date;
}

const toUav = (u: UavRow) => ({
  id: u.id,
  code: u.code,
  modelId: u.model_id,
  controller: u.controller,
  userId: u.user_id,
  routeId: u.route_id,
  status: u.status,
  battery: u.battery,
  position: { x: u.x, y: u.y, z: u.z },
  yaw: u.yaw,
});

const createSchema = z.object({ mapId: z.string().min(1).default(DEFAULT_MAP_ID) });
const joinSchema = z.object({ code: z.string().trim().length(6) });
const pickSchema = z.object({ modelId: z.string().min(1) });
const idParam = z.object({ id: z.uuid() });

// ---------- Shared queries ----------

async function lockRoom(db: Queryable, roomId: string): Promise<RoomRow> {
  const { rows } = await db.query<RoomRow>('SELECT * FROM rooms WHERE id = $1 FOR UPDATE', [roomId]);
  if (!rows[0]) throw notFound('room');
  return rows[0];
}

async function activeMember(db: Queryable, roomId: string, userId: string): Promise<{ uav_id: string | null } | undefined> {
  const { rows } = await db.query<{ uav_id: string | null }>(
    'SELECT uav_id FROM room_members WHERE room_id = $1 AND user_id = $2 AND left_at IS NULL',
    [roomId, userId],
  );
  return rows[0];
}

async function requireMember(db: Queryable, roomId: string, userId: string) {
  const m = await activeMember(db, roomId, userId);
  if (!m) throw forbidden('NOT_MEMBER', 'You are not in this room');
  return m;
}

/** A user can only be in one unfinished room at a time. */
async function ensureNotInOtherRoom(db: Queryable, userId: string, exceptRoomId?: string): Promise<void> {
  const { rows } = await db.query<{ code: string }>(
    `SELECT r.code FROM room_members m JOIN rooms r ON r.id = m.room_id
     WHERE m.user_id = $1 AND m.left_at IS NULL AND r.status <> 'finished' AND r.id IS DISTINCT FROM $2`,
    [userId, exceptRoomId ?? null],
  );
  if (rows[0]) throw conflict('ALREADY_IN_ROOM', `You are already in room ${rows[0].code}, leave it first`);
}

async function loadMap(db: Queryable, mapId: string): Promise<MapData> {
  const { rows } = await db.query<{ data: MapData }>('SELECT data FROM maps WHERE id = $1', [mapId]);
  if (!rows[0]) throw notFound('map');
  return rows[0].data;
}

async function modelIds(db: Queryable): Promise<string[]> {
  const { rows } = await db.query<{ id: string }>('SELECT id FROM uav_models ORDER BY id');
  return rows.map((r) => r.id);
}

/** Bot i flies route i (round-robin), starting at the first waypoint. */
function botRoute(map: MapData, index: number): { route: Route | null; pos: Vec3 } {
  const route = map.routes[index % Math.max(map.routes.length, 1)] ?? null;
  return { route, pos: route?.waypoints[0] ?? { x: 0, y: 30, z: 0 } };
}

/** Player UAVs start at the launch pads in UAV order. */
function launchPosition(map: MapData, index: number): Vec3 {
  const pads = map.pads.filter((p) => p.kind === 'launch');
  const pad = pads[index % Math.max(pads.length, 1)];
  return pad ? { x: pad.x, y: pad.y, z: pad.z } : { x: 0, y: 0, z: 0 };
}

const uavIndex = (code: string): number => Number(code.slice(-2)) - 1;

export async function roomDetail(db: Queryable, roomId: string) {
  const [room, members, uavs] = await Promise.all([
    db.query<RoomRow>('SELECT * FROM rooms WHERE id = $1', [roomId]),
    db.query<MemberRow>(
      `SELECT m.user_id, u.username, u.display_name, m.uav_id, m.joined_at
       FROM room_members m JOIN users u ON u.id = m.user_id
       WHERE m.room_id = $1 AND m.left_at IS NULL ORDER BY m.joined_at`,
      [roomId],
    ),
    db.query<UavRow>('SELECT * FROM uavs WHERE room_id = $1 ORDER BY code', [roomId]),
  ]);
  const r = room.rows[0];
  if (!r) throw notFound('room');
  return {
    id: r.id,
    code: r.code,
    hostId: r.host_id,
    mapId: r.map_id,
    status: r.status,
    maxPlayers: r.max_players,
    createdAt: r.created_at,
    startedAt: r.started_at,
    endedAt: r.ended_at,
    members: members.rows.map((m) => ({
      userId: m.user_id,
      username: m.username,
      displayName: m.display_name,
      uavId: m.uav_id,
      joinedAt: m.joined_at,
    })),
    uavs: uavs.rows.map(toUav),
  };
}

// ---------- Router ----------

export function roomsRouter(db: Db, auth: RequestHandler): Router {
  const router = Router();
  router.use(['/rooms', '/me/room'], auth);

  /** My current room (null if none). The FE uses it on page reload. */
  router.get('/me/room', async (req, res) => {
    const { rows } = await db.query<{ room_id: string }>(
      `SELECT m.room_id FROM room_members m JOIN rooms r ON r.id = m.room_id
       WHERE m.user_id = $1 AND m.left_at IS NULL AND r.status <> 'finished' LIMIT 1`,
      [currentUserId(req)],
    );
    res.json(rows[0] ? await roomDetail(db, rows[0].room_id) : null);
  });

  /** Host creates a room: generates an invite code and 5 bot UAVs. */
  router.post('/rooms', async (req, res) => {
    const userId = currentUserId(req);
    const { mapId } = parse(createSchema, req.body ?? {});
    const roomId = await withTransaction(db, async (tx) => {
      await ensureNotInOtherRoom(tx, userId);
      const map = await loadMap(tx, mapId);
      const models = await modelIds(tx);

      // Retry a few times on code collision (very rare)
      let room: RoomRow | undefined;
      for (let attempt = 0; attempt < 5 && !room; attempt++) {
        const { rows } = await tx.query<RoomRow>(
          `INSERT INTO rooms (code, host_id, map_id, max_players) VALUES ($1, $2, $3, $4)
           ON CONFLICT (code) DO NOTHING RETURNING *`,
          [generateRoomCode(), userId, mapId, UAVS_PER_ROOM],
        );
        room = rows[0];
      }
      if (!room) throw new Error('Failed to generate a room code');

      for (let i = 0; i < UAVS_PER_ROOM; i++) {
        const { route, pos } = botRoute(map, i);
        await tx.query(
          `INSERT INTO uavs (room_id, code, model_id, controller, route_id, x, y, z)
           VALUES ($1, $2, $3, 'bot', $4, $5, $6, $7)`,
          [room.id, `UAV-${String(i + 1).padStart(2, '0')}`, models[randomInt(models.length)], route?.id ?? null, pos.x, pos.y, pos.z],
        );
      }
      await tx.query('INSERT INTO room_members (room_id, user_id) VALUES ($1, $2)', [room.id, userId]);
      return room.id;
    });
    res.status(201).json(await roomDetail(db, roomId));
  });

  /** Join a room by invite code. */
  router.post('/rooms/join', async (req, res) => {
    const userId = currentUserId(req);
    const code = parse(joinSchema, req.body).code.toUpperCase();
    const roomId = await withTransaction(db, async (tx) => {
      const { rows } = await tx.query<{ id: string }>('SELECT id FROM rooms WHERE code = $1', [code]);
      if (!rows[0]) throw notFound('room with this code');
      const room = await lockRoom(tx, rows[0].id);
      if (room.status === 'finished') throw conflict('ROOM_CLOSED', 'Room has finished');
      if (await activeMember(tx, room.id, userId)) return room.id; // already in the room
      await ensureNotInOtherRoom(tx, userId, room.id);

      const { rows: cnt } = await tx.query<{ n: number }>(
        'SELECT count(*)::int AS n FROM room_members WHERE room_id = $1 AND left_at IS NULL',
        [room.id],
      );
      if ((cnt[0]?.n ?? 0) >= room.max_players) throw conflict('ROOM_FULL', 'Room is full');

      // Users who left can rejoin (their old UAV is no longer theirs)
      await tx.query(
        `INSERT INTO room_members (room_id, user_id) VALUES ($1, $2)
         ON CONFLICT (room_id, user_id) DO UPDATE SET left_at = NULL, uav_id = NULL, joined_at = now()`,
        [room.id, userId],
      );
      return room.id;
    });
    res.json(await roomDetail(db, roomId));
  });

  router.get('/rooms/:id', async (req, res) => {
    const { id } = parse(idParam, req.params);
    await requireMember(db, id, currentUserId(req));
    res.json(await roomDetail(db, id));
  });

  /** Pick a UAV model: take over a bot UAV and make it yours. The model can be changed while the room is waiting. */
  router.post('/rooms/:id/pick', async (req, res) => {
    const userId = currentUserId(req);
    const { id } = parse(idParam, req.params);
    const { modelId } = parse(pickSchema, req.body);
    await withTransaction(db, async (tx) => {
      const room = await lockRoom(tx, id);
      if (room.status === 'finished') throw conflict('ROOM_CLOSED', 'Room has finished');
      const member = await requireMember(tx, id, userId);
      if (!(await modelIds(tx)).includes(modelId)) throw notFound('UAV model');

      if (member.uav_id) {
        if (room.status !== 'waiting') throw conflict('ALREADY_PICKED', 'Match has started, UAV cannot be changed');
        await tx.query('UPDATE uavs SET model_id = $1, updated_at = now() WHERE id = $2', [modelId, member.uav_id]);
        return;
      }

      // Leaving a match counts as elimination: no second UAV in the same room
      const played = await tx.query('SELECT 1 FROM uavs WHERE room_id = $1 AND user_id = $2', [id, userId]);
      if (played.rowCount) throw conflict('ELIMINATED', 'You left this match, your UAV has fallen');

      const { rows } = await tx.query<UavRow>(
        `SELECT * FROM uavs WHERE room_id = $1 AND controller = 'bot' AND status IN ('idle', 'flying')
         ORDER BY code LIMIT 1 FOR UPDATE`,
        [id],
      );
      const bot = rows[0];
      if (!bot) throw conflict('NO_UAV_AVAILABLE', 'No UAV available');
      const pos = launchPosition(await loadMap(tx, room.map_id), uavIndex(bot.code));
      await tx.query(
        `UPDATE uavs SET controller = 'player', user_id = $1, model_id = $2, route_id = NULL,
           status = 'idle', battery = 100, x = $3, y = $4, z = $5, yaw = 0, updated_at = now()
         WHERE id = $6`,
        [userId, modelId, pos.x, pos.y, pos.z, bot.id],
      );
      await tx.query('UPDATE room_members SET uav_id = $1 WHERE room_id = $2 AND user_id = $3', [bot.id, id, userId]);
    });
    res.json(await roomDetail(db, id));
  });

  /** Host starts the match. Everyone in the room must pick a UAV first. */
  router.post('/rooms/:id/start', async (req, res) => {
    const userId = currentUserId(req);
    const { id } = parse(idParam, req.params);
    await withTransaction(db, async (tx) => {
      const room = await lockRoom(tx, id);
      if (room.host_id !== userId) throw forbidden('NOT_HOST', 'Only the host can start the match');
      if (room.status !== 'waiting') throw conflict('ROOM_NOT_WAITING', 'Room is not waiting');
      const { rows } = await tx.query<{ n: number }>(
        'SELECT count(*)::int AS n FROM room_members WHERE room_id = $1 AND left_at IS NULL AND uav_id IS NULL',
        [id],
      );
      if ((rows[0]?.n ?? 0) > 0) throw conflict('NOT_ALL_PICKED', 'Some players have not picked a UAV');
      await tx.query(`UPDATE rooms SET status = 'playing', started_at = now() WHERE id = $1`, [id]);
      // Bots start flying their routes; player UAVs wait to take off
      await tx.query(`UPDATE uavs SET status = 'flying', updated_at = now() WHERE room_id = $1 AND controller = 'bot'`, [id]);
    });
    res.json(await roomDetail(db, id));
  });

  /**
   * Leave the room.
   * - Waiting room: your UAV is returned to the bots.
   * - In a match: the UAV falls in place (status = fallen), like a disconnect.
   * If the host leaves, host passes to the earliest joined member; when nobody is left the room finishes.
   */
  router.post('/rooms/:id/leave', async (req, res) => {
    const userId = currentUserId(req);
    const { id } = parse(idParam, req.params);
    await withTransaction(db, async (tx) => {
      const room = await lockRoom(tx, id);
      const member = await requireMember(tx, id, userId);

      if (member.uav_id) {
        if (room.status === 'waiting') {
          const { rows } = await tx.query<{ code: string }>('SELECT code FROM uavs WHERE id = $1', [member.uav_id]);
          const map = await loadMap(tx, room.map_id);
          const { route, pos } = botRoute(map, uavIndex(rows[0]!.code));
          await tx.query(
            `UPDATE uavs SET controller = 'bot', user_id = NULL, route_id = $1, status = 'idle',
               battery = 100, x = $2, y = $3, z = $4, yaw = 0, updated_at = now()
             WHERE id = $5`,
            [route?.id ?? null, pos.x, pos.y, pos.z, member.uav_id],
          );
        } else if (room.status === 'playing') {
          await tx.query(
            `UPDATE uavs SET status = 'fallen', updated_at = now()
             WHERE id = $1 AND status IN ('idle', 'flying')`,
            [member.uav_id],
          );
        }
      }
      await tx.query(
        `UPDATE room_members SET left_at = now(),
           uav_id = CASE WHEN $3::text = 'waiting' THEN NULL ELSE uav_id END
         WHERE room_id = $1 AND user_id = $2`,
        [id, userId, room.status],
      );

      const { rows: next } = await tx.query<{ user_id: string }>(
        'SELECT user_id FROM room_members WHERE room_id = $1 AND left_at IS NULL ORDER BY joined_at LIMIT 1',
        [id],
      );
      if (!next[0]) {
        await tx.query(`UPDATE rooms SET status = 'finished', ended_at = now() WHERE id = $1`, [id]);
      } else if (room.host_id === userId) {
        await tx.query('UPDATE rooms SET host_id = $1 WHERE id = $2', [next[0].user_id, id]);
      }
    });
    res.status(204).end();
  });

  /** Host deletes the room (removes the room and UAVs; flight history is kept). */
  router.delete('/rooms/:id', async (req, res) => {
    const userId = currentUserId(req);
    const { id } = parse(idParam, req.params);
    await withTransaction(db, async (tx) => {
      const room = await lockRoom(tx, id);
      if (room.host_id !== userId) throw forbidden('NOT_HOST', 'Only the host can delete the room');
      await tx.query('DELETE FROM rooms WHERE id = $1', [id]);
    });
    res.status(204).end();
  });

  /** Find a UAV by code (e.g. UAV-03, case-insensitive). */
  router.get('/rooms/:id/uavs/:code', async (req, res) => {
    const { id } = parse(idParam, req.params);
    await requireMember(db, id, currentUserId(req));
    const { rows } = await db.query<UavRow>('SELECT * FROM uavs WHERE room_id = $1 AND upper(code) = upper($2)', [
      id,
      req.params.code,
    ]);
    if (!rows[0]) throw notFound('UAV');
    res.json(toUav(rows[0]));
  });

  return router;
}
