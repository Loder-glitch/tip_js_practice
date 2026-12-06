function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Не задана переменная окружения ${name}.`);
  return value;
}

export function loadConfig() {
  const rawPort = process.argv[2] ?? process.env.API_PORT ?? '5505';
  const port = Number(rawPort);
  if (!/^\d+$/.test(rawPort) || !Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error('Порт должен быть целым числом от 1024 до 65535.');
  }
  const databaseUrl = required('DATABASE_URL');
  // Не разбираем URL ради пароля, но проверяем, что схема postgres.
  if (!/^postgres(ql)?:\/\//.test(databaseUrl)) {
    throw new Error('DATABASE_URL должен начинаться с postgresql://');
  }
  return {
    port,
    databaseUrl,
    enableDebugReset: process.env.ENABLE_DEBUG_RESET === 'true',
  };
}