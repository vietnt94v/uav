# UAV

Mô phỏng điều khiển UAV nhiều người chơi trên map 3D low-poly.

## Cấu trúc

```
apps/fe           React + Vite + TS + react-three-fiber
apps/be           Backend Express + PostgreSQL (xem apps/be/README.md)
packages/shared   Types, dữ liệu map, thông số loại UAV, va chạm dùng chung FE/BE
```

## Chạy

```bash
pnpm install
pnpm dev:fe      # http://localhost:5173
pnpm dev:be      # http://localhost:3000 (cần PostgreSQL, xem apps/be/README.md)
pnpm test
pnpm typecheck
```

Yêu cầu: Node >= 22, pnpm >= 10.
