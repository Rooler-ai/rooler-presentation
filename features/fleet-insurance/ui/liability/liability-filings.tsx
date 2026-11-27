"use client";

import type { LiabilityFilingRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { IconFile05 } from "@/shared/ui/icons";

import { endedHowLabel, formatUsdAmount, sortFilings } from "../../lib/liability";
import { LiabilityChip, LiabilityField, LiabilityPill, LiabilitySection } from "./liability-ui";

/** The filings as FMCSA lists them — liability (BI&PD primary) ones first. */
export function LiabilityFilings({
  filings,
  cancellationFilingUuid,
}: {
  filings: readonly LiabilityFilingRead[];
  cancellationFilingUuid: string | null | undefined;
}) {
  const sorted = sortFilings(filings);
  return (
    <LiabilitySection
      title="Filings with FMCSA"
      icon={IconFile05}
      aside={
        <span className="text-xs text-label-tertiary">
          {filings.length.toLocaleString("en-US")}
        </span>
      }
    >
      {sorted.length === 0 ? (
        <p className="py-2 text-sm text-label-secondary">
          FMCSA’s files show no insurance filings.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {sorted.map((filing) => (
            <FilingCard
              key={filing.uuid}
              filing={filing}
              isCancellation={filing.uuid === cancellationFilingUuid}
            />
          ))}
        </div>
      )}
    </LiabilitySection>
  );
}

function FilingCard({
  filing,
  isCancellation,
}: {
  filing: LiabilityFilingRead;
  isCancellation: boolean;
}) {
  const ended = endedHowLabel(filing.ended_how);
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-lg border border-line px-3 py-3",
        isCancellation && "border-accent-orange/40 bg-accent-orange/5",
        !filing.liability && "opacity-80",
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-label">
          {filing.insurer_name ?? "Unknown insurer"}
        </span>
        {filing.coverage_type ? <LiabilityChip>{filing.coverage_type}</LiabilityChip> : null}
        {filing.liability ? <LiabilityChip>Liability</LiabilityChip> : null}
        <span className="ml-auto flex items-center gap-2">
          {ended ? <LiabilityPill tone="muted">{ended}</LiabilityPill> : null}
          {filing.in_force ? (
            <LiabilityPill tone="ok">In force</LiabilityPill>
          ) : (
            <LiabilityPill tone="muted">Not in force</LiabilityPill>
          )}
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
        <LiabilityField label="Policy" value={filing.policy_number ?? "—"} />
        <LiabilityField label="Amount" value={formatUsdAmount(filing.coverage_amount)} />
        <LiabilityField label="Effective" value={formatDate(filing.effective_on)} />
        <LiabilityField label="Cancellation" value={formatDate(filing.cancellation_on)} />
        <LiabilityField label="Docket" value={filing.docket_number ?? "—"} />
        <LiabilityField label="Last seen" value={formatDate(filing.last_seen_at)} />
      </dl>
    </div>
  );
}
