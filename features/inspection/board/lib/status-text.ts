import { formatMoney } from "@/shared/lib/format";
import type { InspectionViolationRead, SmsStrip, StatusLine } from "@/shared/api/generated/models";

import { formatBoardDay, formatBoardLongDay } from "./dates";
import { EMPTY_TEXT, type BoardText } from "./tone";

type Params = Record<string, unknown>;

const str = (params: Params, key: string): string | null => {
  const value = params[key];
  if (typeof value === "string" && value.trim()) return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
};

const num = (params: Params, key: string): number | null => {
  const value = params[key];
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
};

/** Whole-dollar money stays whole ("$150"), cents stay ("$185.50"). */
const money = (value: string | null): string => {
  if (value === null) return "";
  const parsed = Number(value);
  if (Number.isFinite(parsed) && Number.isInteger(parsed)) {
    return formatMoney(parsed).replace(/\.00$/, "");
  }
  return formatMoney(value);
};

/** `wrong_carrier` → "wrong carrier". */
const humanize = (value: string): string => value.replaceAll("_", " ");

/**
 * The row's second Result line, from `status_line {code, params}` (handoff 01,
 * design §5). `null` / an unknown code → empty: the cell keeps its height.
 */
export const statusLineText = (
  line: StatusLine | null | undefined,
  now: Date = new Date(),
): BoardText => {
  if (!line) return EMPTY_TEXT;
  const params: Params = line.params ?? {};
  const day = (key: string) => formatBoardDay(str(params, key), now);

  switch (line.code) {
    case "repairs_due": {
      const fixed = num(params, "fixed") ?? 0;
      const total = num(params, "total") ?? 0;
      const by = day("certify_by");
      return {
        text: `${fixed} of ${total} fixed${by ? ` · sign by ${by}` : ""}`,
        tone: "warning",
      };
    }
    case "sign_off_overdue":
      return { text: "Sign-off overdue", tone: "danger" };
    case "work_order_open_sign_now":
      return { text: "Work order open · sign now", tone: "danger" };
    case "not_on_fmcsa": {
      const days = num(params, "days");
      return {
        text: days === null ? "Not on FMCSA yet" : `Not on FMCSA after ${days} days`,
        tone: "warning",
      };
    }
    case "fixed_oos_disputed":
      return { text: "Fixed · OOS flag disputed", tone: "info" };
    case "dataqs_draft_ready":
      return { text: "DataQs draft ready", tone: "info" };
    case "dataqs_filed": {
      const on = day("filed_on");
      return { text: on ? `DataQs filed ${on}` : "DataQs filed", tone: "info" };
    }
    case "dataqs_denied": {
      const on = day("resolved_on");
      return { text: on ? `DataQs denied ${on}` : "DataQs denied", tone: "secondary" };
    }
    case "ticket_court": {
      const on = day("court_date");
      return { text: on ? `Ticket · court ${on}` : "Ticket · court date set", tone: "warning" };
    }
    case "ticket_paid": {
      const amount = money(str(params, "amount"));
      return { text: amount ? `Ticket paid · ${amount}` : "Ticket paid", tone: "secondary" };
    }
    case "removed_by_dataqs":
      return { text: "Removed by DataQs", tone: "success" };
    case "removed_by_court":
      return { text: "Removed by court", tone: "success" };
    case "fixed_and_signed":
      return { text: "Fixed and signed", tone: "success" };
    case "not_scored_by_sms":
      return { text: "Not scored by SMS", tone: "secondary" };
    default:
      return EMPTY_TEXT;
  }
};

/**
 * A violation card's status sentence, from `status {code, params}` (handoff 01
 * codes). The agency and the reasons in the mockup's samples are not sent
 * (G10), so the sentences go without them. Unknown → empty.
 */
export const violationStatusText = (
  status: StatusLine | null | undefined,
  now: Date = new Date(),
): BoardText => {
  if (!status) return EMPTY_TEXT;
  const params: Params = status.params ?? {};
  const day = (key: string) => formatBoardDay(str(params, key), now);

  switch (status.code) {
    case "removed_by_dataqs": {
      const on = day("removed_on");
      return {
        text: on ? `Removed on ${on} after a DataQs request.` : "Removed after a DataQs request.",
        tone: "success",
      };
    }
    case "removed_by_court": {
      const on = day("removed_on");
      return {
        text: on ? `Removed by the court on ${on}.` : "Removed by the court.",
        tone: "success",
      };
    }
    case "dataqs_drafted": {
      const grounds = str(params, "grounds");
      return {
        text: grounds ? `DataQs request drafted: ${humanize(grounds)}.` : "DataQs request drafted.",
        tone: "info",
      };
    }
    case "dataqs_filed": {
      const on = day("filed_on");
      return {
        text: `DataQs request filed${on ? ` ${on}` : ""}. It keeps counting until the state decides.`,
        tone: "info",
      };
    }
    case "dataqs_denied": {
      const on = day("resolved_on");
      return {
        text: `DataQs request denied${on ? ` ${on}` : ""}: the state kept it.`,
        tone: "secondary",
      };
    }
    case "ticket_court": {
      const on = day("court_date");
      return {
        text: `Ticketed.${on ? ` Court date ${on}.` : ""} If it’s dismissed, Rooler drafts the DataQs request.`,
        tone: "warning",
      };
    }
    case "ticket_paid": {
      const amount = money(str(params, "amount"));
      return { text: amount ? `Ticket paid · ${amount}.` : "Ticket paid.", tone: "secondary" };
    }
    case "repaired_oos_disputed": {
      const on = day("repaired_on");
      const dispute = str(params, "dispute_number");
      return {
        text: `Repaired${on ? ` ${on}` : ""}, report signed. The out-of-service flag is disputed${dispute ? ` (${dispute})` : ""}.`,
        tone: "info",
      };
    }
    case "repaired_signed": {
      const on = day("repaired_on");
      return { text: `Repaired${on ? ` ${on}` : ""}, report signed.`, tone: "success" };
    }
    case "repaired": {
      const on = day("repaired_on");
      return { text: `Repaired${on ? ` ${on}` : ""}.`, tone: "success" };
    }
    case "not_fixed": {
      const wo = str(params, "work_order_number");
      return wo
        ? { text: `Not fixed yet · work order ${wo}.`, tone: "warning" }
        : { text: "No repair on file.", tone: "danger" };
    }
    default:
      return EMPTY_TEXT;
  }
};

/** A violation card's math line, from `math {code, params}` (design §5). */
export const violationMathText = (math: StatusLine | null | undefined): BoardText => {
  if (!math) return EMPTY_TEXT;
  const params: Params = math.params ?? {};

  switch (math.code) {
    case "scored": {
      const severity = num(params, "severity");
      const oos = num(params, "oos_weight");
      const counted = num(params, "counted_weight");
      const weight = num(params, "time_weight");
      const points = num(params, "points");
      if (severity === null || weight === null || points === null) return EMPTY_TEXT;
      const oosPart =
        oos !== null && oos > 0 ? ` + ${oos} out of service = ${counted ?? severity + oos}` : "";
      return {
        text: `severity ${severity}${oosPart} × time weight ${weight} = ${points} points today`,
        tone: "warning",
      };
    }
    case "not_scored_by_sms":
      return {
        text: "Not scored by SMS: size and weight violations left the BASICs in 2010.",
        tone: "secondary",
      };
    case "removed":
      return { text: "Removed. It no longer counts.", tone: "secondary" };
    case "duplicate_code":
      return {
        text: "Counted once: the same code is on this inspection with a higher weight.",
        tone: "secondary",
      };
    case "not_on_fmcsa":
      return { text: "Counts once FMCSA posts it.", tone: "secondary" };
    default:
      return EMPTY_TEXT;
  }
};

/** The expanded row's "by BASIC" line under the SMS points figure. */
export const smsBasicsText = (
  sms: SmsStrip | null | undefined,
  recordSource: string | null | undefined,
): string => {
  const parts = (sms?.by_basic ?? [])
    .filter((item) => item.points > 0)
    .map((item) => `${item.basic_name ?? item.basic ?? "Other"} ${item.points}`);
  if (parts.length > 0) return parts.join(" · ");
  if (recordSource === "report_only" || sms?.counts === false) return "Not on FMCSA yet";
  return "No points";
};

/** The expanded row's time-weight line (design §3 "Weight line"). */
export const smsWeightText = (sms: SmsStrip | null | undefined): string => {
  if (!sms) return "";
  if (!sms.counts) return "Counts once FMCSA posts it.";
  const drops = sms.time_weight_drops_on ? formatBoardLongDay(sms.time_weight_drops_on) : null;
  const leaves = sms.ages_out_on ? formatBoardLongDay(sms.ages_out_on) : null;
  const leavesPart = leaves ? ` · leaves SMS on ${leaves}` : "";
  switch (sms.time_weight) {
    case 3:
      return `time weight 3 → 2${drops ? ` on ${drops}` : ""}${leavesPart}`;
    case 2:
      return `time weight 2 → 1${drops ? ` on ${drops}` : ""}${leavesPart}`;
    case 1:
      return `time weight 1${leavesPart}`;
    default:
      return "";
  }
};

/** A violation the server removed (DataQs or court): struck through. */
export const isViolationRemoved = (violation: InspectionViolationRead): boolean =>
  Boolean(violation.removed_at) || violation.math?.code === "removed";
