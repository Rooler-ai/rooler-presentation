import type { DataQsRequestRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { IconAlertTriangle } from "@/shared/ui/icons";

import { contestedCodesLine, dataqsGroundsLabel, missingEvidence } from "../../lib/dataqs";
import { DataQsStatusPill } from "./dataqs-status-pill";

/** One request as a button row: grounds, status, contested codes, dates, missing files. */
export function DataQsRequestRow({
  request,
  onOpen,
}: {
  request: DataQsRequestRead;
  onOpen: () => void;
}) {
  const missing = missingEvidence(request).length;
  const codes = contestedCodesLine(request);
  const dates = [
    request.dataqs_request_number ? `No. ${request.dataqs_request_number}` : null,
    request.filed_at ? `Filed ${formatDate(request.filed_at)}` : null,
    request.resolved_at ? `Resolved ${formatDate(request.resolved_at)}` : null,
    request.filed_at ? null : `Drafted ${formatDate(request.created_at)}`,
  ].filter(Boolean);

  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full cursor-pointer flex-col gap-0.5 px-3 py-2.5 text-left hover:bg-surface-secondary"
    >
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0 text-sm font-semibold text-label">
          {dataqsGroundsLabel(request.grounds)}
        </span>
        <DataQsStatusPill status={request.status} />
      </span>
      {codes ? <span className="text-sm text-label-secondary">{codes}</span> : null}
      <span className="text-xs/5 text-label-tertiary">{dates.join(" · ")}</span>
      {request.outcome_notes ? (
        <span className="line-clamp-2 text-xs/5 text-label-secondary">{request.outcome_notes}</span>
      ) : null}
      {missing > 0 ? (
        <span className="flex items-center gap-1 text-xs/5 text-accent-orange">
          <IconAlertTriangle className="size-3.5 shrink-0" aria-hidden />
          {missing === 1 ? "1 file missing" : `${missing} files missing`}
        </span>
      ) : null}
    </button>
  );
}
