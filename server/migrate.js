// Creates/updates the database tables. Runs during the Vercel build (serverless functions don't
// run start-up code); `npm start` does the same automatically.
import { migrate, pool } from './db.js';

await migrate();
await pool.end();
console.log('Database is up to date.');
