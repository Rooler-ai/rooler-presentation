# `entities/` — cross-feature domain primitives

A slice lives here **only** if its domain concept is used by two or more
features. Otherwise the type/helper stays inside that single feature's
`model/` folder. See [ADR 0002](../../../docs/adr/0002-entities-layer-mandatory.md).

## Structure

```
entities/<entity>/
  model/        # domain types, type guards, pure mappers
    <entity>.ts
    index.ts
  api/          # (optional) base endpoints + shared query keys
    index.ts
  hooks/        # (optional) shared TanStack Query hooks (useDriver, …)
    index.ts
  lib/          # formatters, predicates, constants
    index.ts
  ui/           # (optional) thin domain-bound UI (DriverBadge, StatusDot, …)
    index.ts
  index.ts      # public API — the single entry point from outside
```

All public access is through `@entities/<entity>`; deep imports
(`@entities/driver/model/driver`) are forbidden outside the slice.

## Rules

1. `entities/` **cannot** import from `features/`, `widgets/`, or `app/`.
2. `features/*` **must not** import from another feature's `model/` for
   shared domain. Cross-feature domain types live in `@entities/<entity>`
   (≥2 consumers — see rule 1); DTOs come from
   `shared/api/generated/models` (orval) or the feature's own `model/`.
3. Query keys for an entity live here and are the **single source of
   truth**. Mutations invalidate via `entityKeys.detail(scopeKey, id)` (every key starts with `useScopeKey()`, ADR 0007), not inline
   strings.
4. `entities/*/model` wraps/re-exports DTOs from
   `shared/api/generated/models` (orval) and adds domain helpers; it is
   **not** a place for server state (that lives in TanStack Query).

## Scope

Active entities (with content):

- `user` — auth flows, dispatch sheet, notes "authored by".
- `contact` — org/person contacts (claims, create-claim, будущие экраны справочника).
- `task` — общие фоновые задачи (`useTaskStore`, AR-batch posting, экспорты).
- `templates` — template catalog (resolve UI, invoice preview, params schema).
- `template-catalog` — read primitives for the available template list.
- `company` — form-level company pickers over the auth/me rows (ADR 0007).
- `member` — the organization's members (`GET /core/users`).
- `role`, `department`, `team`, `dispatcher` — people / org-structure read primitives.
- `employee` — office employees' pay vocabulary (pay types, their labels and badge, "$3,000.00 / mo + 2% of loads") and the query keys of the three employee caches (Employees list, employee contracts, monthly pay sheet), which invalidate one another.
- `broker`, `place`, `vendor` — master-data read primitives + shared create forms.
- `site` — company sites (yards, home terminals, shops, OSHA establishments, offices): types, roles, list/detail hooks (`features/company-sites` is the CRUD screen).
- `tag` — owner-based tagging (`TagControl`).
- `compensations` — driver / vendor charges and payments.
- `connections` — integration connections.
- `accounting-sync` — a document's place in the company's accounting system (QuickBooks): the status pill and table column, the Sync buttons and the dialog every sync runs in — shared by the accounting sub-slices, work orders, fuel and tolls (guide: `docs/guides/integrations.md` → "Accounting sync").
- `email`, `telegram-attribute` — messaging primitives shared by the inbox features and widgets.
- `gross-board`, `fuel`, `hr-pipeline`, `onboarding-template`, `voice-assistant` — domain reads shared by two or more features.
- `driver-safety-score` — the safety score pill + breakdown (driver page header, candidate header).
- `road-alert` — the driver app's road hazard warnings (`GET /tracking/road-warnings` + the live `road_alert` channel of a load / truck): hazard model, query + live hooks, US-unit labels, the list (load page's Road alerts tab, truck Main tab's card).
- `sop` — the SOP library (General › SOP library, `features/sop-library`; the editor `features/sop-editor`): types, labels, `sopKeys`, read hooks, the shared PATCH, `SopHtml` (sanitized server HTML with the rule-block styling), diff grouping.
- `telegram-bot` — the company's Telegram groups (`notify_*` switches, connect / disconnect dialogs) and custom bots (Administration › Telegram, › Safety events & Telegram).

Planned (empty placeholders were removed; recreate with real content when a second consumer appears):

- `driver` — live-board, loads, dispatch sheet, header chips.
- `load` — live-board, loads page, email planner.
- `truck` + `trailer` — live-board, fleet screens.
- `insurance-coverage` — a unit's insurance status (pill, line, Insurance link) on the truck and trailer pages.
