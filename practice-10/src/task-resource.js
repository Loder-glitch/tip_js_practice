import { ApiError } from './errors.js';
import { parsePositiveId } from './validation.js';

/**
 * Проверяет :id и наличие задачи. При успехе кладёт задачу в req.task.
 * Используется в цепочке PATCH/DELETE.
 */
export function requireTask(store) {
  return (req, res, next) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (id === null) {
        throw new ApiError(400, 'INVALID_ID', 'id должен быть положительным целым числом.');
      }
      const task = store.getTask(id);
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