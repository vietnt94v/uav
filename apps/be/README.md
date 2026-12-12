# @uav/be

Backend REST API cho UAV simulator: **Express 5 + PostgreSQL (`pg`, SQL thuần) + zod**, chạy TypeScript trực tiếp bằng Node 22 (không cần build).

| Thư viện | Dùng để |
| --- | --- |
| `express` | Web server, định tuyến API |
| `pg` | Kết nối PostgreSQL, chạy SQL thuần |
| `zod` | Kiểm tra dữ liệu đầu vào (body, query, `.env`) |
| `jose` | Ký và kiểm tra JWT (access token) |
| `node:test` | Chạy test (có sẵn trong Node) |

Mật khẩu hash bằng `scrypt` của `node:crypto`, không cần thư viện ngoài.

## Chạy local

```bash
cd apps/be
cp .env.example .env
cp .env.test.example .env.test
pnpm db:up        # PostgreSQL 16 + Adminer (http://localhost:8080) bằng Docker
pnpm db:migrate   # tạo bảng
pnpm db:seed      # map, loại UAV, tài khoản demo pilot1/pilot2 (mật khẩu 123456)
pnpm dev          # http://localhost:3000, tự reload khi sửa code
```

Khác: `pnpm db:reset` (xóa sạch DB rồi migrate + seed), `pnpm test`, `pnpm typecheck`.

Thử API bằng file [`requests.http`](./requests.http) (extension REST Client của VS Code).

## Cấu trúc

```
db/migrations/     File .sql, chạy theo thứ tự tên (001_init.sql, 002_...)
scripts/           migrate, seed
src/
  app.ts           Ghép middleware + router
  server.ts        Đọc .env, kết nối DB, listen
  config.ts        Kiểm tra biến môi trường
  db.ts            Pool PostgreSQL, withTransaction
  lib/             errors, validate, password, tokens, roomCode
  middleware/      requireAuth, errorHandler
  modules/         auth, catalog (uav-models, maps), rooms, flights
test/              Test API trên DB uav_test
```

## API

Header đăng nhập: `Authorization: Bearer <accessToken>`. 🔒 = cần đăng nhập.

| Method | Path | Mô tả |
| --- | --- | --- |
| POST | `/auth/register` | `{ username, password, displayName? }` → user + token |
| POST | `/auth/login` | `{ username, password }` → user + token |
| POST | `/auth/refresh` | `{ refreshToken }` → cặp token mới (token cũ bị thu hồi) |
| POST | `/auth/logout` | `{ refreshToken }` |
| GET 🔒 | `/me` | Thông tin tôi |
| GET | `/uav-models` | Các loại UAV |
| GET | `/maps`, `/maps/:id` | Danh sách map, MapData đầy đủ |
| GET 🔒 | `/me/room` | Phòng hiện tại của tôi (hoặc `null`) |
| POST 🔒 | `/rooms` | Tạo phòng `{ mapId? }`, sinh mã mời và 5 UAV bot |
| POST 🔒 | `/rooms/join` | Vào phòng `{ code }` |
| GET 🔒 | `/rooms/:id` | Chi tiết phòng, thành viên, UAV |
| POST 🔒 | `/rooms/:id/pick` | Chọn loại UAV `{ modelId }` (nhận 1 UAV bot) |
| POST 🔒 | `/rooms/:id/start` | Chủ phòng bắt đầu trận |
| POST 🔒 | `/rooms/:id/leave` | Rời phòng |
| DELETE 🔒 | `/rooms/:id` | Chủ phòng hủy phòng |
| GET 🔒 | `/rooms/:id/uavs/:code` | Tìm UAV theo mã, vd `UAV-03` |
| GET 🔒 | `/me/flights?page&limit` | Lịch sử bay của tôi |
| GET 🔒 | `/me/stats` | Tổng quãng đường, giờ bay, số lần rơi |
| GET 🔒 | `/flights/:id` | Chi tiết chuyến bay |
| GET 🔒 | `/flights/:id/path` | Các điểm `{ t, x, y, z, speed, battery }` để vẽ đường bay |

Lỗi luôn có dạng `{ "error": { "code": "ROOM_FULL", "message": "...", "details": ... } }`.

### Luật phòng chơi

- Mỗi phòng luôn có 5 UAV. Người vào phòng chọn loại UAV thì nhận 1 UAV bot, nên số bot = 5 − số người đã chọn.
- Tối đa 5 người; mỗi người chỉ ở 1 phòng chưa kết thúc và lái 1 UAV.
- Phòng đang chờ: được đổi loại UAV; rời phòng thì UAV trả lại cho bot.
- Đang chơi: rời phòng thì UAV rơi tại chỗ (`fallen`).
- Chủ phòng rời thì quyền chủ chuyển cho người vào sớm nhất; hết người thì phòng `finished`.

Hệ tọa độ giống `packages/shared`: x Đông, **y độ cao**, z Nam (mét). Đường bay 2D vẽ bằng (x, z).

## Chưa làm (đợt sau)

WebSocket (socket.io), engine mô phỏng 20Hz, ghi chuyến bay thật vào `flights` / `flight_points`.
