// One-time copy of the old SQLite database (data/attendance.db) into Neon Postgres.
//
//   npm run import-sqlite                 # uses data/attendance.db
//   npm run import-sqlite -- path/to.db   # another file
//   npm run import-sqlite -- --force      # overwrite a Neon DB that already has users/attendance
//
// Copies users (logins keep working: same password hash format), members and attendance,
// keeping their ids. Sessions are not copied, so everyone signs in once more.
import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
import { migrate, pool, tx } from './db.js';

const args = process.argv.slice(2);
const force = args.includes('--force');
const file = args.find((a) => !a.startsWith('--')) || 'data/attendance.db';

if (!existsSync(file)) {
  console.error(`SQLite file not found: ${file}`);
  process.exit(1);
}

const lite = new DatabaseSync(file, { readOnly: true });
const users = lite.prepare('SELECT * FROM users ORDER BY id').all();
const members = lite.prepare('SELECT * FROM members ORDER BY id').all();
const attendance = lite.prepare('SELECT * FROM attendance').all();
lite.close();

// SQLite stores "YYYY-MM-DD HH:MM:SS" in UTC.
const ts = (v) => (v ? `${String(v).replace(' ', 'T')}Z` : new Date().toISOString());

await migrate();

try {
  await tx(async (c) => {
    const { rows } = await c.query(
      'SELECT (SELECT COUNT(*) FROM users)::int AS users, (SELECT COUNT(*) FROM attendance)::int AS attendance'
    );
    if ((rows[0].users || rows[0].attendance) && !force) {
      throw new Error(
        `Neon already has ${rows[0].users} users and ${rows[0].attendance} attendance records. Re-run with --force to replace them.`
      );
    }

    await c.query('TRUNCATE attendance, attendance_days, sessions, members, users RESTART IDENTITY CASCADE');

    for (const u of users) {
      await c.query(
        'INSERT INTO users (id, username, full_name, password_hash, role, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
        [u.id, u.username, u.full_name, u.password_hash, u.role, ts(u.created_at)]
      );
    }
    for (const m of members) {
      await c.query(
        `INSERT INTO members (id, full_name, gender, phone, group_name, joined_on, notes, active, sort_order, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [m.id, m.full_name, m.gender, m.phone || null, m.group_name, m.joined_on || null, m.notes || null,
          Boolean(m.active), m.sort_order, ts(m.created_at)]
      );
    }
    for (const a of attendance) {
      await c.query(
        'INSERT INTO attendance (member_id, date, status, recorded_by, recorded_at) VALUES ($1, $2, $3, $4, $5)',
        [a.member_id, a.date, a.status, a.recorded_by, ts(a.recorded_at)]
      );
    }

    // Point the id sequences past the copied ids.
    for (const t of ['users', 'members']) {
      await c.query(`SELECT setval(pg_get_serial_sequence('${t}', 'id'), GREATEST((SELECT MAX(id) FROM ${t}), 1))`);
    }
  });
  console.log(`Imported ${users.length} users, ${members.length} members, ${attendance.length} attendance records into Neon.`);
} catch (err) {
  console.error(`Import failed, nothing was changed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
