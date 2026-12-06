import test from 'node:test';
import assert from 'node:assert/strict';
import { buildListTasksQuery, buildUpdateTaskQuery, buildInsertTaskQuery } from '../src/query-builders.js';

const empty = { completed: null, priority: null, categoryId: null, q: '' };

test('пустые фильтры — SELECT без WHERE', () => {
  const { text, values } = buildListTasksQuery(empty);
  assert.match(text, /FROM public\.tasks ORDER BY id$/);
  assert.deepEqual(values, []);
});

test('фильтры идут в фиксированном порядке $1..$4', () => {
  const { text, values } = buildListTasksQuery({ completed: false, priority: 'high', categoryId: 2, q: 'модель' });
  assert.match(text, /completed = \$1/);
  assert.match(text, /priority = \$2/);
  assert.match(text, /category_id = \$3/);
  assert.match(text, /title ILIKE \$4 ESCAPE '\\'/);
  assert.deepEqual(values, [false, 'high', 2, '%модель%']);
});

test('q с %, _, \\ экранируется', () => {
  const { values } = buildListTasksQuery({ ...empty, q: '50%_го\\тово' });
  assert.deepEqual(values, ['%50\\%\\_го\\\\тово%']);
});

test('UPDATE: порядок полей фиксирован, id последним', () => {
  const { text, values } = buildUpdateTaskQuery(4, { completed: false, title: 'X' });
  assert.match(text, /SET title = \$1, completed = \$2/);
  assert.match(text, /WHERE id = \$3/);
  assert.deepEqual(values, ['X', false, 4]);
});

test('UPDATE: пустой объект отклоняется до SQL', () => {
  assert.throws(() => buildUpdateTaskQuery(4, {}), TypeError);
});

test('INSERT: completed не передаётся, его ставит DEFAULT', () => {
  const { text, values } = buildInsertTaskQuery({ title: 'X', priority: 'low', categoryId: 1 });
  assert.match(text, /INSERT INTO public\.tasks \(title, priority, category_id\)/);
  assert.deepEqual(values, ['X', 'low', 1]);
});