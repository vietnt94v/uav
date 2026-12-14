/**
 * Shapes of the BE REST API responses (as received in JSON, so dates are ISO strings).
 * The FE uses them to type API calls.
 */
import type { UavModelId, UavStatus, Vec3 } from './types.ts';

export interface User {
  id: string;
  username: string;
  displayName: string;
  createdAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse extends AuthTokens {
  user: User;
}

export type RoomStatus = 'waiting' | 'playing' | 'finished';

export interface RoomMember {
  userId: string;
  username: string;
  displayName: string;
  uavId: string | null;
  joinedAt: string;
}

export interface RoomUav {
  id: string;
  code: string;
  modelId: UavModelId;
  controller: 'bot' | 'player';
  userId: string | null;
  routeId: string | null;
  status: UavStatus;
  battery: number;
  position: Vec3;
  yaw: number;
}

export interface Room {
  id: string;
  code: string;
  hostId: string;
  mapId: string;
  status: RoomStatus;
  maxPlayers: number;
  createdAt: string;
  startedAt: string | null;
  endedAt: string | null;
  members: RoomMember[];
  uavs: RoomUav[];
}

export type FlightEndReason =
  | 'crash_building'
  | 'crash_tree'
  | 'crash_powerline'
  | 'crash_terrain'
  | 'crash_uav'
  | 'out_of_bounds'
  | 'battery'
  | 'disconnect'
  | 'game_end'
  | 'landed';

export interface Flight {
  id: string;
  uavId: string | null;
  roomId: string | null;
  modelId: UavModelId;
  uavCode: string;
  startedAt: string;
  endedAt: string | null;
  endReason: FlightEndReason | null;
  distanceM: number;
  durationS: number;
  avgSpeed: number;
  maxSpeed: number;
  maxAlt: number;
  /** Simplified 2D path [[x, z], ...] */
  pathPreview: [number, number][];
}

export interface Page<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
}

export interface FlightStats {
  flights: number;
  totalDistanceM: number;
  totalDurationS: number;
  maxAlt: number;
  maxSpeed: number;
  crashes: number;
}

export interface FlightPoint {
  /** ms since the flight started */
  t: number;
  x: number;
  /** altitude */
  y: number;
  z: number;
  speed: number;
  battery: number;
}

export interface FlightPath {
  flightId: string;
  points: FlightPoint[];
}
