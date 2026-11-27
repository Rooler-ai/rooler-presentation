# `shared/rbac/` — permission gating

Single place to gate UI, actions and routes by user permissions. Backend
is the actual authority; this slice is a UX layer that hides controls
the user can't use, and a typed registry that prevents typos.

> **Architectural context** — see [`docs/guides/rbac.md`](../../../../docs/guides/rbac.md)
> for the full model (system vs custom roles, WorkOS integration, data
> flow, backend requirements, rollout state). This README documents the
> slice API only.

## Public API

Import only from `@/shared/rbac`. Deep imports (`@/shared/rbac/use-can`)
are forbidden.

```ts
import {
  Can, // <Can permission={...}>...</Can>
  useCan, // const can = useCan(PERMISSIONS.X)
  canDo, // imperative — inside mutationFn / handlers
  useHasRole, // role check (rare; prefer permissions)
  usePermissions, // granted set (undefined while auth/me loads) — any-of checks
  hasAnyPermission, // pure any-of helper, permissive on undefined / []
  RequirePermissions, // route / layout guard — toast + scoped redirect to the landing section
  resolveLandingPath, // first section the member may read, app-relative (org root, guard fallback)
  COMPANY_SETTINGS_SECTION_PERMISSIONS, // slug → read perms; drives layout, shell nav, sidebar, palette
  COMPANY_SETTINGS_ANY_OF, // derived any-of for entering /company-settings
  resolveCompanySettingsPath, // first company-settings section the granted set may read (index redirect)
  replaceRobustly, // router.replace that survives the AuthKit refresh race (guards, index redirects)
  PERMISSIONS, // typed registry of permission strings — mirrors the backend catalog 1:1
  ROLES, // system role slugs from the backend seed (admin, manager, …)
  ROLE_DESCRIPTIONS, // seed copy: tooltip / settings labels (not auth)
  type Permission, // literal union derived from PERMISSIONS
  type KnownRole, // literal union derived from ROLES
  type Role, // `string` — the role slug; use KnownRole / ROLES when possible
  type CompanySettingsSectionSlug, // slug union of COMPANY_SETTINGS_SECTION_PERMISSIONS
} from "@/shared/rbac";
```

## One role per organization

A user has **one role and one permission set for the whole organization**
— every company the user can access shares them. Nothing in this slice
reads the URL, the `?company=` selection or the company id: `useCan` /
`canDo` answer the same for `/acme/…` and `/acme/…?company=<a>`, and a
check never takes a company argument. A user who used to be admin at one
company and viewer at another now sees the admin UI across the selection
(decision D9 of the organization restructure) — the backend enforces the
same org-wide set on every endpoint.

What the slice reads: the auth/me cache (`['auth','me']`, the raw
`GET /auth/me/context` payload held as-is) through
`resolveAuthMeRbac(payload)` → `{ role: payload.role.slug, permissions }`.
`useResolvedRbac` reads the cache through `useAuthMeCache`
(`shared/auth/auth-me-cache.ts`, a cache listener, never an observer — a
`skipToken` observer overwrites the query's `queryFn` and breaks the next
auth-me invalidate); `useAuthMeQuery` in `entities/user` is the single
fetching observer, so `shared` never imports upward. `canDo` reads the same
cache from the browser `queryClient` for non-React code.

## Quickstart — three usage patterns

One rule, three ways to apply it.

### 1. Hide when denied (the rule)

A control the user has **no permission for is not rendered** — toolbar
CTAs, submits, row actions, menu items, tabs, import/export. Missing a
permission is a permanent state, not a transient one; a greyed-out button
with no explanation only produces "Create doesn't work" tickets.

```tsx
import { Can, PERMISSIONS } from "@/shared/rbac";

<Can permission={PERMISSIONS.LOAD_CREATE}>
  <Button onClick={openCreateLoad}>Create load</Button>
</Can>;
```

`<Can>` renders `null` when denied; pass `fallback` to render an
alternative.

### 2. `useCan` — when the decision is not a single element

Use the hook when several permissions combine, when the flag feeds a
column factory (`canUpdate`), a detail view's `readOnly`, or a query's
`enabled`. **`disabled` is reserved for state reasons** (saving, record
lock, invalid form, settled/paid) — never for a missing permission.

```tsx
import { useCan, PERMISSIONS } from "@/shared/rbac";

const canCreate = useCan(PERMISSIONS.LOAD_CREATE);

{
  canCreate ? (
    <Button disabled={isPending} onClick={openCreateLoad}>
      Create load
    </Button>
  ) : null;
}
```

If hiding a submit would leave a form with no purpose, hide the entry
point that opens it instead. Inline table selects render the plain value
when the member can't update. Read-only surfaces (detail views, `<fieldset
disabled>` around shared sections) stay as they are — there is nothing
to hide, the fields just don't edit.

### 3. Imperative — inside `mutationFn`, handlers, middleware

`useCan` is a hook; use `canDo` for non-React code paths. Same source
of truth, no React subscription. It takes the permission only — there is
no company to pass.

```ts
import { canDo, PERMISSIONS } from "@/shared/rbac";

const handleChangeStatus = (driverId: string, status: DriverStatus) => {
  if (!canDo(PERMISSIONS.DRIVER_UPDATE)) {
    toast.error("You don't have permission to change driver status");
    return;
  }
  changeStatus.mutate({ driverId, status });
};
```

Back-end MUST also enforce the same check — `canDo` is UX, not security.

### 4. Route / layout guard

One `layout.tsx` per section, any-of on the read permissions of what lives
under it; `.../new` routes get their own guard on `:create`. Permissive while
auth/me loads (no flash on deep links); once resolved, a user without any of
the permissions is toasted and `router.replace`d to the first section they
_may_ read (`resolveLandingPath`, scoped with `useScopedHref` so the org slug
and the `?company=` selection survive) — so never point `redirectTo` at a
gated page. `redirectTo` / `fallbackSection` are app-relative paths.

```tsx
// app/[org]/fleet/trucks/layout.tsx
"use client";
import { PERMISSIONS, RequirePermissions } from "@/shared/rbac";

export default function TrucksGuard({ children }: { children: React.ReactNode }) {
  return <RequirePermissions permissions={[PERMISSIONS.TRUCK_READ]}>{children}</RequirePermissions>;
}
```

A page whose folder also hosts other sections (`/fuel` next to `/fuel/cards`)
guards its own component instead of adding a layout. Navigation mirrors the
guards: `NavMainItem.requiredPermissions` (sidebar), `PaletteItem.requiredPermissions`
(command palette) and `SEARCH_TYPE_PERMISSIONS` (global search) all go through
`hasAnyPermission`, and a sidebar group with every item filtered out disappears.

## Adding a new permission

1. **Confirm the string exists in the catalog** — `GET /api/v1/auth/rbac/permissions`
   (Bearer + `X-Company-IDs`). `permissions.ts` mirrors that catalog 1:1
   (301 entries, 2026-10-14); a string that is not in it is a gate nobody
   passes. Format: `<domain>:<action>` — e.g. `load:create`, `driver:update`.

2. **Register in the typed registry** — never inline strings in call
   sites:

   ```ts
   // apps/web/shared/rbac/permissions.ts — add next to existing domains
   export const PERMISSIONS = {
     // …existing keys…
     NEW_DOMAIN_READ: "new_domain:read",
   } as const;
   ```

3. **Use the registry constant** in components / hooks:

   ```tsx
   <Can permission={PERMISSIONS.LOAD_CREATE}>...</Can>
   ```

4. **Backend enforces** the same permission on the corresponding
   endpoint. Without server-side enforcement the check is bypassable
   via DevTools.

## Loading state

`usePermissions()` is `undefined` until the auth/me cache resolves; `useCan`
and `canDo` are `false` in that window. The guards and the navigation go
through `hasAnyPermission`, which is permissive on `undefined` — a deep link
never flash-redirects, and the sidebar never flashes empty. A single `<Can>`
simply renders nothing until the set is known. The server layout seeds the
cache from `fetchAuthMeServer()` before hydration, so on a normal page load
the window is empty; it only shows on a client-side cold start.

Anti-pattern: blocking the whole page on RBAC. RBAC is metadata, not
the page payload.

## Roles — `ROLES` + `KnownRole` vs `Role`

`ROLES` in `permissions.ts` lists every system role slug from the backend DB
seed (`admin`, `manager`, `owner_operator`, `driver`, `dispatcher`,
`safety_personnel`, `updater`, `accountant` — there is no `owner`; `slug` is
`null` for a custom role). `KnownRole` is the string union of those values. `ROLE_DESCRIPTIONS`
maps each slug to the same human-readable text as in the seed’s
`# Define roles and their permissions` block (for UI only). The per-role
permission lists are **not** duplicated on the client — source of truth is the
backend. `Role` stays `string` because a custom role carries its own `org-…`
slug (or none at all — then `useHasRole` never matches it). Prefer
`useHasRole(ROLES.ADMIN)` over raw `"admin"` to avoid typos.

When you do need a role check (rare — prefer permissions):

```ts
import { useHasRole, ROLES } from "@/shared/rbac";

const isAdmin = useHasRole(ROLES.ADMIN);
```

`useHasRole` compares `me.role.slug` — the organization role. Inline
`=== "admin"` in legacy features can be migrated gradually to `ROLES`.

## Route-level access

`<Can>` is for UI **inside a page**, not for routing. Page-level access
goes through:

- `apps/web/proxy.ts` (Next.js middleware) — coarse auth + tenant
  resolution.
- `RequirePermissions` in the section layouts (pattern 4 above).
- Backend endpoints — final authority; protected pages should call a
  protected list/detail endpoint anyway, so 403 from the API is the
  real gate.
- (Optional) server component guard in `app/[org]/<x>/page.tsx`
  using a `canDoServer(permission)` helper — not yet implemented.

## Anti-patterns

- ❌ Inline strings in call sites: `useCan("load:create")`. Use
  `PERMISSIONS.LOAD_CREATE`.
- ❌ Role-based bypass: `if (user.role === "admin") return true`. Roles
  are coarse and tenants compose their own; always go through
  permissions.
- ❌ Adding a permission to `PERMISSIONS` without aligning with backend
  — silently denies for everyone forever.
- ❌ Wrapping page-level routing in `<Can>`. Page access = middleware
  - backend, not UI gate.
- ❌ Copying permissions into a store / context, or keying a check by a
  company id. The auth/me cache is the one source and it is org-wide;
  a per-company lookup has nothing to look up.
- ❌ Reading `me.role` / `me.permissions` directly from a feature.
  Always go through `useCan` / `canDo` / `useHasRole`.

## File map

```
shared/rbac/
  permissions.ts          # PERMISSIONS + ROLES registries, Permission / KnownRole / Role
  section-permissions.ts  # company-settings slug → read permissions, resolveCompanySettingsPath
  use-can.ts              # useCan, canDo, useHasRole, usePermissions — read the auth/me cache
  can.tsx                 # <Can>
  has-any-permission.ts   # any-of helper, permissive while unresolved
  require-permissions.tsx # route / layout guard (toast + replaceRobustly)
  landing.ts              # resolveLandingPath — app-relative org-root landing + guard fallback
  deny-telemetry.ts       # breadcrumb per denial + the rbac-denied-loop event
  replace-robustly.ts     # router.replace that survives the AuthKit refresh race
  index.ts                # public API barrel — import only from here
  README.md               # this file
```

## Reference

- `apps/web/shared/rbac/permissions.ts` — full `PERMISSIONS` registry
  aligned with backend seed (`event_log:read`, `load:create`, …); add
  new keys only when backend adds a permission
- `apps/web/shared/rbac/use-can.ts` — `useCan`, `canDo`, `useHasRole`
- `apps/web/shared/rbac/can.tsx` — `<Can>` component
- `apps/web/shared/auth/me-context.ts` — `resolveAuthMeRbac`, the one reader
  of `MeOrgContextResponse.role` / `.permissions[]`
- `apps/web/shared/api/types/auth.types.ts` — `MeOrgContextResponse` (DTO)
- [Architecture overview](../../../../docs/architecture.md) — RBAC rollout (Remaining work)
