// Adds the members listed in seed-members.js that aren't in the database yet (matched by exact name).
// Safe to run more than once: existing members are never changed or duplicated.
//
//   npm run add-members -- --dry-run   # show who would be added
//   npm run add-members                # add them
import { migrate, pool, tx } from './db.js';
import seedMembers from './seed-members.js';

const dryRun = process.argv.includes('--dry-run');

try {
  await migrate();
  const added = await tx(async (c) => {
    await c.query('LOCK TABLE members IN EXCLUSIVE MODE');
    const { rows } = await c.query('SELECT full_name FROM members');
    const existing = new Set(rows.map((r) => r.full_name.trim()));
    const missing = seedMembers.filter((m) => !existing.has(m.full_name));
    if (dryRun || !missing.length) return missing;
    await c.query(
      `INSERT INTO members (full_name, gender, sort_order)
       SELECT name, gender, (SELECT COALESCE(MAX(sort_order), 0) FROM members) + ord
       FROM unnest($1::text[], $2::text[]) WITH ORDINALITY AS t(name, gender, ord)`,
      [missing.map((m) => m.full_name), missing.map((m) => m.gender)]
    );
    return missing;
  });
  const label = (m) => `${m.full_name} (${m.gender === 'F' ? 'ሴ' : 'ወ'})`;
  if (!added.length) console.log('Everyone is already in the database. Nothing to add.');
  else console.log(`${dryRun ? 'Would add' : 'Added'} ${added.length} members:\n  ${added.map(label).join('\n  ')}`);
} catch (err) {
  console.error(`Failed, nothing was changed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
