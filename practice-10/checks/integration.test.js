import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { ApiError, createApiClient } from '../../practice-08/src/api-client.js';
import { createTaskApi } from '../../practice-08/src/task-api.js';

let server, base, api;
before(async () => {
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}/api`;
  api = createTaskApi(createApiClient({ baseUrl: base }));
});
after(async () => {
  if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

test('клиент читает, создаёт, обновляет и удаляет', async () => {
  const initial = await api.loadInitialData({});
  assert.equal(initial.tasks.length, 12);

  const created = await api.createTask({ title: 'Интеграция', priority: 'high', categoryId: 2 });
  assert.equal(created.id, 35);
  assert.equal(created.completed, false);

  const updated = await api.updateTask(created.id, { title: 'Интеграция 2' });
  assert.equal(updated.title, 'Интеграция 2');

  const toggled = await api.setTaskCompleted(created.id, true);
  assert.equal(toggled.completed, true);

  assert.equal(await api.deleteTask(created.id), null);
});

test('клиент получает 404 TASK_NOT_FOUND с details', async () => {
  let caught;
  try { await api.deleteTask(999); } catch (error) { caught = error; }
  assert.ok(caught instanceof ApiError);
  assert.equal(caught.kind, 'http');
  assert.equal(caught.status, 404);
  assert.equal(caught.code, 'TASK_NOT_FOUND');
  assert.deepEqual(caught.details, { id: 999 });
});

test('клиент получает VALIDATION_ERROR с details', async () => {
  let caught;
  try { await api.createTask({ title: ' ', priority: 'urgent', categoryId: 99 }); } catch (error) { caught = error; }
  assert.ok(caught instanceof ApiError);
  assert.equal(caught.status, 400);
  assert.equal(caught.code, 'VALIDATION_ERROR');
  assert.ok(caught.details.title);
});

test('resetDemoData восстанавливает набор', async () => {
  const result = await api.resetDemoData();
  assert.deepEqual(result, { reset: true, total: 12 });
});