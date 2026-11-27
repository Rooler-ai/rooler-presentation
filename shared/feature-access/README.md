# `shared/feature-access/` — feature flags and plan entitlements

The frontend's only reader of feature access (ADR 0005). The backend resolves,
per company, which features are **enabled**, which are **locked** behind the
organization's plan, and which are not released at all; this slice reads that
answer off the `/auth/me` cache — one block per accessible company — for the
URL's company selection (`?company=`, absent = every accessible company) and
hands it to the UI the way `shared/rbac` hands out permissions. No vendor SDK,
no key registry of our own: `FeatureKey` and `PlanKey` are the OpenAPI enums — a
mistyped or retired key is a compile error.

Full guide: [`docs/guides/feature-access.md`](../../../../docs/guides/feature-access.md).

## Public API

| Export                                                                                         | Use it for                                                                                                                               |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `useFeatureAccess(key)`                                                                        | `{ status: "loading" \| "error" \| "enabled" \| "locked" \| "hidden", requiredPlan? }` — when `locked` renders differently from `hidden` |
| `useFeature(key)`                                                                              | `true` only for `enabled`; `undefined` while loading                                                                                     |
| `useFeatureLimit(name)` / `usePlan()`                                                          | a plan cap (`null` = no cap — always under several companies) / the organization's plan                                                  |
| `hasFeature(key, selection?)` / `featureAccessOf(key, selection?)`                             | non-hook checks — `mutationFn`, handlers (the `canDo` counterpart); default = the live URL's selection                                   |
| `useFeatureAccessLookup()` + `filterByFeatures(items, lookup)` / `hasAnyFeature(lookup, keys)` | filtering registries (sidebar, palette, menus)                                                                                           |
| `foldSelectionFeatures(blocks)`                                                                | the one multi-company fold — several blocks → one, with the backend's every-company rule                                                 |
| `<FeatureGate feature loading? locked?>`                                                       | a piece of UI; `locked` slot or `locked` (default `<UpgradePrompt>`)                                                                     |
| `<RequireFeature feature>`                                                                     | a segment's `layout.tsx`: `hidden` → `notFound()`, `locked` → the upgrade screen                                                         |
| `<UpgradePrompt requiredPlan>` / `openUpgradePrompt(reason)`                                   | the upsell — inline, or the app-wide dialog (`<UpgradePromptDialog>` is mounted once in `app/layout.tsx`)                                |
| `useFeatureAccessRealtime(isReady)`                                                            | mounted by `RealtimeProvider`: `company.features_changed` → `GET /auth/me/features?company_uuid=` + patch of that company's block        |
| `mockFeatureAccess(queryClient, {...})`                                                        | tests: seed the auth/me cache with an org context (`companies[]` blocks, top-level `plan` / `role` / `permissions`)                      |

## Quickstart

```tsx
// 1. A section
<FeatureGate feature="integration-datatruck" loading={<Skeleton />} locked>
  <DatatruckPanel />
</FeatureGate>

// 2. A route segment — the flag first, around the permission guard: a hidden
//    feature is a 404 for everyone, not a redirect that gives the page away
<RequireFeature feature="integration-datatruck">
  <RequirePermissions permissions={[PERMISSIONS.INTEGRATION_READ]}>{children}</RequirePermissions>
</RequireFeature>

// 3. Imperative — reads the URL's selection; pass a `CompanySelection` to ask about other companies
mutationFn: () => {
  if (!hasFeature("integration-datatruck")) throw new Error("…");
}

// 4. A navigation entry
{ title: "DataTruck", url: …, requiredPermissions: […], requiredFeatures: ["integration-datatruck"] }
```

## Rules

- **Two layers.** Feature access says whether the _selected companies_ have
  it; a permission says whether _this user_ may use it. Show the feature only
  when both hold.
- **Several companies = every company.** Under a multi-company selection a
  key is `enabled` only when every selected company has it, `locked` when it
  is released to all and bought by only some, `hidden` otherwise — the
  backend's own gate for a request under `X-Company-IDs: a,b` (hidden in any →
  404, plan-locked in any → 402). A selection outside the accessible companies
  hides everything. No `?company=` means all accessible companies — the same
  fold over every one of them. `foldSelectionFeatures` is the only place this
  rule lives.
- **A selection change re-evaluates in place.** The gates are keyed on the
  selection, not mounted per selection: picking other companies re-renders
  every `<FeatureGate>` / hook with the new fold — no remount, no reload, and
  a page whose feature turns `hidden` swaps to its fallback where it stands.
- **`locked` is shown, `hidden` is not.** A plan lock is the one exception to
  RBAC's "hide, never disable": the customer can act on it. An unreleased feature
  must never leak — no upsell, no menu entry, a direct URL is a 404.
- **Loading is a state, never "off".** Give `<FeatureGate>` a `loading` slot
  where a flash matters. The tenant layout seeds the cache on the server, so the
  state is rare; list filters fail closed while it lasts.
- **Gates are UX, not security.** The backend enforces every gated endpoint:
  `404` for hidden, `402 plan_required` / `limit_reached` for locked. The `402`
  is mapped once in `showApiErrorToast` → upgrade dialog; call sites do nothing.
- **Never read a provider.** ESLint blocks the raw endpoints outside this slice
  and vendor flag APIs everywhere.
- **The gate's scope is the request's scope.** The hooks read
  `useCompanySelection()` and `featureAccessOf` reads `readScopeFromLocation()`
  — the URL's `?company=` selection, the same source the axios interceptor
  derives `X-Company-IDs` from — so a gate and the request it guards always
  describe the same companies; absent `?company=` folds every accessible one.

## FE policy — to confirm with the backend

Two choices the fold makes that doc 12 §2.18 does not spell out:

- **`required_plan` under several companies:** the prompt names a plan only
  when every company locking the key names the same one; otherwise
  `requiredPlan: null` ("Not included in your plan"). Does the 402 body under a
  multi-company gate name the locked company / plan?
- **`limits{}` are not folded:** one company reads its own map; several read
  `null` ("no cap") for every limit, and the backend's `402 limit_reached`
  stays the enforcement. No `useFeatureLimit` consumer exists today.

## File map

| File                                            |                                                                                                                                                 |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `resolve-feature-access.ts`                     | pure resolver + limits + `foldSelectionFeatures` — the semantics, tested                                                                        |
| `use-feature-access.ts`                         | reads the cache through `useAuthMeState` (a cache listener, never an observer — like `useCan`) over the page's scope + hooks + non-hook readers |
| `has-any-feature.ts`                            | registry filtering (`shown` / `locked` / `hidden`)                                                                                              |
| `feature-gate.tsx`                              | `FeatureGate`, `RequireFeature`                                                                                                                 |
| `upgrade-prompt.tsx`, `upgrade-prompt-store.ts` | the upsell, inline + dialog; `402` → reason                                                                                                     |
| `realtime.ts`                                   | `company.features_changed` → `handleFeaturesChanged` (any cached company) + `applyFeaturesToAuthMeCache`                                        |
| `mock-feature-access.ts`                        | test seeding                                                                                                                                    |

Source of the data: `shared/auth/me-context.ts` (`resolveAuthMeFeatures`) over
`AUTH_ME_QUERY_KEY` — the `features` block of every selected
`companies[]` row, the organization's top-level `plan` and the payload's
`user_features`, all from `GET /auth/me/context`. The cache holds every
accessible company's block, so a selection change needs no request;
`GET /auth/me/features?company_uuid=` refreshes one company's block on the
realtime event — for any accessible company, whatever `?company=` selects
(`shared/tenancy` owns the selection).
