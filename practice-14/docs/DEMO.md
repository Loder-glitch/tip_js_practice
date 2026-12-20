# Сценарий итоговой демонстрации

Версия приложения `1.0.0`. Перед защитой зафиксируй фактический коммит командой `git rev-parse --short HEAD`, проверь аннотированный тег `git show v1.0.0` и сохрани ссылку на успешный запуск workflow. Собери Docker-образ заранее.

| Время     | Действие                                                                              | Ожидаемый результат                                                                           |
| --------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 0:00–1:00 | Покажи версию, коммит, тег и схему Express → PostgreSQL.                              | Выпуск `1.0.0` идентифицируется по коммиту и тегу.                                            |
| 1:00–2:00 | Покажи `docker compose up --build -d`, `docker compose ps`, health и `npm run smoke`. | Запущены API и БД, liveness и readiness возвращают 200.                                       |
| 2:00–4:00 | Создай задачу, прочитай её по ID, обнови и найди фильтром.                            | POST даёт 201, чтение и PATCH дают 200, фильтр находит задачу.                                |
| 4:00–5:00 | Отправь сломанный JSON и проверь ответы health при отключении БД.                     | JSON даёт 400. Liveness остаётся 200, readiness даёт 503 и восстанавливается после старта БД. |
| 5:00–6:00 | Перезапусти только API и прочитай ранее созданную задачу.                             | ID и поля сохранены в PostgreSQL.                                                             |
| 6:00–7:00 | Передай корректный и некорректный `X-Request-Id` и найди JSON-записи.                 | Безопасный ID возвращается как есть, некорректный заменяется UUID.                            |
| 7:00–8:00 | Покажи `npm run quality` и результат CI.                                              | Все 56 unit/HTTP-тестов проходят, workflow собирает образ после gate.                         |
| 8:00–9:00 | Покажи тест варианта и назови ограничения.                                            | Объяснены ограничения request ID и границы учебного развёртывания.                            |

## Команды для показа

```bash
curl -i http://127.0.0.1:5505/health/ready
curl -i http://127.0.0.1:5505/api/tasks \
  -H 'Content-Type: application/json' \
  --data '{"title":"Демонстрация ПР14","priority":"high","categoryId":2}'
curl -i -X PATCH http://127.0.0.1:5505/api/tasks/ID \
  -H 'Content-Type: application/json' --data '{"completed":true}'
curl -i 'http://127.0.0.1:5505/api/tasks?completed=true&priority=high'
docker compose restart api
curl -i http://127.0.0.1:5505/api/tasks/ID
curl -i -H 'X-Request-Id: demo_14-1' http://127.0.0.1:5505/health/live
curl -i -H 'X-Request-Id: invalid id' http://127.0.0.1:5505/health/live
docker compose logs --tail=20 api
```

Возьми `ID` из ответа POST. Для отрицательной проверки выполни `docker compose stop db`, проверь оба health endpoint, затем выполни `docker compose start db` и дождись готовности.

## Запасной сценарий

Перед защитой сохрани краткий вывод `npm run quality`, `docker compose ps`, пару ответов health и ссылку на успешный Actions. Исключи пароли и полный вывод Compose. Если сеть недоступна, покажи эти результаты и повтори локальные проверки `npm run quality` и `node --test tests/unit/logger.test.js`. Длительность репетиции замерь на машине защиты.
