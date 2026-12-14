/**
 * Mock flight simulation that runs in the browser, only so the Play UI can be built before the BE engine exists.
 * It will be replaced by server state over WebSocket.
 */
import { type CrashReason, type MapData, type UavModel, checkCollision, groundHeight } from '@uav/shared';
import type { UavStatus } from '@uav/shared';

export interface SimUav {
  id: string;
  code: string;
  isMe: boolean;
  model: UavModel;
  x: number;
  y: number;
  z: number;
  /** radians, 0 = facing north (-z), positive turns left */
  yaw: number;
  /** horizontal m/s */
  speed: number;
  /** % */
  battery: number;
  status: UavStatus;
  crashReason: CrashReason | null;
  routeId: string | null;
  /** index of the next route waypoint (bots only) */
  waypoint: number;
}

/** Each axis is -1, 0 or 1 */
export interface Input {
  forward: number;
  strafe: number;
  turn: number;
  climb: number;
}

const isMoving = (i: Input) => i.forward !== 0 || i.strafe !== 0 || i.turn !== 0 || i.climb !== 0;

export function stepPlayer(map: MapData, u: SimUav, input: Input, dt: number): SimUav {
  if (u.status !== 'idle' && u.status !== 'flying') return u;
  if (u.status === 'idle' && !isMoving(input)) return u;

  const m = u.model;
  const yaw = u.yaw + input.turn * m.yawRate * dt;
  // Forward and right vectors on the ground plane
  let vx = -Math.sin(yaw) * input.forward + Math.cos(yaw) * input.strafe;
  let vz = -Math.cos(yaw) * input.forward - Math.sin(yaw) * input.strafe;
  const len = Math.hypot(vx, vz);
  if (len > 1) {
    vx /= len;
    vz /= len;
  }
  const x = u.x + vx * m.maxSpeed * dt;
  const z = u.z + vz * m.maxSpeed * dt;
  let y = Math.min(u.y + input.climb * m.maxClimbRate * dt, map.bounds.ceiling);
  // Land on the ground or a roof when coming from above
  const ground = groundHeight(map, x, z);
  if (u.y >= ground) y = Math.max(y, ground);

  const speed = Math.hypot(vx, vz) * m.maxSpeed;
  const battery = Math.max(0, u.battery - (m.drainHover + (m.drainMove * speed) / m.maxSpeed) * dt);
  const outOfBounds = Math.abs(x) > map.bounds.width / 2 || Math.abs(z) > map.bounds.depth / 2;
  const crashReason = outOfBounds ? 'out_of_bounds' : checkCollision(map, { x, y, z }, m.colliderRadius);

  let status: UavStatus = 'flying';
  if (crashReason) status = 'crashed';
  else if (battery === 0) status = 'battery_dead';
  return { ...u, x, y, z, yaw, speed, battery, status, crashReason };
}

/** Bots fly their route in a loop at 60% of max speed. */
export function stepBot(map: MapData, u: SimUav, dt: number): SimUav {
  const route = map.routes.find((r) => r.id === u.routeId);
  const target = route?.waypoints[u.waypoint];
  if (!route || !target || u.status !== 'flying') return u;

  const dx = target.x - u.x;
  const dy = target.y - u.y;
  const dz = target.z - u.z;
  const dist = Math.hypot(dx, dy, dz);
  const speed = u.model.maxSpeed * 0.6;
  const step = Math.min(speed * dt, dist);
  const waypoint = dist < 2 ? (u.waypoint + 1) % route.waypoints.length : u.waypoint;
  return {
    ...u,
    x: u.x + (dx / (dist || 1)) * step,
    y: u.y + (dy / (dist || 1)) * step,
    z: u.z + (dz / (dist || 1)) * step,
    yaw: Math.atan2(-dx, -dz),
    speed,
    waypoint,
  };
}
