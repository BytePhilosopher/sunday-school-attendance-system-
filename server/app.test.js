// API tests. They run against a throwaway database and WIPE it first:
//
//   TEST_DATABASE_URL=postgresql://user@localhost:5432/attendance_test npm test
//
// For safety the database name must contain "test".
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';

const url = process.env.TEST_DATABASE_URL;
const dbName = url && new URL(url).pathname.slice(1);
const skip = !url ? 'TEST_DATABASE_URL is not set' : !/test/i.test(dbName) ? 'the test database name must contain "test"' : false;

describe('attendance API', { skip }, () => {
  let server, base, db;
  let cookie = '';

  const call = async (method, path, body, headers = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return { status: res.status, headers: res.headers, body: await res.json().catch(() => null) };
  };
  const shift = (iso, days) => {
    const d = new Date(`${iso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Addis_Ababa' }).format(new Date());
  let memberIds;
  const mark = (date, ids, status) => call('PUT', '/api/attendance', { date, records: ids.map((member_id) => ({ member_id, status })) });

  before(async () => {
    process.env.DATABASE_URL = url;
    db = await import('./db.js');
    await db.q('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await db.migrate();
    const { app } = await import('./app.js');
    await new Promise((resolve) => {
      server = app.listen(0, resolve);
    });
    base = `http://localhost:${server.address().port}`;
  });

  after(async () => {
    server?.close();
    await db?.pool.end();
  });

  test('health check', async () => {
    const r = await call('GET', '/api/health');
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  });

  test('first admin setup, then setup is closed', async () => {
    assert.equal((await call('GET', '/api/setup-status')).body.needsSetup, true);
    const r = await call('POST', '/api/setup', { full_name: 'Admin', username: 'admin', password: 'secret123' });
    assert.equal(r.status, 200);
    const again = await call('POST', '/api/setup', { full_name: 'X', username: 'x', password: 'secret123' });
    assert.equal(again.status, 409);
    memberIds = (await call('GET', '/api/members')).body.map((m) => m.id);
    assert.ok(memberIds.length > 0, 'members are seeded');
  });

  test('session tokens are stored hashed', async () => {
    const raw = cookie.split('=')[1];
    const { rows } = await db.q('SELECT token FROM sessions');
    assert.ok(rows.length > 0);
    assert.ok(rows.every((r) => r.token !== raw));
  });

  test('requests without a session are rejected', async () => {
    const saved = cookie;
    cookie = '';
    assert.equal((await call('GET', '/api/members')).status, 401);
    cookie = saved;
  });

  test('cross-site writes are blocked', async () => {
    const r = await call('POST', '/api/members', { full_name: 'X', gender: 'M' }, { origin: 'https://evil.example' });
    assert.equal(r.status, 403);
  });

  test('a missing body gives 400, not 500', async () => {
    assert.equal((await call('POST', '/api/members')).status, 400);
  });

  test('future and never-started past days cannot be marked', async () => {
    assert.equal((await mark(shift(today, 1), [memberIds[0]], 'present')).status, 400);
    assert.equal((await mark(shift(today, -1), [memberIds[0]], 'present')).status, 400);
  });

  test('today: mark, submit only when complete, lock, edit, resubmit', async () => {
    assert.equal((await mark(today, [memberIds[0]], 'present')).status, 200);
    const early = await call('POST', `/api/attendance/${today}/submit`);
    assert.equal(early.status, 400, 'cannot submit with unmarked members');

    assert.equal((await mark(today, memberIds.slice(1), 'absent')).status, 200);
    const done = await call('POST', `/api/attendance/${today}/submit`);
    assert.equal(done.status, 200);
    assert.ok(done.body.day.submitted_at);

    assert.equal((await mark(today, [memberIds[0]], 'late')).status, 409, 'submitted day is locked');

    assert.equal((await call('POST', `/api/attendance/${today}/edit`)).status, 200);
    assert.equal((await mark(today, [memberIds[0]], 'late')).status, 200);
    assert.equal((await call('POST', `/api/attendance/${today}/submit`)).status, 200);

    const day = (await call('GET', `/api/attendance?date=${today}`)).body;
    assert.equal(day.today, today);
    assert.equal(day.marks[memberIds[0]], 'late');
    assert.ok(day.day.submitted_at);
  });

  test('days recorded before submitting existed count as submitted', async () => {
    const old = shift(today, -30);
    await db.q(`INSERT INTO attendance (member_id, date, status) VALUES ($1, $2, 'present')`, [memberIds[0], old]);
    await db.migrate();
    assert.ok((await call('GET', `/api/attendance?date=${old}`)).body.day.submitted_at);
    assert.equal((await call('POST', `/api/attendance/${old}/edit`)).status, 200);
    assert.equal((await mark(old, [memberIds[0]], 'excused')).status, 200, 'reopened past day is editable');
  });

  test('repeated wrong passwords are rate limited', async () => {
    let last;
    for (let i = 0; i < 11; i++) last = await call('POST', '/api/login', { username: 'admin', password: 'wrong-password' });
    assert.equal(last.status, 429);
  });
});
