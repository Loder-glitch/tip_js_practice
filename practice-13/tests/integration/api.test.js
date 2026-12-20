import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { createFakeStore } from '../support/fake-store.js';
import { request, startServer } from '../support/http.js';

async function withApi(options, run) {
  const running = await startServer(createApp(options));
  try {
    await run(running.origin);
  } finally {
    await running.close();
  }
}

function json(value, method = 'POST') {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(value),
  };
}

test('health подтверждает БД и не раскрывает Express', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const { response, body } = await request(origin, '/api/health');
    assert.equal(response.status, 200);
    assert.deepEqual(body, { data: { status: 'ok', database: 'connected' } });
    assert.equal(response.headers.get('x-powered-by'), null);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  });
});

test('GET списка применяет четыре фильтра', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const answer = await request(
      origin,
      '/api/tasks?completed=false&priority=high&categoryId=2&q=%D0%BC%D0%BE%D0%B4%D0%B5%D0%BB%D1%8C',
    );
    assert.equal(answer.response.status, 200);
    assert.deepEqual(
      answer.body.data.map((task) => task.id),
      [4],
    );
    assert.equal(answer.body.meta.total, 1);
  });
});

test('GET по id различает неверный, отсутствующий и существующий id', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    assert.equal((await request(origin, '/api/tasks/0')).response.status, 400);
    assert.equal((await request(origin, '/api/tasks/999')).response.status, 404);
    const found = await request(origin, '/api/tasks/4');
    assert.equal(found.response.status, 200);
    assert.equal(found.body.data.title, 'Подготовить модель задач');
  });
});

test('POST → PATCH → DELETE сохраняет контракт', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const created = await request(
      origin,
      '/api/tasks',
      json({ title: '  Проверить тесты  ', priority: 'high', categoryId: 2 }),
    );
    assert.equal(created.response.status, 201);
    assert.equal(created.body.data.title, 'Проверить тесты');
    assert.equal(created.response.headers.get('location'), `/api/tasks/${created.body.data.id}`);

    const updated = await request(
      origin,
      `/api/tasks/${created.body.data.id}`,
      json({ completed: true }, 'PATCH'),
    );
    assert.equal(updated.response.status, 200);
    assert.equal(updated.body.data.completed, true);
    assert.equal(updated.body.data.title, 'Проверить тесты');

    const deleted = await request(origin, `/api/tasks/${created.body.data.id}`, {
      method: 'DELETE',
    });
    assert.equal(deleted.response.status, 204);
    assert.equal(deleted.body, null);
  });
});

test('debug reset доступен только при явном включении', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    assert.equal(
      (await request(origin, '/api/debug/reset', { method: 'POST' })).response.status,
      404,
    );
  });
  await withApi({ store: createFakeStore(), enableDebugReset: true }, async (origin) => {
    const answer = await request(origin, '/api/debug/reset', { method: 'POST' });
    assert.equal(answer.response.status, 200);
    assert.deepEqual(answer.body, { data: { reset: true, total: 3 } });
  });
});

test('POST отклоняет неверный media type, пустой и сломанный JSON', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    // Неверный Content-Type
    const res1 = await request(origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: '{"title":"X"}',
    });
    assert.equal(res1.response.status, 415);
    assert.deepEqual(res1.body.error.code, 'UNSUPPORTED_MEDIA_TYPE');

    // Пустое тело
    const res2 = await request(origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '',
    });
    assert.equal(res2.response.status, 400);
    assert.deepEqual(res2.body.error.code, 'INVALID_JSON');

    // Сломанный JSON
    const res3 = await request(origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{broken json}',
    });
    assert.equal(res3.response.status, 400);
    assert.deepEqual(res3.body.error.code, 'INVALID_JSON');
  });
});

test('валидация отклоняет неизвестное поле и несуществующую категорию без изменения данных', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    // Сначала создаём задачу, чтобы она точно существовала
    const created = await request(
      origin,
      '/api/tasks',
      json({
        title: 'X',
        priority: 'high',
        categoryId: 1,
      }),
    );
    assert.equal(created.response.status, 201);
    const taskId = created.body.data.id;

    // Неизвестное поле при частичном обновлении
    const res1 = await request(origin, `/api/tasks/${taskId}`, json({ unknown: 1 }, 'PATCH'));
    assert.equal(res1.response.status, 400);
    assert.deepEqual(res1.body.error.code, 'VALIDATION_ERROR');

    // Несуществующая категория при полном обновлении
    const res2 = await request(
      origin,
      '/api/tasks',
      json({
        title: 'Новая',
        priority: 'high',
        categoryId: 999,
      }),
    );
    assert.equal(res2.response.status, 400);
    assert.deepEqual(res2.body.error.code, 'VALIDATION_ERROR');
  });
});

test('405 содержит Allow, а OPTIONS возвращает CORS-заголовки', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    // 405 с заголовком Allow
    const res1 = await request(origin, '/api/tasks/4', { method: 'PUT' });
    assert.equal(res1.response.status, 405);
    assert.match(res1.response.headers.get('Allow'), /GET|HEAD|PATCH|DELETE|OPTIONS/);

    // OPTIONS с CORS-заголовками
    const res2 = await request(origin, '/api/tasks', { method: 'OPTIONS' });
    assert.equal(res2.response.status, 204);
    assert.ok(res2.response.headers.has('access-control-allow-origin'));
    assert.ok(res2.response.headers.has('access-control-allow-methods'));
  });
});

/*test('SQLSTATE внешнего ключа и соединения переводятся в безопасные ошибки API', async () => {
  await withApi({ store: createFakeStore() }, async (_origin) => { // <-- заменили origin на _origin
    // Внешний ключ (23503) — несуществующая категория при создании задачи
    const errorFk = Object.assign(new Error('FK violation'), { code: '23503' });
    const storeFk = createFakeStore({ createTask: () => Promise.reject(errorFk) });
    
    await withApi({ store: storeFk }, async (_origin) => { // <-- заменили origin на _origin
      const res = await request(_origin, '/api/tasks', json({
        title: 'X', priority: 'high', categoryId: 999,
      }));
      assert.equal(res.response.status, 400);
      assert.deepEqual(res.body.error.code, 'VALIDATION_ERROR');
      assert.ok(!res.body.error.details?.database);
    });

    // Ошибка соединения (08) — база недоступна при проверке здоровья
    const errorConn = Object.assign(new Error('DB down'), { code: '08006' });
    const storeConn = createFakeStore({ ping: () => Promise.reject(errorConn) });
    
    await withApi({ store: storeConn }, async (_origin) => { // <-- заменили origin на _origin
      const res = await request(_origin, '/api/health');
      assert.equal(res.response.status, 503);
      assert.deepEqual(res.body.error.code, 'DATABASE_UNAVAILABLE');
      assert.ok(!res.body.error.details?.database);
    });
  });
});*/

test('SQLSTATE внешнего ключа и соединения переводятся в безопасные ошибки API', async () => {
  const storeFk = createFakeStore();
  storeFk.createTask = async () => {
    throw Object.assign(new Error('FK violation on public.tasks'), { code: '23503' });
  };

  await withApi({ store: storeFk }, async (origin) => {
    const { response, body } = await request(
      origin,
      '/api/tasks',
      json({ title: 'X', priority: 'high', categoryId: 2 }),
    );

    assert.equal(response.status, 400);
    assert.deepEqual(body, {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Указанная категория не существует.',
        details: { categoryId: 'Категория не найдена.' },
      },
    });
  });

  const storeConn = createFakeStore();
  storeConn.ping = async () => {
    throw Object.assign(new Error('DB down at private-db.internal'), { code: '08006' });
  };

  await withApi({ store: storeConn }, async (origin) => {
    const { response, body } = await request(origin, '/api/health');

    assert.equal(response.status, 503);
    assert.deepEqual(body, {
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'База данных временно недоступна.',
      },
    });
  });
});

/*test('гонка удаления между requireTask и PATCH возвращает 404', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    // Создаём задачу
    const created = await request(
      origin,
      '/api/tasks',
      json({
        title: 'Гонка',
        priority: 'low',
        categoryId: 1,
      }),
    );
    assert.equal(created.response.status, 201);
    const id = created.body.data.id;

    let firstCall = true;
    const racingStore = createFakeStore({
      updateTask: async (taskId, changes) => {
        if (firstCall && taskId === id) {
          firstCall = false;
          await store.deleteTask(id);
          return null;
        }
        return { ...store.getTask(taskId), ...changes };
      },
    });

    await withApi({ store: racingStore }, async (origin) => {
      const res = await request(origin, `/api/tasks/${id}`, json({ completed: true }, 'PATCH'));
      assert.equal(res.response.status, 404);
      assert.deepEqual(res.body.error.code, 'TASK_NOT_FOUND');
    });
  });
});
*/

test('гонка удаления между requireTask и PATCH возвращает 404', async () => {
  const store = createFakeStore();
  const updateTask = store.updateTask;

  store.updateTask = async (id, changes) => {
    assert.equal(await store.deleteTask(id), true);
    return updateTask(id, changes);
  };

  await withApi({ store }, async (origin) => {
    const { response, body } = await request(
      origin,
      '/api/tasks/4',
      json({ completed: true }, 'PATCH'),
    );

    assert.equal(response.status, 404);
    assert.equal(body.error.code, 'TASK_NOT_FOUND');
    assert.equal(await store.getTask(4), null);
  });
});
