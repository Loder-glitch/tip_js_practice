import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';

function fakeStore() {
  const tasks = [{ id: 4, title: 'T', completed: false, priority: 'high', categoryId: 2 }];
  let nextId = 35;
  return {
    async ping() {},
    async listCategories() { return [{ id: 1, name: 'Учёба' }, { id: 2, name: 'Проект' }, { id: 3, name: 'Организация' }]; },
    async listTasks() { return [...tasks]; },
    async getTask(id) { return tasks.find(t => t.id === id) ?? null; },
    async createTask(v) { const t = { id: nextId++, ...v, completed: false }; tasks.push(t); return t; },
    async updateTask(id, ch) { const i = tasks.findIndex(t => t.id === id); if (i < 0) return null; tasks[i] = { ...tasks[i], ...ch, id }; return tasks[i]; },
    async deleteTask(id) { const i = tasks.findIndex(t => t.id === id); if (i < 0) return false; tasks.splice(i, 1); return true; },
    async reset() { return { reset: true, total: 12 }; },
  };
}

let server, base, store;
before(async () => {
  store = fakeStore();
  server = createApp({ store, enableDebugReset: true }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  if (server) await new Promise((resolve, reject) => server.close(e => e ? reject(e) : resolve()));
});

async function request(path, options = {}) {
  const response = await fetch(base + path, { ...options, signal: AbortSignal.timeout(3000) });
  const text = await response.text();
  return { response, text, body: text ? JSON.parse(text) : null };
}
function json(method, value) {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) };
}

test('POST создаёт задачу, Location и id', async () => {
  const r = await request('/api/tasks', json('POST', { title: 'X', priority: 'high', categoryId: 2 }));
  assert.equal(r.response.status, 201);
  assert.equal(r.body.data.id, 35);
  assert.equal(r.response.headers.get('location'), '/api/tasks/35');
});

test('PATCH completed:false сохраняется', async () => {
  const r = await request('/api/tasks/4', json('PATCH', { completed: false }));
  assert.equal(r.response.status, 200);
  assert.equal(r.body.data.completed, false);
});

test('DELETE 204 без тела', async () => {
  const r = await request('/api/tasks/4', { method: 'DELETE' });
  assert.equal(r.response.status, 204);
  assert.equal(r.text, '');
});

test('POST categoryId 999 → 400 VALIDATION_ERROR', async () => {
  const r = await request('/api/tasks', json('POST', { title: 'X', priority: 'low', categoryId: 999 }));
  assert.equal(r.response.status, 400);
  assert.equal(r.body.error.code, 'VALIDATION_ERROR');
});

test('reset возвращает total', async () => {
  const r = await request('/api/debug/reset', { method: 'POST' });
  assert.equal(r.response.status, 200);
  assert.equal(r.body.data.total, 12);
});