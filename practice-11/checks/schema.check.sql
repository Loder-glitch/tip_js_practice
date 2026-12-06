\set ON_ERROR_STOP on
BEGIN;

CREATE TEMP TABLE _check_results (n serial, ok boolean, name text) ON COMMIT DROP;

CREATE OR REPLACE FUNCTION pg_temp.check_true(cond boolean, name text) RETURNS void AS $$
BEGIN
  INSERT INTO _check_results (ok, name) VALUES (cond, name);
  IF NOT cond THEN
    RAISE EXCEPTION 'FAIL: %', name;
  END IF;
END;
$$ LANGUAGE plpgsql;

SELECT pg_temp.check_true(to_regclass('public.categories') IS NOT NULL, 'table public.categories exists');
SELECT pg_temp.check_true(to_regclass('public.tasks')      IS NOT NULL, 'table public.tasks exists');

SELECT pg_temp.check_true((SELECT count(*) FROM public.categories) = 3,  'categories has 3 rows');
SELECT pg_temp.check_true((SELECT count(*) FROM public.tasks)      = 12, 'tasks has 12 rows');

SELECT pg_temp.check_true((SELECT max(id) FROM public.tasks) = 34, 'tasks max id = 34');

INSERT INTO public.tasks (title, priority, category_id) VALUES ('probe', 'low', 1) RETURNING id AS probe_task_id \gset
SELECT pg_temp.check_true(:probe_task_id = 35, 'identity next id after seed is 35');

INSERT INTO public.categories (name) VALUES ('probe') RETURNING id AS probe_cat_id \gset
SELECT pg_temp.check_true(:probe_cat_id = 4, 'categories identity next id after seed is 4');

SELECT pg_temp.check_true(
  (SELECT completed FROM public.tasks WHERE id = :probe_task_id) = false,
  'completed default is false'
);
х.
BEGIN;
  INSERT INTO public.tasks (title, priority) VALUES ('x', 'low');
ROLLBACK;

SELECT pg_temp.check_true(
  (SELECT is_nullable FROM information_schema.columns
    WHERE table_schema='public' AND table_name='tasks' AND column_name='title') = 'NO',
  'tasks.title NOT NULL'
);
SELECT pg_temp.check_true(
  (SELECT is_nullable FROM information_schema.columns
    WHERE table_schema='public' AND table_name='tasks' AND column_name='priority') = 'NO',
  'tasks.priority NOT NULL'
);

SELECT pg_temp.check_true(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.tasks'::regclass AND contype='p'),
  'tasks has PRIMARY KEY'
);

SELECT pg_temp.check_true(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.categories'::regclass AND contype='p'),
  'categories has PRIMARY KEY'
);

SELECT pg_temp.check_true(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.categories'::regclass AND contype='u'),
  'categories.name UNIQUE'
);

SELECT pg_temp.check_true(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.tasks'::regclass AND contype='f'
      AND confdeltype='r'
  ),
  'tasks.category_id FK with ON DELETE RESTRICT'
);

BEGIN;
  INSERT INTO public.tasks (title, priority, category_id) VALUES ('x', 'urgent', 1);
ROLLBACK;

BEGIN;
  INSERT INTO public.tasks (title, priority, category_id) VALUES ('', 'low', 1);
ROLLBACK;

SELECT pg_temp.check_true(
  EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='tasks_category_id_idx'),
  'index tasks_category_id_idx exists'
);

SELECT pg_temp.check_true(
  (SELECT count(*) FROM public.tasks t JOIN public.categories c ON c.id=t.category_id) = 12,
  'Q1 join returns 12 rows'
);
SELECT pg_temp.check_true(
  (SELECT array_agg(t.id ORDER BY t.id) FROM public.tasks t
     WHERE t.completed=false AND t.priority='high' AND t.category_id=2) = ARRAY[4,34],
  'Q2 returns 4,34'
);
SELECT pg_temp.check_true(
  (SELECT array_agg(t.id ORDER BY t.id) FROM public.tasks t
     WHERE t.title ILIKE '%ПРОВЕР%') = ARRAY[7,16],
  'Q3 returns 7,16'
);
SELECT pg_temp.check_true(
  (SELECT count(t.id) FROM public.categories c LEFT JOIN public.tasks t ON t.category_id=c.id WHERE c.id=1) = 3,
  'Q4 category 1 has 3'
);
SELECT pg_temp.check_true(
  (SELECT count(t.id) FROM public.categories c LEFT JOIN public.tasks t ON t.category_id=c.id WHERE c.id=2) = 6,
  'Q4 category 2 has 6'
);
SELECT pg_temp.check_true(
  (SELECT count(t.id) FROM public.categories c LEFT JOIN public.tasks t ON t.category_id=c.id WHERE c.id=3) = 3,
  'Q4 category 3 has 3'
);

BEGIN;
  INSERT INTO public.categories (name) VALUES ('empty-probe');
  SELECT pg_temp.check_true(
    (SELECT count(t.id) FROM public.categories c LEFT JOIN public.tasks t ON t.category_id=c.id
       WHERE c.name='empty-probe') = 0,
    'empty category counted as 0'
  );
ROLLBACK;

BEGIN;
  DELETE FROM public.categories WHERE id = 1;
ROLLBACK;

BEGIN;
  INSERT INTO public.categories (name) VALUES ('deletable') RETURNING id AS del_id \gset
  DELETE FROM public.categories WHERE id = :del_id;
  SELECT pg_temp.check_true(
    NOT EXISTS (SELECT 1 FROM public.categories WHERE id = :del_id),
    'delete empty category succeeds'
  );
ROLLBACK;

BEGIN;
  INSERT INTO public.categories (name) VALUES ('Учёба');
ROLLBACK;

BEGIN;
  INSERT INTO public.tasks (title, priority, category_id) VALUES ('x', 'low', 999);
ROLLBACK;

BEGIN;
  INSERT INTO public.tasks (title, priority, category_id) VALUES ('x', 'low', NULL);
ROLLBACK;

BEGIN;
  INSERT INTO public.tasks (title, priority, category_id) VALUES (NULL, 'low', 1);
ROLLBACK;

BEGIN;
  INSERT INTO public.categories (name) VALUES (' x ');
ROLLBACK;

BEGIN;
  INSERT INTO public.tasks (title, priority, category_id) VALUES (' x ', 'low', 1);
ROLLBACK;

BEGIN;
  INSERT INTO public.tasks (title, priority, category_id) VALUES ('ok', 'medium', 2) RETURNING id AS ok_id \gset
  SELECT pg_temp.check_true(:ok_id > 34, 'valid insert passes');
ROLLBACK;

BEGIN;
  INSERT INTO public.tasks (title, priority, category_id) VALUES ('def', 'low', 1) RETURNING completed AS def_c \gset
  SELECT pg_temp.check_true(:def_c = false, 'default completed=false');
ROLLBACK;

BEGIN;
  INSERT INTO public.tasks (title, priority, category_id) VALUES ('a', 'low', 1) RETURNING id AS a_id \gset
  DELETE FROM public.tasks WHERE id = :a_id;
  INSERT INTO public.tasks (title, priority, category_id) VALUES ('b', 'low', 1) RETURNING id AS b_id \gset
  SELECT pg_temp.check_true(:b_id > :a_id, 'id after delete is greater than deleted id');
ROLLBACK;

SELECT pg_temp.check_true(
  (SELECT count(*) FROM public.tasks) = 12 AND (SELECT count(*) FROM public.categories) = 3,
  'source rows preserved'
);

SELECT pg_temp.check_true(
  (SELECT count(*) FROM _check_results) = 41,
  'exactly 41 checks executed'
);

SELECT 'PASS' AS status, name FROM _check_results ORDER BY n;
SELECT 'passed: ' || count(*) FROM _check_results;

ROLLBACK;