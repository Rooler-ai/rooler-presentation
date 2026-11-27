/**
 * FMCSA liability watch — the panel's pure logic (`docs/guides/fleet/07-insurance-liability-watch.md`).
 * The backend sends these values as plain strings; they are typed once here, and every
 * label / tone / line the panel and the Safety · Compliance banner show is derived here.
 */
import type {
  LiabilityCheckRead,
  LiabilityFilingRead,
  LiabilityItemRead,
  LiabilityRead,
} from "@/shared/api/generated/models";
import { formatDate, formatMoney } from "@/shared/lib/format";

import type { InsuranceTone, LiabilityState } from "../model/types";

const LIABILITY_STATES: readonly LiabilityState[] = [
  "active",
  "cancellation_filed",
  "cancelled",
  "check",
  "missing",
  "lapsed",
  "not_watched",
];

/** The read's `state`, typed; an unknown value reads as `missing` (nothing known in force). */
export const liabilityState = (state: string | null | undefined): LiabilityState =>
  LIABILITY_STATES.includes(state as LiabilityState) ? (state as LiabilityState) : "missing";

/** `cancelled` and `lapsed` stop every unit, whatever the enforce switch says. */
export const isLiabilityBlocked = (state: LiabilityState): boolean =>
  state === "cancelled" || state === "lapsed";

export type LiabilitySkipReason = "no_usdot" | "private" | "no_authority";
export type LiabilityCheckReason = "filing_missing" | "no_coverage";
export type LiabilityCheckStatus = "open" | "active" | "lapsed";
export type LiabilityEndedHow = "cancelled" | "replaced" | "name_changed" | "transferred";
export type LiabilityItemRule =
  "liability_cancellation_filed" | "liability_filing_missing" | "no_active_liability";

export type SecondCheckResult =
  "on_file" | "none_on_file" | "not_configured" | "unavailable" | "not_found";

/** QCMobile's view recorded when the check opened — `second_check` is untyped in the schema. */
export interface LiabilitySecondCheck {
  source: string | null;
  checked_at: string | null;
  result: SecondCheckResult | null;
  bipd_on_file_usd: number | null;
  bipd_required: boolean | null;
}

const SECOND_CHECK_RESULTS: readonly SecondCheckResult[] = [
  "on_file",
  "none_on_file",
  "not_configured",
  "unavailable",
  "not_found",
];

const str = (value: unknown): string | null =>
  typeof value === "string" && value !== "" ? value : null;

/** Narrow the untyped `second_check` dict; null when absent or not an object. */
export const parseSecondCheck = (
  raw: LiabilityCheckRead["second_check"],
): LiabilitySecondCheck | null => {
  if (!raw || typeof raw !== "object") return null;
  const result = str(raw.result);
  const amount =
    typeof raw.bipd_on_file_usd === "number"
      ? raw.bipd_on_file_usd
      : typeof raw.bipd_on_file_usd === "string" && Number.isFinite(Number(raw.bipd_on_file_usd))
        ? Number(raw.bipd_on_file_usd)
        : null;
  return {
    source: str(raw.source),
    checked_at: str(raw.checked_at),
    result: SECOND_CHECK_RESULTS.includes(result as SecondCheckResult)
      ? (result as SecondCheckResult)
      : null,
    bipd_on_file_usd: amount,
    bipd_required: typeof raw.bipd_required === "boolean" ? raw.bipd_required : null,
  };
};

/** Whole dollars: "$750,000" (cents only when there are some). */
export const formatUsdAmount = (value: string | number | null | undefined): string => {
  const formatted = formatMoney(value);
  return formatted.endsWith(".00") ? formatted.slice(0, -3) : formatted;
};

/** QCMobile's answer as advice — never as the answer itself. */
export const secondCheckLine = (check: LiabilitySecondCheck): string => {
  switch (check.result) {
    case "on_file":
      return check.bipd_on_file_usd !== null
        ? `QCMobile shows ${formatUsdAmount(check.bipd_on_file_usd)} on file`
        : "QCMobile shows liability coverage on file";
    case "none_on_file":
      return check.bipd_required === false
        ? "QCMobile shows no liability coverage on file (it says none is required)"
        : "QCMobile shows no liability coverage on file";
    case "not_found":
      return "QCMobile doesn't know this USDOT number";
    case "unavailable":
      return "QCMobile couldn't be reached when the check opened";
    case "not_configured":
      return "QCMobile isn't set up, so it wasn't asked";
    default:
      return "QCMobile's answer couldn't be read";
  }
};

export const CHECK_REASON_LABEL: Record<LiabilityCheckReason, string> = {
  filing_missing: "No liability filing in force in FMCSA's files",
  no_coverage: "No active auto liability coverage in Rooler",
};

export const checkReasonLabel = (reason: string): string =>
  CHECK_REASON_LABEL[reason as LiabilityCheckReason] ?? reason;

export const CHECK_STATUS_LABEL: Record<LiabilityCheckStatus, string> = {
  open: "Waiting for an answer",
  active: "Answered: it's active",
  lapsed: "Answered: it lapsed",
};

export const CHECK_STATUS_TONE: Record<LiabilityCheckStatus, InsuranceTone> = {
  open: "warn",
  active: "info",
  lapsed: "bad",
};

export const checkStatus = (status: string): LiabilityCheckStatus =>
  status === "active" || status === "lapsed" ? status : "open";

export const ENDED_HOW_LABEL: Record<LiabilityEndedHow, string> = {
  cancelled: "Cancelled",
  replaced: "Replaced",
  name_changed: "Name changed",
  transferred: "Transferred",
};

export const endedHowLabel = (value: string | null | undefined): string | null =>
  value ? (ENDED_HOW_LABEL[value as LiabilityEndedHow] ?? value) : null;

/** Liability (BI&PD primary) filings first, then the ones in force, then the newest. */
export const sortFilings = (filings: readonly LiabilityFilingRead[]): LiabilityFilingRead[] =>
  [...filings].sort((a, b) => {
    if (a.liability !== b.liability) return a.liability ? -1 : 1;
    if (a.in_force !== b.in_force) return a.in_force ? -1 : 1;
    return (b.effective_on ?? "").localeCompare(a.effective_on ?? "");
  });

/** The date the cancellation takes effect: its filing's `cancellation_on`, else the item's `due_on`. */
export const cancellationDate = (read: LiabilityRead): string | null => {
  const filing = read.cancellation_filing_uuid
    ? read.filings?.find((f) => f.uuid === read.cancellation_filing_uuid)
    : undefined;
  if (filing?.cancellation_on) return filing.cancellation_on;
  const item = read.items?.find((i) => i.rule_key === "liability_cancellation_filed");
  return item?.due_on ?? null;
};

export interface LiabilityStateView {
  tone: InsuranceTone;
  title: string;
  body: string | null;
}

const BLOCKED_BODY =
  "Nothing can be dispatched: no truck, trailer or driver can be assigned until it's resolved. " +
  "This block is enforced even when “Enforce compliance blocks” is off.";

/** The header line for the read's state. */
export const liabilityStateView = (read: LiabilityRead): LiabilityStateView => {
  const state = liabilityState(read.state);
  switch (state) {
    case "active":
      return {
        tone: "ok",
        title: "Liability filing in force",
        body: "FMCSA's files show a liability (BI&PD) filing in force for this company.",
      };
    case "cancellation_filed": {
      const date = cancellationDate(read);
      return {
        tone: "warn",
        title: date
          ? `Cancellation filed — every unit is blocked from ${formatDate(date)}`
          : "Cancellation filed — every unit will be blocked from its date",
        body:
          "The insurer filed a cancellation with FMCSA. From that date nothing can be dispatched, " +
          "even when compliance blocks are off. It clears when the files show another liability filing in force.",
      };
    }
    case "cancelled":
      return { tone: "bad", title: "Liability insurance cancelled", body: BLOCKED_BODY };
    case "lapsed":
      return { tone: "bad", title: "No active liability insurance", body: BLOCKED_BODY };
    case "check":
      return {
        tone: "warn",
        title: "Check the liability filing",
        body: "Rooler can't see a liability filing in force. Tell it whether the coverage is active or lapsed. Nothing is blocked while you check.",
      };
    case "missing":
      return {
        tone: "muted",
        title: "No liability filing found yet",
        body: "Rooler hasn't finished reading FMCSA's insurance files for this company. Check back after the next daily read.",
      };
    case "not_watched": {
      const noAuthority = read.carrier.skip_reason === "no_authority";
      return {
        tone: "muted",
        title: "Liability filing not watched",
        body: noAuthority
          ? `${read.carrier.skip_message ?? "No MC number is known for this company."} Add the MC number to the company profile to start the watch.`
          : (read.carrier.skip_message ?? "Rooler doesn't watch this company's liability filing."),
      };
    }
  }
};

/** "Last read of FMCSA's files …" — from `last_sync`. */
export const lastSyncLine = (sync: LiabilityRead["last_sync"]): string => {
  if (!sync.initial_load_completed_at) {
    return sync.initial_load_error
      ? "The first read of FMCSA's files failed — Rooler retries on the next daily run."
      : "The first read of FMCSA's files hasn't finished yet.";
  }
  if (sync.changes_error || sync.changes_status === "failed") {
    return "The last read of FMCSA's files failed — Rooler retries on the next daily run.";
  }
  if (sync.changes_finished_at) {
    return `FMCSA's files last read ${formatDate(sync.changes_finished_at)}.`;
  }
  return `FMCSA's files first read ${formatDate(sync.initial_load_completed_at)}.`;
};

/** "Blocks from {due_on}" for a cancellation before its date; the due date otherwise. */
export const itemDueLine = (item: LiabilityItemRead, today: string): string | null => {
  if (!item.due_on) return null;
  if (item.rule_key === "liability_cancellation_filed" && !item.blocking && item.due_on > today) {
    return `Blocks from ${formatDate(item.due_on)}`;
  }
  return `Due ${formatDate(item.due_on)}`;
};

export interface LiabilityBannerLine {
  key: string;
  tone: InsuranceTone;
  text: string;
}

/** Lines for the Safety · Compliance banner — empty when there is nothing to tell. */
export const liabilityBannerLines = (read: LiabilityRead): LiabilityBannerLine[] => {
  const state = liabilityState(read.state);
  const items = read.items ?? [];
  switch (state) {
    case "cancellation_filed":
    case "cancelled":
    case "lapsed":
    case "check": {
      const view = liabilityStateView(read);
      const text = isLiabilityBlocked(state)
        ? `${view.title} — nothing can be dispatched`
        : view.title;
      return [{ key: state, tone: view.tone, text }];
    }
    default:
      return items.map((item) => ({
        key: item.uuid,
        tone: item.blocking ? "bad" : "warn",
        text: item.title,
      }));
  }
};
