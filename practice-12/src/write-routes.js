import { Router } from 'express';
import { ApiError } from './errors.js';
import { validateTaskInput } from './task-validation.js';
import { readJsonBody } from './json-body.js';
import { requireTask } from './task-resource.js';

async function categoryIds(store) {
  const categories = await store.listCategories();
  return new Set(categories.map(c => c.id));
}

export function createWriteRouter(store) {
  const router = Router({ caseSensitive: true });

  router.post('/tasks', async (req, res) => {
    const body = await readJsonBody(req);
    const value = validateTaskInput(body, { partial: false, categoryIds: await categoryIds(store) });
    const task = await store.createTask(value);
    res.status(201).location(`/api/tasks/${task.id}`).json({ data: task });
  });

  router.patch('/tasks/:id', requireTask(store), async (req, res) => {
    const body = await readJsonBody(req);
    const changes = validateTaskInput(body, { partial: true, categoryIds: await categoryIds(store) });
    const updated = await store.updateTask(req.task.id, changes);
    if (updated === null) {
      throw new ApiError(404, 'TASK_NOT_FOUND', `Задача с id ${req.task.id} не найдена.`, { id: req.task.id });
    }
    res.status(200).json({ data: updated });
  });

  router.delete('/tasks/:id', requireTask(store), async (req, res) => {
    const removed = await store.deleteTask(req.task.id);
    if (!removed) {
      throw new ApiError(404, 'TASK_NOT_FOUND', `Задача с id ${req.task.id} не найдена.`, { id: req.task.id });
    }
    res.status(204).end();
  });

  return router;
}