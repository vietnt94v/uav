import { loadConfig } from '../src/config.ts';
import { createDb } from '../src/db.ts';
import { migrate, resetSchema } from './migrate-lib.ts';

const db = createDb(loadConfig().DATABASE_URL);
try {
  if (process.argv.includes('--reset')) {
    await resetSchema(db);
    console.log('Đã xóa sạch schema');
  }
  await migrate(db, console.log);
  console.log('Migration xong');
} finally {
  await db.end();
}
