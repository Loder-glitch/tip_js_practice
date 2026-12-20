import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from '../../src/errors.js';
import { validateTaskInput } from '../../src/task-validation.js';
import { parseFilters, parsePositiveId } from '../../src/validation.js';

const categories = new Set([1, 2, 3]);

test('parsePositiveId принимает диапазон integer PostgreSQL', () => {
  assert.equal(parsePositiveId('1'), 1);
  assert.equal(parsePositiveId('2147483647'), 2147483647);
});

test('parsePositiveId отклоняет неоднозначные и недопустимые значения', () => {
  for (const value of ['0', '-1', '+1', '01', '1.0', ' 1', '2147483648', 'abc']) {
    assert.equal(parsePositiveId(value), null, value);
  }
});

test('parseFilters разбирает полный набор фильтров', () => {
  const params = new URLSearchParams({
    completed: 'false',
    priority: 'high',
    categoryId: '2',
    q: '  ПРОВЕР  ',
  });
  assert.deepEqual(parseFilters(params), {
    completed: false,
    priority: 'high',
    categoryId: 2,
    q: 'ПРОВЕР',
  });
});

test('parseFilters возвращает нейтральные значения без query', () => {
  assert.deepEqual(parseFilters(new URLSearchParams()), {
    completed: null,
    priority: null,
    categoryId: null,
    q: '',
  });
});

test('parseFilters отклоняет неизвестный и повторённый параметр', () => {
  assert.throws(
    () => parseFilters(new URLSearchParams('page=1')),
    (error) => error instanceof ApiError && error.code === 'INVALID_QUERY',
  );
  assert.throws(
    () => parseFilters(new URLSearchParams('q=a&q=b')),
    (error) => error instanceof ApiError && error.code === 'INVALID_QUERY',
  );
});

test('validateTaskInput нормализует POST без изменения исходного объекта', () => {
  const source = { title: '  Новая задача  ', priority: 'medium', categoryId: 2 };
  const result = validateTaskInput(source, { categoryIds: categories });
  assert.deepEqual(result, { title: 'Новая задача', priority: 'medium', categoryId: 2 });
  assert.equal(source.title, '  Новая задача  ');
  assert.notEqual(result, source);
});

test('validateTaskInput сохраняет false при частичном обновлении', () => {
  assert.deepEqual(
    validateTaskInput({ completed: false }, { partial: true, categoryIds: categories }),
    { completed: false },
  );
});

test('validateTaskInput отклоняет не-объект, массив и null', () => {
  assert.throws(
    () => validateTaskInput(null, { categoryIds: categories }),
    /Тело должно быть JSON-объектом/,
  );
  assert.throws(
    () => validateTaskInput([], { categoryIds: categories }),
    /Тело должно быть JSON-объектом/,
  );
  assert.throws(
    () => validateTaskInput('строка', { categoryIds: categories }),
    /Тело должно быть JSON-объектом/,
  );
});

test('validateTaskInput сообщает обязательные и неизвестные поля POST', () => {
  // Неизвестное поле
  assert.throws(
    () => validateTaskInput({ title: 'X', unknown: 1 }, { categoryIds: categories }),
    (error) =>
      error instanceof ApiError &&
      error.code === 'VALIDATION_ERROR' &&
      Object.hasOwn(error.details, 'unknown'),
  );

  // Обязательные поля отсутствуют
  assert.throws(
    () => validateTaskInput({}, { categoryIds: categories }),
    (error) =>
      error instanceof ApiError &&
      error.code === 'VALIDATION_ERROR' &&
      Object.hasOwn(error.details, 'title') &&
      Object.hasOwn(error.details, 'priority') &&
      Object.hasOwn(error.details, 'categoryId'),
  );
});

test('validateTaskInput отклоняет пустой PATCH и несуществующую категорию', () => {
  // Пустой PATCH при частичном обновлении
  assert.throws(
    () => validateTaskInput({}, { partial: true, categoryIds: categories }),
    (error) =>
      error instanceof ApiError &&
      error.code === 'VALIDATION_ERROR' &&
      Object.hasOwn(error.details, 'body'),
  );

  // Несуществующая категория
  assert.throws(
    () => validateTaskInput({ categoryId: 99 }, { partial: true, categoryIds: categories }),
    (error) =>
      error instanceof ApiError &&
      error.code === 'VALIDATION_ERROR' &&
      error.details.categoryId === 'Категория не найдена.',
  );
});

test('validateTaskInput проверяет границы title, priority и тип completed', () => {
  // Границы title
  assert.throws(
    () =>
      validateTaskInput(
        { title: '', priority: 'high', categoryId: 1 },
        { categoryIds: categories },
      ),
    (error) =>
      error instanceof ApiError &&
      error.code === 'VALIDATION_ERROR' &&
      error.details.title === 'Длина названия после trim должна быть от 1 до 100.',
  );
  assert.throws(
    () =>
      validateTaskInput(
        { title: 'a'.repeat(101), priority: 'high', categoryId: 1 },
        { categoryIds: categories },
      ),
    (error) =>
      error instanceof ApiError &&
      error.code === 'VALIDATION_ERROR' &&
      error.details.title === 'Длина названия после trim должна быть от 1 до 100.',
  );

  // Приоритет
  assert.throws(
    () =>
      validateTaskInput(
        { title: 'X', priority: 'urgent', categoryId: 1 },
        { categoryIds: categories },
      ),
    (error) =>
      error instanceof ApiError &&
      error.code === 'VALIDATION_ERROR' &&
      error.details.priority === 'Приоритет должен быть low, medium или high.',
  );

  // Тип completed
  assert.throws(
    () =>
      validateTaskInput(
        { title: 'X', completed: 'false', priority: 'high', categoryId: 1 },
        { categoryIds: categories },
      ),
    (error) =>
      error instanceof ApiError &&
      error.code === 'VALIDATION_ERROR' &&
      error.details.completed === 'Статус должен быть boolean.',
  );

  // Границы categoryId
  assert.throws(
    () =>
      validateTaskInput(
        { title: 'X', priority: 'high', categoryId: 0 },
        { categoryIds: categories },
      ),
    (error) =>
      error instanceof ApiError &&
      error.code === 'VALIDATION_ERROR' &&
      error.details.categoryId === 'categoryId должен быть положительным integer PostgreSQL.',
  );
  assert.throws(
    () =>
      validateTaskInput(
        { title: 'X', priority: 'high', categoryId: 2147483648 },
        { categoryIds: categories },
      ),
    (error) =>
      error instanceof ApiError &&
      error.code === 'VALIDATION_ERROR' &&
      error.details.categoryId === 'categoryId должен быть положительным integer PostgreSQL.',
  );
});
