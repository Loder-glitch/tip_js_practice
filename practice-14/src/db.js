import { Pool } from 'pg';
import { createLogger } from './logger.js';

export function createPool(connectionString, { logger = createLogger() } = {}) {
  const pool = new Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 3000,
    idleTimeoutMillis: 10000,
    allowExitOnIdle: true,
  });
  pool.on('error', () => logger.log('error', 'database_idle_connection_error'));
  return pool;
}
