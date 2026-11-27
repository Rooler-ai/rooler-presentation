import {
  ARCHIVE_REASON_GROUP_LABEL,
  ARCHIVE_REASON_LABEL,
  ARCHIVE_REASONS_BY_GROUP,
  NEVER_RESURFACE_REASONS,
} from "@/entities/hr-pipeline";
import { ArchiveReason } from "@/shared/api/generated/models";

export { ARCHIVE_REASON_GROUP_LABEL, ARCHIVE_REASON_LABEL } from "@/entities/hr-pipeline";

/**
 * A rejection based on these consumer reports goes through the adverse action
 * notices; the backend refuses them on a plain archive (409) and the final
 * notice archives the case itself. Disabled in the archive dialog.
 */
export const CONSUMER_REPORT_REASONS: ReadonlySet<ArchiveReason> = new Set<ArchiveReason>([
  ArchiveReason.mvr,
  ArchiveReason.psp,
  ArchiveReason.background_check,
]);

const WE_DECLINED = ARCHIVE_REASONS_BY_GROUP.we_declined;
const THEY_DECLINED = ARCHIVE_REASONS_BY_GROUP.they_declined;

/** The reasons of the "They declined" group (Mark withdrawn). */
export const THEY_DECLINED_REASONS: ReadonlySet<ArchiveReason> = new Set(THEY_DECLINED);

/**
 * Which reasons a dialog offers: `archive` (the candidate page's Archive) every
 * group, `reject` (a board card's Reject — the backend's `/reject` split) We
 * declined and Closed, `withdraw` (Mark withdrawn / Withdraw) They declined.
 */
export type ArchiveDialogMode = "archive" | "reject" | "withdraw";

export interface ArchiveReasonGroup {
  key: "we_declined" | "they_declined" | "closed";
  label: string;
  options: { value: ArchiveReason; label: string; disabled?: boolean }[];
  /** Why some options are disabled. */
  note?: string;
}

/** Why MVR, PSP and Background check can't be picked by hand. */
export const CONSUMER_REPORT_REASONS_NOTE =
  "MVR, PSP and Background check go through the adverse action notices: mark the check as fail on the Screening step, and the final notice archives the case.";

/**
 * The reasons offered by hand, in the backend's groups. MVR, PSP and Background
 * check are shown disabled (the backend refuses them with 409: the adverse
 * action archives the case). `no_response` is the automatic archive's and
 * `duplicate` the duplicates panel's Merge, so Closed offers Do not rehire only.
 */
export function archiveReasonGroups(mode: ArchiveDialogMode): ArchiveReasonGroup[] {
  const weDeclined: ArchiveReasonGroup = {
    key: "we_declined",
    label: ARCHIVE_REASON_GROUP_LABEL.we_declined,
    options: WE_DECLINED.map((value) => ({
      value,
      label: ARCHIVE_REASON_LABEL[value],
      ...(CONSUMER_REPORT_REASONS.has(value) ? { disabled: true } : {}),
    })),
    note: CONSUMER_REPORT_REASONS_NOTE,
  };
  const theyDeclined: ArchiveReasonGroup = {
    key: "they_declined",
    label: ARCHIVE_REASON_GROUP_LABEL.they_declined,
    options: THEY_DECLINED.map((value) => ({ value, label: ARCHIVE_REASON_LABEL[value] })),
  };
  const closed: ArchiveReasonGroup = {
    key: "closed",
    label: ARCHIVE_REASON_GROUP_LABEL.closed,
    options: [{ value: ArchiveReason.do_not_rehire, label: ARCHIVE_REASON_LABEL.do_not_rehire }],
  };
  if (mode === "withdraw") return [theyDeclined];
  if (mode === "reject") return [weDeclined, closed];
  return [weDeclined, theyDeclined, closed];
}

/** The reasons that need a note (the backend's `NOTE_REQUIRED_REASONS`). */
export const NOTE_REQUIRED_REASONS: ReadonlySet<string> = new Set<string>([
  ArchiveReason.declined_other,
  ArchiveReason.withdrew_other,
  ArchiveReason.do_not_rehire,
]);

/**
 * The reasons a person may NOT be re-engaged after — the backend's
 * `REENGAGEABLE_REASONS` is every reason but these. A deny set on purpose: a
 * masked reason (`required_check`) is not an `ArchiveReason` and stays
 * re-engageable.
 */
export const NOT_REENGAGEABLE_REASONS: ReadonlySet<string> = NEVER_RESURFACE_REASONS;
