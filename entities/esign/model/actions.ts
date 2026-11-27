import type { Permission } from "@/shared/rbac";

import {
  ESIGN_DRIVER_WAITING_STATUSES,
  ESIGN_OPEN_STATUSES,
  type EsignPackageStatus,
} from "./status";

export type EsignActionKind =
  | "remind"
  | "resend_new_email"
  | "fix_and_resend"
  | "void"
  | "copy_signing_link"
  | "countersign"
  | "download_signed"
  | "sync";

/**
 * Which API serves an action: `hiring` = `/hr/hiring/signature-packages/{uuid}/…`
 * (hiring's rules: the once-a-day text + email reminder, resend), `esign` =
 * `/esign/packages/{uuid}/…`. Call it through the `*EsignPackage` helpers of
 * this slice, which switch on the route.
 */
export type EsignActionRoute = "hiring" | "esign";

export interface EsignAction {
  kind: EsignActionKind;
  route: EsignActionRoute;
  /** Hide the action without it (`useCan(action.permission)`). */
  permission: Permission;
}

/** The package fields the rule reads — a board row, a driver's package, a hiring package. */
export interface EsignActionRow {
  owner_type: string;
  status: string;
  old_email_flag?: boolean | null;
}

/** Packages sent from a hiring case — acted on through the hiring routes. */
export const HIRING_OWNER_TYPE = "hiring_cases";

/**
 * Packages sent to a bare email from Settings › Documents (`POST /esign/send`,
 * BAC-512): no owner record (`owner_uuid` null), `owner_label` the signer's
 * name or the email; remind / void / sync through `/esign/packages/{uuid}/…`.
 */
export const EMAIL_OWNER_TYPE = "email";

// Typed literals, not `PERMISSIONS.*`: keeps this pure module (and its test)
// off the rbac barrel's runtime.
const SEND: Permission = "signature:send";
const COUNTERSIGN: Permission = "signature:countersign";
const READ: Permission = "signature:read";

/**
 * The actions a package offers, in display order (primary first, Void last),
 * each with the route that serves it (build plan "Action routing"):
 *
 * - `hiring_cases` → the hiring routes for remind, resend, void, the signing
 *   links and the signed zip; every other owner → `/esign/packages/{uuid}/…`,
 *   which has only remind, void and sync. What the module lacks is not
 *   offered for those owners (no resend, signing link, countersign link or
 *   signed-copies download).
 * - `sync` reads the envelope back from Documenso: the module route for every
 *   owner, hiring included — it is a read-back and bypasses none of hiring's
 *   rules (there is no hiring sync route).
 * - Availability is what the backend accepts, as the mockup shows it:
 *   remind / copy link while the driver is still to sign; resend to a new
 *   email only with `old_email_flag`; fix and resend on a declined package;
 *   countersign while it waits on you; download once completed; void while
 *   open (waiting on the driver or on you — for a driver-owned lease waiting
 *   on you it is the only way out). A declined package is final, so it is not
 *   voidable (the mockup shows Void there; the backend refuses). A draft
 *   offers nothing.
 */
export function resolveEsignActions(row: EsignActionRow): EsignAction[] {
  const status = row.status as EsignPackageStatus;
  if (status === "draft") return [];

  const hiring = row.owner_type === HIRING_OWNER_TYPE;
  const own: EsignActionRoute = hiring ? "hiring" : "esign";
  const driverWaiting = ESIGN_DRIVER_WAITING_STATUSES.includes(status);
  const actions: EsignAction[] = [];

  if (status === "waiting_on_you" && hiring) {
    actions.push({
      kind: "countersign",
      route: "hiring",
      permission: COUNTERSIGN,
    });
  }
  if (driverWaiting) {
    actions.push({ kind: "remind", route: own, permission: SEND });
    if (hiring && row.old_email_flag) {
      actions.push({ kind: "resend_new_email", route: "hiring", permission: SEND });
    }
    if (hiring) actions.push({ kind: "copy_signing_link", route: "hiring", permission: SEND });
  }
  if (status === "declined" && hiring) {
    actions.push({ kind: "fix_and_resend", route: "hiring", permission: SEND });
  }
  if (status === "completed" && hiring) {
    actions.push({
      kind: "download_signed",
      route: "hiring",
      permission: READ,
    });
  }
  actions.push({ kind: "sync", route: "esign", permission: SEND });
  if (ESIGN_OPEN_STATUSES.includes(status)) {
    actions.push({ kind: "void", route: own, permission: SEND });
  }

  return actions;
}
