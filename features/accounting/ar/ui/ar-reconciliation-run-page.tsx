"use client";

import { useArReconciliationQuery } from "../hooks/use-ar-reconciliation-query";
import { ArReconciliationDetailPage } from "./ar-reconciliation-detail-page";
import { ArReconciliationReviewPage } from "./ar-reconciliation-review-page";

export interface ArReconciliationRunPageProps {
  runUuid: string;
  onBack: () => void;
}

/**
 * One reconciliation run, as its state calls for: a draft is still being reviewed
 * (matching vs unmatched, "Finalize"); a posted run is its summary. Posting swaps one for
 * the other in place — the post response lands in the run's cache.
 */
export function ArReconciliationRunPage({ runUuid, onBack }: ArReconciliationRunPageProps) {
  const { data: run } = useArReconciliationQuery(runUuid);

  if (run?.status === "draft") return <ArReconciliationReviewPage run={run} onBack={onBack} />;
  // Posted, loading or not found — the summary page owns those states.
  return <ArReconciliationDetailPage runUuid={runUuid} onBack={onBack} />;
}
