import assert from 'node:assert/strict';
import test from 'node:test';
import { createShutdown } from '../../src/lifecycle.js';

test('shutdown прекращает приём запросов, закрывает pool и пишет итоговый лог', async () => {
  const calls = [];
  let finishRequests;
  const shutdown = createShutdown({
    server: {
      close(callback) {
        calls.push('close');
        finishRequests = callback;
      },
    },
    pool: {
      async end() {
        calls.push('end');
      },
    },
    logger: {
      log(level, event, fields) {
        calls.push({ level, event, fields });
      },
    },
  });

  const done = shutdown('SIGTERM');
  await Promise.resolve();
  assert.deepEqual(calls, ['close']);
  finishRequests();
  await done;
  assert.deepEqual(calls, [
    'close',
    'end',
    { level: 'info', event: 'shutdown_complete', fields: { signal: 'SIGTERM' } },
  ]);
});

test('повторный shutdown возвращает тот же promise и не закрывает ресурсы дважды', async () => {
  let closeCount = 0;
  let endCount = 0;
  const shutdown = createShutdown({
    server: {
      close(callback) {
        closeCount += 1;
        callback();
      },
    },
    pool: {
      async end() {
        endCount += 1;
      },
    },
    logger: { log() {} },
  });

  const done = shutdown('SIGTERM');
  assert.equal(shutdown('SIGINT'), done);
  await done;
  assert.equal(shutdown('SIGTERM'), done);
  assert.equal(closeCount, 1);
  assert.equal(endCount, 1);
});

test('shutdown завершается ошибкой после ограниченного таймаута', async () => {
  let poolClosing = false;
  const events = [];
  const shutdown = createShutdown({
    server: { close: (callback) => callback() },
    pool: {
      end() {
        poolClosing = true;
        return new Promise(() => {});
      },
    },
    logger: { log: (level, event) => events.push([level, event]) },
    timeoutMs: 10,
  });

  await assert.rejects(shutdown('SIGTERM'), /Превышено время/);
  assert.equal(poolClosing, true);
  assert.deepEqual(events, [['error', 'shutdown_failed']]);
});
