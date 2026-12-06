import { Router } from 'express';
import { ApiError } from './errors.js';
import { validateTaskInput } from './task-validation.js';
import { readJsonBody } from './json-body.js';
import { requireTask } from './task-resource.js';

function categoryIds(store) {
  return new Set(store.listCategories().map(category => category.id));
}

export function createWriteRouter(store) {
  const router = Router({ caseSensitive: true });

  // POST /api/tasks
  router.post('/tasks', async (req, res, next) => {
    try {
      const body = await readJsonBody(req);
      const value = validateTaskInput(body, { partial: false, categoryIds: categoryIds(store) });
      const task = store.createTask(value);
      res.status(201)
        .location(`/api/tasks/${task.id}`)
        .json({ data: task });
    } catch (error) {
      next(error);
    }
  });

  // PATCH /api/tasks/:id
  router.patch('/tasks/:id', requireTask(store), async (req, res, next) => {
    try {
      const body = await readJsonBody(req);
      const changes = validateTaskInput(body, { partial: true, categoryIds: categoryIds(store) });
      const updated = store.updateTask(req.task.id, changes);
      if (updated === null) {
        // Запись могли удалить, пока читали тело.
        throw new ApiError(404, 'TASK_NOT_FOUND', `Задача с id ${req.task.id} не найдена.`, { id: req.task.id });
      }
      res.status(200).json({ data: updated });
    } catch (error) {
      next(error);
    }
  });

  // DELETE /api/tasks/:id
  router.delete('/tasks/:id', requireTask(store), (req, res, next) => {
    try {
      const removed = store.deleteTask(req.task.id);
      if (!removed) {
        throw new ApiError(404, 'TASK_NOT_FOUND', `Задача с id ${req.task.id} не найдена.`, { id: req.task.id });
      }
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  return router;
}