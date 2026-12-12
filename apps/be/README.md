# @uav/be

REST API backend for the UAV simulator: **Express 5 + PostgreSQL (`pg`, raw SQL) + zod**, running TypeScript directly on Node 22 (no build step).

| Library | Purpose |
| --- | --- |
| `express` | Web server, API routing |
| `pg` | PostgreSQL connection, raw SQL |
| `zod` | Input validation (body, query, `.env`) |
| `jose` | Sign and verify JWTs (access tokens) |
| `node:test` | Test runner (built into Node) |

Passwords are hashed with `scrypt` from `node:crypto`, no external library needed.

## Run locally

```bash
cd apps/be
cp .env.example .env
cp .env.test.example .env.test
pnpm db:up        # PostgreSQL 16 + Adminer (http://localhost:8080) via Docker
pnpm db:migrate   # create tables
pnpm db:seed      # map, UAV models, demo accounts pilot1/pilot2 (password 123456)
pnpm dev          # http://localhost:3000, auto-reloads on code changes
```

Other: `pnpm db:reset` (wipe the DB, then migrate + seed), `pnpm test`, `pnpm typecheck`.

Try the API with [`requests.http`](./requests.http) (VS Code REST Client extension).

## Structure

```
db/migrations/     .sql files, run in name order (001_init.sql, 002_...)
scripts/           migrate, seed
src/
  app.ts           Wires up middleware + routers
  server.ts        Reads .env, connects to the DB, listens
  config.ts        Validates environment variables
  db.ts            Pool PostgreSQL, withTransaction
  lib/             errors, validate, password, tokens, roomCode
  middleware/      requireAuth, errorHandler
  modules/         auth, catalog (uav-models, maps), rooms, flights
test/              API tests against the uav_test DB
```

## API

Auth header: `Authorization: Bearer <accessToken>`. 🔒 = login required.

| Method | Path | Description |
| --- | --- | --- |
| POST | `/auth/register` | `{ username, password, displayName? }` → user + token |
| POST | `/auth/login` | `{ username, password }` → user + token |
| POST | `/auth/refresh` | `{ refreshToken }` → new token pair (old token is revoked) |
| POST | `/auth/logout` | `{ refreshToken }` |
| GET 🔒 | `/me` | Current user |
| GET | `/uav-models` | UAV models |
| GET | `/maps`, `/maps/:id` | Map list, full MapData |
| GET 🔒 | `/me/room` | My current room (or `null`) |
| POST 🔒 | `/rooms` | Create a room `{ mapId? }`, generates an invite code and 5 bot UAVs |
| POST 🔒 | `/rooms/join` | Join a room `{ code }` |
| GET 🔒 | `/rooms/:id` | Room details, members, UAVs |
| POST 🔒 | `/rooms/:id/pick` | Pick a UAV model `{ modelId }` (takes over a bot UAV) |
| POST 🔒 | `/rooms/:id/start` | Host starts the match |
| POST 🔒 | `/rooms/:id/leave` | Leave the room |
| DELETE 🔒 | `/rooms/:id` | Host deletes the room |
| GET 🔒 | `/rooms/:id/uavs/:code` | Find a UAV by code, e.g. `UAV-03` |
| GET 🔒 | `/me/flights?page&limit` | My flight history |
| GET 🔒 | `/me/stats` | Total distance, flight hours, crash count |
| GET 🔒 | `/flights/:id` | Flight details |
| GET 🔒 | `/flights/:id/path` | Points `{ t, x, y, z, speed, battery }` for drawing the flight path |

Errors always have the shape `{ "error": { "code": "ROOM_FULL", "message": "...", "details": ... } }`.

### Room rules

- Every room always has 5 UAVs. A player who picks a UAV model takes over a bot UAV, so bots = 5 − players who have picked.
- At most 5 players; each user can be in only one unfinished room and pilots 1 UAV.
- Waiting room: the UAV model can be changed; leaving returns the UAV to the bots.
- In a match: leaving makes the UAV fall in place (`fallen`).
- If the host leaves, host passes to the earliest joined member; when nobody is left the room becomes `finished`.

Same coordinate system as `packages/shared`: x East, **y altitude**, z South (meters). 2D flight paths are drawn with (x, z).

## Not done yet (next phase)

WebSocket (socket.io), 20Hz simulation engine, recording real flights into `flights` / `flight_points`.
