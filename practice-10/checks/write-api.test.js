import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';

let server, base;
before(async () => {
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

async function request(path, options = {}) {
  const response = await fetch(base + path, { ...options, signal: AbortSignal.timeout(3000) });
  const text = await response.text();
  const body = text ? JSON.parse(text) : null;
  return { response, body, text };
}
function json(method, value) {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) };
}
function checkError(result, status, code) {
  assert.equal(result.response.status, status);
  assert.equal(result.body.error.code, code);
  assert.equal(typeof result.body.error.message, 'string');
}

test('POST создаёт задачу, Location и id 35', async () => {
  const r = await request('/api/tasks', json('POST', { title: '  Новая  ', priority: 'high', categoryId: 2 }));
  assert.equal(r.response.status, 201);
  assert.equal(r.response.headers.get('location'), '/api/tasks/35');
  assert.deepEqual(r.body.data, { id: 35, title: 'Новая', completed: false, priority: 'high', categoryId: 2 });
});

test('POST без Content-Type → 415', async () => {
  const r = await request('/api/tasks', { method: 'POST', body: '{}' });
  checkError(r, 415, 'UNSUPPORTED_MEDIA_TYPE');
});

test('POST повреждённый JSON → 400 INVALID_JSON', async () => {
  const r = await request('/api/tasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{broken' });
  checkError(r, 400, 'INVALID_JSON');
});

test('POST пустое тело → 400 INVALID_JSON', async () => {
  const r = await request('/api/tasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '' });
  checkError(r, 400, 'INVALID_JSON');
});

test('POST слишком большое тело → 413', async () => {
  const r = await request('/api/tasks', json('POST', { title: 'x'.repeat(17000), priority: 'low', categoryId: 1 }));
  checkError(r, 413, 'PAYLOAD_TOO_LARGE');
});

test('POST невалидные поля → 400 с details, id не расходуется', async () => {
  const bad = await request('/api/tasks', json('POST', { title: ' ', priority: 'urgent', categoryId: 99, completed: true }));
  checkError(bad, 400, 'VALIDATION_ERROR');
  assert.deepEqual(Object.keys(bad.body.error.details).sort(), ['categoryId', 'completed', 'priority', 'title']);
  const good = await request('/api/tasks', json('POST', { title: 'После ошибки', priority: 'low', categoryId: 1 }));
  assert.equal(good.body.data.id, 36);
});

test('PATCH меняет только переданные поля', async () => {
  const r = await request('/api/tasks/4', json('PATCH', { title: '  Обновлено  ' }));
  assert.equal(r.response.status, 200);
  assert.deepEqual(r.body.data, { id: 4, title: 'Обновлено', completed: false, priority: 'high', categoryId: 2 });
});

test('PATCH completed=false и completed=true работают', async () => {
  await request('/api/tasks/4', json('PATCH', { completed: true }));
  const r = await request('/api/tasks/4', json('PATCH', { completed: false }));
  assert.equal(r.body.data.completed, false);
});

test('PATCH пустой объект → 400', async () => {
  const r = await request('/api/tasks/4', json('PATCH', {}));
  checkError(r, 400, 'VALIDATION_ERROR');
});

test('PATCH id менять нельзя', async () => {
  const r = await request('/api/tasks/4', json('PATCH', { id: 99 }));
  checkError(r, 400, 'VALIDATION_ERROR');
  assert.ok(r.body.error.details.id);
});

test('PATCH несуществующей задачи → 404 TASK_NOT_FOUND', async () => {
  const r = await request('/api/tasks/999', json('PATCH', { completed: true }));
  checkError(r, 404, 'TASK_NOT_FOUND');
  assert.deepEqual(r.body.error.details, { id: 999 });
});

test('PATCH с неверным id → 400 INVALID_ID до чтения тела', async () => {
  const r = await request('/api/tasks/4abc', json('PATCH', { completed: true }));
  checkError(r, 400, 'INVALID_ID');
});

test('DELETE → 204 без тела', async () => {
  const r = await request('/api/tasks/7', { method: 'DELETE' });
  assert.equal(r.response.status, 204);
  assert.equal(r.text, '');
  assert.equal(r.response.headers.get('content-type'), null);
});

test('DELETE повторно → 404', async () => {
  const r = await request('/api/tasks/7', { method: 'DELETE' });
  checkError(r, 404, 'TASK_NOT_FOUND');
});

test('POST /api/debug/reset восстанавливает набор', async () => {
  const r = await request('/api/debug/reset', { method: 'POST' });
  assert.deepEqual(r.body.data, { reset: true, total: 12 });
  const list = await request('/api/tasks');
  assert.equal(list.body.meta.total, 12);
});

test('405 Allow для /api/tasks и /api/tasks/:id', async () => {
  const list = await request('/api/tasks', { method: 'PUT' });
  assert.equal(list.response.headers.get('allow'), 'GET, HEAD, POST, OPTIONS');
  const one = await request('/api/tasks/4', { method: 'PUT' });
  assert.equal(one.response.headers.get('allow'), 'GET, HEAD, PATCH, DELETE, OPTIONS');
});