# Porting map — rooler_apps/apps/web → rooler-presentation

Research of 2026-11-26. Source paths are relative to
`rooler_apps/apps/web/`. "Easy / medium / hard" is the cost of rendering the piece here
with mock data, styled exactly as in the app.

## Strategy: copy the app, mock the network

Nearly every screen fetches its own data through TanStack Query and orval-generated
functions, and every generated function goes through one module:
`shared/api/custom-instance.ts`. Every cross-cutting hook (tenancy `useScopeKey`,
`ScopedLink`, rbac `useCan`, feature access `useFeature*`, `useMe`) reads one cache entry,
`["auth","me"]` (`shared/auth/auth-query-key.ts`), plus `TenancyProvider`.

So we keep the components unchanged and replace only the edges:

1. Copy verbatim: `shared/` (minus `auth/*server*`, `auth/sign-out.action.ts`, `stream/`,
   `api/ApiTokenSync.tsx`), `types/`, the needed `entities/`, the target `features/` and
   `widgets/` slices, plus `features/notes` and `features/timeline` (the `shared/ui` barrel
   pulls them in). `shared/api/generated/models/` is gitignored in the app: copy the local
   folder (5,230 files, types and `as const` enums only).
2. Shim `@/shared/api/custom-instance` with a mock router:
   `(config) => fixtures[method + url](config.params)`. Real hooks, tables and boards then
   render fixture data. Optionally stub `shared/api/client.ts` (three entities use it).
3. Seed the auth/me cache on the singleton `queryClient` (`shared/api/query-client.ts`) with
   the ready-made `mockFeatureAccess(queryClient, {permissions, enabled, plan, companies})`
   (`shared/feature-access/mock-feature-access.ts`), and render under
   `app/[org]/…` inside `<TenancyProvider organization={…}>`. This is what the app's
   `app/[org]/layout.tsx` does.
4. Stubs at the same import path: `@workos-inc/authkit-nextjs` (+ `/components`),
   `@/shared/realtime/client` (or install centrifuge), `shared/lib/posthog.ts`,
   `entities/safety` `useSafetySummary` (sidebar badges), and the topbar's heavy children
   (chat, notifications/novu, command palette, create-new menu, email/telegram counts,
   feedback, company selector, org switcher, support chat).
5. Realtime effects (live-board flash) are driven by changing a fixture row on a timer and
   updating the query cache — the grid's `CellUpdateFlash` / `RowUpdateStripe` fire when a
   row's signal string changes.

Fixtures can be written by hand from the DTO types, or captured from the dev API while
browsing the app (Playwright network capture), then scrubbed of real names and phones.

`@workspace/ui` is empty (only `cn`) — not needed.

## Foundation

| Piece | Source | Notes | Cost |
|---|---|---|---|
| Shell | `widgets/tenant-shell/ui/tenant-shell.tsx` | `SidebarProvider` > `AppSidebar` + `SidebarInset` > `AppTopbar` + scroller `px-4 py-4 md:px-6 lg:px-8 lg:py-6`; copy only the skeleton | easy |
| Sidebar | `widgets/app-sidebar/` (~3k lines), nav in `lib/build-nav-data.ts` | works from the seeded cache; stub 5–6 imports (feedback, company selector, org switcher, support chat, safety badges, logout); pins in localStorage | medium |
| Topbar | `widgets/app-topbar/ui/app-topbar.tsx` | rewrite with static buttons (65px); keep `shared/ui/theme-toggle.tsx` | easy |
| shadcn primitives | `shared/ui/components/*` | copy verbatim | easy |
| Icons | `shared/ui/icons/untitled-icons.tsx`, `riley-logo.tsx` + `lucide-react@1.47.0` | copy verbatim | easy |
| Data grid | `shared/ui/data-grid-table/` (~5k lines) | tanstack table v9 + virtual, dnd-kit, zustand `shared/stores`, lazy jspreadsheet (must be installed) | copy as is |
| Kanban | `shared/ui/kanban-view.tsx` → `shared/ui/components/kanban.tsx`, card shell `shared/ui/kanban-card` | dnd-kit, react-virtual, tunnel-rat; `draggable={false}` for read-only | medium |
| Score family | `shared/ui/score-breakdown/` (`score-pill`, `score-breakdown`, `score-history-sparkline`, `model.ts`, `lib.ts`) | props-driven; Radix hover-card/collapsible/tooltip; `PillTabs` slide uses motion | easy |
| KPI tile | `shared/ui/stat-trend-card.tsx` | props | easy |
| Page shells | `shared/ui/section-page`, `section-route-tabs`, `detail/`, `detail-side-card`, `info-grid-card`, `segmented-control`, `outline-status-badge`, `status-summary-bar` | props; two need tenancy | easy |
| Public shell | `shared/ui/public-page/public-shell.tsx`, `PublicCard` | grey bg, 880px column, wordmark card | easy |
| AI insights card | `shared/ui/ai-insights-card.tsx` | motion typewriter + fold | easy–medium |
| Theme | `app/providers/theme-provider.tsx`, `shared/lib/brand-theme.ts` | next-themes `attribute="class"`; `data-brand` blue/lime | easy |
| Extra CSS | `data-grid-table/components/spreadsheet.css`, jspreadsheet/jsuites CSS, `mapbox-gl.css` | — | — |

## HR — ATS

| Piece | Source | Looks like | Cost |
|---|---|---|---|
| KPI strip | `features/hr-candidates/ui/candidates-kpi-strip.tsx` | 5 tiles: In pipeline / Your move / Over limit / Hired 30d / Leads 30d | easy |
| Kanban | `features/hr-candidates/ui/candidates-kanban.tsx` (`KanbanView variant="refresh"`) | six 310px grey columns Lead…Hired, count badge, red "N over" | medium |
| Candidate card | `features/hr-candidates/ui/candidate-card.tsx` (props `CandidateRow`) | 20px-radius card, clock chip (red when over), facts grid CDL / AI call / Source / Recruiter, "2 of 5 steps" bar, "Your move" box; stub `RecruiterPicker`, `CandidateRowMenu` | easy |
| Eligible-again group | `ui/eligible-again-group.tsx` | returnees above Lead, Re-engage / Snooze | easy–medium |
| Candidate detail | `ui/detail/candidate-detail-view.tsx`; `candidate-status-pill`, `sections/candidate-waiting-on-section`, `sections/onboarding-steps/*` | header, status + score pill, "Waiting on" rows (You red / Driver blue), numbered onboarding steps | medium (collapsed steps) |
| Hiring schedule | `features/hr-hiring-schedule/ui/schedule-agenda.tsx` | day-grouped agenda of orientations / road tests | easy |
| Apply form | `features/hiring-public/ui/quick-apply-form.tsx` | RHF + zod, phone field, CDL class pills | medium |
| Consent packet | `consent-intro-card` (sticky progress), `consent-document-card` (read to end), `consent-check-row`, `consent-sign-card`, `consent-signed-card` | public shell | easy–medium |
| Application | `application-start-card`, `application-page-bar` (segmented step bar), `application-page-fields` / `application-field` (driven by `FormDefinitionRead`), `application-review-card`, `application-signed-card` | public shell | easy (bar, start, signed); form view hard → render fields in a bare `useForm` |
| Pipeline settings | `features/hr-hiring-settings/ui/hiring-pipeline-settings-form.tsx`, `sections/steps/step-row.tsx` | draggable numbered steps by stage | hard |
| Form preview | `ui/hiring-forms/application-form-section.tsx` | collapsible page-by-page field preview | medium |

Types: `features/hr-candidates/model/candidate-row.ts`, `entities/hr-pipeline/model/stage-config.ts`,
`features/hiring-public/model/{consent-packet,application-form}.ts`. No motion, no flags.

## HR — Drivers, contracts

| Piece | Source | Looks like | Cost |
|---|---|---|---|
| Driver list | `features/drivers/ui/drivers-table.tsx`, `ui/columns/*` | grid with Warnings, Pay split, Truck, Status, Medical card, Rating, Safety score… | medium (grid) |
| Summary cards | `features/drivers/ui/qualification/drivers-summary-cards.tsx` (`SafetySummaryCard`) + `CantDriveBanner` | 5 cards | easy |
| **Score pill + hover** | `driver-detail-page-header.tsx` → `ScorePill` + `ScoreCardTabs` + `ScoreBreakdown` | 36px pill "87%" + 100×12 track + "Behavior 82"; 400px hover card: 40px band-coloured score + band chip, `ScorePointsBar` (kept vs hatched lost), `ScoreSources`, `ScorePullingDown`, `ScoreProjection` "+3 in 30 days", SVG monthly sparkline | easy–medium |
| Score entities | `entities/driver-safety-score/` (`driverSafetyScoreView()`), `entities/driver-behavioral-score/` (`behavioralScoreView()`) | map DTO → `ScoreBreakdownView` | — |
| Main tab | `main/driver-main-tab.tsx`: `DriverStatCards` (6 `StatTrendCard`), `DriverEarningsChart` (div stacked weekly bars, no recharts), `DriverInfoCards` | — | easy / medium |
| Sidebar | `sidebar/driver-detail-sidebar.tsx`: personal details, `AiInsightsCard`, documents, notes/activity | — | medium |
| Warnings banner | `warnings/driver-warnings.tsx` | `AnimatePresence` height | easy |
| Contracts | `app/[org]/hr/contracts` tabs Driver / Owner / Employee / Requests; `features/hr-{driver,owner,employee}-contracts`, `hr-contract-requests` | grids; inline status select; `vendor-owner-contract-card.tsx` | medium |
| Boarding | `features/hr-onboarding` / `hr-offboarding`: `process-header`, `stage-instance-card`, `task-instance-row` | stage cards with task rows | medium |

## Safety

Flag: `SMS_SAFETY_RECORD_ENABLED` is **off in production** (hides the SMS Records tab and
the record half of the Overview). Truck "Unit" score sits behind feature access `unit-score`.
No motion in Safety; no chart library (div charts), except recharts + Mapbox in
`features/carrier-safety` (Analytics page).

| Rank | Piece | Source | Cost |
|---|---|---|---|
| 1 | SMS outlook overview: verdict strip, BASIC percentile cards, scenario (what-if) bar | `features/safety-sms-outlook/ui/{overview-board,verdict-strip,basic-card,scenario-bar,record-bits}.tsx`; fixture `lib/outlook-fixture.test-data.ts` | medium |
| 2 | Compliance board: 5 columns Can't drive / Overdue / Due soon / Needs review / Checked and fine | `features/safety-compliance/ui/compliance-board.tsx`, `compliance-item-compact-card.tsx`, `compliance-check-card.tsx`, dialog + timeline | medium |
| 3 | Safety event dialog: map, alerts, history, "costs the driver's score" | `features/safety-events/ui/safety-event-dialog.tsx` (`EventBody`) | medium (map hard) |
| 4 | Violations: stacked points-by-month chart, BASIC filter cards, where points come from | `features/safety-violations/ui/{points-by-month-chart,basic-filter-cards,where-points-card}.tsx` | medium |
| 5 | Claim detail: clip-path stage stepper, money strip, where it stands, deadlines | `features/safety-claim-detail/ui/claim-stage-stepper.tsx`, `ui/main/*` | hard overall |
| 6 | SMS month-by-month timeline, category sparkline | `monthly-timeline.tsx`, `category-outlook.tsx` | easy–medium |
| 7 | Inspections: summary cards, needs-attention queue, points-forecast rail | `features/inspection/board/ui/*` | medium |
| 8 | Inspection "Where it stands" 3-step close-out; crash preventability / post-accident test | `ui/detail/main/inspection-standing.tsx`, `features/safety-crashes/ui/detail/main/*` | medium |

Shared kit: `entities/safety/ui` (`SafetySummaryCard`, `SafetyRailCard`, `BasicDot`,
`SafetyPill`, `warnings/stacked-warnings-banner.tsx`, `record/safety-main-panels.tsx`).
Other pages (coaching, crashes, claims list, disputes, incident files, license holds, pay
decisions, tickets) are mostly grids + rails.

## Fleet

All maps are Mapbox (`mapbox-gl` + `react-map-gl/mapbox`, `NEXT_PUBLIC_MAPBOX_TOKEN`);
without a token they show a dashed placeholder. Recharts only in
`shared/ui/daily-miles-chart.tsx` (truck maintenance tab). No flags besides `unit-score`.

| Rank | Piece | Source | Cost |
|---|---|---|---|
| 1 | PTI inspection detail: numbered step cards (red when AI flagged), photo thumbs 72×50, summary + segmented progress, AI review concern cards | `features/fleet-pti/ui/pti-occurrence-detail-view.tsx`, `pti-ai-review-panel.tsx` (type `PTIOccurrenceRead`) | easy–medium |
| 2 | Truck health score pill + hover breakdown | `entities/truck-health-score/ui/truck-score-pill.tsx` → `shared/ui/score-breakdown` | medium |
| 3 | Live fleet map: canvas pins gliding (`lib/pin-motion.ts`), status bar, vehicle cards | `features/fleet-map/ui/*` | hard |
| 4 | Truck main tab: 6 KPI cards, compliance card (10 rows, tone badges) | `features/trucks/ui/detail-page/main/truck-stat-cards.tsx`, `overview/truck-compliance-card.tsx` | easy |
| 5 | Truck location tracking: map + pulsing heading pin + telemetry grid | `main/truck-location-tracking.tsx` | medium |
| 6 | Issues kanban | `features/fleet-issues/ui/issues-kanban.tsx` | medium |
| 7 | Issue repair-shop hunt: map with shop pins + place cards | `ui/detail-page/issue-map.tsx`, `shops/shop-place-card.tsx` | medium–hard |
| 8 | AI insights typewriter card; inventory asset page (hero photo, KPI cards) | `shared/ui/ai-insights-card.tsx`; `features/inventory-assets/ui/{asset-page,type-page}/*` | easy–medium |

Also: public PTI form (`features/fleet-pti-public`), PTI template builder (dnd-kit),
maintenance calendar, work orders, trailers, yard visits, insurance tabs.

## Dispatch and fuel

| Piece | Source | Notes | Cost |
|---|---|---|---|
| Live board | `features/live-board/ui/live-board-table.tsx`, `ui/columns/*` (status select fill, truck motion dot, off-route amber tint, late ETA, route deviation, reserved chips, update "Send", sticky Chat/Email rail), `LiveBoardStats` bottom bar | no "Next stop" or $/mi column on the board; row type `model/dispatch.ts`, status colours `model/status-config.ts` | medium (grid) |
| Realtime flash | `shared/ui/data-grid-table/components/update-flash.tsx`; keyframes `cell-update-flash` (1.6s), `row-update-stripe` (15s) in `app/globals.css` | signal strings `features/live-board/model/update-signal.ts` | easy with the grid |
| Merged board (Beta) | `widgets/live-board-week/live-board-week-cell.tsx` | day columns on the board | medium |
| Calendar | `widgets/calendar/ui/big-calendar.tsx` → `features/calendar/ui/event-calendar/{event-calendar,week-view,week-driver-strip,week-totals-cells,week-event-card}.tsx` | drivers as rows; load card with 2px accent rule, 10% tint, `#load`, "TX → AZ → CA", "$rate · N mile · $X.XX/mi"; totals + reach columns. `EventCalendar` is props-driven inside `CalendarProvider` | medium |
| Load fuel route map | `features/loads/ui/load-details/trip-map-section.tsx` (1.6k lines), pins `fuel-stop-pins.ts`, `road-alert-pins.ts`, `driver-pin.ts`, `fuel-plan-tooltip.tsx`, `fuel-plan-proposals.tsx` | Mapbox; route from backend `routeLines` or browser Directions API | hard live / easy static |
| Routing page | `features/loads/ui/routing/{load-routing-page,routing-fuel-plan,routing-route-card,routing-stop-cards,routing-calculator}.tsx` | `routing-fuel-plan` takes `FuelPlanRead` | medium |
| Road alerts | `entities/road-alert/ui/{road-alert-list,road-alert-hazard-row,road-alert-stage-steps}.tsx` | AHEAD → REACHED → PASSED; props + `now` | easy |
| Fuel economy | `features/fuel-economy/ui/{fuel-economy-table,fuel-economy-summary,fuel-economy-cells,fuel-economy-detail-drawer}.tsx` | own page `/fuel/economy`; MPG, fuel/DEF level bars; type `TruckMpgItem` | medium |

Motion: `AnimatePresence` on the map stop readout, `animate-ping` on critical alerts and
the driver pin, `animate-pulse` on the truck motion dot.

## Packages to add (versions from apps/web/package.json)

`@tanstack/react-query ^5.103.1`, `@tanstack/react-table ^9.2.4`,
`@tanstack/react-virtual ^3.14.13`, `zustand ^5.0.15`, `zod ^4.6.7`, `axios ^1.20.0`,
`date-fns ^4.4.0`, `sonner ^2.0.8`, `radix-ui ^1.6.7` and the `@radix-ui/react-*` set,
`cmdk ^1.1.1`, `vaul ^1.1.2`, `react-day-picker ^10.0.1`, `react-icons ^5.7.0`,
`@remixicon/react ^4.9.0`, `recharts ^3.10.1`, `embla-carousel-react ^8.6.0`,
`react-resizable-panels ^4.12.4`, `react-hook-form ^7.88.0`, `@hookform/resolvers ^5.9.1`,
`@dnd-kit/{core ^6.3.1, sortable ^10.0.0, modifiers ^9.0.0, utilities ^3.2.2}`,
`jspreadsheet-ce ^5.0.4`, `@jspreadsheet-ce/react ^5.0.2`, `jsuites ^5.13.5`,
`tunnel-rat ^0.1.2`, `nanoid ^6.0.1`, `qrcode.react 4.2.0`. Optional: `centrifuge ^5.7.4`,
`posthog-js`, `mapbox-gl ^3.31.0` + `react-map-gl ^8.1.3`, lexical/tiptap (notes editor).
