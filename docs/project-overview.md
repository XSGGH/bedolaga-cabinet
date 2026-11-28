# XSG VPN — устройство проекта

XSG VPN продаёт VPN-подписки через Telegram-бота и личный кабинет. Клиент может оформить, продлить или сменить тариф, подключить устройство, управлять лимитами и автопродлением, пополнить баланс, воспользоваться промокодом, подарком или реферальной программой, связаться с поддержкой. В кабинете также есть новости, статус серверов, колесо удачи и сезонное событие. Цены, права доступа и расчёты определяет сервер.

## Репозитории

| Репозиторий | Роль | Ветка для продолжения |
| --- | --- | --- |
| [XSGGH/bedolaga-cabinet](https://github.com/XSGGH/bedolaga-cabinet) | Пользовательский кабинет и веб-админка | `docs/snowstorm-redesign-plan`. Последний коммит с кодом первого этапа — [1619568](https://github.com/XSGGH/bedolaga-cabinet/commit/1619568427b50b41b0b555a83b158351d5150c83). Базовая ветка оформления — `xsg-theme`. |
| [XSGGH/remnawave-bedolaga-telegram-bot](https://github.com/XSGGH/remnawave-bedolaga-telegram-bot) | Telegram-бот, API кабинета, подписки, оплата, интеграции и хранение данных | `xsg-snow-2026`. Выпуск кабинета закрепляет [be1250b](https://github.com/XSGGH/remnawave-bedolaga-telegram-bot/commit/be1250b8fb0175d49b8d26efe4a95079b2a5edc9), API события v5. |

Открой кабинет на указанной ветке. Для серверных изменений используй отдельный checkout бота. Проверь локальный статус и историю, сохрани чужую работу. Коммить только относящиеся к задаче файлы и отправляй в рабочую ветку соответствующего репозитория. Ветку `xsg-theme` обновляют отдельно по решению владельца.

## Как найти код

| Область | Кабинет | Бот и API |
| --- | --- | --- |
| Запуск и маршруты | [src/App.tsx](../src/App.tsx), [AppShell.tsx](../src/components/layout/AppShell/AppShell.tsx). React 19, TypeScript, Vite, React Router, TanStack Query, Zustand, Tailwind/CSS, Radix. | `main.py`, `app/webserver/unified_app.py`, `app/cabinet/routes/__init__.py`. Python 3.14, aiogram, FastAPI, async SQLAlchemy/asyncpg, PostgreSQL, Redis, Alembic. Версии в `pyproject.toml` и `uv.lock`. |
| Авторизация | [src/pages/Login.tsx](../src/pages/Login.tsx), [src/api/auth.ts](../src/api/auth.ts), [src/api/client.ts](../src/api/client.ts), [src/store/auth.ts](../src/store/auth.ts), маршрутные проверки в App. | `app/cabinet/routes/auth.py`, `oauth.py`, `app/cabinet/auth/`, `app/cabinet/dependencies.py`. |
| Подписки, тарифы, устройства | [src/pages/Subscriptions.tsx](../src/pages/Subscriptions.tsx), [src/pages/SubscriptionPurchase.tsx](../src/pages/SubscriptionPurchase.tsx), [src/api/subscription.ts](../src/api/subscription.ts), [src/api/tariffs.ts](../src/api/tariffs.ts), [src/components/subscription/](../src/components/subscription/). | `app/cabinet/routes/subscription.py`, `app/cabinet/routes/subscription_modules/`, `app/services/subscription_purchase_service.py`, `subscription_renewal_service.py`, `app/database/crud/subscription.py`. |
| Денежный баланс | [src/pages/Balance.tsx](../src/pages/Balance.tsx), [src/api/balance.ts](../src/api/balance.ts). | `app/cabinet/routes/balance.py`, `app/services/payment_service.py`, `app/database/models.py`. |
| Администрирование | [src/pages/AdminDashboard.tsx](../src/pages/AdminDashboard.tsx), страницы `Admin*.tsx`, маршруты `/admin/…`, права в [src/store/permissions.ts](../src/store/permissions.ts). Для зимы — [AdminSnowEvent.tsx](../src/pages/AdminSnowEvent.tsx). | `app/cabinet/routes/admin_*.py`, серверные проверки прав в `app/cabinet/dependencies.py`, Telegram-админка в `app/handlers/admin/`. |
| Событие | [src/pages/SnowEvent.tsx](../src/pages/SnowEvent.tsx), [src/api/snowEvent.ts](../src/api/snowEvent.ts), [src/components/snow-event/](../src/components/snow-event/). | `app/cabinet/routes/snow_event.py`, `app/services/snow_*.py`, `app/database/snow_event_models.py`. Подробнее в [документе передачи](snowstorm-handoff.md). |

### Данные и интеграции

- Кабинет доступен в браузере и Telegram Mini App. Сервер проверяет подпись Telegram init data или данные настроенного метода входа. В коде есть Telegram Widget/OIDC, email и OAuth. Список фактически доступных способов зависит от конфигурации. Клиент отправляет JWT Bearer и обновляет access через `/cabinet/auth/refresh`. Разрешение в UI служит для отображения. Реальные операции проверяют пользователя и права в FastAPI.
- Тарифы, периоды, скидки, устройства, сквады и лимиты приходят с сервера. Кабинет перед подтверждением перепроверяет выбор по API. Связка с панелью VPN проходит через `app/services/remnawave_service.py`, `app/external/remnawave_api.py` и обработчик `app/webserver/remnawave_webhook.py`.
- **Орбита** — обычные серверы с безлимитным трафиком. В предпросмотре события доступны подарочные часы/дни. **Гипердрайв** — обычные безлимитные серверы и специальные серверы с лимитом. В предпросмотре для него доступны и время, и трафик, если набор предлагает оба. Код использует свойства конкретной подписки, в том числе `traffic_limit_gb` подписки и тарифа, а не названия тарифов. Точные цены, состав сквадов, квоты и лимит устройств определяет серверная конфигурация. Владелец подтвердил для production обычную оплату периода. Код поддерживает иные тарифы, включая ежедневные, поэтому сохраняй их серверные ограничения.
- Деньги хранятся в `User.balance_kopeks`, операции отражаются в `Transaction`. Пополнение и покупку проводит сервер. В репозитории есть ЮKassa, CryptoBot и Telegram Stars. Доступные способы приходят через API. Снежинки имеют собственный кошелёк мероприятия. Время из подарка добавляется к действующей дате окончания. Механизм подробно разобран в [документе передачи](snowstorm-handoff.md).
- Мониторинг вынесен в XSG Statuspage. [Документация Uptime](xsg-uptime.md) описывает серверный прокси фиксированных публичных маршрутов. Авторизация upstream остаётся на серверной стороне.

## Локальная сборка

В каталоге кабинета с Node.js `>=24.15.0` используй `npm ci`, затем `npm run dev` для локального запуска или `npm run build` для TypeScript + Vite. `npm run type-check` проверяет типы отдельно. Dockerfile собирает Vite командой `npm run build:docker` и раздаёт `dist` через nginx. Адрес API по умолчанию — `/api`. Смотри [package.json](../package.json), [Dockerfile](../Dockerfile), [README](../README.md) и [Compose кабинета](../docker-compose.yml). Для бота штатный способ сборки описан в его `Dockerfile` и `docker-compose.yml`: образ с `uv sync --frozen --no-dev`, сервис `bot`, PostgreSQL и Redis.

## Деплой события владельцем

Актуальный источник — [scripts/xsg-deploy-snow.sh](../scripts/xsg-deploy-snow.sh). Документы `SNOW_MOSAICS_DEPLOY.md` и `SNOW_MOSAICS_RESULTS.md` относятся к историческому выпуску API v4. Текущий установщик ожидает API v5. Известная конфигурация в исходниках — `/home/user1/bedolaga-cabinet` и `/home/user1/remnawave-bedolaga-telegram-bot`, сервисы `cabinet-frontend` и `bot`. Фактический HEAD работающего сервера в ходе передачи не проверялся.

Для следующего релиза укажи вместо `RELEASE_SHA` полный опубликованный хеш проверенного коммита. В итоговом ответе владельцу подставь конкретный хеш. Пример основан на установщике из текущего дерева.

```bash
sudo bash <<'BASH'
set -euo pipefail
umask 077

cabinet=/home/user1/bedolaga-cabinet
branch=docs/snowstorm-redesign-plan
commit=RELEASE_SHA

repo() { git -c safe.directory="$cabinet" -C "$cabinet" "$@"; }
repo fetch https://github.com/XSGGH/bedolaga-cabinet.git "$branch"
repo merge-base --is-ancestor "$commit" FETCH_HEAD

script=$(mktemp /root/xsg-snow-deploy.XXXXXX.sh)
repo show "${commit}:scripts/xsg-deploy-snow.sh" > "$script"
XSG_CABINET_DIR="$cabinet" XSG_CABINET_REF="$branch" \
  XSG_CABINET_COMMIT="$commit" bash "$script"
BASH
```

На сервере скрипт ожидает локальную ветку кабинета `xsg-theme` и применяет релиз fast-forward. При расхождении истории либо конфликте разбери состояние отдельно. Сохраняй серверные правки, Compose и nginx. Бот получает только закреплённый набор модулей события и приватные тайлы поверх его серверной ветки. Скрипт создаёт резервные копии образов, кода, конфигурации и PostgreSQL в `/root/xsg-snow-backups/`, собирает и проверяет образы, затем проверяет готовность сервисов. Если меняется API, согласуй его контракт и закреплённый хеш установщика. Для отката используй `bash "$backup/deploy-script.sh" --rollback "$backup"` с точным каталогом нужной выкладки. Штатный откат возвращает образы и код, сохраняет текущий прогресс БД и восстанавливает конфигурацию события. Полное восстановление пользовательской БД требует отдельного решения владельца.
