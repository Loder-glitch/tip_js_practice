import { buildListTasksQuery, buildUpdateTaskQuery, buildInsertTaskQuery, buildDeleteTaskQuery } from './query-builders.js';
import { withDbErrors } from './db-errors.js';
import { categories as seedCategories, tasks as seedTasks } from './data.js';

const TASK_COLUMNS = 'id, title, completed, priority, category_id AS "categoryId"';

export function createPostgresStore(pool) {
  return {
    async ping() {
      await withDbErrors(() => pool.query('SELECT 1 AS ok'));
    },

    async listCategories() {
      return withDbErrors(async () => {
        const { rows } = await pool.query('SELECT id, name FROM public.categories ORDER BY id');
        return rows;
      });
    },

    async listTasks(filters) {
      return withDbErrors(async () => {
        const { text, values } = buildListTasksQuery(filters);
        const { rows } = await pool.query(text, values);
        return rows;
      });
    },

    async getTask(id) {
      return withDbErrors(async () => {
        const { rows } = await pool.query(
          `SELECT ${TASK_COLUMNS} FROM public.tasks WHERE id = $1`,
          [id],
        );
        return rows[0] ?? null;
      });
    },

    async createTask(value) {
      return withDbErrors(async () => {
        const { text, values } = buildInsertTaskQuery(value);
        const { rows } = await pool.query(text, values);
        return rows[0];
      });
    },

    async updateTask(id, changes) {
      return withDbErrors(async () => {
        const { text, values } = buildUpdateTaskQuery(id, changes);
        const { rows } = await pool.query(text, values);
        return rows[0] ?? null;
      });
    },

    async deleteTask(id) {
      return withDbErrors(async () => {
        const { text, values } = buildDeleteTaskQuery(id);
        const result = await pool.query(text, values);
        return result.rowCount === 1;
      });
    },

    async reset() {
      return withDbErrors(async () => {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          await client.query('DELETE FROM public.tasks');
          await client.query('DELETE FROM public.categories');
          for (const c of seedCategories) {
            await client.query(
              'INSERT INTO public.categories (id, name) VALUES ($1, $2)',
              [c.id, c.name],
            );
          }
          for (const t of seedTasks) {
            await client.query(
              'INSERT INTO public.tasks (id, title, completed, priority, category_id) VALUES ($1,$2,$3,$4,$5)',
              [t.id, t.title, t.completed, t.priority, t.categoryId],
            );
          }
          await client.query(
            `SELECT setval(pg_get_serial_sequence('public.categories','id'), (SELECT max(id) FROM public.categories), true)`,
          );
          await client.query(
            `SELECT setval(pg_get_serial_sequence('public.tasks','id'), (SELECT max(id) FROM public.tasks), true)`,
          );
          await client.query('COMMIT');
          return { reset: true, total: seedTasks.length };
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        } finally {
          client.release();
        }
      });
    },
  };
}