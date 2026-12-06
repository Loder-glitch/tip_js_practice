import { ApiError } from './errors.js';
import { parsePositiveId } from './validation.js';

export function requireTask(store) {
  return async (req, res, next) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (id === null) {
        throw new ApiError(400, 'INVALID_ID', 'id должен быть положительным целым числом.');
      }
      const task = await store.getTask(id);
      if (task === null) {
        throw new ApiError(404, 'TASK_NOT_FOUND', `Задача с id ${id} не найдена.`, { id });
      }
      req.task = task;
      next();
    } catch (error) {
      next(error);
    }
  };
}