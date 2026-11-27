import type {
  CloseOutRead,
  RepairCreate,
  RepairResult,
  RepairWorkOrderCandidate,
  ViolationRepairRead,
} from "@/shared/api/generated/models";
import { parseIsoDate, toIsoDate, capitalize } from "@/shared/lib/format";
import type { InspectionRepairFormValues, InspectionRepairMode } from "@/shared/schemas";

import { repairedByKindLabel } from "../model/close-out";

/**
 * Pure helpers of the §36 close-out on the inspection page
 * (`docs/guides/fleet/02-truck-inspections-repairs.md`): the deadline and
 * progress lines, a violation's repair line, the repair form's defaults and
 * body, and the "Repair saved" toast. `today` is a parameter so the lines are
 * testable.
 */

const shortDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const shortDayYear = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

/** ISO date / datetime → "Oct 28" (with the year when it isn't this year's); "" when missing. */
export function formatCloseOutDay(value: string | null | undefined, today = new Date()): string {
  if (!value) return "";
  const date = parseIsoDate(value);
  if (!date) return "";
  return (date.getFullYear() === today.getFullYear() ? shortDay : shortDayYear).format(date);
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** The report is signed — repairs can't change any more. */
export const isCloseOutSigned = (closeOut: CloseOutRead): boolean =>
  Boolean(closeOut.certification?.certified_at);

/** A vehicle violation needs a repair; a driver violation never does. */
export const isVehicleViolation = (violation: ViolationRepairRead): boolean =>
  violation.needs_repair !== false && violation.unit_slot !== "driver";

export const isViolationRepaired = (violation: ViolationRepairRead): boolean =>
  Boolean(violation.repaired_on);

/** "Record repair" applies: a vehicle violation not repaired yet on a report not signed yet. */
export const canRecordRepair = (closeOut: CloseOutRead, violation: ViolationRepairRead): boolean =>
  !isCloseOutSigned(closeOut) && isVehicleViolation(violation) && !isViolationRepaired(violation);

export type CloseOutLineTone = "bad" | "warn" | "ok" | "muted";

/**
 * The deadline line: "Sign by Oct 28 · 5 days left", "Sign by Oct 28 · due
 * today", "Overdue by 2 days"; once signed "Signed Oct 20" (+ "· after the
 * Oct 28 deadline" when `certification.late`). Red overdue, amber within two
 * days, green once signed on time.
 */
export function closeOutDeadline(
  closeOut: CloseOutRead,
  today = new Date(),
): { text: string; tone: CloseOutLineTone } | null {
  const certifiedAt = closeOut.certification?.certified_at;
  const due = formatCloseOutDay(closeOut.certify_by, today);
  if (certifiedAt) {
    const signed = `Signed ${formatCloseOutDay(certifiedAt, today)}`;
    return closeOut.certification?.late
      ? {
          text: due ? `${signed} · late, after the ${due} deadline` : `${signed} · late`,
          tone: "warn",
        }
      : { text: signed, tone: "ok" };
  }
  if (closeOut.overdue) {
    const days = closeOut.days_left != null ? Math.abs(closeOut.days_left) : null;
    if (days && days > 0) return { text: `Overdue by ${plural(days, "day", "days")}`, tone: "bad" };
    return { text: due ? `Overdue — it was due ${due}` : "Overdue", tone: "bad" };
  }
  if (!due) return null;
  const daysLeft = closeOut.days_left;
  if (daysLeft == null) return { text: `Sign by ${due}`, tone: "muted" };
  if (daysLeft <= 0) return { text: `Sign by ${due} · due today`, tone: "warn" };
  return {
    text: `Sign by ${due} · ${plural(daysLeft, "day", "days")} left`,
    tone: daysLeft <= 2 ? "warn" : "muted",
  };
}

/** "1 of 2 vehicle defects repaired"; null when there is nothing to repair. */
export function closeOutProgressText(closeOut: CloseOutRead): string | null {
  const total = closeOut.total_violations ?? 0;
  if (total <= 0) return null;
  const repaired = closeOut.repaired_violations ?? 0;
  return `${repaired} of ${plural(total, "vehicle defect", "vehicle defects")} repaired`;
}

/** "Truck · unit 1", "Trailer", "Driver". */
export function violationUnitLabel(violation: ViolationRepairRead): string {
  const slot = violation.unit_slot ? capitalize(violation.unit_slot) : "";
  const unit = violation.unit?.trim();
  return [slot, unit ? `unit ${unit}` : ""].filter(Boolean).join(" · ");
}

/** "Repaired Oct 15 by Our shop (Houston yard shop)" — the note is shown on its own. */
export function violationRepairedLine(
  violation: ViolationRepairRead,
  today = new Date(),
): string | null {
  if (!violation.repaired_on) return null;
  const kind = repairedByKindLabel(violation.repaired_by_kind);
  const label = violation.repaired_by_label?.trim();
  const who = kind ? (label ? `${kind} (${label})` : kind) : (label ?? "");
  const day = formatCloseOutDay(violation.repaired_on, today);
  return `Repaired ${day}${who ? ` by ${who}` : ""}`;
}

/** "Repair saved. Work order WO-1183 closed. 2 driver reports closed." */
export function repairSavedMessage(result: Partial<RepairResult>): string {
  const parts = ["Repair saved."];
  if (result.work_order_closed) {
    parts.push(
      result.work_order_number
        ? `Work order ${result.work_order_number} closed.`
        : "The work order is closed.",
    );
  }
  const defects = result.driver_defects_closed?.length ?? 0;
  if (defects > 0) parts.push(`${plural(defects, "driver report", "driver reports")} closed.`);
  return parts.join(" ");
}

/** "yyyy-mm-dd" of `now` on a clock in `timeZone`; null when the zone isn't a valid IANA name. */
function isoDateInZone(now: Date, timeZone: string): string | null {
  try {
    // en-CA formats a date as yyyy-mm-dd.
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  } catch {
    return null;
  }
}

/**
 * The westernmost US zone. Without the company's zone, the latest repair date
 * offered is never past its "today" — whichever US zone the company is in —
 * so the backend's `repaired_on <= today` doesn't refuse it.
 */
const FALLBACK_LATEST_ZONE = "Pacific/Honolulu";

/**
 * Today as the backend sees it: the backend checks `repaired_on <= today` in
 * the COMPANY's time zone, which can be a day behind the browser (an office
 * abroad, a US company). Without a known zone: the earlier of the browser's
 * today and today in the westernmost US zone.
 */
export function companyToday(now = new Date(), timeZone?: string | null): string {
  const inCompanyZone = timeZone ? isoDateInZone(now, timeZone) : null;
  if (inCompanyZone) return inCompanyZone;
  const browser = toIsoDate(now);
  const westmost = isoDateInZone(now, FALLBACK_LATEST_ZONE) ?? browser;
  return westmost < browser ? westmost : browser;
}

/**
 * A fresh repair form: between the inspection date and today — today in the
 * company's `timeZone` (see `companyToday`). Typed by hand it starts on today;
 * from a work order the date starts empty (= the work order's completed day).
 */
export function repairFormDefaults(
  closeOut: Pick<CloseOutRead, "inspection_date">,
  today = new Date(),
  timeZone?: string | null,
  mode: InspectionRepairMode = "manual",
  workOrderUuid = "",
): InspectionRepairFormValues {
  const max = companyToday(today, timeZone);
  const min = closeOut.inspection_date?.slice(0, 10) ?? "";
  return {
    mode,
    work_order_uuid: mode === "work_order" ? workOrderUuid : "",
    overrides_open: false,
    repaired_on: mode === "work_order" || (min && min > max) ? "" : max,
    repaired_by_kind: "",
    repaired_by_label: "",
    note: "",
    files: [],
    min_date: min,
    max_date: max,
  };
}

/**
 * The repair body. Typed by hand: every field plus the uuids of the proof
 * files already uploaded. From a work order: its uuid, plus only the overrides
 * that are shown and filled — the backend fills the rest from the work order
 * (and its attachments are the proof).
 */
export function repairFormToBody(
  values: InspectionRepairFormValues,
  fileUuids: string[],
): RepairCreate {
  const label = values.repaired_by_label.trim();
  const note = values.note.trim();
  if (values.mode === "work_order") {
    const body: RepairCreate = { work_order_uuid: values.work_order_uuid };
    if (!values.overrides_open) return body;
    if (values.repaired_on !== "") body.repaired_on = values.repaired_on;
    if (values.repaired_by_kind !== "") body.repaired_by_kind = values.repaired_by_kind;
    if (label !== "") body.repaired_by_label = label;
    if (note !== "") body.note = note;
    return body;
  }
  return {
    repaired_on: values.repaired_on,
    repaired_by_kind: values.repaired_by_kind,
    repaired_by_label: label === "" ? null : label,
    note,
    file_uuids: fileUuids,
  };
}

/** The picker's preselection: the work order the backend suggests, if any. */
export const suggestedWorkOrder = (
  candidates: readonly RepairWorkOrderCandidate[] | undefined,
): RepairWorkOrderCandidate | null => candidates?.find((candidate) => candidate.suggested) ?? null;

/** "From a work order" is the default whenever the unit has one to pick. */
export const defaultRepairMode = (
  candidates: readonly RepairWorkOrderCandidate[] | undefined,
): InspectionRepairMode => (candidates && candidates.length > 0 ? "work_order" : "manual");

/** "Completed Oct 20 · Acme Truck Repair" / "Not completed yet · In-house". */
export function workOrderCandidateLine(
  candidate: Pick<RepairWorkOrderCandidate, "completed_at" | "vendor_name">,
  today = new Date(),
): string {
  const completed = formatCloseOutDay(candidate.completed_at, today);
  const vendor = candidate.vendor_name?.trim();
  return [completed ? `Completed ${completed}` : "Not completed yet", vendor || "In-house"].join(
    " · ",
  );
}

/** "Replace lamp, Check wiring +2 more"; "" without tasks. */
export function workOrderTasksSummary(tasks: readonly string[] | undefined, shown = 2): string {
  const named = (tasks ?? []).map((task) => task.trim()).filter(Boolean);
  if (named.length === 0) return "";
  const head = named.slice(0, shown).join(", ");
  return named.length > shown ? `${head} +${named.length - shown} more` : head;
}

/** A work order status pill's tone: completed = green, cancelled = red, still open = amber. */
export const workOrderStatusTone = (status: string | null | undefined): CloseOutLineTone =>
  status === "completed"
    ? "ok"
    : status === "cancelled"
      ? "bad"
      : status === "draft" || !status
        ? "muted"
        : "warn";

/** Repair form fields a backend 422 can be pinned to. */
export type RepairErrorField =
  "work_order_uuid" | "repaired_on" | "repaired_by_kind" | "note" | "files" | "root";

/**
 * Which field a repair 422 belongs to, by its sentence ("That work order is
 * for a different unit…" → the picker, "Enter the date…" → the date …);
 * anything else goes on the form itself.
 */
export function repairErrorField(message: string): RepairErrorField {
  if (/work order/i.test(message)) return "work_order_uuid";
  if (/date/i.test(message)) return "repaired_on";
  if (/who fixed/i.test(message)) return "repaired_by_kind";
  if (/what was done/i.test(message)) return "note";
  if (/photo|invoice|attached file/i.test(message)) return "files";
  return "root";
}
/** `?section=repairs` opens the close-out section (the board's certify-due card). */
export const REPAIRS_SECTION_PARAM = "repairs";

/** Anchor of the repairs on the inspection page — `…/safety/inspection/{uuid}#close-out`. */
export const CLOSE_OUT_ANCHOR = "close-out";
/** `?repair={violationUuid}` opens that violation's repair dialog once the close-out loads. */
export const CLOSE_OUT_REPAIR_PARAM = "repair";

/** Why `?repair={uuid}` can't open its dialog; null when it can. */
export function repairLinkRefusal(
  closeOut: CloseOutRead,
  violation: ViolationRepairRead | undefined,
  canUpdate: boolean,
): string | null {
  if (!violation) return "That violation isn't on this inspection any more.";
  if (!canUpdate) return "You can't record repairs — ask an admin for inspection update access.";
  if (isCloseOutSigned(closeOut)) return "The repairs are already signed, so they can't change.";
  if (!isVehicleViolation(violation)) return "Driver violations don't need a repair.";
  if (isViolationRepaired(violation)) return "That violation is already repaired.";
  return canRecordRepair(closeOut, violation) ? null : "That repair can't be recorded here.";
}

/** The detail-page link to the repairs section. */
export const repairsSectionHref = (inspectionUuid: string): string =>
  `/safety/inspection/${inspectionUuid}?section=${REPAIRS_SECTION_PARAM}`;
