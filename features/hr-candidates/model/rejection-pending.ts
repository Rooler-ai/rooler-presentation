import type { RejectionPendingRead } from "@/shared/api/generated/models";

/**
 * `CaseDetailRead.rejection_pending` — set while the adverse action notices of
 * an MVR / PSP / background-check rejection run (backend
 * `app/hr/hiring/queries/archive_extras.py`). The optional fields are
 * normalised to `null`.
 */
export type RejectionPending = Required<
  Pick<RejectionPendingRead, "adverse_action_uuid" | "status">
> & {
  /** The reason the final notice archives the case with (`null` = from the check type). */
  archive_reason: NonNullable<RejectionPendingRead["archive_reason"]> | null;
  pre_notice_sent_at: string | null;
  waiting_until: string | null;
};

/** The value with its optional fields as `null`, or `null` when nothing is pending. */
export function rejectionPendingOf(
  value: RejectionPendingRead | null | undefined,
): RejectionPending | null {
  if (!value) return null;
  return {
    adverse_action_uuid: value.adverse_action_uuid,
    status: value.status,
    archive_reason: value.archive_reason ?? null,
    pre_notice_sent_at: value.pre_notice_sent_at ?? null,
    waiting_until: value.waiting_until ?? null,
  };
}

/**
 * The notice's two lines: where the notices are, and what the final notice
 * does. `formatDate` is passed in so the copy stays a pure function.
 */
export function rejectionPendingText(
  pending: RejectionPending,
  reasonLabel: string | null,
  formatDate: (value: string | null | undefined) => string,
): { title: string; detail: string } {
  const where =
    pending.status === "draft"
      ? "Adverse action started. Nothing has been sent to the candidate yet."
      : [
          pending.pre_notice_sent_at
            ? `Pre-adverse notice sent ${formatDate(pending.pre_notice_sent_at)}.`
            : "Pre-adverse notice sent.",
          pending.waiting_until ? `Waiting until ${formatDate(pending.waiting_until)}.` : null,
        ]
          .filter(Boolean)
          .join(" ");
  const archive = reasonLabel
    ? `The case is archived as ${reasonLabel} when the final notice goes out.`
    : "The case is archived when the final notice goes out.";
  return { title: "Rejection pending", detail: `${where} ${archive}` };
}
