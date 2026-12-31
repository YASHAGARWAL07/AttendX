// End-to-end API tests against a real PostgreSQL database.
// TEST_DATABASE_URL is wiped on every run.
import 'dotenv/config';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';

const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl) throw new Error('Set TEST_DATABASE_URL in backend/.env to run the API tests');
if (testUrl === process.env.DATABASE_URL) {
  throw new Error('TEST_DATABASE_URL must differ from DATABASE_URL: tests erase it');
}
Object.assign(process.env, { DATABASE_URL: testUrl, NODE_ENV: 'test', AUTH_RATE_LIMIT: '8' });

const { createApp } = await import('../src/app.js');
const { pool, query } = await import('../src/config/db.js');
const { migrate } = await import('../src/config/migrate.js');

let base = '';
let server: ReturnType<ReturnType<typeof createApp>['listen']>;

/** A tiny browser: keeps cookies and sends the CSRF token. */
function client() {
  const jar = new Map<string, string>();
  let token = '';

  async function send(method: string, path: string, body?: unknown, extra: Record<string, string> = {}) {
    const response = await fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '),
        'X-CSRF-Token': token,
        ...extra,
      },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [name, value] = cookie.split(';')[0].split('=');
      if (value) jar.set(name, value);
      else jar.delete(name);
    }
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null, headers: response.headers };
  }

  return {
    send,
    jar,
    async refreshCsrf() {
      token = (await send('GET', '/auth/csrf')).body.csrfToken;
    },
  };
}

async function signUp(email: string) {
  const user = client();
  await user.refreshCsrf();
  const response = await user.send('POST', '/auth/register', { name: 'Test Student', email, password: 'correct-horse-1' });
  assert.equal(response.status, 201);
  await user.refreshCsrf();
  return user;
}

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const newSubject = (name: string, extra = {}) => ({
  name,
  code: '',
  teacher: '',
  priorAttended: 0,
  priorConducted: 0,
  ...extra,
});

before(async () => {
  await query('DROP SCHEMA public CASCADE');
  await query('CREATE SCHEMA public');
  await migrate();
  server = createApp().listen(0);
  base = `http://localhost:${(server.address() as AddressInfo).port}/api`;
});

after(async () => {
  server.close();
  await pool.end();
});

let alice: ReturnType<typeof client>;
let bob: ReturnType<typeof client>;
let maths: number;
let record: number;

describe('authentication and request security', () => {
  it('connects to the database and sets security headers', async () => {
    const response = await client().send('GET', '/health');
    assert.deepEqual(response.body, { status: 'ok' });
    assert.ok(response.headers.get('content-security-policy'));
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  });

  it('rejects state changes without a CSRF token', async () => {
    const response = await client().send('POST', '/auth/register', { name: 'x', email: 'x@y.com', password: '12345678' });
    assert.equal(response.status, 403);
  });

  it('registers, hashes the password and sets an HTTP-only cookie', async () => {
    const user = client();
    await user.refreshCsrf();
    const response = await user.send('POST', '/auth/register', {
      name: 'Alice',
      email: 'Alice@Example.com',
      password: 'correct-horse-1',
    });
    assert.equal(response.status, 201);
    assert.deepEqual(Object.keys(response.body.user).sort(), ['department', 'email', 'enrollment', 'id', 'name']);
    assert.equal(response.body.user.email, 'alice@example.com');
    assert.match(response.headers.getSetCookie().join(), /attendx_session=.*HttpOnly.*SameSite=Lax/);

    const [row] = await query('SELECT password_hash FROM users');
    assert.match(row.password_hash, /^\$2[aby]\$12\$/);
    alice = user;
  });

  it('rejects a CSRF token issued before login', async () => {
    const response = await alice.send('POST', '/subjects', newSubject('Stale token'));
    assert.equal(response.status, 403);
    await alice.refreshCsrf();
  });

  it('rejects unknown origins', async () => {
    const response = await alice.send('GET', '/subjects', undefined, { Origin: 'https://evil.example' });
    assert.equal(response.status, 403);
  });

  it('validates input and handles malformed JSON', async () => {
    const short = await alice.send('POST', '/subjects', newSubject(''));
    assert.equal(short.status, 400);
    const broken = await alice.send('POST', '/subjects', '{oops');
    assert.equal(broken.status, 400);
  });

  it('logs in and out', async () => {
    const user = client();
    await user.refreshCsrf();
    const wrong = await user.send('POST', '/auth/login', { email: 'alice@example.com', password: 'nope' });
    assert.equal(wrong.status, 401);
    const right = await user.send('POST', '/auth/login', { email: 'alice@example.com', password: 'correct-horse-1' });
    assert.equal(right.status, 200);
    await user.refreshCsrf();
    assert.equal((await user.send('GET', '/auth/me')).body.user.email, 'alice@example.com');
    assert.equal((await user.send('POST', '/auth/logout')).status, 204);
    assert.equal((await user.send('GET', '/auth/me')).body.user, null);
    assert.equal((await user.send('GET', '/subjects')).status, 401);
  });
});

describe('subjects and attendance', () => {
  it('creates a subject with opening attendance', async () => {
    const response = await alice.send('POST', '/subjects', newSubject('Maths', { priorAttended: 3, priorConducted: 4 }));
    assert.equal(response.status, 201);
    assert.equal(response.body.stats.status, 'limit');
    maths = response.body.id;

    assert.equal((await alice.send('POST', '/subjects', newSubject('maths'))).status, 409);
    const invalid = newSubject('Bad', { priorAttended: 5, priorConducted: 4 });
    assert.equal((await alice.send('POST', '/subjects', invalid)).status, 400);
  });

  it('records attendance and recalculates', async () => {
    const response = await alice.send('POST', '/attendance', { subjectId: maths, date: today, slot: 1, status: 'absent' });
    assert.equal(response.status, 201);
    record = response.body.id;

    const subject = (await alice.send('GET', `/subjects/${maths}`)).body;
    assert.deepEqual([subject.attended, subject.conducted, subject.stats.status], [3, 5, 'below']);
    assert.equal(subject.stats.mustAttend, 3);
    const [alert] = (await alice.send('GET', '/notifications')).body;
    assert.equal(alert.type, 'below');
  });

  it('blocks duplicate, invalid slot, and future records', async () => {
    const entry = { subjectId: maths, date: today, slot: 1, status: 'present' };
    assert.equal((await alice.send('POST', '/attendance', entry)).status, 409);
    assert.equal((await alice.send('POST', '/attendance', { ...entry, slot: 0 })).status, 400);
    assert.equal((await alice.send('POST', '/attendance', { ...entry, slot: 13 })).status, 400);
    assert.equal((await alice.send('POST', '/attendance', { ...entry, date: '2999-01-01' })).status, 400);
    assert.equal((await alice.send('POST', '/attendance', { ...entry, date: '2026-02-30' })).status, 400);
  });

  it('corrects a record and updates the alert', async () => {
    const response = await alice.send('PATCH', `/attendance/${record}`, { status: 'present' });
    assert.equal(response.status, 200);
    assert.equal(response.body.date, today);

    const subject = (await alice.send('GET', `/subjects/${maths}`)).body;
    assert.deepEqual([subject.attended, subject.conducted], [4, 5]);
    assert.equal(subject.stats.status, 'limit');
    assert.equal((await alice.send('GET', '/notifications')).body[0].type, 'limit');
  });

  it('keeps the mandatory 75% rule non-editable', async () => {
    const response = await alice.send('PATCH', `/subjects/${maths}`, { customThreshold: 50 });
    assert.equal(response.status, 200);
    assert.equal(response.body.customThreshold, undefined);
    assert.equal(response.body.threshold, undefined);
    assert.equal(response.body.stats.status, 'limit');
    assert.equal(response.body.stats.canMiss, 0);
  });

  it('creates a recovered notification when rising above 75% from below', async () => {
    await alice.send('PATCH', `/attendance/${record}`, { status: 'absent' });
    assert.equal((await alice.send('GET', '/notifications')).body[0].type, 'below');
    const extra = await alice.send('POST', '/attendance', { subjectId: maths, date: today, slot: 2, status: 'present' });
    assert.equal(extra.status, 201);
    await alice.send('PATCH', `/attendance/${record}`, { status: 'present' });
    const [alert] = (await alice.send('GET', '/notifications')).body;
    assert.equal(alert.type, 'recovered');
    assert.equal((await alice.send('PATCH', `/notifications/${alert.id}/read`)).status, 204);
    assert.equal((await alice.send('POST', '/notifications/read-all')).status, 204);
    assert.equal((await alice.send('DELETE', `/attendance/${extra.body.id}`)).status, 204);
  });

  it('manages the timetable and rejects overlaps', async () => {
    const entry = { subjectId: maths, weekday: 1, startTime: '09:00', endTime: '10:00', room: 'A1' };
    const created = await alice.send('POST', '/timetable', entry);
    assert.equal(created.status, 201);
    assert.equal((await alice.send('POST', '/timetable', { ...entry, startTime: '09:30' })).status, 409);
    const backwards = { ...entry, weekday: 2, endTime: '08:00' };
    assert.equal((await alice.send('POST', '/timetable', backwards)).status, 400);
    const edited = await alice.send('PATCH', `/timetable/${created.body.id}`, { room: 'B2' });
    assert.equal(edited.body.room, 'B2');
    assert.equal(edited.body.startTime, '09:00');
  });
});

describe('data isolation between students', () => {
  before(async () => {
    bob = await signUp('bob@example.com');
  });

  it("hides another student's data", async () => {
    for (const path of ['/subjects', '/attendance', '/timetable', '/notifications']) {
      assert.deepEqual((await bob.send('GET', path)).body, [], path);
    }
    assert.deepEqual((await bob.send('GET', `/attendance?subjectId=${maths}`)).body, []);
    assert.equal((await bob.send('GET', `/subjects/${maths}`)).status, 404);
  });

  it("cannot modify another student's data", async () => {
    const [alert] = (await alice.send('GET', '/notifications')).body;
    const [slot] = (await alice.send('GET', '/timetable')).body;
    const [semester] = (await alice.send('GET', '/semesters')).body;
    const attempts: [string, string, unknown?][] = [
      ['PATCH', `/subjects/${maths}`, { name: 'Hacked' }],
      ['DELETE', `/subjects/${maths}`],
      ['POST', '/attendance', { subjectId: maths, date: today, slot: 2, status: 'absent' }],
      ['PATCH', `/attendance/${record}`, { status: 'absent' }],
      ['DELETE', `/attendance/${record}`],
      ['POST', '/timetable', { subjectId: maths, weekday: 3, startTime: '09:00', endTime: '10:00', room: '' }],
      ['PATCH', `/timetable/${slot.id}`, { room: 'x' }],
      ['DELETE', `/timetable/${slot.id}`],
      ['PATCH', `/notifications/${alert.id}/read`],
      ['PATCH', `/semesters/${semester.id}`, { threshold: 1 }],
      ['POST', `/semesters/${semester.id}/activate`],
      ['DELETE', `/semesters/${semester.id}`],
    ];
    for (const [method, path, body] of attempts) {
      assert.equal((await bob.send(method, path, body)).status, 404, `${method} ${path}`);
    }
    const subject = (await alice.send('GET', `/subjects/${maths}`)).body;
    assert.deepEqual([subject.name, subject.attended, subject.conducted], ['Maths', 4, 5]);
  });

  it('ignores a userId supplied by the client', async () => {
    const [{ id }] = await query("SELECT id FROM users WHERE email = 'alice@example.com'");
    await bob.send('POST', '/subjects', { ...newSubject('Physics'), userId: id });
    assert.equal((await alice.send('GET', '/subjects')).body.length, 1);
    assert.equal((await bob.send('GET', '/subjects')).body.length, 1);
  });
});

describe('semesters and account', () => {
  it('keeps each semester separate', async () => {
    const next = { name: 'Semester 2', startDate: null, endDate: null };
    const created = await alice.send('POST', '/semesters', next);
    await alice.send('POST', `/semesters/${created.body.id}/activate`);
    assert.deepEqual((await alice.send('GET', '/subjects')).body, []);
    assert.equal((await alice.send('DELETE', `/semesters/${created.body.id}`)).status, 400);
  });

  it('locks profile name, department, and email for security', async () => {
    const change = { name: 'Alice', email: 'new@example.com' };
    assert.equal((await alice.send('PATCH', '/profile', change)).status, 403);
    assert.equal((await alice.send('PATCH', '/profile', { ...change, currentPassword: 'correct-horse-1' })).status, 403);
    assert.equal((await alice.send('PATCH', '/profile', { name: 'Alice Updated' })).status, 403);
    assert.equal((await alice.send('PATCH', '/profile', { name: 'Alice', department: 'Physics' })).status, 403);
  });

  it('signs out other sessions on password change', async () => {
    const oldSession = alice.jar.get('attendx_session')!;
    const response = await alice.send('PUT', '/profile/password', {
      currentPassword: 'correct-horse-1',
      newPassword: 'battery-staple-2',
    });
    assert.equal(response.status, 204);
    assert.equal((await alice.send('GET', '/subjects')).status, 200);
    const stale = await client().send('GET', '/subjects', undefined, { Cookie: `attendx_session=${oldSession}` });
    assert.equal(stale.status, 401);
  });

  it('rate limits repeated logins', async () => {
    const user = client();
    await user.refreshCsrf();
    let status = 0;
    for (let i = 0; i < 9; i++) {
      status = (await user.send('POST', '/auth/login', { email: 'a@b.com', password: 'x' })).status;
    }
    assert.equal(status, 429);
  });

  it('requires OTP verification and blocks duplicate CURAJ enrollment IDs', async () => {
    const curajUser = client();
    await curajUser.refreshCsrf();
    const missingOtp = await curajUser.send('POST', '/auth/register', {
      name: 'CURAJ Student',
      enrollment: '2024btcse000',
      department: 'Computer Science and Engineering',
      password: 'correct-horse-1',
    });
    assert.equal(missingOtp.status, 400);

    const otpReq = await curajUser.send('POST', '/auth/send-otp', {
      name: 'CURAJ Student',
      enrollment: '2024btcse000',
    });
    assert.equal(otpReq.status, 200);
    assert.equal(otpReq.body.email, '2024btcse000@curaj.ac.in');

    const badOtp = await curajUser.send('POST', '/auth/register', {
      name: 'CURAJ Student',
      enrollment: '2024btcse000',
      department: 'Computer Science and Engineering',
      otp: '000000',
      password: 'correct-horse-1',
    });
    assert.equal(badOtp.status, 400);

    const forgot = await curajUser.send('POST', '/auth/forgot-password', { identifier: '2024BTCSE000' });
    assert.equal(forgot.status, 200);
    const badReset = await curajUser.send('POST', '/auth/reset-password', {
      identifier: '2024BTCSE000',
      otp: '000000',
      newPassword: 'new-password-1',
    });
    assert.equal(badReset.status, 400);
  });
});
