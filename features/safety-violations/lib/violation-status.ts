import { format, isValid, parseISO } from "date-fns";

import type { SafetyTone } from "@/entities/safety";
import type { ViolationStatus } from "@/shared/api/generated/models";

export interface ViolationStatusText {
  text: string;
  /** The status colour of the Violations board (design §5); `muted` = secondary text. */
  tone: SafetyTone;
}

const parseDay = (value: unknown): Date | null => {
  if (typeof value !== "string" || !value) return null;
  const date = parseISO(value);
  return isValid(date) ? date : null;
};

/** "Oct 19", or "Oct 19, 2025" when the year isn't `today`'s. */
const shortDate = (value: unknown, today: Date): string | null => {
  const date = parseDay(value);
  if (!date) return null;
  return date.getFullYear() === today.getFullYear()
    ? format(date, "MMM d")
    : format(date, "MMM d, yyyy");
};

/** "Aug 12, 2025" — the year always (`Removed…`, `Leaves SMS…`). */
const longDate = (value: unknown): string | null => {
  const date = parseDay(value);
  return date ? format(date, "MMM d, yyyy") : null;
};

/** "{lead} {date}", or just the lead when the date is missing. */
const withDate = (lead: string, date: string | null, separator = " "): string =>
  date ? `${lead}${separator}${date}` : lead;

/**
 * A violation's `status` (handoff 02's own code list, not the inspection
 * codes) → the board's status text and colour. `today` decides when a short
 * date needs its year. An unknown code → null (the cell stays empty).
 */
export function violationStatusText(
  status: ViolationStatus | null | undefined,
  today: Date,
): ViolationStatusText | null {
  if (!status) return null;
  const params = status.params ?? {};
  const on = shortDate(params.on, today);

  switch (status.code) {
    case "removed": {
      const by = params.by === "court" ? "court" : "DataQs";
      return { text: withDate(`Removed by ${by}`, longDate(params.on), ", "), tone: "success" };
    }
    case "dataqs_draft":
      return params.not_ours === true
        ? { text: "Not our truck · DataQs draft", tone: "danger" }
        : { text: "DataQs draft", tone: "info" };
    case "dataqs_filed":
      return { text: withDate("DataQs filed", on), tone: "info" };
    case "dataqs_denied":
      return { text: withDate("DataQs denied", on), tone: "muted" };
    case "dataqs_accepted":
      return { text: withDate("DataQs accepted", on), tone: "success" };
    case "repaired":
      return params.oos_disputed === true
        ? { text: `${withDate("Repaired", on)} · OOS flag disputed`, tone: "info" }
        : { text: withDate("Repaired", on), tone: "success" };
    case "not_ours":
      return { text: "Not our truck", tone: "danger" };
    case "not_scored_by_sms":
      return { text: "Not scored by SMS", tone: "muted" };
    case "ticket_paid":
      return { text: "Ticket paid", tone: "muted" };
    case "ticket_dismissed":
      return { text: "Ticket dismissed", tone: "success" };
    case "ticket_reduced":
      return { text: "Ticket reduced", tone: "muted" };
    case "ticket_court":
      return {
        text: withDate("Ticket · court", shortDate(params.court_date, today)),
        tone: "warning",
      };
    case "not_repaired":
      return {
        text: withDate("Not repaired · sign by", shortDate(params.certify_by, today)),
        tone: "warning",
      };
    case "not_repaired_overdue":
      return { text: "Not repaired · sign-off overdue", tone: "danger" };
    case "leaves_sms":
      return { text: withDate("Leaves SMS", longDate(params.on)), tone: "muted" };
    default:
      return null;
  }
}
