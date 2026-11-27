"use client";

import { ReportingBoundary, RoolerLoader, SegmentErrorFallback } from "@/shared/ui";

import { useLiabilityQuery } from "../hooks/use-liability";
import { LiabilityCheckCard } from "./liability/liability-check-card";
import { LiabilityMismatchNote, LiabilityPrefillCard } from "./liability/liability-coverage-notes";
import { LiabilityFilings } from "./liability/liability-filings";
import { LiabilityItems } from "./liability/liability-items";
import { LiabilityStateHeader } from "./liability/liability-state-header";

/**
 * Fleet › Insurance › Liability — the FMCSA liability watch (`docs/guides/fleet/07`): the state,
 * the open check and its two answers, the coverage filled in from FMCSA, the filings and the
 * open liability items, from one `GET /fleet/insurance/liability`.
 */
export function InsuranceLiabilityPanel() {
  return (
    <ReportingBoundary name="fleet-insurance-liability">
      <LiabilityPanelBody />
    </ReportingBoundary>
  );
}

function LiabilityPanelBody() {
  const query = useLiabilityQuery();

  if (query.isPending) {
    return (
      <div className="flex justify-center py-16">
        <RoolerLoader />
      </div>
    );
  }
  if (query.isError) {
    return (
      <SegmentErrorFallback
        description="We couldn't load the liability watch. Try again, and reload if it keeps happening."
        onReset={() => void query.refetch()}
      />
    );
  }

  const read = query.data;
  const items = read.items ?? [];

  return (
    <div className="flex flex-col gap-4">
      <LiabilityStateHeader read={read} />
      {read.check ? <LiabilityCheckCard check={read.check} /> : null}
      {read.coverage_prefill ? <LiabilityPrefillCard prefill={read.coverage_prefill} /> : null}
      {read.coverage_mismatch ? <LiabilityMismatchNote mismatch={read.coverage_mismatch} /> : null}
      {items.length > 0 ? <LiabilityItems items={items} /> : null}
      {read.carrier.watched ? (
        <LiabilityFilings
          filings={read.filings ?? []}
          cancellationFilingUuid={read.cancellation_filing_uuid}
        />
      ) : null}
    </div>
  );
}
