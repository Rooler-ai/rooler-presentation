# `features/` — фичи приложения

Каждая подпапка в `features/` — это **одна бизнес-фича**, изолированная от
других. Эталонная реализация — `features/live-board/`. Все новые фичи и
миграции legacy-кода обязаны следовать этому шаблону.

См. также: [ADR 0001](../../../docs/adr/0001-layered-architecture.md), [ADR 0002](../../../docs/adr/0002-entities-layer-mandatory.md), [ADR 0003](../../../docs/adr/0003-server-state-tanstack-query.md), [Architecture overview](../../../docs/architecture.md).

---

## Структура папки

```
features/<feature>/
  api/                 # HTTP-эндпоинты + query-ключи. Без UI, без тостов.
    <feature>.ts       # axios-функции: listX(), changeX(), getStats()
    query-keys.ts      # фабрика `<feature>Keys` — публичный контракт кэша
    index.ts           # публичный API: `export { xApi, xKeys } from "./<feature>"`
  model/               # Domain-типы и pure helpers
    <entity>.ts        # interface / type — domain-модель фичи
    formatters.ts      # pure-функции форматирования (formatETA, formatMiles)
    mappers.ts         # DTO → domain (`mapXListResponseToTableData`)
    index.ts
  hooks/               # TanStack Query / mutations / feature-specific hooks
    use-<feature>-query.ts
    use-<feature>-mutation.ts
    index.ts
  lib/                 # Pure утилиты фичи (sort-by-status-priority, и т.п.)
    <helper>.ts
    index.ts
  ui/                  # React-компоненты — ТОЛЬКО этой фичи
    <feature>-table.tsx
    <feature>-toolbar.tsx
    columns/           # если таблица — cell-компоненты здесь
      index.tsx        # getColumns(actions) → ColumnDef[]
      <x>-cell.tsx
      types.ts
    index.ts
  realtime/            # (опционально) подписки на realtime — см. skill `add-ws-handler`
  index.ts             # публичный API всей фичи — ЕДИНСТВЕННАЯ точка входа
```

Все подпапки обязательны (даже пустой `lib/` лучше создать с `index.ts`,
чтобы сохранить шаблон).

### Именование папки фичи (`features/<slug>`)

- **Табличные вертикали / справочники** — `slug` во **множественном числе**, как в UI: `drivers`, `trucks`, `trailers` (канон с экранами Drivers / Trucks / Trailers).
- **Составные продуктовые экраны** — осмысленный kebab-case: `live-board`, `loads` (это не одна REST-сущность в названии папки).
- Внутри фичи допустимы имена **единственного числа** для домена в TS/React (`TruckDetailView`, тип `Truck`, `trucksApi.getTruckDetail`) — папка задаёт **модуль**, не каждый символ экспорта.

---

## Публичный API (`<feature>/index.ts`)

Внешний код импортит только из `@/features/<feature>`. Deep-imports
(`@/features/<feature>/ui/columns/drivers-cell`) запрещены снаружи фичи.

Пример (`features/live-board/index.ts`, сокращённо):

```ts
/**
 * Live board feature — public API.
 * Import from `@/features/live-board` only; avoid deep imports from inside the folder.
 */
export { LiveBoardTable, type LiveBoardTableProps } from "./ui/live-board-table";
export {
  useLiveBoardQuery,
  useInfiniteLiveBoardQuery,
  useChangeLiveBoardStatusMutation,
  type LiveBoardQueryParams,
  type InfiniteLiveBoardQueryParams,
} from "./hooks";
export {
  formatETA,
  formatMiles,
  mapLiveBoardListResponseToTableData,
  type LiveBoardTableQueryData,
} from "./model";
export { liveBoardApi, liveBoardKeys } from "./api";
export { useLiveBoardRealtime } from "./realtime";
```

Правила:

- корневой `index.ts` должен ре-экспортить только то, что реально нужно
  снаружи (`*-table`, `*-toolbar`, публичные хуки, публичные типы);
- внутренние cell-ы, thin-wrapper-хуки, приватные утилиты — **не
  экспортить**;
- типы — через `export type { … }`;
- каждый из `api/`, `model/`, `hooks/`, `lib/`, `ui/` имеет **свой**
  `index.ts`, который корневой `index.ts` пере-экспортит точечно.

---

## Правила импортов

| откуда → куда | `app` | `widgets` | `features/<self>`       | `features/<other>`                  | `entities` | `shared` |
| ------------- | ----- | --------- | ----------------------- | ----------------------------------- | ---------- | -------- |
| внутри фичи   | ❌    | ❌        | ✅ (относительные пути) | ❌ (через `widgets` или `entities`) | ✅         | ✅       |

Запреты, которые ловит ESLint (`eslint-plugin-boundaries` + `no-restricted-imports`):

- `features/a` **не** импортит из `features/b` — общее выносится в
  `entities/` или собирается на уровне `widgets/`;
- доменные типы — из `entities/<x>` (≥2 потребителей), своей `model/`
  или `shared/api/generated/models` (orval); **не** из чужой фичи;
- внутри фичи разрешены **только относительные пути** между своими
  подпапками (`../model`, `./use-…`). Это делает фичу переносимой
  целиком;
- серверные данные — только через TanStack Query (см. ADR 0003).
  **Никаких** `useXStore` с серверным state в фиче.

Legacy-слой (`lib/stores/*`, `components/`, `hooks/`, `providers/`) удалён —
исключений для него больше нет. Чужой домен фича берёт из `entities/`
(пример — `features/live-board/hooks/use-email-grants.ts` ре-экспортит
`useEmailGrants` из `@/entities/email`).

---

## State: серверный vs клиентский

| State          | Где живёт                                                 | Инструмент      |
| -------------- | --------------------------------------------------------- | --------------- |
| Серверный      | `features/<feature>/hooks/`                               | TanStack Query  |
| Клиентский UI  | локальный `useState` / `shared/stores/table-layout.store` | React / Zustand |
| Форма          | `react-hook-form` внутри компонента формы                 | RHF             |
| WebSocket-push | `queryClient.setQueryData` / `invalidateQueries`          | TanStack Query  |

**Запрещено:** держать http-ответы, списки сущностей, optimistic copies
в Zustand. При ревью — reject.

---

## Cross-feature access (query-keys контракт)

Правило `boundaries`: **`features → features` запрещено**. Но кэш
TanStack Query глобальный — значит внешний код (websocket-провайдер,
виджет-композит, другая фича через тонкий контракт) должен как-то
инвалидировать или читать данные чужой фичи **не притаскивая UI и хуки**.

Канонический путь — **фабрика query-ключей** в public API фичи:

```ts
// features/live-board/api/query-keys.ts
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("live-board");

// Второй сегмент — всегда `useScopeKey()` (организация + выбор компаний, ADR 0007),
// никогда не id компании: смена `?company=` даёт новый ключ и новый кэш.
export const liveBoardKeys = {
  all: base.all,
  stats: (scopeKey: QueryScope, params: Record<string, unknown> = {}) =>
    base.sub(scopeKey, "stats", params),
  infinite: (scopeKey: QueryScope, limit: number, filtersKey: string, week = "") =>
    base.sub(scopeKey, "infinite", limit, filtersKey, week),
  // …
};
```

```ts
// features/live-board/index.ts
export { liveBoardKeys } from "./api";
```

**Применение снаружи:**

```ts
// widgets/* (или realtime-хендлер)
import { liveBoardKeys } from "@/features/live-board";

// scopeKey = useScopeKey() из @/shared/tenancy (`<orgUuid>|all` / `<orgUuid>|a,b`), не id компании
queryClient.invalidateQueries({ queryKey: liveBoardKeys.all(scopeKey) });
queryClient.setQueryData(liveBoardKeys.stats(scopeKey), nextStats);
```

Импортится только константа — UI/hooks остаются инкапсулированы.
Это минимально-возможный кросс-фичный контракт.

**Когда ещё нужен event-bus / widget-композит:**

- сложная координация двух фич → `widgets/<composite>/`;
- асинхронный фан-аут (ws → N фич) → `RealtimeEventBus`
  (`shared/realtime/event-bus.ts`, skill `add-ws-handler`).

Для одиночной инвалидации `queryKey`-фабрика достаточна — не плодим
абстракции раньше нужды.

---

## Размер компонентов

- Файл UI-компонента: **до 400 строк**. Больше — дробить.
- Файл с таблицей: **`*-table.tsx` не содержит логики ячеек**. Все
  ячейки живут в `ui/columns/<x>-cell.tsx`, а `ui/columns/index.tsx`
  собирает `ColumnDef[]` через `getColumns(actions)`.
- Hook: одна ответственность. Если в хуке и query, и mutation, и
  локальный стейт — разделить на 2-3 хука.
- `mappers.ts`: pure-функции, без side-effects. Легко тестируется.

Пример разбиения: `ui/columns/index.tsx` (~200 строк сборка) + 10
cell-файлов ≤80 строк каждый вместо одного монолита на 779 строк.

**Live-board и другие фичи:** колонки email / Telegram unread / чат не
импортируют `features/email`, `features/telegram` изнутри
`features/live-board`. В `ColumnActions` заданы типы-инъекции (`emailForLoad`,
`telegramUnreadForEntityIds`, `dispatchChatCell`); конкретные компоненты
передаются с `app/.../live-board/page.tsx` или из `widgets/` (см. эталон в
`app/[org]/dispatch/live-board/page.tsx` и `widgets/live-board-dispatch-chat-cell`).

**Чат перенесён в `widgets/chat/`:** Чат — это cross-feature composition
(Telegram + Email), поэтому он живёт в `widgets/chat/` и реэкспортируется из
`@/widgets/chat`. Слой `widgets/` может импортировать из `features/*`, поэтому
зависимость `widgets/chat` → `features/telegram` + `features/email` корректна по FSD.

**Несколько интеграций в таблице:** правый «рейл» задаётся массивом
`LiveBoardIntegrationRailColumn` (`id`, `title`, `cell`). Сборка колонок —
`buildLiveBoardIntegrationRail` в `ui/columns/integration-rail.tsx`; по умолчанию
`DEFAULT_LIVE_BOARD_INTEGRATION_RAIL` (Chat + Email). Чтобы добавить канал,
передай в `LiveBoardTable` проп `integrationRail`. **В `useMemo` оборачивают именно
массив описаний колонок рейла** (или значение, из которого его собирают): в
`LiveBoardTable` колонки мемоизируются с зависимостью `[actions, integrationRail]`,
и литерал `[...DEFAULT, col]` на каждом рендере даёт новую ссылку → лишний пересчёт
`getColumns`. В зависимости `useMemo` — только данные, от которых меняется состав
рейла (флаги продукта, версия конфига); сами `cell`-компоненты должны быть стабильными
ссылками (импорт/константа), не новая inline-функция каждый рендер.

---

## Тесты (Vitest)

Vitest в окружении `node`, тесты лежат рядом с кодом (`*.test.ts(x)`), гоняются
`pnpm --filter web test` и CI-джобой `test`. Подробно — [docs/guides/testing.md](../../../docs/guides/testing.md).

Минимум на фичу:

- `lib/*.test.ts` — unit на pure-функции с ветвлениями.
- `model/mappers.test.ts` — маппер DTO → domain на фикстурах.
- realtime-патчеры, zod-схемы форм, form → request мапперы — тоже pure, тестируются так же.

MSW, React Testing Library и Playwright в проекте не подключены: логику из
хука / `.tsx` выносим в pure-модуль и тестируем его. Компонент, если нужно,
проверяется рендером в строку (`renderToString` из `react-dom/server`, см. testing.md).

---

## Чек-лист PR (новая фича или миграция)

- [ ] Соблюдена структура `api/model/hooks/lib/ui` + корневой `index.ts`.
- [ ] Импорты **только** через `@/features/<feature>`. Deep-imports снаружи отсутствуют.
- [ ] Нет импортов из `features/<other>`. Общее — в `entities/` или `widgets/`.
- [ ] Ключи начинаются с `useScopeKey()`; ссылки — `ScopedLink` / `useScopedRouter` / `scopedHref`; создание company-owned записи — `CompanyField` + `withCompanyUuid` (ADR 0007, [`shared/tenancy`](../shared/tenancy/README.md)).
- [ ] Все запросы — через TanStack Query. Query keys — константы в `api/`.
- [ ] Мутации инвалидируют кеш через query key этой фичи (или entity).
- [ ] UI-компоненты ≤ 400 строк; таблицы разбиты на cell-файлы.
- [ ] Vitest: тесты на новые pure-модули (`lib/`, мапперы, схемы).
- [ ] `tsc --noEmit` зелёный по изменённым файлам.
- [ ] `eslint` зелёный (0 errors) по изменённым файлам.
- [ ] Публичный `index.ts` не экспортирует символы, которые нигде не используются (проверка вручную / ревью).

---

## Скелет для копирования

```bash
# Для новой фичи X
mkdir -p apps/web/features/<x>/{api,model,hooks,lib,ui}
touch apps/web/features/<x>/{api,model,hooks,lib,ui}/index.ts
touch apps/web/features/<x>/index.ts
```

Потом скопировать `live-board/index.ts` как основу и подставить свои
экспорты.

---

## Эталон

`features/live-board/` — единственный **референс**. Если в этом README
и в пилоте что-то расходится — источник истины **пилот**, обновите
README в том же PR, что и расхождение.
