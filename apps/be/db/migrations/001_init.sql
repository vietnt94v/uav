-- Schema ban đầu cho UAV simulator.
-- Hệ tọa độ giống packages/shared: x Đông, y độ cao, z Nam (mét).

CREATE EXTENSION IF NOT EXISTS pgcrypto; -- gen_random_uuid()

-- ===== Tài khoản =====
CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username      text NOT NULL,
  password_hash text NOT NULL,
  display_name  text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
-- username không phân biệt hoa thường
CREATE UNIQUE INDEX users_username_lower_idx ON users (lower(username));

CREATE TABLE refresh_tokens (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,      -- sha256 của token, không lưu token gốc
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX refresh_tokens_user_idx ON refresh_tokens (user_id);

-- ===== Map (dữ liệu tĩnh, sinh từ packages/shared) =====
CREATE TABLE maps (
  id         text PRIMARY KEY,
  name       text NOT NULL,
  bounds     jsonb NOT NULL,            -- { width, depth, ceiling }
  data       jsonb NOT NULL,            -- MapData đầy đủ: nhà, cây, dây điện, núi, bãi đáp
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

-- ===== Loại UAV =====
CREATE TABLE uav_models (
  id                 text PRIMARY KEY,
  name               text NOT NULL,
  mesh_key           text NOT NULL,
  size               jsonb NOT NULL,    -- { w, h, d }
  collider_radius    real NOT NULL,
  max_speed          real NOT NULL,     -- m/s ngang
  max_climb_rate     real NOT NULL,     -- m/s đứng
  yaw_rate           real NOT NULL,     -- rad/s
  acceleration       real NOT NULL,     -- m/s²
  battery_capacity_s real NOT NULL,
  drain_hover        real NOT NULL,     -- %/s
  drain_move         real NOT NULL,     -- %/s thêm khi bay hết tốc độ
  radar_radius       real NOT NULL      -- m
);

-- ===== Phòng chơi =====
CREATE TABLE rooms (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code        text NOT NULL UNIQUE,     -- mã mời 6 ký tự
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
  code       text NOT NULL,             -- mã hiển thị để tìm, vd UAV-03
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
  -- player thì phải có user_id, bot thì không
  CHECK ((controller = 'player') = (user_id IS NOT NULL))
);
-- Mỗi người chỉ lái 1 UAV trong 1 phòng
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

-- ===== Lịch sử bay (kiểu Strava) =====
CREATE TABLE flights (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- SET NULL để lịch sử vẫn còn khi phòng/UAV bị xóa
  uav_id       uuid REFERENCES uavs(id) ON DELETE SET NULL,
  room_id      uuid REFERENCES rooms(id) ON DELETE SET NULL,
  user_id      uuid REFERENCES users(id) ON DELETE CASCADE, -- null nếu là bot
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
  path_preview jsonb NOT NULL DEFAULT '[]' -- [[x, z], ...] đã rút gọn để vẽ nhanh
);
CREATE INDEX flights_user_started_idx ON flights (user_id, started_at DESC);

CREATE TABLE flight_points (
  flight_id uuid NOT NULL REFERENCES flights(id) ON DELETE CASCADE,
  t_ms      integer NOT NULL,           -- ms tính từ lúc bắt đầu chuyến bay
  x         real NOT NULL,
  y         real NOT NULL,
  z         real NOT NULL,
  speed     real NOT NULL,
  battery   real NOT NULL,
  PRIMARY KEY (flight_id, t_ms)
);
