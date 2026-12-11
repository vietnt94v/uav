import { loadConfig } from '../src/config.ts';
import { createDb } from '../src/db.ts';
import { seedDemo, seedStatic } from './seed-lib.ts';

const db = createDb(loadConfig().DATABASE_URL);
try {
  await seedStatic(db);
  console.log('✓ map, lộ trình, loại UAV');
  await seedDemo(db);
  console.log('✓ tài khoản demo pilot1 / pilot2 (mật khẩu 123456) và chuyến bay mẫu');
} finally {
  await db.end();
}
