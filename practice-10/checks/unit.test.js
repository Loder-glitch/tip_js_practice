import test from 'node:test';
import assert from 'node:assert/strict';
import { validateTaskInput } from '../src/task-validation.js';
import { createStore } from '../src/store.js';

const categoryIds = new Set([1, 2, 3]);

function expectValidationError(action, expectedKeys) {
  try {
    action();
    assert.fail('Ожидалась VALIDATION_ERROR');
  } catch (error) {
    assert.equal(error.status, 400);
    assert.equal(error.code, 'VALIDATION_ERROR');
    assert.deepEqual(Object.keys(error.details).sort(), expectedKeys.sort());
  }
}

test('POST: валидное тело нормализуется (trim title)', () => {
  const value = validateTaskInput(
    { title: '  Задача  ', priority: 'high', categoryId: 2 },
    { categoryIds },
  );
  assert.deepEqual(value, { title: 'Задача', priority: 'high', categoryId: 2 });
});

test('POST: обязательные поля', () => {
  expectValidationError(
    () => validateTaskInput({}, { categoryIds }),
    ['title', 'priority', 'categoryId'],
  );
});

test('POST: неизвестные поля и id/completed запрещены', () => {
  expectValidationError(
    () => validateTaskInput({ title: 'x', priority: 'low', categoryId: 1, id: 99, completed: true }, { categoryIds }),
    ['id', 'completed'],
  );
});

test('POST: title длиной 0 и 101 отклоняется', () => {
  expectValidationError(
    () => validateTaskInput({ title: '   ', priority: 'low', categoryId: 1 }, { categoryIds }),
    ['title'],
  );
  expectValidationError(
    () => validateTaskInput({ title: 'x'.repeat(101), priority: 'low', categoryId: 1 }, { categoryIds }),
    ['title'],
  );
});

test('POST: неверный priority и неизвестная категория', () => {
  expectValidationError(
    () => validateTaskInput({ title: 'x', priority: 'urgent', categoryId: 999 }, { categoryIds }),
    ['priority', 'categoryId'],
  );
});

test('POST: categoryId строкой отклоняется', () => {
  expectValidationError(
    () => validateTaskInput({ title: 'x', priority: 'low', categoryId: '2' }, { categoryIds }),
    ['categoryId'],
  );
});

test('PATCH: пустой объект отклоняется', () => {
  expectValidationError(
    () => validateTaskInput({}, { partial: true, categoryIds }),
    ['body'],
  );
});

test('PATCH: completed=false сохраняется как false', () => {
  const value = validateTaskInput({ completed: false }, { partial: true, categoryIds });
  assert.deepEqual(value, { completed: false });
});

test('PATCH: id менять нельзя', () => {
  expectValidationError(
    () => validateTaskInput({ id: 1, completed: true }, { partial: true, categoryIds }),
    ['id'],
  );
});

test('PATCH: одновременная ошибка title и categoryId — оба в details', () => {
  expectValidationError(
    () => validateTaskInput({ title: '   ', categoryId: 999 }, { partial: true, categoryIds }),
    ['title', 'categoryId'],
  );
});

test('тело не-объект: массив, строка, число, null', () => {
  for (const body of [[], 'x', 42, null, true]) {
    expectValidationError(
      () => validateTaskInput(body, { categoryIds }),
      ['body'],
    );
  }
});

test('store.createTask: id 35, completed:false, копия', () => {
  const store = createStore();
  const task = store.createTask({ title: 'Новая', priority: 'high', categoryId: 2 });
  assert.deepEqual(task, { id: 35, title: 'Новая', completed: false, priority: 'high', categoryId: 2 });
  task.title = 'Изменено';
  assert.equal(store.getTask(35).title, 'Новая');
});

test('store.createTask: удаление не уменьшает nextId', () => {
  const store = createStore();
  const a = store.createTask({ title: 'A', priority: 'low', categoryId: 1 });
  assert.equal(a.id, 35);
  assert.equal(store.deleteTask(35), true);
  const b = store.createTask({ title: 'B', priority: 'low', categoryId: 1 });
  assert.equal(b.id, 36);
});

test('store.updateTask: частичное обновление сохраняет поля', () => {
  const store = createStore();
  const updated = store.updateTask(4, { title: 'Новое имя' });
  assert.deepEqual(updated, {
    id: 4,
    title: 'Новое имя',
    completed: false,
    priority: 'high',
    categoryId: 2,
  });
});

test('store.updateTask: отсутствующий id → null', () => {
  const store = createStore();
  assert.equal(store.updateTask(999, { completed: true }), null);
});

test('store.deleteTask: повторное удаление → false', () => {
  const store = createStore();
  assert.equal(store.deleteTask(4), true);
  assert.equal(store.deleteTask(4), false);
});

test('store.reset: восстанавливает 12 задач и nextId=35', () => {
  const store = createStore();
  store.createTask({ title: 'X', priority: 'low', categoryId: 1 });
  store.reset();
  assert.equal(store.listTasks({}).length, 12);
  const task = store.createTask({ title: 'Y', priority: 'low', categoryId: 1 });
  assert.equal(task.id, 35);
});