# `shared/tenancy`

The only module that reads the organization from the path and the company
selection from the query, and the only one that spells the scope header.
Decision: [ADR 0007](../../../../docs/adr/0007-organization-tenancy.md).

## URL grammar

`/{orgSlug}/<page>?company=<uuid>[,<uuid>]` — organization slug in the path,
company selection in the query; absent `company` = every accessible company
(no `all` literal, no uuid list in the path, no store — the URL is the source
of truth).

## Module map

| File                              | Responsibility                                                                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `org-segment.ts`                  | `ORG_SEGMENT_RESERVED`, `parseOrgSegment` (slug / uuid / `null`), `orgSegmentFromPathname`, `segmentNamesOrganization`                                                                                                                                                                                                                                                                                  |
| `company-selection.ts`            | `COMPANY_PARAM`, `CompanySelection`, parse / serialize / canonical check, `singleCompanyUuid`, `sanitizeSelection`, `selectionEquals`                                                                                                                                                                                                                                                                   |
| `scope-key.ts`                    | `ScopeKey` (brand blocks string → key only), `selectionKey`, `scopeKey(orgUuid, selection)` → `<orgUuid>\|all` / `<orgUuid>\|a,b`, `parseScopeKey`                                                                                                                                                                                                                                                      |
| `scope-header.ts`                 | `scopeHeader(selection)` → `{'X-Company-IDs': 'all' \| 'a,b'}` — the one place the header name is written; `companyRequestOptions(companyUuid)` → `{ headers }` for the generated client's `options`, pinning one request to a row's company (a one-company route called from a multi-company list)                                                                                                     |
| `scoped-href.ts`                  | `scopedHref(orgSlug, path, selection?)`, `scopedHrefServer` for RSC redirects                                                                                                                                                                                                                                                                                                                           |
| `resolve-scoped-href.ts`          | `isScopablePath`, `resolveScopedHref(orgSlug, href, selection?)` — `scopedHref` for an href that may be external, page-relative, global (`/login`), legacy uuid or already scoped: those pass through                                                                                                                                                                                                   |
| `selection-href.ts`               | `appRelativePathname`, `selectionHref`, `currentHash` — the current URL with only `company` rewritten, hash kept (write path of the picker and the sync); `selectionReplaceMode(pathname, href)` — `history` when only the query changes, `router` when the path would move                                                                                                                             |
| `read-scope-from-location.ts`     | `readScopeFromLocation()` for non-React senders (axios interceptor, SSE, realtime token): `null` on the server, `orgSegment: null` on a global route                                                                                                                                                                                                                                                    |
| `replace-company-selection.ts`    | `replaceCompanySelection(next)` — `useSetCompanySelection()` for code outside React (the error toast, the not-in-selection fallback): only `company` rewritten in the live URL via `history.replaceState` like the sync — the org segment reused verbatim, so the pathname never moves (a rewrite that would is refused); idempotent, `false` on the server / a global route; `selectionWithoutCompany` |
| `company-picker-registry.ts`      | `registerCompanyPicker(open)` / `openCompanyPicker()` / `hasCompanyPicker()` — the header picker registers its open on mount so the shared error toast's "Choose company" action can open it; holds no selection state                                                                                                                                                                                  |
| `read-scope-key-from-location.ts` | `readScopeKeyFromLocation()` — `useScopeKey()` for code outside React (imperative cache readers / writers): the URL's selection, sanitized, under the auth-me cache's organization; `null` off-tenant                                                                                                                                                                                                   |
| `last-company-cookie.ts`          | `rooler_last_company` (`<orgUuid>:<all \| a,b>`, percent-encoded on the wire): `writeLastCompanyCookie` on the client, `readLastCompany(cookies(), orgUuid)` on the server                                                                                                                                                                                                                              |
| `me-companies.ts`                 | `accessibleCompaniesFromMe` — `companies[]` of the auth-me cache, `undefined` until known (empty cache or rows without a uuid; `[]` only for a real empty list)                                                                                                                                                                                                                                         |
| `job-companies.ts`                | `jobCompanies(selection, accessible)` → `{ companyIds, companyNames }` — what a background task (an export, an accounting sync) records of its companies in `task.meta`; `jobSelection(meta)` → the selection its follow-up requests carry (`scopeHeader`), so a job that outlives the page is not 404'd by a narrowed picker                                                                           |
| `effective-selection.ts`          | `joinCompanyParam`, `effectiveSelection` — the hooks' selection: the URL's ids decoded once, sanitized against known companies                                                                                                                                                                                                                                                                          |
| `tenancy-context.tsx`             | `TenancyProvider organization={…}` (mounted by `app/[org]/layout.tsx`), `useOrg`, `useOrgOptional` (above the provider: the URL segment + the auth-me cache), `organizationOfSegment`                                                                                                                                                                                                                   |
| `hooks.ts`                        | `useCompanySelection`, `useSelectedCompanyUuids`, `useKnownAccessibleCompanies`, `useScopeKey`, `useScopeKeyOptional`, `useSingleCompanyId`, `useScopedHref`, `useSetCompanySelection`                                                                                                                                                                                                                  |
| `use-company-selection-sync.ts`   | `useCompanySelectionSync(accessible)` + pure `planSelectionSync` — canonicalise, drop unknown ids, remember the selection                                                                                                                                                                                                                                                                               |
| `require-single-company.tsx`      | `RequireSingleCompany` — segment guard for a page kept per company end to end; pure `needsCompanyChoice`, `companyChoiceRows`, `companyChoiceDescription`                                                                                                                                                                                                                                               |
| `company-uuid.ts`                 | `TARGET_COMPANY_PARAM` (`target_company`), pure `resolveTargetCompanyUuid(input)`, `isInSelection`, `companyUuidToSend` / `withCompanyUuid(body, companyUuid, singleCompanyId)` / `companyUuidParams(companyUuid, singleCompanyId)` — the `company_uuid` a create carries (M7 rule: sent under several, omitted under one; a non-uuid such as a `ScopeKey` throws outside production)                   |
| `company-uuid-schema.ts`          | `companyUuidSchema(required)` — the zod fragment of a form's `company_uuid` (`""` = none), `COMPANY_REQUIRED_MESSAGE` ("Choose a company")                                                                                                                                                                                                                                                              |
| `use-target-company-uuid.ts`      | `useTargetCompanyUuid(picked?)` — the company a create writes to: the pick, else `?target_company=` (a company of the selection only), else `useSingleCompanyId()`                                                                                                                                                                                                                                      |
| `use-reset-on-company-change.ts`  | `useResetOnCompanyChange(form, fields, empty)` — empties a create form's company-dependent pickers when the operator changes `company_uuid` (a user `change` only)                                                                                                                                                                                                                                      |
| `testing.ts`                      | test-only helpers (`TEST_ORGANIZATION`, a tenant URL + auth-me seed for `readScopeKeyFromLocation()` readers) — not exported from `index.ts`                                                                                                                                                                                                                                                            |
| `index.ts`                        | public API — import from `@/shared/tenancy`; edge / proxy code deep-imports the pure files so it never pulls React                                                                                                                                                                                                                                                                                      |

## Hook contract

| Hook                                  | Returns                                                     | Notes                                                                                                                                                                                                                                  |
| ------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useOrg()`                            | `{ uuid, name, slug }`                                      | Throws in dev outside `/[org]`; in prod reports once (`tenancy-outside-org`) and returns `""`s                                                                                                                                         |
| `useOrgOptional()`                    | the organization or `null` on a global route                | The provider's value under `app/[org]/`; above it (the root layout's providers) the URL's org segment resolved against the auth-me cache's organization — a foreign segment or an empty cache is `null`                                |
| `useCompanySelection()`               | `{ kind: 'all' }` \| `{ kind: 'companies', ids }`           | The URL's ids minus inaccessible ones once auth-me is known; memoised, safe in deps                                                                                                                                                    |
| `useScopeKey()` / `…Optional()`       | `ScopeKey` (`<orgUuid>\|all`, `<orgUuid>\|a,b`) / or `null` | The query-key segment of the sanitized selection. Still a `string` to the compiler: nothing stops it being sent as a uuid. Without an organization in prod `useScopeKey()` is `""` (falsy), so `enabled: Boolean(scopeKey)` gates hold |
| `useSingleCompanyId()`                | one uuid or `null`                                          | The single selected id, or the only accessible company when nothing is selected; `null` = must ask                                                                                                                                     |
| `useScopedHref()`                     | `(path, selection?) => href`                                | `resolveScopedHref` bound to the page's org + selection, memoised on both (safe in deps); for a component that composes several links — a single link is `<ScopedLink>`. Dev-throws outside `/[org]`                                   |
| `useSetCompanySelection()`            | `(next) => void`                                            | `router.replace` rewriting only `company` (other params and the hash kept) — a transition with one page-segment RSC request; layout stays mounted, scoped queries re-key                                                               |
| `useCompanySelectionSync(accessible)` | `void`                                                      | Mounted once in the tenant shell with `accessibleCompaniesFromMe(me)` (`undefined` = wait); rewrites non-canonical / inaccessible URLs with `history.replaceState`, warns once, writes cookie                                          |
| `useTargetCompanyUuid(picked?)`       | one uuid or `null`                                          | `picked ?? ?target_company= (only a company of the current selection) ?? useSingleCompanyId()`; `null` = the form must ask → `<CompanyField>`. Never narrows `?company=`, reads no cookie                                              |

Outside React (a realtime handler writing a cache entry, a `getState()`
replacement): `readScopeKeyFromLocation()` is the same key from the live URL
and the cached context — `null` on a global route or before the context is
cached, when nothing is scoped.

## `RequireSingleCompany`

The `RequirePermissions` / `RequireFeature` counterpart for a page that is
kept per company end to end — composed INSIDE them in the segment's
`layout.tsx`. It decides with `needsCompanyChoice(useSingleCompanyId(),
companies)`:

| Decision | When                                                             | Renders                                                                                                                                             |
| -------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `render` | one company resolved (one selected id, or a one-company org)     | the children                                                                                                                                        |
| `wait`   | no single company AND the accessible companies are not known yet | nothing — a one-company org would otherwise flash the card for a frame                                                                              |
| `choose` | several / all selected, companies known                          | an inline "Choose a company" card: the companies of the current selection (`companyChoiceRows`), one click → `useSetCompanySelection()` to that one |

The rows come from the auth-me cache (`useAuthMeCache` +
`accessibleCompaniesFromMe`), the same read `useSingleCompanyId()` makes —
not from a prop — so the id resolved and the rows offered never come from two
lists, and a layout is a one-liner. Picking a row is a `router.replace` of
`?company=<uuid>`: the layout stays mounted and the page renders in place.

Gated today: `company-settings/{accounting,routing,payroll,factoring,templates}`
(per-company singletons / bindings), user `settings/templates` (personal
templates are kept per company), the EDI account landing (`/edi`, `EdiLanding` —
the request form / onboarding ladder — and `AccountPage`; NOT the EDI
segment: the tenders / partners lists and `/edi/loads/[uuid]` span the
selection, `EdiWorkspaceGate` asks for `has_account` only under one company,
and `/edi` under several goes straight to `/edi/tenders`). NOT gated: `task-board`
(one board per organization since 2026-10-16, a card's company is optional), the whole `company-settings` layout (org-owned
sections — `users`, `referral-settings` — must stay reachable with no
`?company=`), the rest of user `settings`, and any
page that lists rows across companies — a write there picks its target with
`useTargetCompanyUuid()` / a company field (per-company writes, M7). The
sidebar marks a gated route with `singleCompany: true` on its nav entry: a
"Pick one company" hint, never a hidden entry (hiding is the RBAC rule for a
missing permission, not for a missing selection).

Live elsewhere: `useSelectedCompanies()` (rows from `me.companies`,
`entities/user`); `<ScopedLink href company?>` and `useScopedRouter()`
(`shared/ui`) — the link and the router over `resolveScopedHref`; the router
reads the selection (and, outside the provider, the org segment) from the URL
at call time via `readScopeFromLocation()`, so it is one stable object.

## Per-company writes

A create under several companies must say which company it is for; under
one, the backend defaults to the selected company. The pieces, from the pure
core up:

| Piece                                                                          | Role                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useTargetCompanyUuid(picked?)`                                                | `picked ?? ?target_company= ?? useSingleCompanyId()`, `null` when several are possible and nothing chose one. `?target_company=` is a create-only hint — `?company=` IS the selection, so writing `?company=<one>` to carry a target would narrow the user's whole page; `scopedHref` appends only `company`, so the hint never follows the user to another form. Validated as a company of the current selection (under `all`: accessible, once known) — a stale hint is ignored, never a 403 |
| `withCompanyUuid(body, companyUuid, singleCompanyId)` / `companyUuidParams(…)` | Pure. Add `company_uuid` only when it is NOT the one company the page is scoped to (`singleCompanyId` = `useSingleCompanyId()`): the backend defaults to that one and requires the field only under several (triage M7). `""` / `null` add nothing; a non-uuid (a `ScopeKey`!) throws outside production and is dropped in it. `companyUuidToSend(…)` is the bare rule for a multipart body                                                                                                    |
| `companyUuidSchema(required)`                                                  | Zod fragment of the form's `company_uuid`: a `string`, `""` = none (an RHF default must be a string). Required → "Choose a company"; optional → `""` allowed (an asset left in the pool)                                                                                                                                                                                                                                                                                                       |
| `<CompanyField>` (`@/shared/ui`)                                               | The RHF field over the companies of the current selection (rows from the auth-me cache — the same list `useSingleCompanyId()` reads). Hidden with the value preset while one company is resolved, so the ~23 create forms look unchanged under `?company=<one>`; otherwise the form's first field, preset to the `?target_company=` hint once. `setCompanyChoiceError(error, form.setError)` lands the backend's "needs exactly one company" 422 on it                                         |

Pickers in a company-owned form. A unit picker (`EntitySelect` `truck` /
`trailer` / `driver`) gets `params={{ companyUuid }}` — the existing row's
`company.uuid`, or the create form's `company_uuid` (the value `CompanyField`
holds, `useTargetCompanyUuid()`), never `useScopeKey()`; keep it disabled
while that is still `""` under several companies. When the operator changes
the form's company, `useResetOnCompanyChange(form, fields, empty)` empties
those pickers (a user `change` only — the field's own preset never does). Without `companyUuid` and
under a multi-company selection, its rows name their company (pool units:
"Unassigned pool"). A company chosen outside an RHF create form (Assign /
Transfer, `company_uuids`) is `<EntitySelect entityType="company">` over the
same auth-me rows. ESLint refuses `company_uuid: scopeKey` / `orgSlug` (and
the same identifiers passed to `withCompanyUuid` / `companyUuidParams`).

Who does NOT use them: a per-company singleton page sits under
`RequireSingleCompany` and reads `useSingleCompanyId()`; a create whose
company derives from its parent (a procedure from its category, a leave
request from its driver) sends no `company_uuid` at all.

```tsx
const schema = z.object({ company_uuid: companyUuidSchema(true), name: z.string().min(1) });
const form = useForm({
  resolver: zodResolver(schema),
  defaultValues: { company_uuid: "", name: "" },
});
const single = useSingleCompanyId();
// …
<Form {...form}>
  <CompanyField /> {/* first field; renders nothing under one company */}…
</Form>;
// submit
create(withCompanyUuid({ name }, values.company_uuid, single), {
  onError: (error) => {
    if (!setCompanyChoiceError(error, form.setError)) showApiErrorToast(error);
  },
});
```

## Rules

- **`X-Company-IDs` is spelled only in `scope-header.ts`.** Every sender builds
  the header with `scopeHeader(selection)`; never `X-Company-ID`, never both.
- **No store, no `all` literal in a URL**, no hand-written `` `/${org}/…` ``
  templates — links go through `scopedHref` / `<ScopedLink>`.
- **Never compare a `ScopeKey` to a uuid or send one to the API** — it is a
  cache key, not a company id. Writes that need one company use
  `useSingleCompanyId()`. The compiler does not enforce this (`ScopeKey` is a
  `string`); review does.
- **No forbidden id reaches a request.** Three things together, not timing:
  the shell's auth-me gate keeps scoped children unmounted until the
  companies are known; from then on `useCompanySelection()` (keys,
  `useSingleCompanyId`) returns the sanitized selection; and the sync rewrites
  the URL with `history.replaceState` in a layout effect, so
  `readScopeFromLocation()` (the header) already reads the canonical URL when
  the commit's queries start in their passive effects. `router.replace` is a
  transition and would land only after them.
- Every hook here calls `useSearchParams()`. Under `app/[org]/` that is safe
  anywhere: the layout awaits `headers()` / `withAuth()`, so the route is
  dynamically rendered and the params are available during the server render.
  On a prerendered (static) route — `/login`, `/driver-app`, `/r/*` — a
  consumer must sit inside its own `<Suspense>`, or `next build` fails with
  "Missing Suspense boundary with useSearchParams"; dev never suspends, so the
  mistake is invisible locally. The root `app/layout.tsx` awaits `headers()`,
  so its providers (realtime, email, telegram, PostHog scope) are dynamically
  rendered and read the `*Optional` hooks safely — `null` on a global route.
- `shared/` imports only `shared/`: the accessible companies reach the sync as
  an argument, and the hooks read the auth-me cache through
  `useAuthMeCache()` (`shared/auth/auth-me-cache.ts`, a cache listener —
  never a `skipToken` observer, which overwrites the query's `queryFn` and
  breaks the next auth-me invalidate).

## Forbidden names (replaced in milestone M3)

| Do not write                                                            | Use instead                                                    |
| ----------------------------------------------------------------------- | -------------------------------------------------------------- |
| `useCompanyId()`, `useCompanyIdOptional()`                              | `useScopeKey()` for keys, `useSingleCompanyId()` for a company |
| `useCurrentCompany()`                                                   | `useSelectedCompanies()` (`entities/user`)                     |
| `useTenantId()`                                                         | `useOrg()` / `useScopeKey()`                                   |
| `useCompanyScope()`, `replaceScopeInPath()`                             | `useCompanySelection()`, `useSetCompanySelection()`            |
| any selection store (`useCompanySelectionStore`, `getCompanySelection`) | the URL: `useCompanySelection()`, `readScopeFromLocation()`    |
