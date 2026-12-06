BEGIN;

SELECT id, title, completed FROM public.tasks WHERE id = 4;   -- false
UPDATE public.tasks SET completed = true WHERE id = 4;
SELECT id, title, completed FROM public.tasks WHERE id = 4;   -- true

ROLLBACK;

SELECT id, title, completed FROM public.tasks WHERE id = 4;   -- снова false