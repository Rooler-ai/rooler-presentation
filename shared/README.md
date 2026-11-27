# `shared/` — infrastructure layer

Reusable infrastructure: API client, config, utilities, providers, UI primitives.
**Zero business logic.** If code depends on a specific domain (`Driver`,
`Load`, …) — it belongs in `entities/` or `features/`, not here.

Cannot import from `app/`, `widgets/`, `features/`, or `entities/` — only
from itself. See [ADR 0001](../../../docs/adr/0001-layered-architecture.md).

## Slices

- `api/` — axios client + interceptors (`X-Company-IDs` from the URL), query client, `createQueryKeys`, cache mutators, the orval client (`generated/`) and hand-written `types/`
- `auth/` — the auth/me context cache and its server fetchers, organization session switch, sign-out
- `config/` — env (zod), constants, build-time feature flags
- `feature-access/` — runtime feature flags and plan entitlements (ADR 0005, [README](feature-access/README.md))
- `hooks/` — app-wide hooks. Feature-specific hooks live in `features/<x>/hooks/`. The organization and the company selection come from `tenancy/` (`useOrg`, `useScopeKey`, `useCompanySelection`; ADR 0007).
- `lib/` — logger, monitoring (`reportError`, PostHog adapter), errors (`ApiError`, `getApiErrorMessage`), format, cn
- `rbac/` — role / permission registry + `useCan` / `Can` / `canDo` / `RequirePermissions`. Reads the organization-wide role + permissions from the auth/me context cache (ADR 0007). Fine-grained checks go through permissions; roles are coarse shortcuts. [README](rbac/README.md)
- `realtime/` — Centrifugo client + `RealtimeEventBus` ([guide](../../../docs/guides/realtime.md))
- `schemas/` — shared Zod form schemas
- `stores/` — **client-only** Zustand stores (`table-layout.store`, `breadcrumb-labels.store`). Server state goes to TanStack Query.
- `stream/` — SSE client (`useSSEStream` in `hooks/`)
- `tenancy/` — organization + company selection: URL grammar, scope key, scoped links, per-company writes ([README](tenancy/README.md))
- `types/` — global TS helpers
- `ui/` — shadcn primitives and shared UI, no business dependencies

App-wide React providers live in `app/providers/`, not here.
