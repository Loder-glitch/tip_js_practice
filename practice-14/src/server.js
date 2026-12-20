import { once } from 'node:events';
import { createApp } from './app.js';
import { readConfig } from './config.js';
import { createPool } from './db.js';
import { createShutdown } from './lifecycle.js';
import { createLogger } from './logger.js';
import { createPostgresStore } from './store.js';

let logger = createLogger();
let pool;
let shutdown;

try {
  const config = readConfig();
  logger = createLogger({ level: config.logLevel });
  pool = createPool(config.connectionString, { logger });
  const store = createPostgresStore(pool);
  const server = createApp({
    store,
    enableDebugReset: config.enableDebugReset,
    releaseVersion: config.releaseVersion,
    logger,
  }).listen(config.port, config.host);

  shutdown = createShutdown({ server, pool, logger });
  const stop = async (signal, exitCode) => {
    process.exitCode ||= exitCode;
    try {
      await shutdown(signal);
    } catch {
      process.exitCode = 1;
      server.closeAllConnections();
      process.exit(process.exitCode);
    }
  };

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => void stop(signal, 0));
  }
  await once(server, 'listening');
  server.on('error', () => {
    logger.log('error', 'server_error');
    void stop('server_error', 1);
  });

  logger.log('info', 'server_started', {
    host: config.host,
    port: config.port,
    environment: config.environment,
    version: config.releaseVersion,
  });
} catch {
  logger.log('error', 'startup_failed');
  process.exitCode = 1;
  try {
    if (shutdown) {
      await shutdown('startup_failed');
    } else {
      await pool?.end();
    }
  } catch {
    process.exit(process.exitCode);
  }
}
