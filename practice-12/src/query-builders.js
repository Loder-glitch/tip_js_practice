const TASK_COLUMNS = 'id, title, completed, priority, category_id AS "categoryId"';

function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, ch => '\\' + ch);
}

export function buildListTasksQuery(filters) {
  const where = [];
  const values = [];

  if (filters.completed !== null && filters.completed !== undefined) {
    values.push(filters.completed);
    where.push(`completed = $${values.length}`);
  }
  if (filters.priority !== null && filters.priority !== undefined) {
    values.push(filters.priority);
    where.push(`priority = $${values.length}`);
  }
  if (filters.categoryId !== null && filters.categoryId !== undefined) {
    values.push(filters.categoryId);
    where.push(`category_id = $${values.length}`);
  }
  if (typeof filters.q === 'string' && filters.q !== '') {
    values.push('%' + escapeLikePattern(filters.q) + '%');
    where.push(`title ILIKE $${values.length} ESCAPE '\\'`);
  }

  const text =
    `SELECT ${TASK_COLUMNS} FROM public.tasks` +
    (where.length ? ' WHERE ' + where.join(' AND ') : '') +
    ' ORDER BY id';
  return { text, values };
}

const UPDATE_FIELDS = [
  ['title', 'title'],
  ['completed', 'completed'],
  ['priority', 'priority'],
  ['categoryId', 'category_id'],
];

export function buildUpdateTaskQuery(id, changes) {
  const set = [];
  const values = [];
  for (const [jsonName, column] of UPDATE_FIELDS) {
    if (Object.hasOwn(changes, jsonName)) {
      values.push(changes[jsonName]);
      set.push(`${column} = $${values.length}`);
    }
  }
  if (set.length === 0) throw new TypeError('Нет полей для обновления.');
  values.push(id);
  const text =
    `UPDATE public.tasks SET ${set.join(', ')} WHERE id = $${values.length} ` +
    `RETURNING ${TASK_COLUMNS}`;
  return { text, values };
}

export function buildInsertTaskQuery(value) {
  const text =
    `INSERT INTO public.tasks (title, priority, category_id) VALUES ($1, $2, $3) ` +
    `RETURNING ${TASK_COLUMNS}`;
  return { text, values: [value.title, value.priority, value.categoryId] };
}

export function buildDeleteTaskQuery(id) {
  return { text: 'DELETE FROM public.tasks WHERE id = $1', values: [id] };
}