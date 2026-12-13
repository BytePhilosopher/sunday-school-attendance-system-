// Reset a user's password from the terminal (e.g. a forgotten admin password).
//
//   npm run reset-password -- yostina
//
// Asks for the new password without showing it, and signs that user out everywhere.
import readline from 'node:readline';
import { pool, q } from './db.js';
import { hashPassword } from './passwords.js';

const username = process.argv[2];

function ask(question, hidden) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  if (hidden) {
    rl._writeToOutput = (s) => {
      if (s.includes(question)) rl.output.write(s);
      else if (s.includes('\n') || s.includes('\r')) rl.output.write('\n');
    };
  }
  return new Promise((resolve) => rl.question(question, (a) => (rl.close(), resolve(a))));
}

try {
  if (!username) {
    const { rows } = await q('SELECT username, role FROM users ORDER BY id');
    console.log('Usage: npm run reset-password -- <username>\n');
    console.log(rows.length ? `Users: ${rows.map((u) => `${u.username} (${u.role})`).join(', ')}` : 'There are no users yet.');
    process.exitCode = 1;
  } else {
    const { rows } = await q('SELECT id, full_name FROM users WHERE lower(username) = lower($1)', [username]);
    if (!rows.length) throw new Error(`No user named "${username}". Run without a name to list users.`);

    const pw = await ask('New password: ', true);
    if (pw.length < 6) throw new Error('The password must be at least 6 characters.');
    if ((await ask('Repeat it: ', true)) !== pw) throw new Error('The passwords do not match.');

    await q('UPDATE users SET password_hash = $1 WHERE id = $2', [hashPassword(pw), rows[0].id]);
    await q('DELETE FROM sessions WHERE user_id = $1', [rows[0].id]);
    console.log(`Password changed for ${rows[0].full_name} (${username}). You can sign in now.`);
  }
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
