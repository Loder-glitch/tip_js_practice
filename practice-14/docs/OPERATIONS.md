# Эксплуатационная памятка

## Запуск и проверка

Заполни локальный `.env` по образцу и выполни:

```bash
docker compose config --quiet
docker compose up --build -d
docker compose ps
curl -fsS http://127.0.0.1:5505/health/live
curl -fsS http://127.0.0.1:5505/health/ready
npm run smoke
```

При другом внешнем порте подставь его в URL и задай `SMOKE_BASE_URL` для smoke. Liveness отражает состояние процесса, readiness дополнительно проверяет подключение к PostgreSQL. Логи API можно получить командой `docker compose logs --tail=50 api`.

## Остановка

Выполни `docker compose down`. При остановке API по SIGTERM текущие запросы получают время на завершение, а пул закрывается. База сохраняется в именованном томе. Флаг `-v` удаляет том вместе с данными, поэтому для обычной остановки его не используй.

## Резервирование и восстановление

Из папки проекта сделай дамп базы в локальный файл, который хранится вне Git:

```bash
docker compose exec -T db sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' > practice14.backup
```

Проверь, что файл читается, и восстанови его в новую базу для проверки:

```bash
docker compose exec -T db pg_restore --list < practice14.backup
docker compose exec -T db sh -c 'createdb -U "$POSTGRES_USER" tip_tasks_restored'
docker compose exec -T db sh -c 'pg_restore --exit-on-error --no-owner -U "$POSTGRES_USER" -d tip_tasks_restored' < practice14.backup
```

Сверь данные в восстановленной базе перед переключением подключения. Восстановление не подменяет текущую базу. Дамп может содержать пользовательские данные, поэтому доступ к нему ограничивается.

## Диагностика

| Симптом                                  | Проверка                                                 | Действие                                                                            |
| ---------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Docker недоступен                        | `docker version` и `docker compose version`              | Запусти Docker Engine или Docker Desktop с интеграцией WSL.                         |
| Liveness недоступен                      | `docker compose ps`, `docker compose logs --tail=50 api` | Проверь состояние API, внешний порт и переменные запуска.                           |
| Liveness 200, readiness 503              | `docker compose ps`, `docker compose logs --tail=50 db`  | Дождись готовности БД и проверь параметры подключения локально.                     |
| Порт уже занят                           | `docker compose ps`, `ss -ltn`                           | Измени внешний `API_PORT` в `.env` и поправь `SMOKE_BASE_URL`.                      |
| По запросу нужна диагностика             | Возьми `X-Request-Id` из ответа                          | Найди запись с этим ID в `docker compose logs api` и проверь статус и длительность. |
| Подготовка БД сообщает, что таблица есть | Сверь имя базы в `DATABASE_URL`                          | Используй новую пустую учебную базу для `release:check`.                            |

Публичное развёртывание, аутентификация и автоматическое восстановление данных не включены. Дамп нужно проверять отдельно.
