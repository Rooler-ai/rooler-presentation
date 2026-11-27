import type {
  AssignedDriver,
  NextService,
  OpenWorkOrder,
  RowLink,
} from "@/shared/api/generated/models";
import { formatDate, titleCase } from "@/shared/lib/format";
import { fmtInt } from "@/shared/lib/telemetry-format";

/** "tractor" + "sleeper" → "Tractor, sleeper"; `day_cab` reads "day cab". Null when neither is set. */
export const truckTypeLabel = (
  unitType: string | null | undefined,
  cabType: string | null | undefined,
): string | null => {
  const parts = [
    unitType ? titleCase(unitType) : null,
    cabType ? cabType.replace(/_/g, " ") : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : null;
};

/**
 * Where a compliance row's "Open" goes. The server names a kind and (for a
 * record) its uuid; the page decides the destination:
 * - a record with a page of its own (inspection, issue, work order) → that page;
 * - `documents` → the truck's Documents tab;
 * - `ifta_decals` → the decals dialog on this page;
 * - `insurance` → Fleet · Insurance (its Notices tab while the truck has an
 *   open notice, else Policies — see `insuranceBoardHref`);
 * - `permits` (no screen yet: §37) → no link.
 */
export type ComplianceLinkTarget =
  | { kind: "inspection" | "issue" | "work_order"; uuid: string }
  | { kind: "documents-tab" }
  | { kind: "ifta-decals" }
  | { kind: "insurance" };

export const complianceLinkTarget = (
  link: RowLink | null | undefined,
): ComplianceLinkTarget | null => {
  if (!link) return null;
  switch (link.kind) {
    case "inspection":
    case "issue":
    case "work_order":
      return link.uuid ? { kind: link.kind, uuid: link.uuid } : null;
    case "documents":
      return { kind: "documents-tab" };
    case "ifta_decals":
      return { kind: "ifta-decals" };
    case "insurance":
      return { kind: "insurance" };
    default:
      return null;
  }
};

/**
 * Under the next service's progress bar: miles left and the server's pace
 * estimate — "5,488 mi left · about 2 weeks at this pace". `eta_text` is
 * "overdue" once the mileage passed and null when the truck hasn't moved in
 * 30 days (then only the miles show).
 */
export const nextServiceLine = (next: NextService): string | null => {
  if (next.eta_text === "overdue") return "Overdue";
  const parts = [
    next.miles_left != null ? `${fmtInt(next.miles_left)} mi left` : null,
    next.due_on ? `due ${formatDate(next.due_on)}` : null,
    next.eta_text ?? null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
};

/** "Assigned since Dec 1, 2025 · score 86" — either half drops out when unknown. */
export const assignedDriverLine = (driver: AssignedDriver): string | null => {
  const parts = [
    driver.since ? `Assigned since ${formatDate(driver.since)}` : null,
    driver.safety_score != null ? `score ${driver.safety_score}` : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
};

/**
 * §36 "Mark repaired": a work order from a roadside violation carries the
 * violation and its inspection; the inspection page opens that violation's
 * repair form from `?repair=`. Null for any other work order.
 */
export const workOrderRepairHref = (order: OpenWorkOrder): string | null =>
  order.source_inspection_uuid && order.source_violation_uuid
    ? `/safety/inspection/${encodeURIComponent(order.source_inspection_uuid)}?repair=${encodeURIComponent(order.source_violation_uuid)}`
    : null;
