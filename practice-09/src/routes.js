import { Router } from 'express';
import { ApiError } from './errors.js';
import { parseFilters, parsePositiveId } from './validation.js';

export function createRouter(store) {
  const router = Router({ caseSensitive: true });

  router.get('/health', (req, res) => {
    res.status(200).json({ data: { status: 'ok' } });
  });

  router.get('/categories', (req, res) => {
    const data = store.listCategories();
    res.status(200).json({ data, meta: { total: data.length } });
  });

  router.get('/tasks', (req, res) => {
    const url = new URL(req.originalUrl, 'http://localhost');
    const filters = parseFilters(url.searchParams);
    const data = store.listTasks(filters);
    res.status(200).json({ data, meta: { total: data.length, filters } });
  });

  router.get('/tasks/:id', (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (id === null) {
      throw new ApiError(400, 'INVALID_ID', 'Некорректный идентификатор задачи.');
    }
    const task = store.getTask(id);
    if (task === null) {
      throw new ApiError(404, 'TASK_NOT_FOUND', 'Задача не найдена.', { id });
    }
    res.status(200).json({ data: task });
  });

  // POST с валидацией — без express.json() (читаем тело вручную, если не распарсилось)
  router.post('/tasks', (req, res) => {
    const body = req.body ?? {};
    const rawTitle = body.title;

    if (typeof rawTitle !== 'string' || rawTitle.trim().length === 0) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Некорректные данные задачи.',
          details: { title: 'Название обязательно и не должно быть пустым.' },
        },
      });
    }

    return res.status(501).json({
      error: { code: 'NOT_IMPLEMENTED', message: 'Запись — в ПР10.' },
    });
  });

  const allow = 'GET, HEAD, OPTIONS, POST';
  const deny = (req, res, next) => {
    res.set('Allow', allow);
    next(new ApiError(405, 'METHOD_NOT_ALLOWED', 'Метод не поддерживается.'));
  };
  router.all('/health', deny);
  router.all('/categories', deny);
  router.all('/tasks', deny);
  router.all('/tasks/:id', deny);

  return router;
}