SELECT t.id, t.title, t.completed, t.priority, t.category_id, c.name AS category_name
FROM public.tasks t
JOIN public.categories c ON c.id = t.category_id
ORDER BY t.id;

SELECT t.id, t.title, t.priority, t.category_id
FROM public.tasks t
WHERE t.completed = false
  AND t.priority = 'high'
  AND t.category_id = 2
ORDER BY t.id;

SELECT t.id, t.title
FROM public.tasks t
WHERE t.title ILIKE '%ПРОВЕР%'
ORDER BY t.id;

SELECT c.id AS category_id, c.name AS category_name, count(t.id) AS tasks_count
FROM public.categories c
LEFT JOIN public.tasks t ON t.category_id = c.id
GROUP BY c.id, c.name
ORDER BY c.id;

SELECT c.id AS category_id,
       c.name AS category_name,
       count(t.id) FILTER (WHERE t.completed)     AS completed_count,
       count(t.id) FILTER (WHERE NOT t.completed) AS active_count
FROM public.categories c
LEFT JOIN public.tasks t ON t.category_id = c.id
GROUP BY c.id, c.name
ORDER BY c.id;

SELECT c.id AS category_id, c.name AS category_name, count(t.id) AS tasks_count
FROM public.categories c
JOIN public.tasks t ON t.category_id = c.id
GROUP BY c.id, c.name
HAVING count(t.id) >= 4
ORDER BY c.id;

SELECT t.id,
       t.title,
       t.completed,
       t.priority,
       t.category_id AS "categoryId"
FROM public.tasks t
WHERE t.id = 4;