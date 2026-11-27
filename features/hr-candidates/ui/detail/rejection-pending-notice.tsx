"use client";

import type { CaseDetailRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { IconAlertTriangle } from "@/shared/ui/icons";

import { ARCHIVE_REASON_LABEL } from "../../model/archive-reasons";
import { rejectionPendingOf, rejectionPendingText } from "../../model/rejection-pending";

const reasonLabelOf = (reason: string | null): string | null =>
  reason && reason in ARCHIVE_REASON_LABEL
    ? ARCHIVE_REASON_LABEL[reason as keyof typeof ARCHIVE_REASON_LABEL]
    : null;

/**
 * "Rejection pending" on the Pipeline tab: the adverse action notices of an
 * MVR / PSP / background-check rejection are running (`rejection_pending`).
 * The case stays in its stage meanwhile, and Archive / Mark withdrawn are
 * blocked — the final notice archives it.
 */
export function RejectionPendingNotice({ hiringCase }: { hiringCase: CaseDetailRead | undefined }) {
  const pending = rejectionPendingOf(hiringCase?.rejection_pending);
  if (!pending) return null;
  const { title, detail } = rejectionPendingText(
    pending,
    reasonLabelOf(pending.archive_reason),
    formatDate,
  );

  return (
    <section className="bg-surface p-3">
      <div
        role="status"
        className="flex items-start gap-2 rounded-2xl border border-line bg-surface-secondary p-3"
      >
        <IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-accent-orange" aria-hidden />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-sm/5 font-semibold text-label">{title}</p>
          <p className="text-sm/5 font-medium text-label-secondary">{detail}</p>
        </div>
      </div>
    </section>
  );
}
