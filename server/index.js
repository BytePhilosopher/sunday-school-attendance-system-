import { app } from './app.js';
import { migrate, pool } from './db.js';

const PORT = Number(process.env.PORT) || 3000;

await migrate();
const server = app.listen(PORT, () => console.log(`Ready on http://localhost:${PORT}`));

// Graceful shutdown: hosts send SIGTERM on redeploy. Finish open requests, then close the DB pool.
let closing = false;
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    if (closing) return;
    closing = true;
    console.log(`${signal} received, shutting down…`);
    server.close(() => pool.end().finally(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10_000).unref();
  });
}
