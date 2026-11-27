import { Ban } from "lucide-react";

import type { EdiOpenRequestSummary } from "@/shared/api/generated/models";
import { EdiSetupRequestStatus } from "@/shared/api/generated/models";
import { WizardStepBar } from "@/shared/ui";
import { formatDate } from "@/shared/lib/format";

import { SETUP_REQUEST_LADDER, SETUP_REQUEST_STATUS_LABELS } from "../../model/status-labels";

export interface EdiSetupStatusLadderProps {
  request: EdiOpenRequestSummary;
}

/**
 * Progress view of the one open onboarding ask — this is what a customer
 * would otherwise email about weekly.
 */
export function EdiSetupStatusLadder({ request }: EdiSetupStatusLadderProps) {
  if (request.status === EdiSetupRequestStatus.rejected) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-xl border border-line bg-surface p-8 text-center">
        <Ban className="h-8 w-8 text-rose-600" />
        <div>
          <p className="text-base font-medium text-label">
            The request for {request.partner_name} was rejected
          </p>
          <p className="mt-1 text-sm text-label-secondary">
            Requested {formatDate(request.created_at)}. You can ask again with updated details.
          </p>
        </div>
      </div>
    );
  }

  // A request stuck in `requested`/`in_review` hasn't reached the ladder proper
  // yet — pin the rail to the first step rather than pass a key it doesn't have.
  const currentKey = SETUP_REQUEST_LADDER.includes(request.status)
    ? request.status
    : EdiSetupRequestStatus.requested;

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6 rounded-xl border border-line bg-surface p-8">
      <div className="text-center">
        <p className="text-base font-medium text-label">Onboarding {request.partner_name}</p>
        <p className="mt-1 text-sm text-label-secondary">
          Requested {formatDate(request.created_at)} — currently{" "}
          {SETUP_REQUEST_STATUS_LABELS[request.status].toLowerCase()}.
        </p>
      </div>
      <WizardStepBar
        steps={SETUP_REQUEST_LADDER.map((status) => ({
          key: status,
          label: SETUP_REQUEST_STATUS_LABELS[status],
        }))}
        current={currentKey}
        label={`${request.partner_name} onboarding progress`}
      />
    </div>
  );
}
