import pg from 'pg';
import { env } from './env.js';

// Keep DATE columns as 'YYYY-MM-DD' strings so time zones can't shift them.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);

const isLocalhost = /^postgres(?:ql)?:\/\/[^@]*@(?:localhost|127\.0\.0\.1)(?::|\/)/i.test(env.DATABASE_URL);
const useSsl =
  env.DATABASE_URL.includes('neon.tech') ||
  env.DATABASE_URL.includes('sslmode=require') ||
  (env.isProduction && !isLocalhost);

export const pool = new pg.Pool({
  connectionString: env.DATABASE_URL,
  ...(useSsl && { ssl: { rejectUnauthorized: true } }),
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

pool.on('error', (error) => console.error('Database connection error:', error.message));

export async function query<T extends pg.QueryResultRow>(sql: string, params: unknown[] = []) {
  const result = await pool.query<T>(sql, params);
  return result.rows;
}

export async function transaction<T>(work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
