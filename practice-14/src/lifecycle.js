export function createShutdown({ server, pool, logger, timeoutMs = 10_000 }) {
  let shutdownPromise;

  async function closeResources() {
    try {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error && error.code !== 'ERR_SERVER_NOT_RUNNING') {
            reject(error);
            return;
          }
          resolve();
        });
      });
    } finally {
      await pool.end();
    }
  }

  return function shutdown(signal) {
    shutdownPromise ??= Promise.resolve().then(async () => {
      let timer;
      const timeout = new Promise((resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error('Превышено время завершения работы.')),
          timeoutMs,
        );
      });

      try {
        await Promise.race([closeResources(), timeout]);
      } catch (error) {
        logger.log('error', 'shutdown_failed', { signal });
        throw error;
      } finally {
        clearTimeout(timer);
      }
      logger.log('info', 'shutdown_complete', { signal });
    });
    return shutdownPromise;
  };
}
