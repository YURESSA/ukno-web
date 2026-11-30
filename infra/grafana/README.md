# Бизнес-аналитика UKNO в Grafana

Дашборд показывает сессии мероприятий, брони и количество мест, проходы по билетам и заказы мерча по статусам. Данные сгруппированы по календарным дням Екатеринбурга. Grafana подключается к PostgreSQL под ролью `ukno_grafana`, которой доступны четыре агрегированных представления.

## Локальный запуск

В ветке `main-dev` или рабочей ветке на её основе скопируйте шаблон из корня репозитория и заполните `GRAFANA_DB_PASSWORD`.

```sh
cp infra/grafana/.env.example .env.grafana.local
docker compose --env-file .env.grafana.local -f infra/docker-compose.grafana.yml -f infra/docker-compose.grafana.local.yml up --build -d --wait
```

Откройте [дашборд](http://127.0.0.1:3000/d/ukno-analytics) и введите email и пароль администратора UKNO. После входа дашборд открывается сразу. Сессия Grafana действует до восьми часов. Сайт хранит свою сессию отдельно. В Grafana у администраторов UKNO есть права просмотра аналитики.

Локальный Compose создаёт отдельную базу PostgreSQL, запускает Flask на порту `5001` и устанавливает представления после создания таблиц. Графики заполняются по мере появления данных в этой базе. Чтобы создать в ней локального администратора UKNO, используйте существующую команду приложения.

```sh
docker compose --env-file .env.grafana.local -f infra/docker-compose.grafana.yml -f infra/docker-compose.grafana.local.yml exec backend python -m backend.core.scripts.create_superuser
```

```sh
docker compose --env-file .env.grafana.local -f infra/docker-compose.grafana.yml -f infra/docker-compose.grafana.local.yml down
```

Обычный режим разработки с SQLite описан в [основном README](../../readme.md).

## Запуск на Timeweb

После слияния изменений в `main-timeweb` и применения миграций приложения скопируйте `infra/grafana/.env.example` в `.env.grafana.timeweb.local` на сервере. Укажите хост с портом, имя рабочей базы и пароль `GRAFANA_DB_PASSWORD`. По умолчанию соединение с PostgreSQL требует TLS. Файл с настройками должен быть доступен только пользователю, который запускает Compose. Сервис входа обращается к действующему API UKNO по HTTPS. Его адрес можно задать в `GRAFANA_UKNO_URL`.

Один раз выполните SQL-скрипт от имени пользователя PostgreSQL, который владеет таблицами приложения или может их читать, создаёт схемы в базе и управляет ролью `ukno_grafana`. Введите тот же пароль, что задан в `GRAFANA_DB_PASSWORD` для Compose. В `app_timezone` укажите часовой пояс, в котором бэкенд записывает `booked_at` и `created_at` без смещения. Для бэкенда с системным временем UTC используйте команду ниже. Время сессий интерпретируется как местное время Екатеринбурга.

```bash
read -rsp 'Пароль роли ukno_grafana: ' GRAFANA_DB_PASSWORD
export GRAFANA_DB_PASSWORD
PGSSLMODE=require psql -X -h HOST -p PORT -U DB_OWNER -d DB_NAME -v app_timezone=UTC -f infra/grafana/postgres/setup.sql
unset GRAFANA_DB_PASSWORD
```

Скрипт можно выполнить повторно, например при смене пароля роли. Если проверка сообщает о `CREATE` в схеме `public`, администратор БД должен убрать это право у `PUBLIC` и предварительно выдать его явно ролям, которым оно нужно для миграций. Если проверка сообщает о прямом доступе к таблицам, проверьте выдачу прав роли и `PUBLIC`.

```sh
docker compose --env-file .env.grafana.timeweb.local -f infra/docker-compose.grafana.yml up --build -d --wait
```

Grafana запускается отдельным Compose-проектом `ukno-analytics`, поэтому обычный автодеплой Timeweb с `--remove-orphans` её не затрагивает. После обновления конфигурации повторите команду запуска. Grafana слушает только `127.0.0.1` на сервере, подключиться можно через SSH-туннель:

```sh
ssh -L 3000:127.0.0.1:3000 USER@TIMEWEB_HOST
```

Затем откройте [дашборд](http://127.0.0.1:3000/d/ukno-analytics) на своём компьютере и войдите с учётной записью администратора UKNO.
