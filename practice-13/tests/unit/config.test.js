import assert from 'node:assert/strict';
import test from 'node:test';
import { readConfig } from '../../src/config.js';

test('readConfig читает полную корректную конфигурацию', () => {
  const config = readConfig({
    API_PORT: '5513',
    DATABASE_URL: 'postgresql://user:password@127.0.0.1:5432/test',
    ENABLE_DEBUG_RESET: 'true',
  });
  assert.deepEqual(config, {
    port: 5513,
    connectionString: 'postgresql://user:password@127.0.0.1:5432/test',
    enableDebugReset: true,
  });
});

test('readConfig использует безопасные значения по умолчанию', () => {
  const config = readConfig({ DATABASE_URL: 'postgresql://example' });
  assert.equal(config.port, 5505);
  assert.equal(config.enableDebugReset, false);
});

test('readConfig отклоняет отсутствие DATABASE_URL и строку из пробелов', () => {
  // Отсутствие переменной
  assert.throws(() => readConfig({}), /Не задан DATABASE_URL/);

  // Строка только из пробелов
  assert.throws(() => readConfig({ DATABASE_URL: '   ' }), /Не задан DATABASE_URL/);
});

test('readConfig отклоняет порт вне диапазона и нечисловой порт', () => {
  // Ниже диапазона
  assert.throws(
    () => readConfig({ DATABASE_URL: 'postgresql://example', API_PORT: '1023' }),
    /API_PORT должен быть целым числом от 1024 до 65535/,
  );

  // Выше диапазона
  assert.throws(
    () => readConfig({ DATABASE_URL: 'postgresql://example', API_PORT: '70000' }),
    /API_PORT должен быть целым числом от 1024 до 65535/,
  );

  // Не число
  assert.throws(
    () => readConfig({ DATABASE_URL: 'postgresql://example', API_PORT: 'abc' }),
    /API_PORT должен быть целым числом от 1024 до 65535/,
  );

  // Ведущие нули (дополнительный случай для варианта 1)
  assert.throws(
    () => readConfig({ DATABASE_URL: 'postgresql://example', API_PORT: '01' }),
    /API_PORT должен быть целым числом от 1024 до 65535/,
  );
});

test('readConfig принимает только true или false для ENABLE_DEBUG_RESET', () => {
  // Допустимые значения
  const t = readConfig({ DATABASE_URL: 'postgresql://example', ENABLE_DEBUG_RESET: 'true' });
  assert.equal(t.enableDebugReset, true);

  const f = readConfig({ DATABASE_URL: 'postgresql://example', ENABLE_DEBUG_RESET: 'false' });
  assert.equal(f.enableDebugReset, false);

  // Недопустимые значения
  assert.throws(
    () => readConfig({ DATABASE_URL: 'postgresql://example', ENABLE_DEBUG_RESET: 'yes' }),
    /ENABLE_DEBUG_RESET должен быть true или false/,
  );

  assert.throws(
    () => readConfig({ DATABASE_URL: 'postgresql://example', ENABLE_DEBUG_RESET: '1' }),
    /ENABLE_DEBUG_RESET должен быть true или false/,
  );
});
