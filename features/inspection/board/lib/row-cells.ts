import type { EquipmentItem, InspectionListItem, StatusLine } from "@/shared/api/generated/models";

import { statusLineText } from "./status-text";
import { EMPTY_TEXT, type BoardText, type BoardTextTone } from "./tone";
import { capitalize } from "@/shared/lib/format";

const LINK_METHOD_LABELS: Record<string, string> = {
  eld_log: "ELD log",
  truck_assignment: "Truck assignment",
  driver_upload: "Driver upload",
  manual: "By a person",
};

/** How the driver was found (§33 link method) → the mockup's words; unknown → humanised. */
export const linkMethodLabel = (method: string | null | undefined): string => {
  if (!method) return "";
  const known = LINK_METHOD_LABELS[method];
  if (known) return known;
  const words = method.replaceAll("_", " ");
  return capitalize(words);
};

const MATCH_METHOD_LABELS: Record<string, string> = {
  vin: "VIN",
  plate: "plate",
  unit_number: "unit number",
};

/** `vin` → "VIN" (the "matched by …" phrases). Empty for `none` / unknown. */
export const matchMethodLabel = (method: string | null | undefined): string =>
  (method && MATCH_METHOD_LABELS[method]) || "";

/** `level_2` → 2; null when missing. */
export const levelNumber = (level: string | null | undefined): number | null => {
  const match = /(\d)$/.exec(level ?? "");
  return match ? Number(match[1]) : null;
};

/** The Level select's options: the mockup's labels for 1–3, the CVSA names for 4–6 (G1). */
export const LEVEL_FILTER_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "level_1", label: "Level 1 · full" },
  { value: "level_2", label: "Level 2 · walk-around" },
  { value: "level_3", label: "Level 3 · driver only" },
  { value: "level_4", label: "Level 4 · special study" },
  { value: "level_5", label: "Level 5 · vehicle only" },
  { value: "level_6", label: "Level 6 · enhanced" },
];

/** The expanded row's "Level" fact: "Level 1 · full inspection"; else the server's label. */
export const levelFactText = (
  level: string | null | undefined,
  serverLabel: string | null | undefined,
): string => {
  switch (level) {
    case "level_1":
      return "Level 1 · full inspection";
    case "level_2":
      return "Level 2 · walk-around";
    case "level_3":
      return "Level 3 · driver only";
    default: {
      const n = levelNumber(level);
      if (serverLabel) return n ? `Level ${n} · ${serverLabel}` : serverLabel;
      return n ? `Level ${n}` : "—";
    }
  }
};

/** The Result pill: clean (green), violations (amber), any out of service (red). */
export const resultPill = (
  item: Pick<
    InspectionListItem,
    "violation_count" | "out_of_service" | "oos_driver" | "oos_vehicle"
  >,
): BoardText => {
  const count = item.violation_count ?? 0;
  const oos = Boolean(item.out_of_service || item.oos_driver || item.oos_vehicle);
  if (count === 0 && !oos) return { text: "Clean", tone: "success" };
  const base = `${count} ${count === 1 ? "violation" : "violations"}`;
  // The list item carries the OOS flags, not a count (G11).
  return oos ? { text: `${base} · OOS`, tone: "danger" } : { text: base, tone: "warning" };
};

/** The driver as the board reads it: `name` (Driver) and `detail` (Driver match). */
export interface DriverCell {
  name: string;
  tone: BoardTextTone | "label";
  detail: string;
}

/**
 * The Driver and Driver match columns: a linked driver and how; "Needs a
 * person" with the open card's candidates (`candidateNames`, joined from the
 * attention queue — the list item has only the count, G12); "Not ours" for a
 * not-ours row.
 */
export const driverCell = (
  item: Pick<
    InspectionListItem,
    "record_source" | "first_driver" | "driver_link_method" | "match_candidates_count"
  >,
  candidateNames: readonly string[] = [],
): DriverCell => {
  if (item.record_source === "not_ours") {
    return { name: "Not ours", tone: "danger", detail: "No driver matches" };
  }
  const name = item.first_driver?.full_name?.trim();
  if (name) {
    return { name, tone: "label", detail: linkMethodLabel(item.driver_link_method) };
  }
  const count = item.match_candidates_count ?? 0;
  if (count > 0) {
    const firstNames = candidateNames.map((full) => full.trim().split(/\s+/)[0]).filter(Boolean);
    return {
      name: "Needs a person",
      tone: "attention",
      detail:
        firstNames.length > 0
          ? firstNames.join(" or ")
          : `${count} possible ${count === 1 ? "driver" : "drivers"}`,
    };
  }
  return { name: "—", tone: "secondary", detail: "No driver matches" };
};

/** An equipment row's "In your fleet" cell. */
export const equipmentFleetText = (unit: EquipmentItem): BoardText => {
  if (unit.match_method === "none") return { text: "Not in your fleet", tone: "danger" };
  const number =
    unit.matched_truck?.truck_number ??
    unit.matched_trailer?.trailer_number ??
    unit.company_unit_number ??
    "";
  const kind = unit.matched_trailer
    ? "Trailer"
    : unit.matched_truck
      ? "Truck"
      : unitKindLabel(unit.unit_kind);
  const how = matchMethodLabel(unit.match_method);
  return {
    text: `${kind}${number ? ` ${number}` : ""}${how ? ` · by ${how}` : ""}`,
    tone: "success",
  };
};

/** `truck` → "Truck"; anything else → "Unit". */
export const unitKindLabel = (kind: string | null | undefined): string => {
  if (kind === "truck") return "Truck";
  if (kind === "trailer") return "Trailer";
  return "Unit";
};

/** The OOS cell: who was put out of service, from the row's flags (the list has no count, G11). */
export const outOfServiceCell = (
  item: Pick<InspectionListItem, "out_of_service" | "oos_driver" | "oos_vehicle">,
): BoardText => {
  if (item.oos_driver && item.oos_vehicle) return { text: "Driver and vehicle", tone: "danger" };
  if (item.oos_driver) return { text: "Driver", tone: "danger" };
  if (item.oos_vehicle) return { text: "Vehicle", tone: "danger" };
  if (item.out_of_service) return { text: "Yes", tone: "danger" };
  return { text: "No", tone: "secondary" };
};

/** `status_line` codes that are about a DataQs request — the DataQs column, not Status. */
const DATAQS_STATUS_CODES = new Set([
  "dataqs_draft_ready",
  "dataqs_filed",
  "dataqs_denied",
  "removed_by_dataqs",
  "fixed_oos_disputed",
]);

/** Whether a `status_line` belongs in the DataQs column. */
export const isDataQsStatusLine = (line: StatusLine | null | undefined): boolean =>
  Boolean(line && DATAQS_STATUS_CODES.has(line.code));

const DATA_Q_TEXT: Partial<Record<string, BoardText>> = {
  yes: { text: "Filed", tone: "info" },
  pending: { text: "Pending", tone: "warning" },
};

/**
 * The DataQs cell: the row's DataQs status line when the server picked one
 * ("DataQs filed Oct 19", "Removed by DataQs"), else the report's own DataQ
 * answer (filed / pending); nothing when neither says anything.
 */
export const dataQsCell = (
  item: Pick<InspectionListItem, "status_line" | "data_q">,
  now: Date = new Date(),
): BoardText => {
  if (isDataQsStatusLine(item.status_line)) return statusLineText(item.status_line, now);
  return (item.data_q && DATA_Q_TEXT[item.data_q]) || EMPTY_TEXT;
};

/** The Status cell: the row's status line unless it is a DataQs one (that has its own column). */
export const statusCell = (
  item: Pick<InspectionListItem, "status_line">,
  now: Date = new Date(),
): BoardText =>
  isDataQsStatusLine(item.status_line) ? EMPTY_TEXT : statusLineText(item.status_line, now);

/**
 * Part 3 S1.8 (handoff `12-inspection-pay-and-driver-share.md` §5): the Pay
 * close-out column — `open` (amber, still owes a step) or `done` (green);
 * blank when the row has no pay close-out at all (no pay decisions apply).
 */
export const payCloseoutCell = (
  item: Pick<InspectionListItem, "pay_closeout_state">,
): BoardText => {
  if (item.pay_closeout_state === "done") return { text: "Done", tone: "success" };
  if (item.pay_closeout_state === "open") return { text: "Open", tone: "warning" };
  return EMPTY_TEXT;
};
