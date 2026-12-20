import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import { createLogger, requestLogger } from '../../src/logger.js';
import { request, startServer } from '../support/http.js';

const timestamp = '2026-01-02T03:04:05.000Z';

function captureLogger(level = 'info') {
  const lines = [];
  const logger = createLogger({
    level,
    clock: () => new Date(timestamp),
    output: { write: (line) => lines.push(line) },
  });
  return { logger, lines };
}

test('logger пишет одну JSON-запись с обязательными полями', () => {
  const { logger, lines } = captureLogger();
  logger.log('info', 'test_event', { requestId: 'r1' });
  assert.equal(lines.length, 1);
  assert.equal(lines[0].split('\n').length, 2);
  assert.ok(lines[0].endsWith('\n'));
  assert.deepEqual(JSON.parse(lines[0]), {
    timestamp,
    level: 'info',
    event: 'test_event',
    requestId: 'r1',
  });
});

test('logger отбрасывает события ниже настроенного уровня', () => {
  const { logger, lines } = captureLogger('warn');
  for (const level of ['debug', 'info', 'warn', 'error']) {
    logger.log(level, 'test_event');
  }
  assert.deepEqual(
    lines.map((line) => JSON.parse(line).level),
    ['warn', 'error'],
  );
});

test('logger скрывает password, authorization, cookie и connectionString', () => {
  const { logger, lines } = captureLogger();
  const fields = {
    password: 'secret-password',
    headers: { AUTHORIZATION: 'secret-token', Cookie: 'secret-cookie', accept: 'application/json' },
    options: [{ ConnectionString: 'secret-address' }],
  };
  logger.log('info', 'test_event', fields);

  assert.doesNotMatch(lines[0], /secret-/);
  const { password, headers, options } = JSON.parse(lines[0]);
  assert.equal(password, '[REDACTED]');
  assert.deepEqual(headers, {
    AUTHORIZATION: '[REDACTED]',
    Cookie: '[REDACTED]',
    accept: 'application/json',
  });
  assert.deepEqual(options, [{ ConnectionString: '[REDACTED]' }]);
  assert.equal(fields.password, 'secret-password');
});

test('requestLogger возвращает X-Request-Id и фиксирует метод, путь, статус и durationMs', async (t) => {
  const { logger, lines } = captureLogger();
  const app = express();
  const times = [10, 14.25];
  app.use(
    requestLogger({ logger, createRequestId: () => 'server-r1', clock: () => times.shift() }),
  );
  app.post('/work', (req, res) => res.status(201).json({ created: true }));

  const { close, origin } = await startServer(app);
  t.after(close);

  const { response } = await request(origin, '/work?password=secret-query', { method: 'POST' });
  assert.equal(response.headers.get('x-request-id'), 'server-r1');
  assert.equal(lines.length, 1);
  assert.deepEqual(JSON.parse(lines[0]), {
    timestamp,
    level: 'info',
    event: 'http_request',
    requestId: 'server-r1',
    method: 'POST',
    path: '/work',
    status: 201,
    durationMs: 4.25,
  });
});

test('вариант 1: requestLogger принимает безопасный X-Request-Id и заменяет остальные', async (t) => {
  const { logger, lines } = captureLogger();
  const app = express();
  app.use(requestLogger({ logger, createRequestId: () => 'generated-r1' }));
  app.get('/ready', (req, res) => res.json({ ok: true }));

  const { close, origin } = await startServer(app);
  t.after(close);

  const maxLengthId = 'a'.repeat(64);
  for (const [incoming, expected] of [
    ['Client_7.id-1', 'Client_7.id-1'],
    [maxLengthId, maxLengthId],
    ['unsafe id', 'generated-r1'],
    ['one,two', 'generated-r1'],
    ['a'.repeat(65), 'generated-r1'],
  ]) {
    const { response } = await request(origin, '/ready', {
      headers: { 'X-Request-Id': incoming },
    });
    assert.equal(response.headers.get('x-request-id'), expected);
    assert.equal(JSON.parse(lines.at(-1)).requestId, expected);
  }
});
