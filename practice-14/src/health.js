import { Router } from 'express';

export function createHealthRouter({ store, releaseVersion }) {
  const router = Router({ caseSensitive: true });

  router.get('/live', (req, res) => res.json({ status: 'ok' }));
  router.get('/ready', async (req, res) => {
    let ready;
    try {
      ready = (await store.ping()) === true;
    } catch {
      ready = false;
    }
    res
      .status(ready ? 200 : 503)
      .json({ status: ready ? 'ready' : 'not_ready', version: releaseVersion });
  });

  return router;
}
