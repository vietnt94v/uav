-- Initial schema for the UAV simulator.
-- Same coordinate system as packages/shared: x East, y altitude, z South (meters).

CREATE EXTENSION IF NOT EXISTS pgcrypto; -- gen_random_uuid()

-- ===== Accounts =====
CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username      text NOT NULL,
  password_hash text NOT NULL,
  display_name  text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
-- username is case-insensitive
CREATE UNIQUE INDEX users_username_lower_idx ON users (lower(username));

CREATE TABLE refresh_tokens (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,      -- sha256 of the token, the raw token is never stored
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX refresh_tokens_user_idx ON refresh_tokens (user_id);

-- ===== Maps (static data, generated from packages/shared) =====
CREATE TABLE maps (
  id         text PRIMARY KEY,
  name       text NOT NULL,
  bounds     jsonb NOT NULL,            -- { width, depth, ceiling }
  data       jsonb NOT NULL,            -- full MapData: buildings, trees, power lines, mountains, pads
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE routes (
  id        text PRIMARY KEY,
  map_id    text NOT NULL REFERENCES maps(id) ON DELETE CASCADE,
  name      text NOT NULL,
  waypoints jsonb NOT NULL,             -- [{ x, y, z }]
  loop      boolean NOT NULL DEFAULT true
);
CREATE INDEX routes_map_idx ON routes (map_id);

-- ===== UAV models =====
CREATE TABLE uav_models (
  id                 text PRIMARY KEY,
  name               text NOT NULL,
  mesh_key           text NOT NULL,
  size               jsonb NOT NULL,    -- { w, h, d }
  collider_radius    real NOT NULL,
  max_speed          real NOT NULL,     -- m/s ngang
  max_climb_rate     real NOT NULL,     -- vertical m/s
  yaw_rate           real NOT NULL,     -- rad/s
  acceleration       real NOT NULL,     -- m/s²
  battery_capacity_s real NOT NULL,
  drain_hover        real NOT NULL,     -- %/s
  drain_move         real NOT NULL,     -- extra %/s at full speed
  radar_radius       real NOT NULL      -- m
);

-- ===== Game rooms =====
CREATE TABLE rooms (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code        text NOT NULL UNIQUE,     -- 6-character invite code
  host_id     uuid NOT NULL REFERENCES users(id),
  map_id      text NOT NULL REFERENCES maps(id),
  status      text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'playing', 'finished')),
  max_players smallint NOT NULL DEFAULT 5,
  created_at  timestamptz NOT NULL DEFAULT now(),
  started_at  timestamptz,
  ended_at    timestamptz
);

CREATE TABLE uavs (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id    uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  code       text NOT NULL,             -- display code for search, e.g. UAV-03
  model_id   text NOT NULL REFERENCES uav_models(id),
  controller text NOT NULL CHECK (controller IN ('bot', 'player')),
  user_id    uuid REFERENCES users(id),
  route_id   text REFERENCES routes(id),
  status     text NOT NULL DEFAULT 'idle'
             CHECK (status IN ('idle', 'flying', 'crashed', 'battery_dead', 'fallen')),
  battery    real NOT NULL DEFAULT 100, -- %
  x          real NOT NULL DEFAULT 0,
  y          real NOT NULL DEFAULT 0,
  z          real NOT NULL DEFAULT 0,
  yaw        real NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (room_id, code),
  -- players must have a user_id, bots must not
  CHECK ((controller = 'player') = (user_id IS NOT NULL))
);
-- Each user pilots only 1 UAV per room
CREATE UNIQUE INDEX uavs_room_user_idx ON uavs (room_id, user_id) WHERE user_id IS NOT NULL;

CREATE TABLE room_members (
  room_id   uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id   uuid NOT NULL REFERENCES users(id),
  uav_id    uuid REFERENCES uavs(id) ON DELETE SET NULL,
  joined_at timestamptz NOT NULL DEFAULT now(),
  left_at   timestamptz,
  PRIMARY KEY (room_id, user_id)
);
CREATE INDEX room_members_user_idx ON room_members (user_id);

-- ===== Flight history (Strava-style) =====
CREATE TABLE flights (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- SET NULL so history survives when the room/UAV is deleted
  uav_id       uuid REFERENCES uavs(id) ON DELETE SET NULL,
  room_id      uuid REFERENCES rooms(id) ON DELETE SET NULL,
  user_id      uuid REFERENCES users(id) ON DELETE CASCADE, -- null for bots
  model_id     text NOT NULL REFERENCES uav_models(id),
  uav_code     text NOT NULL,
  started_at   timestamptz NOT NULL,
  ended_at     timestamptz,
  end_reason   text CHECK (end_reason IN (
                 'crash_building', 'crash_tree', 'crash_powerline', 'crash_terrain',
                 'crash_uav', 'out_of_bounds', 'battery', 'disconnect', 'game_end', 'landed')),
  distance_m   real NOT NULL DEFAULT 0,
  duration_s   real NOT NULL DEFAULT 0,
  avg_speed    real NOT NULL DEFAULT 0,
  max_speed    real NOT NULL DEFAULT 0,
  max_alt      real NOT NULL DEFAULT 0,
  path_preview jsonb NOT NULL DEFAULT '[]' -- simplified [[x, z], ...] for fast drawing
);
CREATE INDEX flights_user_started_idx ON flights (user_id, started_at DESC);

CREATE TABLE flight_points (
  flight_id uuid NOT NULL REFERENCES flights(id) ON DELETE CASCADE,
  t_ms      integer NOT NULL,           -- ms since the flight started
  x         real NOT NULL,
  y         real NOT NULL,
  z         real NOT NULL,
  speed     real NOT NULL,
  battery   real NOT NULL,
  PRIMARY KEY (flight_id, t_ms)
);
