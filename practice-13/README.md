# Практическая работа № 13. Автоматизированное тестирование и проверка качества

## Автор

- **Имя:** Хажикаров Темир
- **Группа:** ЭФБО-15-25
- **Вариант:** 4

## Цель

Научиться проектировать автоматические проверки по рискам приложения, а не по количеству строк тестового кода: разделить unit, HTTP-интеграционные и DB-тесты, использовать встроенный тестовый раннер Node.js, изолировать зависимости через fake store и scripted pool, обеспечить пороги покрытия, настроить ESLint и Prettier, исключить отключённые тесты и объединить проверки одной командой `npm run quality`.

## Фактический результат

| Показатель | Значение |
|---|---|
| Локальные тесты (`npm test`) | 42 pass, 0 fail, 0 todo, 0 skip |
| Unit-тесты (`npm run test:unit`) | 32 pass |
| HTTP-интеграционные тесты (`npm run test:integration`) | 10 pass |
| DB-тест (`npm run test:db`) | 1 pass (CRUD на отдельной учебной базе) |
| Покрытие строк | 94.92% (порог 85%) |
| Покрытие функций | 95.65% (порог 85%) |
| Покрытие ветвей | 88.44% (порог 75%) |
| `npm run format:check` | OK |
| `npm run lint` | 0 ошибок |
| `npm run check:markers` | маркеры only/skip/todo не найдены |
| `npm run quality` | exit code 0 |

## Версии инструментов

- Node.js: 24.x
- npm: 11.x
- ESLint: 9.x
- Prettier: 3.x

## Карта рисков

| № | Риск | Уровень | Вход | Ожидаемый результат | Отказ |
|---|---|---|---|---|---|
| 1 | Некорректный `DATABASE_URL` приводит к неинформативной ошибке | Unit | `readConfig({ DATABASE_URL: '   ' })` | Ошибка с понятным сообщением | Падение с `undefined` |
| 2 | `parsePositiveId` пропускает отрицательные или дробные значения | Unit | `parsePositiveId('-1')`, `parsePositiveId('1.5')` | `null` | Возврат `-1` или `1.5` |
| 3 | `escapeLikePattern` не экранирует `%`, `_`, `\` | Unit | `escapeLikePattern('50%_off')` | `50\%\_off` | Неверный поиск или инъекция |
| 4 | `UPDATE` с `completed: false` теряет поле из-за truthy-проверки | Unit | `buildUpdateTaskQuery(4, { completed: false })` | SQL с `completed = $1`, `values: [false, 4]` | Поле отсутствует в SQL |
| 5 | Транзакция не делает `ROLLBACK` при ошибке, оставляя client занятым | Unit | `scriptedPool` с ошибкой на второй команде | `ROLLBACK`, `release()` вызваны | Утечка подключения |
| 6 | HTTP-сервер возвращает 500 вместо 400 на сломанный JSON | Integration | `POST` с телом `{` | 400, JSON-ошибка | 500, HTML |
| 7 | Внутренняя ошибка БД (`23503`, `08006`) утекает клиенту | Integration | store бросает `Error` с `code` | Публичный код API, без `detail` и `code` | В ответе `database detail` и SQLSTATE |
| 8 | `PATCH` сообщает успех после удаления записи между `GET` и `UPDATE` | Integration | `updateTask` вернул `null` | 404 `TASK_NOT_FOUND` | 200 OK |
| 9 | 405 без заголовка `Allow` | Integration | `POST /api/health` | 405 + `Allow` | 405 без заголовка |
| 10 | `OPTIONS` без CORS-заголовков | Integration | `OPTIONS /api/tasks` | 204 + `Access-Control-Allow-Origin` | 204 без заголовков |

## Распределение тестов по файлам и уровням

| Файл | Уровень | Кол-во тестов |
|---|---|---|
| `tests/unit/config.test.js` | Unit | 5 |
| `tests/unit/validation.test.js` | Unit | 9 |
| `tests/unit/query-builders.test.js` | Unit | 9 |
| `tests/unit/store.test.js` | Unit | 7 |
| `tests/integration/api.test.js` | Integration | 10 |
| `tests/database/postgres.test.js` | DB integration | 1 |

## Устройство тестовой инфраструктуры

### Fake store (`tests/support/fake-store.js`)

Хранит небольшой детерминированный набор категорий и задач в памяти. Не проверяет SQL, но позволяет проверить маршруты, middleware и HTTP-контракт. Поддерживает управляемый отказ `updateTask` для имитации гонки удаления.

### Scripted pool (`tests/unit/store.test.js`)

Записывает запросы, выдаёт заранее подготовленные `rows` и `rowCount`, может выбросить заданную ошибку. Позволяет проверить оркестрацию транзакции (`BEGIN` → `DELETE` → `ROLLBACK` → `release`) без сети и процесса PostgreSQL.

### HTTP helper (`tests/support/http.js`)

Запускает настоящее Express-приложение на порту `0` (ОС назначает свободный порт). Предоставляет методы `request`, `json`, `close`. Сервер закрывается в `after` / `finally`.

## Исходное состояние

На старте ПР13 (до завершения TODO):

- `npm test`: 24 pass, 17 todo, 0 fail;
- `npm run check:markers`: exit code 1, список 17 TODO;
- `npm run test:coverage`: ветви ниже порога, команда завершается ошибкой.

Причины красного quality gate: `test.todo` не является fail для Node.js, поэтому `npm test` был зелёным при незавершённой работе; `check:markers` отдельно запрещает отключающие маркеры; покрытие ветвей не достигало 75%.

## Итоговые результаты

- `npm test`: **42 pass, 0 fail, 0 todo, 0 skip**;
- `npm run test:unit`: **32 pass**;
- `npm run test:integration`: **10 pass**;
- `npm run test:coverage`: lines **94.92%**, functions **95.65%**, branches **88.44%**;
- `npm run lint`: **0 ошибок**;
- `npm run format:check`: **OK**;
- `npm run check:markers`: **маркеры не найдены**;
- `npm run quality`: **exit code 0**;
- `npm run test:db`: **1 pass** (CRUD на отдельной учебной базе `tip_tasks_test`, seed восстановлен, pool закрыт).

## Отдельный результат DB-теста

`npm run test:db` запускается отдельно от `quality`, требует `DATABASE_URL` в `.env` и отдельную учебную базу `tip_tasks_test`. При отсутствии `DATABASE_URL` тест завершается fail, а не skip. В ходе теста выполняются: проверка соединения, восстановление seed, создание/чтение/изменение/удаление записи, повторное восстановление seed в `finally`, закрытие pool.

## Тест варианта 4 и контрольная мутация

**Риск варианта 4:** `PATCH` с `completed: false` теряет поле из-за truthy-проверки.

**Тесты варианта:**

- `tests/unit/query-builders.test.js` — `UPDATE одного completed сохраняет значение false`;
- `tests/unit/query-builders.test.js` — `UPDATE одного completed:false не теряет поле и не добавляет лишних`.

**Контрольная мутация:**

- Изменённая строка: `src/query-builders.js`, `buildUpdateTaskQuery`: `if (Object.hasOwn(changes, name))` → `if (changes[name])`.
- Запуск `npm run test:unit` с мутацией: **30 pass, 2 fail**.
- Фактический fail:
TypeError: Нужно хотя бы одно поле изменения.
at buildUpdateTaskQuery (src/query-builders.js:60:11)
Причина: `false` — falsy, условие `changes[name]` не выполняется, поле `completed` не попадает в `SET`.
- После восстановления `Object.hasOwn(changes, name)`: **32 unit pass, 42 total pass, quality exit 0** (green).
- Мутация не коммитится; `git diff src/query-builders.js` содержит только удаление отладочного `console.log`.

## Найденный или предотвращённый дефект

При первом запуске HTTP-интеграционных тестов обнаружена ошибка `ReferenceError: Cannot access 'deny' before initialization` в `src/routes.js`: функция `deny` была объявлена через `const` после её использования в `router.all(...)`. Исправлено переносом объявления `deny` в начало `createRouter` до первого использования. Тест `POST с неверным Content-Type возвращает 415` подтвердил исправление.

## Ограничения набора

- `src/server.js` и `src/db.js` исключены из покрытия: первый содержит процессный запуск и сигналы, второй создаёт настоящий `Pool`. Их обязательная проверка потребовала бы другого уровня тестов.
- DB-тест требует отдельную учебную базу `tip_tasks_test` и не входит в быстрый локальный `quality gate`.
- Отсутствие `DATABASE_URL` для обязательного DB-теста приводит к fail, а не к skip.
- Автоматическая очистка через `finally` не является абсолютной гарантией: после аварийного завершения процесса состояние базы проверяется вручную.
- Покрытие отвечает на вопрос «какой код выполнялся», но не доказывает отсутствие дефектов; тесты содержат значимые `assert`, а не бессодержательные вызовы.

