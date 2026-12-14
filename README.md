# UAV

Multiplayer UAV control simulator on a low-poly 3D map.

## Structure

```
apps/fe           React + Vite + TS + react-three-fiber
apps/be           Express + PostgreSQL backend (see apps/be/README.md)
packages/shared   Types, map data, UAV model specs, collision shared by FE/BE
```

## Run

```bash
pnpm install
pnpm dev:fe      # http://localhost:5173
pnpm dev:be      # http://localhost:3000 (requires PostgreSQL, see apps/be/README.md)
pnpm test
pnpm typecheck
```

Requirements: Node >= 22, pnpm >= 10.

## FE pages

| Route | Page |
| --- | --- |
| `/login`, `/register` | Auth |
| `/lobby` | Create a room or join by invite code |
| `/rooms/:code` | Waiting room: players, UAV pick, host start (polls every 2s) |
| `/play/:roomId` | HUD, minimap, key legend (mock simulation until the BE engine exists) |
| `/history`, `/history/:flightId` | Flight history and 2D path |
| `/map` | 3D map preview |

The FE calls the BE at `VITE_API_URL` (default `http://localhost:3000`, see `apps/fe/.env.example`).
Demo accounts after `pnpm --filter @uav/be db:seed`: `pilot1` / `pilot2`, password `123456`.
