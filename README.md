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
