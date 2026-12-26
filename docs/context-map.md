# Карта контекста GitLib

[Старт сессии](../AGENTS.md) · [Запуск и возможности](../README.md) · [История версий](../CHANGELOG.md) · [Команды и зависимости](../package.json)

## Что уже есть

Срез рабочей копии на 26 декабря 2026 года. Для следующей сессии проверь `git describe --tags --always`, `git log -5 --oneline` и `git status -sb`.

| Состояние на момент сверки | Возможности |
| --- | --- |
| История до v1.2.2 | Библиотека репозиториев, коллекции, перенос, AI и чат. В 1.2.0 появились инструменты и подбор по их каталогу. В 1.2.1 исправлены в том числе ошибки Markdown и обновления с GitHub. В 1.2.2 исправлено сохранение заметок при переходе между карточками. |
| [v1.3.0](https://github.com/sateevvk-blip/GitLib/releases/tag/v1.3.0) · 494befe | Аудиты skills.sh со сводкой и группировкой, защищённая загрузка страниц, правки импорта, заметок, таймаутов, настроек и коллекций. |
| Превью ветки codex/refresh-landing-audit-task | Включает v1.3.0 и доработки ветки. Версия пакета остаётся 1.3.0. 34b9e1b обновил лендинг. |
| ab3f720 | Локальные копии, сквозной подбор и значок приложения macOS. |
| b250571 | Открытие папки загрузок, прокрутка правой колонки и отключение заставки в браузере. |
| Запланировано | [Постоянное хранение аудитов и метки на карточках](security-result-labels.md). Сейчас отчёт остаётся в клиентском кеше. |

## Как найти код задачи

Клиент React и Vite. Маршруты задаёт [App.tsx](../src/client/App.tsx). Страницы читают данные через [хуки TanStack Query](../src/client/api/hooks.ts) и [API-клиент](../src/client/api/client.ts). [Fastify](../src/server/app.ts) связывает маршруты, сервисы и хранилища. Общие контракты лежат в [types.ts](../src/shared/types.ts), схема SQLite — в [database.ts](../src/server/db/database.ts).

Пути в таблице отсчитываются от `src/`. Для поиска тестов используй `rg --files tests` и имена затронутых функций.

| Задача | Где начать | Что проверить |
| --- | --- | --- |
| Репозитории, поиск, фильтры | `client/pages/LibraryPage.tsx` и `RepoPage.tsx`, `server/routes/repos.ts`, `server/library/{service,store,queue}.ts`, `server/github/client.ts` | Дубликаты и переименования, лимиты GitHub, сохранность README и ручных данных при ошибках, гонки фоновых задач |
| Коллекции и заметки | `client/pages/CollectionsPage.tsx`, `server/routes/collections.ts`, `client/components/NotesEditor.tsx` | Членство после переноса, быстрый переход между записями до автосохранения |
| Веб-инструменты | `client/pages/ToolsPage.tsx` и `ToolPage.tsx`, `server/routes/tools.ts`, `server/tools/` | Нормализация URL, DNS и редиректы в net-guard и fetcher, извлечение текста, ручные правки, загрузка картинки через отдельный PUT |
| Сквозной подбор | `client/components/RecommendPanel.tsx`, `POST /api/tools/recommend`, `server/tools/service.ts` → `repoCandidate`, `shared/tools-search.ts`, `server/ai/tool-analyzer.ts` | Один список кандидатов. Префикс `repo:` ведёт на страницу репозитория. Проверить пустой раздел, поиск по словам и ограничение ответов LLM показанными ID |
| Аудиты навыков | `client/components/SkillsPanel.tsx`, `GET /api/repos/:id/skills`, `server/skills.ts` | До 30 навыков, Gen Agent Trust Hub, Socket, Snyk. Отличать частичный результат и отсутствие данных от успешной проверки |
| Локальные файлы | `client/components/CopiesPanel.tsx`, `server/routes/repos.ts`, `server/github/copies.ts` | GET copies читает диск. POST copies/open открывает папку с файлами. POST release проверяет стабильный релиз. POST copies сохраняет ZIP всего HEAD или выбранный файл. Проверить повтор, обрыв и неоднозначное имя версии |
| AI, чат и маскот | `server/ai/{llm,analyzer,context,tool-analyzer}.ts`, `client/mascot/`, `client/intro/` | Показ заставки настраивается в SettingsPage и проверяется в intro/gate.ts. Отсутствующая LLM, таймаут, смена карточки, очистка вывода. Локальный мок — `node scripts/mock-llm.mjs` |
| Настройки и перенос | `server/config.ts`, `server/settings.ts`, `server/transfer/{schema,transfer}.ts`, `shared/merge.ts` | Импорт форматов 1 и 2, предпросмотр, merge/skip/replace. Токены и downloads исключены из JSON |

## Запуск и данные

- Node.js от 22.13, npm от 10. На свежей копии выполни `npm ci`. После смены ОС проверь платформу зависимостей Vite и Rollup. Для изолированной проверки используй отдельную копию проекта с lock-файлом.
- `npm run dev` запускает клиент на 5173 и сервер на 4817. Для production выполни `npm run build`, затем `npm start`. Проверка сервера — `GET http://localhost:4817/api/health`. Порт меняет `GITLIB_PORT`.
- Путь задаёт `GITLIB_DATA_DIR`. По умолчанию из исходников используется `data/`, в Windows — `data` рядом с EXE, в macOS — `~/Library/Application Support/GitLib`. Фактический путь виден в настройках.
- В папке данных находятся SQLite с сопутствующими файлами, settings.json, avatars, tool-images и downloads. Для полной резервной копии останови сервер и скопируй всю папку. Скачанные версии лежат рядом в `downloads/<owner>/<repo>/`, лимит файла 2 ГиБ.

## Документы и их назначение

- [Аудит](tools-library/00-audit.md) и [анализ](tools-library/01-analysis.md) описывают исходное состояние перед добавлением инструментов. [Спецификация](tools-library/02-spec.md) содержит контракты S1–S10. В [плане](tools-library/03-agent-plan.md) смотри журналы решений и выполнения. Исторический S7 охватывает только инструменты.
- Подсказки по подсистемам — [загрузчик](tools-library/hints/T2.md), [LLM](tools-library/hints/T5.md), [сервис и очередь](tools-library/hints/T6.md), [карточка](tools-library/hints/T10.md), [чат и подбор](tools-library/hints/T11.md).
- [Оценка PocketBase](pocketbase-migration.md) объясняет выбор SQLite и упаковки Node SEA. [Аудит движения](motion-audit.md) фиксирует исправленные проблемы анимации и reduced motion.
- [Основной лендинг](index.html) живёт отдельно от React-клиента. Два HTML-файла с префиксом «GitLib лендинг» отражают более раннюю версию страницы.

## Сборки и выпуск

При слиянии с v1.3.0 в githubFetch сохранена потоковая запись архивов и установщиков на диск. Обычные ответы читаются внутри обработки таймаута. Проверки покрывают оба режима в tests/copies.test.ts и tests/github-client.test.ts.

Для распакованного приложения используй `npm run smoke -- --exe <путь-к-GitLib.app>/Contents/Resources/gitlib-server`. Порядок сверки релиза и проверки в Comet описан в [AGENTS.md](../AGENTS.md).

[CI](../.github/workflows/ci.yml) проверяет Linux и Windows на Node 22. Smoke запускают после сборки. [Переносимый ZIP](../scripts/pack.mjs) собирается командой `npm run bundle` и требует Node у получателя.

[Настольная сборка](../scripts/build-app.mjs) запускается через `npm run bundle:app` на соответствующей ОС. [Меню macOS](../scripts/app/macos/GitLibMenu.swift) и [трей Windows](../scripts/app/windows/GitLibTray.cs) управляют локальным сервером. Значок macOS задают [Info.plist](../scripts/app/Info.plist) и [GitLib.icns](../scripts/app/macos/GitLib.icns).

[Workflow App](../.github/workflows/app.yml) собирает Windows x64, macOS arm64 и x64. Тег вида `v*` запускает релизный процесс. Перед выпуском сверь версию пакета, lock-файл, CHANGELOG и содержимое архивов в `release/<версия>/`.
