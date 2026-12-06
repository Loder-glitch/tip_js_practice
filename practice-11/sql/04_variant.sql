SELECT t.id, t.title, t.completed, t.priority, t.category_id
FROM public.tasks t
WHERE t.priority = 'high'
ORDER BY t.completed DESC, t.id;