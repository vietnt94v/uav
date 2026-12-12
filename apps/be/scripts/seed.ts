import { loadConfig } from '../src/config.ts';
import { createDb } from '../src/db.ts';
import { seedDemo, seedStatic } from './seed-lib.ts';

const db = createDb(loadConfig().DATABASE_URL);
try {
  await seedStatic(db);
  console.log('✓ map, routes, UAV models');
  await seedDemo(db);
  console.log('✓ demo accounts pilot1 / pilot2 (password 123456) and sample flights');
} finally {
  await db.end();
}
