import { loadConfig } from './config.js';
import { createPool, pingPool } from './db.js';
import { createPostgresStore } from './store.js';
import { createApp } from './app.js';

let config;
try {
  config = loadConfig();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const pool = createPool(config.databaseUrl);
const store = createPostgresStore(pool);

try {
  await pingPool(pool);
} catch (error) {
  console.error('Не удалось подключиться к базе. Проверьте DATABASE_URL и запуск PostgreSQL.');
  await pool.end();
  process.exit(1);
}

const app = createApp({ store, enableDebugReset: config.enableDebugReset });
const server = app.listen(config.port, '127.0.0.1', () => {
  console.log(`API ПР12: http://127.0.0.1:${config.port}/api`);
  console.log('Остановка: Ctrl+C. Данные хранятся в PostgreSQL.');
});
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? `Порт ${config.port} занят.` : error.message);
  process.exitCode = 1;
});

async function shutdown(signal) {
  console.log(`Получен ${signal}, останавливаемся.`);
  await new Promise(resolve => server.close(resolve));
  await pool.end();
  process.exit(0);
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));