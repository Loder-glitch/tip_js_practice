import { Router } from 'express';
import { ApiError } from './errors.js';
import { parseFilters, parsePositiveId } from './validation.js';

const ALLOW = {
  health: 'GET, HEAD, OPTIONS',
  categories: 'GET, HEAD, OPTIONS',
  tasks: 'GET, HEAD, POST, OPTIONS',
  task: 'GET, HEAD, PATCH, DELETE, OPTIONS',
  debugReset: 'POST, OPTIONS',
};

export function createRouter(store, { enableDebugReset = false } = {}) {
  const router = Router({ caseSensitive: true });

  router.get('/health', async (req, res) => {
    await store.ping();
    res.status(200).json({ data: { status: 'ok', database: 'connected' } });
  });

  router.get('/categories', async (req, res) => {
    const data = await store.listCategories();
    res.status(200).json({ data, meta: { total: data.length } });
  });

  router.get('/tasks', async (req, res) => {
    const url = new URL(req.originalUrl, 'http://localhost');
    const filters = parseFilters(url.searchParams);
    const data = await store.listTasks(filters);
    res.status(200).json({ data, meta: { total: data.length, filters } });
  });

  router.get('/tasks/:id', async (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (id === null) throw new ApiError(400, 'INVALID_ID', 'Некорректный идентификатор задачи.');
    const task = await store.getTask(id);
    if (task === null) throw new ApiError(404, 'TASK_NOT_FOUND', 'Задача не найдена.', { id });
    res.status(200).json({ data: task });
  });

  if (enableDebugReset) {
    router.post('/debug/reset', async (req, res) => {
      const result = await store.reset();
      res.status(200).json({ data: result });
    });
    router.all('/debug/reset', deny(ALLOW.debugReset));
  }

  const deny = allow => (req, res, next) => {
    res.set('Allow', allow);
    next(new ApiError(405, 'METHOD_NOT_ALLOWED', 'Метод не поддерживается.'));
  };
  router.all('/health', deny(ALLOW.health));
  router.all('/categories', deny(ALLOW.categories));
  router.all('/tasks', deny(ALLOW.tasks));
  router.all('/tasks/:id', deny(ALLOW.task));

  return router;
}