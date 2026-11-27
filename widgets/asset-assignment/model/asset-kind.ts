import type { CompanySummary } from "@/shared/api/generated/models";
import { toIsoDate } from "@/shared/lib/format";
import { PERMISSIONS, type Permission } from "@/shared/rbac";

/** The three company-assignable assets (ADR 0007): each sits at one company or in the pool. */
export type AssetKind = "truck" | "trailer" | "driver";

/** What the dialogs need to know about the asset they act on. */
export interface AssetRef {
  uuid: string;
  /** Truck / trailer number or the driver's name — the dialogs' titles name it. */
  label: string;
  /** The company it is at now; `null` = the organization's pool. */
  company: CompanySummary | null;
}

/** Which assignment dialog is open. */
export type AssignmentAction = "assign" | "unassign" | "transfer";

export const ASSET_NOUN: Record<AssetKind, string> = {
  truck: "truck",
  trailer: "trailer",
  driver: "driver",
};

/** `<entity>:assign` — Assign / Unassign / Transfer are hidden without it. */
export const ASSIGN_PERMISSION: Record<AssetKind, Permission> = {
  truck: PERMISSIONS.TRUCK_ASSIGN,
  trailer: PERMISSIONS.TRAILER_ASSIGN,
  driver: PERMISSIONS.DRIVER_ASSIGN,
};

/**
 * What an Unassign clears besides the company — said in the dialog before the
 * user confirms (the backend does it in the same transaction).
 */
export const UNASSIGN_CONSEQUENCE: Record<AssetKind, string> = {
  truck:
    "Every driver seated on it is unseated. Open money, work orders and issues stay with the company.",
  trailer:
    "Its driver assignment is cleared. Open money, work orders and issues stay with the company.",
  driver:
    "Their truck, trailer, co-driver, dispatcher, current load and teams are cleared and their status goes back to Ready. Open balances stay with the company.",
};

/**
 * The latest date a truck or trailer assignment may carry: today. The backend
 * refuses a future start / end / effective date for them ("Record the change on
 * the day it happens; scheduled changes aren't supported yet", handoff safety
 * 11); a driver's dates are not limited.
 */
export const assignmentMaxDate = (kind: AssetKind): string | undefined =>
  kind === "driver" ? undefined : toIsoDate(new Date());
