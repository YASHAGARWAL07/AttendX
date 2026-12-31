import { readdir, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { pool, query, transaction } from './db.js';

const folder = new URL('../../db/migrations/', import.meta.url);

/** Runs every SQL file in db/migrations that hasn't been applied yet. */
export async function migrate() {
  await query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY)');
  const applied = new Set((await query('SELECT name FROM schema_migrations')).map((r) => r.name));

  for (const file of (await readdir(folder)).sort()) {
    if (!file.endsWith('.sql') || applied.has(file)) continue;
    const sql = await readFile(new URL(file, folder), 'utf8');
    await transaction(async (client) => {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
    });
    console.log(`Applied ${file}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await migrate();
    console.log('Database is up to date.');
  } catch (error) {
    console.error('Migration failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
