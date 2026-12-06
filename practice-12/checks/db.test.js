import test from 'node:test';
import assert from 'node:assert/strict';
import { createPool } from '../src/db.js';
import { createPostgresStore } from '../src/store.js';

const databaseUrl = process.env.DATABASE_URL;
const skip = !databaseUrl;

test('DB: CRUD и фильтры на реальной базе', { skip }, async () => {
  const pool = createPool(databaseUrl);
  const store = createPostgresStore(pool);
  try {
    await store.reset();
    const initial = await store.listTasks({ completed: null, priority: null, categoryId: null, q: '' });
    assert.equal(initial.length, 12);

    const created = await store.createTask({ title: 'DB-test', priority: 'high', categoryId: 2 });
    assert.ok(created.id > 34);
    assert.equal(created.completed, false);

    const updated = await store.updateTask(created.id, { completed: true });
    assert.equal(updated.completed, true);

    const found = await store.listTasks({ completed: true, priority: null, categoryId: null, q: 'DB-test' });
    assert.deepEqual(found.map(t => t.id), [created.id]);

    assert.equal(await store.deleteTask(created.id), true);
    assert.equal(await store.getTask(created.id), null);
  } finally {
    await store.reset();
    await pool.end();
  }
});
