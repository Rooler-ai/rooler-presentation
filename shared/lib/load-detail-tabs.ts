/**
 * The load-details page keeps its open tab in the URL, so a mention of a load's
 * invoice anywhere in the app can deep-link straight to it (there is no invoice
 * detail page of our own any more — the load's Load info tab carries the
 * Invoice card).
 *
 * Shared, not feature-local: `useEntityDetailUrlOpeners` builds the link and
 * `features/loads` reads it, and shared may not import a feature.
 */
export const LOAD_DETAIL_TAB_PARAM = "tab";

/** `?tab=` value that opens the load page's Load info tab (Figma 2920:74189). */
export const LOAD_DETAIL_INFO_TAB = "info";

/**
 * `?tab=` value that pins the selected trip open. Only written on a load whose
 * default is Load info (finished, or no live trip) — elsewhere the trip is the
 * default and the parameter is simply dropped.
 */
export const LOAD_DETAIL_TRIP_TAB = "trip";

/** `?tab=` value that opens the load page's Tasks tab (Figma 2920:74191). */
export const LOAD_DETAIL_TASKS_TAB = "tasks";

/**
 * `?tab=` value that opens the load page's Road alerts tab — what the driver
 * app's navigator warned the driver about on this load. Shown with
 * `tracking_position:read`; without it the value reads as a bare URL.
 */
export const LOAD_DETAIL_ROAD_ALERTS_TAB = "road-alerts";

/**
 * `?task=<uuid>` opens that task's dialog on the Tasks tab (Figma 4890:68348) —
 * a task link is `?tab=tasks&task=<uuid>`.
 */
export const LOAD_DETAIL_TASK_PARAM = "task";

/**
 * The app-relative path that opens one load task's dialog — a share's link.
 * Scope it (`useScopedHref` / `useScopedRouter().href`) before it leaves the app.
 */
export const loadTaskPath = (loadUuid: string, taskUuid: string): string =>
  `/loads/${loadUuid}?${LOAD_DETAIL_TAB_PARAM}=${LOAD_DETAIL_TASKS_TAB}&${LOAD_DETAIL_TASK_PARAM}=${taskUuid}`;

/**
 * The value the tab carried while it was the Invoice tab — still honoured so
 * bookmarks and copied links keep opening the same information.
 */
export const LOAD_DETAIL_LEGACY_INVOICE_TAB = "invoice";

/** Whether a `?tab=` value asks for the Load info tab, old spelling included. */
export const isLoadInfoTabParam = (value: string | null | undefined): boolean =>
  value === LOAD_DETAIL_INFO_TAB || value === LOAD_DETAIL_LEGACY_INVOICE_TAB;
