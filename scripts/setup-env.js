import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const target = new URL('../backend/.env', import.meta.url);

if (existsSync(target)) {
  console.log('backend/.env already exists, leaving it unchanged.');
} else {
  const example = readFileSync(new URL('../backend/.env.example', import.meta.url), 'utf8');
  const secret = randomBytes(48).toString('hex');
  writeFileSync(target, example.replace('JWT_SECRET=', `JWT_SECRET=${secret}`), { mode: 0o600 });
  console.log('Created backend/.env. Now set DATABASE_URL in that file.');
}
