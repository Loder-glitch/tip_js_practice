import assert from 'node:assert/strict';
import test from 'node:test';
import { readConfig } from '../../src/config.js';

const env = { DATABASE_URL: 'postgresql://example' };

test('readConfig читает API_HOST и отклоняет пробельное значение', () => {
  assert.equal(readConfig({ ...env, API_HOST: '0.0.0.0' }).host, '0.0.0.0');
  assert.equal(readConfig(env).host, '127.0.0.1');

  for (const API_HOST of ['', '   ', 'api local', 'a'.repeat(256)]) {
    assert.throws(() => readConfig({ ...env, API_HOST }), /API_HOST/);
  }
});

test('readConfig применяет безопасные значения NODE_ENV, LOG_LEVEL и RELEASE_VERSION', () => {
  const { environment, logLevel, releaseVersion } = readConfig(env);

  assert.equal(environment, 'development');
  assert.equal(logLevel, 'info');
  assert.equal(releaseVersion, '0.0.0-local');
});

test('readConfig отклоняет неизвестные environment, log level и release version', () => {
  assert.throws(() => readConfig({ ...env, NODE_ENV: 'staging' }), /NODE_ENV/);
  assert.throws(() => readConfig({ ...env, LOG_LEVEL: 'verbose' }), /LOG_LEVEL/);

  for (const RELEASE_VERSION of ['', '1.0.0 rc1', '1.0.0+build', 'a'.repeat(65)]) {
    assert.throws(() => readConfig({ ...env, RELEASE_VERSION }), /RELEASE_VERSION/);
  }

  const config = readConfig({
    ...env,
    NODE_ENV: 'test',
    LOG_LEVEL: 'debug',
    RELEASE_VERSION: '1.0.0-rc_1',
  });
  assert.equal(config.environment, 'test');
  assert.equal(config.logLevel, 'debug');
  assert.equal(config.releaseVersion, '1.0.0-rc_1');
});

test('readConfig запрещает ENABLE_DEBUG_RESET=true в production', () => {
  const production = { ...env, NODE_ENV: 'production' };

  assert.throws(
    () => readConfig({ ...production, ENABLE_DEBUG_RESET: 'true' }),
    /ENABLE_DEBUG_RESET/,
  );
  assert.equal(readConfig({ ...production, ENABLE_DEBUG_RESET: 'false' }).enableDebugReset, false);
  assert.equal(readConfig({ ...env, ENABLE_DEBUG_RESET: 'true' }).enableDebugReset, true);
});
