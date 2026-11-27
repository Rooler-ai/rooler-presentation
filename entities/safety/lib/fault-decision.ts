import { isAxiosError } from "axios";

import type { FaultDecide, FaultRead } from "@/shared/api/generated/models";
import type { FaultDecisionFormValues } from "@/shared/schemas/fault-decision-form.schema";

import { formatLongDate } from "./dates";

/** A decision has been recorded (anything but `undetermined`). */
export const isFaultDecided = (fault: Pick<FaultRead, "decision">): boolean =>
  fault.decision !== "undetermined";

/** The dialog's starting values: the current decision to change, or a blank form with the default share. */
export const faultFormDefaults = (fault: FaultRead): FaultDecisionFormValues => {
  const decided = isFaultDecided(fault);
  const share = decided && fault.share_percent ? fault.share_percent : fault.default_share_percent;
  return {
    decision: decided ? (fault.decision as Exclude<FaultRead["decision"], "undetermined">) : "",
    basis: decided ? [...(fault.basis ?? [])] : [],
    note: decided ? (fault.note ?? "") : "",
    share_percent: share ? String(share) : "",
    reason: "",
    changing: decided,
  };
};

/** The checked values → `FaultDecide`: the share only for Shared, the reason only on a change. */
export const faultFormToBody = (values: FaultDecisionFormValues): FaultDecide => ({
  decision: values.decision === "" ? null : values.decision,
  basis: values.basis,
  note: values.note.trim(),
  share_percent: values.decision === "shared" ? Number(values.share_percent) : null,
  reason: values.changing ? values.reason.trim() : null,
});

export type FaultFormField = "decision" | "basis" | "note" | "share_percent" | "reason";
export type FaultServerError = { field: FaultFormField | "root"; message: string };

const FIELDS: readonly FaultFormField[] = ["decision", "basis", "note", "share_percent", "reason"];

/** The backend's sentences (handoff 11 §1) → the field each one is about. */
const fieldOfMessage = (message: string): FaultFormField | "root" => {
  const text = message.toLowerCase();
  if (text.includes("choose the decision")) return "decision";
  if (text.includes("based on")) return "basis";
  if (text.includes("record shows")) return "note";
  if (text.includes("driver’s part") || text.includes("driver's part")) return "share_percent";
  if (text.includes("decision changed")) return "reason";
  return "root";
};

/**
 * A 422 from `POST …/fault` as form errors: `detail` is the form's sentence
 * (a string) or Pydantic's `[{loc, msg}]`. Null for anything else — the
 * caller toasts it.
 */
export const faultServerErrors = (error: unknown): FaultServerError[] | null => {
  if (!isAxiosError(error) || error.response?.status !== 422) return null;
  const detail = (error.response.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail === "string" && detail.trim()) {
    return [{ field: fieldOfMessage(detail), message: detail }];
  }
  if (Array.isArray(detail)) {
    const errors = detail.flatMap((item): FaultServerError[] => {
      if (typeof item !== "object" || item === null) return [];
      const { loc, msg } = item as { loc?: unknown; msg?: unknown };
      if (typeof msg !== "string" || !msg.trim()) return [];
      const message = msg.replace(/^Value error,\s*/i, "");
      const key = Array.isArray(loc) ? loc.find((part) => FIELDS.includes(part as never)) : null;
      return [{ field: (key as FaultFormField | undefined) ?? fieldOfMessage(message), message }];
    });
    return errors.length ? errors : null;
  }
  return null;
};

/** "Rachel Kim · Oct 20, 2026" — who decided and when; "" when nobody has. */
export const faultDecidedLine = (fault: Pick<FaultRead, "decided_by" | "decided_at">): string =>
  [fault.decided_by?.label?.trim(), formatLongDate(fault.decided_at)].filter(Boolean).join(" · ");

/** "Decide by Oct 20, 2026" while undecided, "" otherwise or without a date. */
export const faultDueLine = (fault: Pick<FaultRead, "decision" | "due_on">): string => {
  if (isFaultDecided(fault) || !fault.due_on) return "";
  const day = formatLongDate(fault.due_on);
  return day ? `Decide by ${day}` : "";
};

/** The action that opens the dialog: "Decide fault" until a decision exists. */
export const faultActionLabel = (fault: Pick<FaultRead, "decision">): string =>
  isFaultDecided(fault) ? "Change decision" : "Decide fault";

/** The suggestion under the decision when Rooler proposes a recovery claim. */
export const FAULT_RECOVERY_LINE =
  "Not at fault and your equipment was damaged: claim the repair from the other side’s insurer.";
