import { createApp } from './app.js';
import { pool, query } from './config/db.js';
import { env } from './config/env.js';

try {
  await query('SELECT 1');
} catch (error) {
  console.error('Cannot connect to PostgreSQL. Check DATABASE_URL in backend/.env.');
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

const server = createApp().listen(env.PORT, () => {
  console.log(`AttendX API listening on http://localhost:${env.PORT}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => pool.end()));
}
