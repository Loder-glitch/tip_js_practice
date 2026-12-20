import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { request, startServer } from '../support/http.js';

const releaseVersion = '1.0.0';
const logger = { log() {} };

test('GET /health/live отвечает 200 без обращения к PostgreSQL', async (t) => {
  const calls = [];
  const store = new Proxy(
    {},
    {
      get(target, property) {
        calls.push(property);
        throw new Error('В liveness не должно быть обращения к БД');
      },
    },
  );
  const { close, origin } = await startServer(createApp({ store, releaseVersion, logger }));
  t.after(close);

  const { response, body } = await request(origin, '/health/live');
  assert.equal(response.status, 200);
  assert.deepEqual(body, { status: 'ok' });
  assert.deepEqual(calls, []);
});

test('GET /health/ready отвечает 200 и сообщает версию при доступной базе', async (t) => {
  let checks = 0;
  const store = {
    async ping() {
      checks += 1;
      return true;
    },
  };
  const { close, origin } = await startServer(createApp({ store, releaseVersion, logger }));
  t.after(close);

  const { response, body } = await request(origin, '/health/ready');
  assert.equal(response.status, 200);
  assert.deepEqual(body, { status: 'ready', version: releaseVersion });
  assert.equal(checks, 1);
});

test('GET /health/ready отвечает 503 без внутренних деталей при отказе базы', async (t) => {
  const failure = Object.assign(new Error('private-db.internal:5432'), { code: '08006' });
  let checks = 0;
  const store = {
    async ping() {
      checks += 1;
      if (checks === 1) {
        throw failure;
      }
      return false;
    },
  };
  const { close, origin } = await startServer(createApp({ store, releaseVersion, logger }));
  t.after(close);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { response, body } = await request(origin, '/health/ready');
    assert.equal(response.status, 503);
    assert.deepEqual(body, { status: 'not_ready', version: releaseVersion });
  }
});
