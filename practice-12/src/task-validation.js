import { ApiError } from './errors.js';

const PRIORITIES = new Set(['low', 'medium', 'high']);
const POST_FIELDS = new Set(['title', 'priority', 'categoryId']);
const PATCH_FIELDS = new Set(['title', 'priority', 'categoryId', 'completed']);
const REQUIRED_POST = ['title', 'priority', 'categoryId'];
const MAX_TITLE_LENGTH = 100;

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Проверяет тело POST/PATCH и возвращает нормализованный объект.
 * Бросает ApiError(400, 'VALIDATION_ERROR', message, details) при ошибках.
 *
 * @param {unknown} value — req.body
 * @param {{ partial?: boolean, categoryIds: Set<number> }} options
 * @returns {Record<string, unknown>}
 */
export function validateTaskInput(value, { partial = false, categoryIds } = {}) {
  if (!categoryIds || typeof categoryIds.has !== 'function') {
    throw new TypeError('categoryIds должен быть Set идентификаторов категорий.');
  }
  if (!isPlainObject(value)) {
    const details = Object.create(null);
    details.body = 'Тело запроса должно быть JSON-объектом.';
    throw new ApiError(400, 'VALIDATION_ERROR', 'Данные не прошли проверку.', details);
  }

  const allowed = partial ? PATCH_FIELDS : POST_FIELDS;
  const details = Object.create(null);
  const keys = Object.keys(value);

  // 1. Неизвестные поля.
  for (const name of keys) {
    if (!allowed.has(name)) {
      details[name] = 'Неизвестное поле.';
    }
  }

  // 2. Пустой PATCH запрещён.
  if (partial && keys.length === 0) {
    details.body = 'Нужно передать хотя бы одно поле.';
  }

  // 3. Обязательные поля POST.
  if (!partial) {
    for (const name of REQUIRED_POST) {
      if (!Object.hasOwn(value, name)) {
        details[name] = 'Обязательное поле.';
      }
    }
  }

  // 4. Значения полей.
  const normalized = Object.create(null);

  if (Object.hasOwn(value, 'title')) {
    const title = value.title;
    if (typeof title !== 'string') {
      details.title = 'Название должно быть строкой.';
    } else {
      const trimmed = title.trim();
      if (trimmed.length < 1 || trimmed.length > MAX_TITLE_LENGTH) {
        details.title = 'Название должно содержать от 1 до 100 символов.';
      } else {
        normalized.title = trimmed;
      }
    }
  }

  if (Object.hasOwn(value, 'priority')) {
    if (!PRIORITIES.has(value.priority)) {
      details.priority = 'Приоритет должен быть low, medium или high.';
    } else {
      normalized.priority = value.priority;
    }
  }

  if (Object.hasOwn(value, 'categoryId')) {
    const categoryId = value.categoryId;
    if (!Number.isSafeInteger(categoryId) || categoryId <= 0 || !categoryIds.has(categoryId)) {
      details.categoryId = 'Указана неизвестная категория.';
    } else {
      normalized.categoryId = categoryId;
    }
  }

  if (partial && Object.hasOwn(value, 'completed')) {
    if (typeof value.completed !== 'boolean') {
      details.completed = 'completed должен быть логическим значением.';
    } else {
      normalized.completed = value.completed;
    }
  }

  if (Object.keys(details).length > 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Данные не прошли проверку.', details);
  }

  // Возвращаем обычный объект (не Object.create(null)), чтобы он безопасно
  // сливался с задачей в store.updateTask.
  return { ...normalized };
}