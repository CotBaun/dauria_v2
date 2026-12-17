import { createApp } from './app.js';
import { config } from './config/env.js';
import { closeDatabase, initDatabase } from './db/database.js';

initDatabase();
const app = createApp();

const server = app.listen(config.port, config.host, () => {
  console.log(`[portal-backend] listening on http://${config.host}:${config.port} (${config.nodeEnv})`);
  console.log(`[portal-backend] sqlite: ${config.dbPath}`);
  console.log(`[portal-backend] media:  ${config.mediaDir}`);
});

function shutdown(signal: string) {
  console.log(`[portal-backend] ${signal} received, shutting down...`);
  server.close(() => {
    closeDatabase();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
