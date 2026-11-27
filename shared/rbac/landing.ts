import { PERMISSIONS, type Permission } from "./permissions";

/**
 * Where a tenant URL with no section (`/{orgSlug}`) lands, in sidebar order —
 * the first entry the user may read wins. Also the target every
 * `RequirePermissions` guard falls back to, which is why the list ends in a
 * permission-free page: a landing that is itself gated would ping-pong.
 */
const LANDING_ROUTES: ReadonlyArray<{ path: string; permission: Permission }> = [
  { path: "/dispatch/live-board", permission: PERMISSIONS.LIVE_BOARD_READ },
  { path: "/loads", permission: PERMISSIONS.LOAD_READ },
  { path: "/dispatch/calendar", permission: PERMISSIONS.GROSS_BOARD_READ },
  { path: "/accounting/accounts-receivable", permission: PERMISSIONS.AR_BATCH_READ },
  { path: "/accounting/accounts-payable/runs", permission: PERMISSIONS.AP_PAYROLL_READ },
  { path: "/accounting/bills", permission: PERMISSIONS.BILLS_READ },
  { path: "/customers/brokers", permission: PERMISSIONS.BROKER_READ },
  { path: "/fleet/trucks", permission: PERMISSIONS.TRUCK_READ },
  { path: "/fleet/trailers", permission: PERMISSIONS.TRAILER_READ },
  { path: "/hr/drivers", permission: PERMISSIONS.DRIVER_READ },
  { path: "/hr/candidates", permission: PERMISSIONS.CANDIDATE_READ },
  { path: "/safety/compliance", permission: PERMISSIONS.COMPLIANCE_READ },
  { path: "/safety/inspection", permission: PERMISSIONS.INSPECTION_READ },
  { path: "/safety/disputes", permission: PERMISSIONS.DATAQS_READ },
  { path: "/safety/claims", permission: PERMISSIONS.CLAIM_READ },
  { path: "/safety/events", permission: PERMISSIONS.SAFETY_EVENT_READ },
  { path: "/fuel", permission: PERMISSIONS.FUEL_STOP_READ },
  { path: "/reports", permission: PERMISSIONS.REPORT_READ },
  { path: "/agents/assistants", permission: PERMISSIONS.VOICE_READ },
  // Administration › Users opens on either tab (`COMPANY_SETTINGS_SECTION_PERMISSIONS.users`).
  { path: "/company-settings/users", permission: PERMISSIONS.MEMBER_READ },
  { path: "/company-settings/users", permission: PERMISSIONS.ROLE_READ },
];

/** Personal settings — every member may open it, so the chain always terminates. */
const PERMISSION_FREE_LANDING = "/settings/profile";

/**
 * Picks the section a member should land on, as an APP-RELATIVE path
 * (`/dispatch/live-board`): the caller scopes it — `scopedHrefServer` in the
 * `[org]` layout, `scopedHref` in a client guard — so the org slug and the
 * `?company=` selection are applied in one place and survive the redirect.
 * `permissions === undefined` (legacy payload without a resolved set) keeps
 * the historical default so nothing regresses while the backend catches up.
 */
export const resolveLandingPath = (permissions: readonly string[] | undefined): string => {
  if (!permissions) return LANDING_ROUTES[0]!.path;
  const hit = LANDING_ROUTES.find((route) => permissions.includes(route.permission));
  return hit?.path ?? PERMISSION_FREE_LANDING;
};
