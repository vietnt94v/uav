import { createApp } from './app.ts';
import { loadConfig } from './config.ts';
import { createDb } from './db.ts';
import { AccessTokens } from './lib/tokens.ts';

const config = loadConfig();
const db = createDb(config.DATABASE_URL);
const app = createApp({
  db,
  tokens: new AccessTokens(config.JWT_SECRET, config.ACCESS_TOKEN_TTL),
  refreshTokenDays: config.REFRESH_TOKEN_DAYS,
});

const server = app.listen(config.PORT, () => {
  console.log(`uav-be chạy tại http://localhost:${config.PORT}`);
});

// Tắt server gọn gàng khi Ctrl+C
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => void db.end().then(() => process.exit(0)));
  });
}
