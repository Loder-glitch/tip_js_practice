import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';

const levels = { debug: 0, info: 1, warn: 2, error: 3 };
const secretFields = new Set(['password', 'authorization', 'cookie', 'connectionstring']);

export function createLogger({
  level = 'info',
  output = process.stdout,
  clock = () => new Date(),
} = {}) {
  return {
    log(eventLevel, event, fields = {}) {
      if (levels[eventLevel] < levels[level]) {
        return;
      }

      const entry = { ...fields, timestamp: clock().toISOString(), level: eventLevel, event };
      const line = JSON.stringify(entry, (key, value) =>
        secretFields.has(key.toLowerCase()) ? '[REDACTED]' : value,
      );
      output.write(line + '\n');
    },
  };
}

export function requestLogger({
  logger,
  createRequestId = randomUUID,
  clock = () => performance.now(),
}) {
  return (req, res, next) => {
    const incomingId = req.get('X-Request-Id');
    const requestId = /^[A-Za-z0-9._-]{1,64}$/.test(incomingId ?? '')
      ? incomingId
      : createRequestId();
    const started = clock();
    const { method, path } = req;

    res.set('X-Request-Id', requestId);
    res.once('finish', () => {
      logger.log('info', 'http_request', {
        requestId,
        method,
        path,
        status: res.statusCode,
        durationMs: clock() - started,
      });
    });
    next();
  };
}
