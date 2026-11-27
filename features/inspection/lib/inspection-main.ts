import type {
  SafetyDeadlineRow,
  SafetyFigureCard,
  SafetyLinkTile,
} from "@/entities/safety/model/record-main";
import {
  safetyDeadlinePill,
  safetyDeadlinesChip,
  safetyDeadlineState,
} from "@/entities/safety/lib/deadlines";
import { formatLongDate, todayIso } from "@/entities/safety/lib/dates";
import type { SafetyTone } from "@/entities/safety/model/tone";

import type {
  CloseOutRead,
  CompensationRead,
  DataQsRequestRead,
  InspectionPayDecisionItem,
  InspectionRead,
  InspectionViolationRead,
  PayCloseout,
  ViolationRepairRead,
  WorkOrderBrief,
} from "@/shared/api/generated/models";
import { formatMoney, parseIsoDate, titleCase } from "@/shared/lib/format";

import { cleanBonusOf, nextActionOf } from "../model/backend-fields";
import { closeOutStateLabel } from "../model/close-out";
import {
  getInspectionDataQLabel,
  getInspectionFrequencyLabel,
  getInspectionLevelLabel,
  getInspectionTypeLabel,
} from "../model/status-config";
import {
  closeOutDeadline,
  closeOutProgressText,
  formatCloseOutDay,
  isCloseOutSigned,
  isViolationRepaired,
  violationRepairedLine,
} from "./close-out";
import { dataqsGroundsLabel, dataqsStatusLabel } from "./dataqs";
import { stateReturnView, type StateReturnView } from "./state-return";

/*
 * What the inspection page's Main tab (Figma 2178:177036) reads off the
 * inspection, its close-out and its driver charges. A line the record can't
 * back is left out, never filled with the frame's sample text.
 */

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

const amountOf = (value: string | number | null | undefined) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

/** The unit a violation was written against, by the report's equipment; null position = the driver. */
const violationSlot = (
  violation: InspectionViolationRead,
  inspection: InspectionRead,
): "truck" | "trailer" | "driver" | "unit" => {
  if (violation.unit_position == null) return "driver";
  const kind = inspection.equipment?.find(
    (e) => e.unit_position === violation.unit_position,
  )?.unit_kind;
  return kind === "truck" || kind === "trailer" ? kind : "unit";
};

const SLOT_WORD = {
  truck: "the truck",
  trailer: "the trailer",
  driver: "the driver",
  unit: "another unit",
};

/** "all on the truck" / "2 on the truck, 1 on the driver"; "" without violations. */
const placementLine = (
  violations: InspectionViolationRead[],
  inspection: InspectionRead,
): string => {
  const counts = new Map<keyof typeof SLOT_WORD, number>();
  for (const v of violations) {
    const slot = violationSlot(v, inspection);
    counts.set(slot, (counts.get(slot) ?? 0) + 1);
  }
  if (counts.size === 0) return "";
  if (counts.size === 1) return `all on ${SLOT_WORD[[...counts.keys()][0]!]}`;
  return [...counts.entries()].map(([slot, n]) => `${n} on ${SLOT_WORD[slot]}`).join(", ");
};

const violationsCard = (inspection: InspectionRead): SafetyFigureCard => {
  const all = inspection.violations ?? [];
  const active = all.filter((v) => !v.removed_at);
  const removed = all.length - active.length;
  const oos = active.filter((v) => v.out_of_service).length;
  return {
    label: "Violations",
    value: String(active.length),
    sub:
      active.length === 0
        ? removed > 0
          ? `${plural(removed, "violation", "violations")} removed`
          : "A clean inspection"
        : [
            oos > 0 ? `${oos} out of service` : "None out of service",
            placementLine(active, inspection),
            removed > 0 ? `${removed} removed` : null,
          ]
            .filter(Boolean)
            .join(" · "),
  };
};

/** Work orders still open on the unrepaired defects ("WO-000156 still open"). */
const openWorkOrderLine = (closeOut: CloseOutRead): string | null => {
  const open = (closeOut.violations ?? [])
    .filter((v) => !isViolationRepaired(v) && v.work_order)
    .map((v) => v.work_order!)
    .filter((wo) => wo.status !== "completed" && wo.status !== "cancelled");
  const numbers = [...new Set(open.map((wo) => wo.work_order_number).filter(Boolean))];
  if (numbers.length === 1) return `${numbers[0]} still open`;
  if (numbers.length > 1) return `${numbers.length} work orders still open`;
  return null;
};

const repairedCard = (closeOut: CloseOutRead | null | undefined, now: Date): SafetyFigureCard => {
  const total = closeOut?.total_violations ?? 0;
  if (!closeOut?.state || total === 0)
    return { label: "Repaired", value: "—", sub: "No vehicle defects to repair" };
  const repaired = closeOut.repaired_violations ?? 0;
  const left = total - repaired;
  let sub: string;
  if (isCloseOutSigned(closeOut))
    sub = `Signed ${formatCloseOutDay(closeOut.certification?.certified_at, now)}`;
  else if (left <= 0) sub = "All repaired · ready to sign";
  else {
    const withoutOrder = (closeOut.violations ?? []).filter(
      (v) =>
        v.needs_repair !== false &&
        v.unit_slot !== "driver" &&
        !isViolationRepaired(v) &&
        !v.work_order,
    ).length;
    sub =
      openWorkOrderLine(closeOut) ??
      (withoutOrder > 0
        ? `${plural(withoutOrder, "defect", "defects")} without a work order`
        : `${plural(left, "defect", "defects")} to repair`);
  }
  return { label: "Repaired", value: `${repaired} of ${total}`, sub };
};

const signByCard = (closeOut: CloseOutRead | null | undefined, now: Date): SafetyFigureCard => {
  if (!closeOut?.state || (closeOut.total_violations ?? 0) === 0)
    return { label: "Sign by", value: "—", sub: "Nothing to sign" };
  const certification = closeOut.certification;
  if (isCloseOutSigned(closeOut)) {
    return {
      label: "Signed",
      value: formatCloseOutDay(certification?.certified_at, now),
      sub:
        [certification?.signer_name, certification?.late ? "after the deadline" : null]
          .filter(Boolean)
          .join(" · ") || "Repairs signed",
    };
  }
  const due = formatCloseOutDay(closeOut.certify_by, now) || "—";
  const days = closeOut.days_left;
  const allRepaired = (closeOut.repaired_violations ?? 0) >= (closeOut.total_violations ?? 0);
  const when = closeOut.overdue
    ? days != null && days < 0
      ? `Overdue by ${plural(Math.abs(days), "day", "days")}`
      : "Overdue"
    : days == null
      ? null
      : days <= 0
        ? "Due today"
        : `${plural(days, "day", "days")} left`;
  return {
    label: "Sign by",
    value: due,
    sub: [when, allRepaired ? "ready to sign" : "after the last repair"]
      .filter(Boolean)
      .join(" · "),
  };
};

const STATUS_WORD: Record<string, string> = {
  pending: "Proposed",
  on_settlement: "On a settlement",
  collecting: "Collecting",
  settled: "Settled",
};

/** The charge decisions still to take (BAC-482): `pay_decisions[]` a person hasn't decided yet. */
const proposedCharges = (inspection: InspectionRead): InspectionPayDecisionItem[] =>
  (inspection.pay_decisions ?? []).filter(
    (d) => d.direction === "charge" && (d.status === "proposed" || d.status === "needs_review"),
  );

const driverChargeCard = (
  inspection: InspectionRead,
  charges: CompensationRead[] | null,
  now: Date,
): SafetyFigureCard => {
  // A charge Rooler proposed and nobody decided yet: its amount, and the
  // decision's day — red once that day is past (BAC-482).
  const proposed = proposedCharges(inspection);
  if (proposed.length > 0) {
    const total = proposed.reduce((sum, d) => sum + amountOf(d.amount), 0);
    const due = proposed
      .map((d) => d.due_on?.slice(0, 10))
      .filter((d): d is string => Boolean(d))
      .sort()[0];
    const late = Boolean(due) && due! < todayIso(now);
    const driver =
      proposed.length === 1 ? payDecisionDriverName(inspection, proposed[0]!.driver_uuid) : null;
    return {
      label: "Driver charge",
      value: formatMoney(total),
      sub: late
        ? `Decision late · was due ${formatCloseOutDay(due, now)}`
        : [
            proposed.length === 1
              ? "Proposed, not decided"
              : `${proposed.length} proposed, not decided`,
            due ? `decide by ${formatCloseOutDay(due, now)}` : driver,
          ]
            .filter(Boolean)
            .join(" · "),
      tone: late ? "danger" : undefined,
    };
  }
  if (charges === null) return { label: "Driver charge", value: "—", sub: "Needs payroll access" };
  const driverCharges = charges.filter((c) => c.direction === "charge" && c.driver);
  if (driverCharges.length === 0)
    return { label: "Driver charge", value: formatMoney(0), sub: "No charge" };
  const total = driverCharges.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  const latest = [...driverCharges].sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0]!;
  const status =
    STATUS_WORD[latest.status] ??
    latest.status.charAt(0).toUpperCase() + latest.status.slice(1).replace(/_/g, " ");
  return {
    label: "Driver charge",
    value: formatMoney(total),
    sub:
      driverCharges.length === 1
        ? [status, latest.driver?.full_name].filter(Boolean).join(" · ")
        : `${driverCharges.length} charges · latest ${status.toLowerCase()}`,
  };
};

/**
 * The four cards (Figma 5985:72326): Violations (out of service, which unit),
 * Repaired (of the vehicle defects; the work order still open), Sign by (the
 * 15-day signature; Signed once done) and Driver charge (a proposed decision
 * first, red once its day is past; else the compensations — `null` charges =
 * the viewer can't read payroll).
 */
export const inspectionFigureCards = (
  inspection: InspectionRead,
  closeOut: CloseOutRead | null | undefined,
  charges: CompensationRead[] | null,
  now: Date = new Date(),
): SafetyFigureCard[] => [
  violationsCard(inspection),
  repairedCard(closeOut, now),
  signByCard(closeOut, now),
  driverChargeCard(inspection, charges, now),
];

/** Where a violation's repair stands, for the table's last column. */
export type ViolationRepairState = "resolved" | "needs_repair" | "no_repair" | "removed";

export interface ViolationRow {
  uuid: string;
  code: string;
  description: string;
  /** "Truck 225", "Trailer 5307", "Driver". */
  unit: string;
  outOfService: boolean;
  /** SMS points today; null = not known. */
  points: number | null;
  repair: ViolationRepairState;
  /** "Removed by DataQs" / "Repaired Oct 21 by Our shop" — the hover line of the repair cell. */
  repairNote: string | null;
  /** The work order still open on an unrepaired defect. */
  workOrder: WorkOrderBrief | null;
  /** The close-out's row, for the repair dialog; null when the close-out doesn't list it. */
  repairRow: ViolationRepairRead | null;
  violation: InspectionViolationRead;
}

const unitLabel = (violation: InspectionViolationRead, inspection: InspectionRead): string => {
  if (violation.unit_position == null) return "Driver";
  const unit = inspection.equipment?.find((e) => e.unit_position === violation.unit_position);
  if (unit?.unit_kind === "truck") {
    const number = unit.matched_truck?.truck_number ?? unit.company_unit_number;
    return number ? `Truck ${number}` : "Truck";
  }
  if (unit?.unit_kind === "trailer") {
    const number = unit.matched_trailer?.trailer_number ?? unit.company_unit_number;
    return number ? `Trailer ${number}` : "Trailer";
  }
  return violation.unit?.trim()
    ? `Unit ${violation.unit.trim()}`
    : `Unit ${violation.unit_position}`;
};

const REMOVED_BY: Record<string, string> = {
  dataqs: "Removed by DataQs",
  court: "Removed in court",
};

/**
 * The violations table's rows (Figma 5985:72969): each violation on the report
 * in its order, joined with the close-out's repair row — a vehicle defect is
 * resolved or needs a repair (with its open work order), a driver violation
 * needs none, a violation taken off the record is removed.
 */
export const violationRows = (
  inspection: InspectionRead,
  closeOut: CloseOutRead | null | undefined,
  now: Date = new Date(),
): ViolationRow[] => {
  const repairs = new Map((closeOut?.violations ?? []).map((v) => [v.uuid, v]));
  return [...(inspection.violations ?? [])]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((violation) => {
      const repairRow = repairs.get(violation.uuid) ?? null;
      const driverSide =
        violation.unit_position == null ||
        repairRow?.unit_slot === "driver" ||
        repairRow?.needs_repair === false;
      const repairedOn = repairRow?.repaired_on ?? violation.repaired_on ?? null;
      let repair: ViolationRepairState;
      let repairNote: string | null = null;
      if (violation.removed_at) {
        repair = "removed";
        repairNote = REMOVED_BY[violation.removed_by ?? ""] ?? "Removed from the record";
      } else if (driverSide) {
        repair = "no_repair";
        repairNote = "A driver violation: nothing to repair";
      } else if (repairedOn) {
        repair = "resolved";
        repairNote = repairRow
          ? violationRepairedLine(repairRow, now)
          : `Repaired ${formatCloseOutDay(repairedOn, now)}`;
      } else repair = "needs_repair";
      const workOrder =
        repair === "needs_repair" && repairRow?.work_order ? repairRow.work_order : null;
      return {
        uuid: violation.uuid,
        code: violation.code,
        description: violation.description?.trim() ?? "",
        unit: unitLabel(violation, inspection),
        outOfService: violation.out_of_service,
        points: violation.removed_at ? 0 : (violation.points_today ?? null),
        repair,
        repairNote,
        workOrder,
        repairRow,
        violation,
      };
    });
};

export interface ViolationsHead {
  title: string;
  sub: string;
  chip: { label: string; tone: SafetyTone } | null;
}

const STATE_TONE: Record<string, SafetyTone> = {
  needs_repair: "danger",
  ready_to_sign: "warning",
  signed: "warning",
  awaiting_policy: "warning",
  to_send: "warning",
  closed_out: "success",
};

/**
 * The table's title box (Figma 5985:73039): "Violations · {report number}",
 * "2 of 3 vehicle defects repaired · Kept on file until Oct 20, 2027", and
 * the close-out's state as the chip ("Repairs due" red, the later steps
 * amber, "Closed out" green).
 */
export const violationsHead = (
  inspection: InspectionRead,
  closeOut: CloseOutRead | null | undefined,
  now: Date = new Date(),
): ViolationsHead => {
  const count = (inspection.violations ?? []).filter((v) => !v.removed_at).length;
  const progress = closeOut ? closeOutProgressText(closeOut) : null;
  const kept = closeOut?.retain_until
    ? `Kept on file until ${formatCloseOutDay(closeOut.retain_until, now)}`
    : null;
  const state = closeOut?.state ?? null;
  const label = closeOutStateLabel(state);
  return {
    title: inspection.report_number ? `Violations · ${inspection.report_number}` : "Violations",
    sub:
      [progress ?? (count > 0 ? "No vehicle defects to repair" : null), kept]
        .filter(Boolean)
        .join(" · ") || (count === 0 ? "No violations on this inspection" : ""),
    chip: state && label ? { label, tone: STATE_TONE[state] ?? "muted" } : null,
  };
};

const DAY_YEAR = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

/** One label → value line of a rail card. */
export interface RailRow {
  /** Names a row the rail draws its own way (the Owner row's ✎). */
  key?: "owner";
  label: string;
  value: string;
  /** An app-relative link the value opens (the clean bonus's pay decision). */
  href?: string;
}

/**
 * "Oct 20, 2026, 9:40 AM PDT": the inspection's day, its local time and the
 * zone it was written in (the zone's short name for that day). "" without a day.
 */
export const inspectionDateTime = (inspection: InspectionRead): string => {
  const date = inspection.inspection_date ? parseIsoDate(inspection.inspection_date) : undefined;
  if (!date) return "";
  const dayText = DAY_YEAR.format(date);
  const time = /^(\d{1,2}):(\d{2})/.exec(inspection.inspection_time ?? "");
  if (!time) return dayText;
  const hours = Number(time[1]);
  const minutes = Number(time[2]);
  const clock = `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
  let zone = "";
  const timeZone = inspection.inspection_timezone?.trim();
  if (timeZone) {
    try {
      const at = new Date(
        Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), hours, minutes),
      );
      zone =
        new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "short" })
          .formatToParts(at)
          .find((part) => part.type === "timeZoneName")?.value ?? "";
    } catch {
      zone = "";
    }
  }
  return `${dayText}, ${clock}${zone ? ` ${zone}` : ""}`;
};

const violationsLine = (inspection: InspectionRead): string => {
  const active = (inspection.violations ?? []).filter((v) => !v.removed_at);
  if (active.length === 0) return "None";
  const oos = active.filter((v) => v.out_of_service).length;
  return oos > 0 ? `${active.length} · ${oos} out of service` : String(active.length);
};

const dataQsLine = (requests: DataQsRequestRead[], now: Date): string => {
  const live = requests.filter((r) => r.status !== "withdrawn");
  if (live.length === 0) return "None filed";
  const latest = live[0]!;
  const status = dataqsStatusLabel(latest.status);
  const when = latest.resolved_at ?? latest.filed_at;
  const head = when ? `${status} ${formatCloseOutDay(when, now)}` : status;
  return live.length > 1 ? `${head} · ${live.length} requests` : head;
};

const SOURCE_DETAIL: Record<string, string> = {
  both: "our report, on FMCSA",
  report_only: "our report, not on FMCSA yet",
  fmcsa_only: "from FMCSA, no report from us",
  not_ours: "from FMCSA, not our truck",
};

/** How the row first entered Rooler (BAC-479), when the server sends no label of its own. */
const CAME_IN_VIA: Record<string, string> = {
  manual: "By hand",
  driver_upload: "Driver app",
  fmcsa_sync: "FMCSA sync",
};

/**
 * "Driver app Oct 20 · on FMCSA Oct 23" (Figma 5985:72788): the channel it
 * came in by (`came_in_via_label`, BAC-479) with the day it was added, then
 * the day FMCSA first showed it (`fmcsa_posted_on`) — or, while that's
 * unknown, what `record_source` says about the two sides.
 */
const cameInLine = (inspection: InspectionRead, now: Date): string => {
  const added = formatCloseOutDay(inspection.created_at, now);
  const via =
    inspection.came_in_via_label?.trim() || CAME_IN_VIA[inspection.came_in_via ?? ""] || null;
  const head = via ? (added ? `${via} ${added}` : via) : added ? `Added ${added}` : null;
  const source = inspection.record_source ?? "";
  const posted = formatCloseOutDay(inspection.fmcsa_posted_on, now);
  const tail = posted
    ? `on FMCSA ${posted}${
        source === "not_ours"
          ? ", not our truck"
          : source === "fmcsa_only"
            ? ", no report from us"
            : ""
      }`
    : (SOURCE_DETAIL[source] ?? null);
  return [head, tail].filter(Boolean).join(" · ") || "—";
};

/**
 * Inspection info (Figma 5985:72788): report number, date and time, level,
 * who inspected, how it came in, violations, DataQs (`null` requests = the
 * viewer can't read DataQs: no row), the owner ("Nobody yet" — BAC-477) and
 * the next action's day (BAC-478). The fields the frame leaves out — the type
 * of a non-roadside inspection, frequency, due / expiry dates, the note, the
 * report text — follow only when the record has them, so nothing is lost.
 */
export const inspectionInfoRows = (
  inspection: InspectionRead,
  closeOut: CloseOutRead | null | undefined,
  dataqs: DataQsRequestRead[] | null,
  now: Date = new Date(),
): RailRow[] => {
  const next = nextActionOf(inspection);
  const rows: (RailRow | null)[] = [
    { label: "Report number", value: inspection.report_number?.trim() || "—" },
    { label: "Date and time", value: inspectionDateTime(inspection) || "—" },
    {
      label: "Level",
      value:
        inspection.inspection_level_label?.trim() ||
        (inspection.inspection_level ? getInspectionLevelLabel(inspection.inspection_level) : "—"),
    },
    inspection.type && inspection.type !== "roadside"
      ? { label: "Type", value: getInspectionTypeLabel(inspection.type) }
      : null,
    { label: "Inspected by", value: closeOut?.issuing_agency?.trim() || "—" },
    { label: "How it came in", value: cameInLine(inspection, now) },
    { label: "Violations", value: violationsLine(inspection) },
    dataqs ? { label: "DataQs", value: dataQsLine(dataqs, now) } : null,
    { key: "owner", label: "Owner", value: inspection.owner?.full_name?.trim() || "Nobody yet" },
    {
      label: "Next action",
      // The frame's full date ("Oct 29, 2026"); a step without a day shows its text.
      value: next ? formatLongDate(next.date) || next.text?.trim() || "—" : "Nothing to do",
    },
    inspection.data_q
      ? { label: "Data Q answer", value: getInspectionDataQLabel(inspection.data_q) }
      : null,
    inspection.frequency
      ? { label: "Frequency", value: getInspectionFrequencyLabel(inspection.frequency) }
      : null,
    inspection.due_date
      ? { label: "Due date", value: formatCloseOutDay(inspection.due_date, now) }
      : null,
    inspection.expires
      ? { label: "Expires", value: formatCloseOutDay(inspection.expires, now) }
      : null,
    inspection.note?.trim() ? { label: "Note", value: inspection.note.trim() } : null,
    inspection.inspection_report?.trim()
      ? { label: "Report", value: inspection.inspection_report.trim() }
      : null,
  ];
  return rows.filter((row): row is RailRow => row !== null);
};

/** A billed work order that is paid, by its `payment_status`. */
const isPaid = (order: WorkOrderBrief) => (order.payment_status ?? "").toLowerCase() === "paid";

/**
 * The repairs' money (BAC-480): "$524.70 so far · WO-000156 not billed yet",
 * "$524.70 · billed B-00012, paid". Null when the cost isn't readable (no
 * `work_order:read`) or there's nothing to say — no cost and no work order.
 */
const repairsCostLine = (closeOut: CloseOutRead, left: number): string | null => {
  if (closeOut.repairs_cost == null) return null;
  const orders = new Map<string, WorkOrderBrief>();
  for (const v of closeOut.violations ?? [])
    if (v.work_order) orders.set(v.work_order.uuid, v.work_order);
  const all = [...orders.values()];
  if (all.length === 0 && amountOf(closeOut.repairs_cost) === 0) return null;
  const billed = all.filter((wo) => wo.bill);
  const unbilled = all.filter((wo) => !wo.bill);
  let billing: string | null = null;
  if (billed.length > 0 && unbilled.length === 0) {
    const paid = billed.every(isPaid) ? ", paid" : "";
    billing =
      billed.length === 1
        ? `billed${billed[0]!.bill?.bill_number ? ` ${billed[0]!.bill.bill_number}` : ""}${paid}`
        : `${billed.length} bills${paid}`;
  } else if (unbilled.length > 0 && billed.length === 0) {
    billing =
      unbilled.length === 1
        ? `${unbilled[0]!.work_order_number ?? "work order"} not billed yet`
        : `${unbilled.length} work orders not billed yet`;
  } else if (billed.length > 0) {
    billing = `${billed.length} billed · ${unbilled.length} not billed yet`;
  }
  const amount = formatMoney(closeOut.repairs_cost);
  return [left > 0 ? `${amount} so far` : amount, billing].filter(Boolean).join(" · ");
};

/** What a pay decision's `status` reads as after an amount ("$250.00 approved"). */
const DECISION_WORD: Record<string, string> = {
  proposed: "proposed, not decided",
  needs_review: "proposed, needs review",
  held: "held",
  approved: "approved",
  waived: "waived",
  reversed: "reversed",
  superseded: "superseded",
};

/** "The inspection has violations." → "the inspection has violations" (after "Not eligible: "). */
const asReason = (sentence: string): string => {
  const text = sentence.trim().replace(/\.$/, "");
  return /^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
};

/**
 * Clean bonus (BAC-481): none when the company pays no such bonus; "Not
 * eligible: {reason}"; "Eligible · not decided yet" before Rooler proposes it;
 * then the amount with the decision's word ("$250.00 approved"), the row
 * opening the pay decision when the inspection lists it.
 */
const cleanBonusRow = (inspection: InspectionRead): RailRow | null => {
  const bonus = cleanBonusOf(inspection);
  if (!bonus) return null;
  const decision = (inspection.pay_decisions ?? []).find((d) => d.kind === "clean_bonus");
  const href = decision ? `/safety/pay-decisions?decision=${decision.uuid}` : undefined;
  const label = "Clean bonus";
  if (!bonus.eligible) {
    const reason = bonus.reason?.trim();
    return { label, value: reason ? `Not eligible: ${asReason(reason)}` : "Not eligible" };
  }
  if (bonus.amount == null || bonus.amount === "")
    return { label, value: "Eligible · not decided yet", href };
  const status = bonus.compensation?.status ?? decision?.status ?? "proposed";
  const word = DECISION_WORD[status] ?? status.replace(/_/g, " ");
  return { label, value: `${formatMoney(bonus.amount)} ${word}`, href };
};

/**
 * Financials (Figma 5985:72820): the fine (and the ticket), its court date,
 * a lawyer's fee, the repairs (their cost and billing once readable, else the
 * work orders), the driver charge (a proposed decision first, else the
 * compensations — `null` charges = no payroll access: no row), the clean bonus
 * and the record's own fee / total when set.
 */
export const inspectionFinancialRows = (
  inspection: InspectionRead,
  closeOut: CloseOutRead | null | undefined,
  charges: CompensationRead[] | null,
  now: Date = new Date(),
): RailRow[] => {
  const rows: RailRow[] = [];
  const ticket = inspection.ticket;
  const fine = amountOf(ticket?.fine_amount ?? inspection.total_fine_amount);
  const ticketName = ticket ? ticket.citation_number?.trim() || ticket.code : null;
  rows.push({
    label: "Fine",
    value:
      fine > 0
        ? [formatMoney(fine), ticketName ? `ticket ${ticketName}` : null]
            .filter(Boolean)
            .join(" · ")
        : ticketName
          ? `No fine yet · ticket ${ticketName}`
          : "None · no ticket written",
  });
  const courtDate = ticket?.court_date ?? inspection.court_date;
  if (courtDate) {
    const outcome =
      ticket?.court_outcome && ticket.court_outcome !== "none" ? ticket.court_outcome : null;
    rows.push({
      label: "Court",
      value: [formatCloseOutDay(courtDate, now), outcome ? outcome.replace(/_/g, " ") : null]
        .filter(Boolean)
        .join(" · "),
    });
  }
  if (amountOf(inspection.lawyer_amount) > 0)
    rows.push({ label: "Lawyer", value: formatMoney(inspection.lawyer_amount) });
  if (closeOut?.state && (closeOut.total_violations ?? 0) > 0) {
    const left = (closeOut.total_violations ?? 0) - (closeOut.repaired_violations ?? 0);
    rows.push({
      label: "Repairs",
      value:
        repairsCostLine(closeOut, left) ??
        (left <= 0
          ? "All repaired"
          : (openWorkOrderLine(closeOut) ?? `${plural(left, "defect", "defects")} to repair`)),
    });
  }
  const proposed = proposedCharges(inspection);
  if (proposed.length > 0) {
    const total = proposed.reduce((sum, d) => sum + amountOf(d.amount), 0);
    rows.push({ label: "Driver charge", value: `${formatMoney(total)} proposed, not decided` });
  } else if (charges) {
    const driverCharges = charges.filter((c) => c.direction === "charge" && c.driver);
    const total = driverCharges.reduce((sum, c) => sum + amountOf(c.amount), 0);
    const latest = [...driverCharges].sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0];
    rows.push({
      label: "Driver charge",
      value: latest
        ? `${formatMoney(total)} ${(STATUS_WORD[latest.status] ?? latest.status).toLowerCase()}`
        : "None",
    });
  }
  const bonus = cleanBonusRow(inspection);
  if (bonus) rows.push(bonus);
  const fee = amountOf(inspection.fee_amount);
  if (fee > 0)
    rows.push({
      label: "Fee",
      value: inspection.fee_is_percent
        ? `${formatMoney(fee)} (${inspection.fee_value}%)`
        : formatMoney(fee),
    });
  if (amountOf(inspection.total) > 0)
    rows.push({ label: "Total", value: formatMoney(inspection.total) });
  return rows;
};

/**
 * The Location card's address (Figma 5985:72870): the place on the first line,
 * "City, ST · Oct 20, 2026" under it, and the whole address to copy.
 */
export const inspectionPlace = (
  inspection: InspectionRead,
): { line: string; sub: string; copy: string | null } => {
  const place = inspection.location?.trim() || null;
  const cityState = [inspection.city, inspection.state]
    .map((p) => p?.trim())
    .filter(Boolean)
    .join(", ");
  const date = inspection.inspection_date ? parseIsoDate(inspection.inspection_date) : undefined;
  const day = date ? DAY_YEAR.format(date) : "";
  const copy = [place, cityState].filter(Boolean).join(", ") || null;
  return {
    line: place ?? (cityState || "No address on the report"),
    sub: [place ? cityState : null, day].filter(Boolean).join(" · "),
    copy,
  };
};

export type CloseOutStep = "repairs" | "sign" | "state" | "done";

export interface StandingItem {
  key: string;
  title: string;
  sub?: string;
  tone: SafetyTone;
}

export interface CloseOutStanding {
  /** null = no vehicle defects, nothing to close out. */
  step: CloseOutStep | null;
  chip: { label: string; tone: SafetyTone } | null;
  line: string;
  /** Of the three steps: repairs, the signature, the state's copy. */
  stepsDone: number;
  /** What is left, in order. */
  items: StandingItem[];
  /** What is done since signing ("Signed Oct 30 by Mike Torres", "Returned to California Oct 31"). */
  doneLines: string[];
  stateView: StateReturnView;
}

const STEP_INDEX: Record<Exclude<CloseOutStep, "done">, number> = { repairs: 1, sign: 2, state: 3 };

/**
 * Where it stands (Figma 5985:72359, plan Q1): the §36 close-out as three
 * steps — repair every vehicle defect, sign that the repairs are done (15
 * days from the inspection), then return the signed report if the state
 * wants it. The chip says which step ("Step 1 of 3", "Closed out"), the
 * line names it, and the items are what is left: each defect to repair (red
 * once overdue), the signature, the state's question or the sending.
 */
export const closeOutStanding = (
  closeOut: CloseOutRead | null | undefined,
  now: Date = new Date(),
): CloseOutStanding => {
  const stateView = closeOut ? stateReturnView(closeOut) : ({ kind: "hidden" } as const);
  if (!closeOut?.state || (closeOut.total_violations ?? 0) === 0)
    return {
      step: null,
      chip: null,
      line: "No vehicle defects: nothing to close out",
      stepsDone: 0,
      items: [],
      doneLines: [],
      stateView,
    };

  const signed = isCloseOutSigned(closeOut);
  const overdue = Boolean(closeOut.overdue) && !signed;
  const toRepair = (closeOut.violations ?? []).filter(
    (v) => v.needs_repair !== false && v.unit_slot !== "driver" && !isViolationRepaired(v),
  );
  const stateOpen = stateView.kind === "ask_policy" || stateView.kind === "to_send";
  const step: CloseOutStep = !signed
    ? toRepair.length > 0
      ? "repairs"
      : "sign"
    : stateOpen
      ? "state"
      : "done";
  const stateName = "stateName" in stateView ? stateView.stateName : "the state";

  const items: StandingItem[] = toRepair.map((v) => ({
    key: `repair-${v.uuid}`,
    title: `Repair ${v.code}`,
    sub: [
      v.description?.trim() || null,
      v.work_order?.work_order_number
        ? `${v.work_order.work_order_number} ${v.work_order.status === "completed" ? "done" : "open"}`
        : "no work order",
    ]
      .filter(Boolean)
      .join(" · "),
    tone: overdue ? "danger" : "warning",
  }));
  if (!signed)
    items.push({
      key: "sign",
      title: "Sign the repairs",
      sub: closeOutDeadline(closeOut, now)?.text ?? "Within 15 days of the inspection",
      tone: overdue ? "danger" : "warning",
    });
  if (stateView.kind === "ask_policy")
    items.push({
      key: "state",
      title: `Find out whether ${stateName} wants the report back`,
      sub: "Answered once per state; every inspection there follows it",
      tone: "warning",
    });
  if (stateView.kind === "to_send")
    items.push({
      key: "state",
      title: `Send the signed report to ${stateName}`,
      sub: stateView.to || "By email, with the signed PDF",
      tone: "warning",
    });

  const certification = closeOut.certification;
  const doneLines: string[] = [];
  if (signed) {
    const who = [certification?.signer_name, certification?.signer_title]
      .filter(Boolean)
      .join(", ");
    doneLines.push(
      `Signed ${formatCloseOutDay(certification?.certified_at, now)}${who ? ` by ${who}` : ""}${
        certification?.late ? " · after the deadline" : ""
      }`,
    );
  }
  if (stateView.kind === "sent")
    doneLines.push(
      `Returned to ${stateName}${stateView.returnedAt ? ` ${formatCloseOutDay(stateView.returnedAt, now)}` : ""}${
        stateView.to ? ` · ${stateView.to}` : ""
      }`,
    );
  if (stateView.kind === "not_requested")
    doneLines.push(
      `${stateName.charAt(0).toUpperCase()}${stateName.slice(1)} doesn't ask for it back: kept on file`,
    );

  const LINES: Record<CloseOutStep, string> = {
    repairs: "Repair the vehicle defects",
    sign: "Sign that the repairs are done",
    state:
      stateView.kind === "ask_policy"
        ? `Ask whether ${stateName} wants the report`
        : `Send the signed report to ${stateName}`,
    done: "Closed out",
  };

  return {
    step,
    chip:
      step === "done"
        ? { label: "Closed out", tone: "success" }
        : { label: `Step ${STEP_INDEX[step]} of 3`, tone: "muted" },
    line: LINES[step],
    stepsDone: (toRepair.length === 0 ? 1 : 0) + (signed ? 1 : 0) + (step === "done" ? 1 : 0),
    items,
    doneLines,
    stateView,
  };
};

/**
 * The next action's own Deadlines row, by its `source` — only the sources the
 * panel doesn't list already (the signature, the state's copy and the court
 * date have rows of their own). The sub gives way to the action's text.
 */
const NEXT_ACTION_ROW: Record<string, { title: string; sub: string }> = {
  manual: { title: "Follow-up", sub: "Set by hand" },
  charge_decision: { title: "Decide the driver charge", sub: "The pay decision's deadline" },
  task: { title: "A linked task is due", sub: "On the Tasks tab" },
};

/** What a worked-out next action is, when the server sends no text. */
const NEXT_ACTION_TEXT: Record<string, string> = {
  manual: "Follow-up",
  certify_by: "Sign the repairs",
  state_return: "Return the signed report to the state",
  court_date: "Court date",
  charge_decision: "Decide the driver charge",
  task: "A linked task is due",
};

/** Where a worked-out next action comes from — the card's line under the text. */
const NEXT_ACTION_SUB: Record<string, string> = {
  certify_by: "The repairs' sign-by date",
  state_return: "The state's copy of the report",
  court_date: "The ticket's hearing",
  charge_decision: "The pay decision's deadline",
  task: "The soonest linked task",
};

export interface NextActionView {
  /** `yyyy-mm-dd`; null for a step without a day. */
  date: string | null;
  text: string;
  /** Where a worked-out action comes from; null for one set by hand. */
  sub: string | null;
  /** Set by hand (`source: manual`): Mark done applies. */
  manual: boolean;
  /** The day is before today. */
  late: boolean;
}

/**
 * The Next action card (Figma 5985:72530, BAC-478): the follow-up set by hand,
 * else the earliest of the record's deadlines as the server works it out, with
 * where that comes from. Null = nothing to do.
 */
export const nextActionView = (
  inspection: InspectionRead,
  now: Date = new Date(),
): NextActionView | null => {
  const next = nextActionOf(inspection);
  if (!next) return null;
  return {
    date: next.date,
    text: next.text?.trim() || NEXT_ACTION_TEXT[next.source] || "Next step",
    sub: NEXT_ACTION_SUB[next.source] ?? null,
    manual: next.source === "manual",
    late: Boolean(next.date) && next.date! < todayIso(now),
  };
};

/**
 * Deadlines (Figma 5985:72386): what the carrier owes and by when, soonest
 * first, each with its pill (`safetyDeadlinePill`) — sign that the repairs
 * are done and return the signed report if the state wants it (both 15 days
 * from the inspection, 49 CFR 396.9(d)), a ticket's court date while it is
 * ahead, the next action when it isn't one of those already (a follow-up set
 * by hand, a linked task, the charge decision — BAC-478), then how long the
 * report stays on file. The chip is the worst due date's.
 */
export const inspectionDeadlines = (
  inspection: InspectionRead,
  closeOut: CloseOutRead | null | undefined,
  now: Date = new Date(),
): { rows: SafetyDeadlineRow[]; chip: { label: string; tone: SafetyTone } | null } => {
  const due: SafetyDeadlineRow[] = [];
  const days = new Map<string, string>();
  const add = (key: string, title: string, sub: string, day: string | null | undefined) => {
    const iso = day ? day.slice(0, 10) : null;
    if (!iso) return;
    days.set(key, iso);
    due.push({
      key,
      title,
      sub,
      state: safetyDeadlineState(iso, now),
      pill: safetyDeadlinePill(iso, now),
    });
  };

  if (closeOut?.state && (closeOut.total_violations ?? 0) > 0) {
    const view = stateReturnView(closeOut);
    if (!isCloseOutSigned(closeOut))
      add(
        "sign",
        "Sign the repairs",
        "Within 15 days of the inspection (49 CFR 396.9(d)), after the last repair",
        closeOut.certify_by,
      );
    if (view.kind === "ask_policy" || view.kind === "to_send")
      add(
        "return",
        view.kind === "to_send"
          ? `Return the signed report to ${view.stateName}`
          : `Ask whether ${view.stateName} wants the report back`,
        "Within 15 days of the inspection (49 CFR 396.9(d)(3))",
        closeOut.certify_by,
      );
  }

  const ticket = inspection.ticket;
  const court = (ticket?.court_date ?? inspection.court_date)?.slice(0, 10);
  const decided = ticket?.court_outcome && !["none", "pending"].includes(ticket.court_outcome);
  if (court && !decided && court >= todayIso(now))
    add(
      "court",
      "Court date",
      [ticket?.citation_number?.trim() || ticket?.code, inspection.court_time?.slice(0, 5)]
        .filter(Boolean)
        .join(" · ") || "The ticket's hearing",
      court,
    );

  const next = nextActionOf(inspection);
  const nextRow = next ? NEXT_ACTION_ROW[next.source] : undefined;
  if (next && nextRow)
    add("next-action", nextRow.title, next.text?.trim() || nextRow.sub, next.date);

  const byDay = (row: SafetyDeadlineRow) => days.get(row.key) ?? "";
  due.sort((a, b) => (byDay(a) < byDay(b) ? -1 : byDay(a) > byDay(b) ? 1 : 0));

  const rows = [...due];
  if (closeOut?.retain_until)
    rows.push({
      key: "keep",
      title: "Keep the report on file",
      sub: "The roadside report and its signed repairs (49 CFR 396.9(d)(3))",
      state: "ok",
      pill: { label: `Until ${formatCloseOutDay(closeOut.retain_until, now)}`, tone: "muted" },
    });

  return { rows, chip: safetyDeadlinesChip(due.map((row) => row.state)) };
};

/** The detail pages a Linked records tile opens — scoped URLs (`useEntityDetailUrlOpeners`). */
export interface LinkedHrefs {
  driver: (uuid: string) => string;
  truck: (uuid: string) => string;
  trailer: (uuid: string) => string;
  load: (uuid: string) => string;
  workOrder: (uuid: string) => string;
}

const CHECK_TILES: Record<string, { title: string; sub: string }> = {
  units_not_in_fleet: {
    title: "A unit isn't in your fleet",
    sub: "FMCSA's report names a vehicle you don't have",
  },
  carrier_name_differs: {
    title: "Another carrier's name",
    sub: "The report doesn't name your company",
  },
  no_driver_matched: {
    title: "No driver matched",
    sub: "Nobody in your drivers matches the report",
  },
};

/**
 * Linked records (Figma 5985:72439): what the inspection touches, each a
 * link — the drivers' files, the truck, trailer and load, the work orders
 * its repairs opened, its DataQs requests (to their dispute when there is
 * one) — then, amber, what doesn't add up: another carrier's name on the
 * report, a unit not in the fleet, no driver matched.
 */
export const inspectionLinkTiles = (
  inspection: InspectionRead,
  closeOut: CloseOutRead | null | undefined,
  dataqs: DataQsRequestRead[] | null,
  hrefs: LinkedHrefs,
): SafetyLinkTile[] => {
  const tiles: SafetyLinkTile[] = [];
  const link = (key: string, title: string, sub: string, href: string | null) =>
    tiles.push({ key, title, sub, href, scoped: Boolean(href), warn: false });

  const drivers: [string, typeof inspection.first_driver][] = [
    ["First driver", inspection.first_driver],
    ["Second driver", inspection.second_driver],
  ];
  for (const [seat, driver] of drivers)
    if (driver)
      link(
        `driver-${driver.uuid}`,
        `${driver.full_name?.trim() || "Driver"} · driver file`,
        seat,
        hrefs.driver(driver.uuid),
      );
  if (inspection.truck)
    link(
      "truck",
      `Truck ${inspection.truck.truck_number ?? ""}`.trim(),
      "The inspected truck",
      hrefs.truck(inspection.truck.uuid),
    );
  if (inspection.trailer)
    link(
      "trailer",
      `Trailer ${inspection.trailer.trailer_number ?? ""}`.trim(),
      "The inspected trailer",
      hrefs.trailer(inspection.trailer.uuid),
    );
  if (inspection.load)
    link(
      "load",
      `Load ${inspection.load.load_number ?? ""}`.trim(),
      "The load on the truck",
      hrefs.load(inspection.load.uuid),
    );

  const orders = new Map<string, WorkOrderBrief>();
  for (const v of closeOut?.violations ?? [])
    if (v.work_order) orders.set(v.work_order.uuid, v.work_order);
  for (const wo of orders.values())
    link(
      `wo-${wo.uuid}`,
      `${wo.work_order_number ?? "Work order"} · work order`,
      wo.status
        ? `${wo.status.charAt(0).toUpperCase()}${wo.status.slice(1).replace(/_/g, " ")}`
        : "Repairs",
      hrefs.workOrder(wo.uuid),
    );

  for (const request of dataqs ?? []) {
    if (request.status === "withdrawn") continue;
    tiles.push({
      key: `dataqs-${request.uuid}`,
      title: `DataQs${request.dataqs_request_number ? ` · ${request.dataqs_request_number}` : ""}`,
      sub: [dataqsStatusLabel(request.status), dataqsGroundsLabel(request.grounds)].join(": "),
      href: request.dispute_uuid ? `/safety/disputes/${request.dispute_uuid}` : null,
      warn: false,
    });
  }

  if (
    inspection.carrier_name_is_ours === false &&
    !(inspection.checks ?? []).includes("carrier_name_differs")
  )
    tiles.push({
      key: "check-carrier",
      title: "Another carrier's name",
      sub: inspection.reported_carrier_name?.trim() || "The report doesn't name your company",
      href: null,
      warn: true,
    });
  for (const check of inspection.checks ?? []) {
    const tile = CHECK_TILES[check];
    if (tile)
      tiles.push({
        key: `check-${check}`,
        title: tile.title,
        sub:
          check === "carrier_name_differs" && inspection.reported_carrier_name
            ? inspection.reported_carrier_name
            : tile.sub,
        href: null,
        warn: true,
      });
  }
  return tiles;
};

/**
 * The fourth panel, DataQs and points (plan Q1): what the inspection does to
 * the SMS score — the points today (a Rooler estimate) by BASIC, when the
 * time weight drops and when it leaves the record — or why it doesn't count.
 */
export const smsRows = (
  inspection: InspectionRead,
  now: Date = new Date(),
): { rows: RailRow[]; chip: { label: string; tone: SafetyTone } | null } => {
  const sms = inspection.sms;
  if (!sms) return { rows: [], chip: null };
  if (!sms.counts)
    return {
      rows: [{ label: "Points", value: "None yet: it counts once FMCSA posts it" }],
      chip: { label: "Not on FMCSA yet", tone: "muted" },
    };
  const points = sms.points ?? 0;
  const rows: RailRow[] = [
    { label: "Points today", value: `${points}${sms.is_estimate ? " (Rooler estimate)" : ""}` },
    ...(sms.by_basic ?? [])
      .filter((b) => b.points > 0)
      .map((b) => ({ label: b.basic_name?.trim() || b.basic || "BASIC", value: String(b.points) })),
  ];
  if (sms.time_weight != null && sms.time_weight_drops_on)
    rows.push({
      label: "Weight drops",
      value: `×${sms.time_weight} until ${formatCloseOutDay(sms.time_weight_drops_on, now)}`,
    });
  if (sms.ages_out_on)
    rows.push({ label: "Off the record", value: formatCloseOutDay(sms.ages_out_on, now) });
  return {
    rows,
    chip: {
      label: `${points} ${points === 1 ? "point" : "points"}`,
      tone: points > 0 ? "warning" : "success",
    },
  };
};

/*
 * Part 3 S1 / S1.8 (handoff 12 §5): the Pay card (the inspection's bonuses,
 * violation charges, late-report charges and reversals) and Pay close-out
 * (certified, driver informed, pay decided) — both new, both read-only here
 * (money is decided on Safety › Pay decisions), and both kept apart from
 * "Where it stands" above (the §36 vehicle-repair close-out): a different
 * section, a different title, no shared chip or progress bar.
 */

export interface PayDecisionRow {
  uuid: string;
  /** kind_label ("Inspection violation charge"). */
  title: string;
  /** Amount, due date and driver, joined for the row's second line. */
  sub: string;
  tone: SafetyTone;
  /** status_label ("To decide"), doubling as the row's "open it" link text. */
  statusLabel: string;
}

/**
 * The row's dot, by the server's `status` alone. The item carries no overdue
 * flag, so the card never derives one from `due_on` — the date reads plain.
 */
const PAY_DECISION_STATUS_TONE: Record<string, SafetyTone> = {
  proposed: "warning",
  needs_review: "warning",
  held: "warning",
  approved: "success",
  waived: "muted",
  reversed: "info",
  superseded: "muted",
};

/** "$750.00 charge" / "$250.00 bonus" from a decision's amount and direction. */
export const formatPayDecisionAmount = (
  amount: string | null | undefined,
  direction: string,
): string => {
  const money = formatMoney(amount);
  if (money === "—") return money;
  return direction === "charge" ? `${money} charge` : `${money} bonus`;
};

/** The driver a decision names, read off the inspection's own driver slots. */
const payDecisionDriverName = (
  inspection: InspectionRead,
  driverUuid: string | null | undefined,
): string | null => {
  if (!driverUuid) return null;
  if (inspection.first_driver?.uuid === driverUuid)
    return inspection.first_driver.full_name?.trim() || null;
  if (inspection.second_driver?.uuid === driverUuid)
    return inspection.second_driver.full_name?.trim() || null;
  return null;
};

/**
 * The Pay card's rows (handoff 12 §5): one per `pay_decisions[]` item, in the
 * order the server sends them — its `kind_label`, its `status_label` as is, the
 * amount, `due_on` as a plain date and the driver. The dot is toned by
 * `status`; nothing is worked out client-side (no "overdue" from the date).
 */
export const inspectionPayDecisionRows = (
  inspection: InspectionRead,
  now: Date = new Date(),
): PayDecisionRow[] =>
  (inspection.pay_decisions ?? []).map((decision: InspectionPayDecisionItem) => {
    const due = decision.due_on ? formatCloseOutDay(decision.due_on, now) : null;
    const driver = payDecisionDriverName(inspection, decision.driver_uuid);
    return {
      uuid: decision.uuid,
      title: decision.kind_label,
      sub:
        [
          formatPayDecisionAmount(decision.amount, decision.direction),
          due ? `due ${due}` : null,
          driver,
          decision.review_reason,
        ]
          .filter(Boolean)
          .join(" · ") || "—",
      tone: PAY_DECISION_STATUS_TONE[decision.status] ?? "muted",
      statusLabel: decision.status_label,
    };
  });

export interface PayCloseoutStepView extends StandingItem {
  pill: { label: string; tone: SafetyTone };
}

export interface PayCloseoutView {
  /** The card's chip ("Open" / "Done"); null when there's nothing to close out. */
  chip: { label: string; tone: SafetyTone } | null;
  /** The panel's lead line ("2 of 3 steps done"). */
  line: string;
  items: PayCloseoutStepView[];
}

const PAY_STEP_TONE: Record<string, SafetyTone> = {
  open: "warning",
  done: "success",
  not_needed: "muted",
};

const PAY_STEP_PILL_LABEL: Record<string, string> = {
  open: "Open",
  done: "Done",
  not_needed: "Not needed",
};

/**
 * Pay close-out (handoff 12 §5, Part 3 S1.8): report certified, driver
 * informed, pay decided — each step a dot row with its own "Open / Done / Not
 * needed" pill, never the §36 panel's progress bar or step chip, so the two
 * close-outs read as unrelated lists even stacked in the same column. The pill
 * alone says a step's state (no second "Done" under it); an open step's line
 * is its due date. "x of y steps done" counts only the steps that are needed.
 */
export const payCloseoutView = (
  closeout: PayCloseout | null | undefined,
  now: Date = new Date(),
): PayCloseoutView => {
  const steps = closeout?.steps ?? [];
  if (!closeout || steps.length === 0) {
    return { chip: null, line: "No pay close-out for this inspection.", items: [] };
  }
  const needed = steps.filter((step) => step.state !== "not_needed");
  const done = needed.filter((step) => step.state === "done").length;
  return {
    chip:
      closeout.state === "done"
        ? { label: "Done", tone: "success" }
        : { label: "Open", tone: "warning" },
    line:
      closeout.state === "done"
        ? "Pay closed out"
        : `${done} of ${plural(needed.length, "step", "steps")} done`,
    items: steps.map((step) => {
      const tone = PAY_STEP_TONE[step.state] ?? "muted";
      return {
        key: step.key,
        title: step.label,
        sub:
          step.state === "open" && step.due_on
            ? `Due ${formatCloseOutDay(step.due_on, now)}`
            : undefined,
        tone,
        pill: { label: PAY_STEP_PILL_LABEL[step.state] ?? titleCase(step.state), tone },
      };
    }),
  };
};
