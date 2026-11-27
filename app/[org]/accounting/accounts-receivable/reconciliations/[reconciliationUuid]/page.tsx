"use client";

import { useCallback } from "react";
import { useParams, useSearchParams } from "next/navigation";

import { ArReconciliationRunPage } from "@/features/accounting/ar";
import { sanitizeFromParam } from "@/shared/lib";
import { useScopedRouter } from "@/shared/ui";

/**
 * One reconciliation run — reached from the Reconciliation tab's Number cell, or
 * straight after "New reconciliation" creates it.
 */
export default function ArReconciliationRoute() {
  const router = useScopedRouter();
  const { reconciliationUuid } = useParams<{ reconciliationUuid: string }>();
  const searchParams = useSearchParams();

  // Back returns to the exact list URL the run was opened from, filters included.
  const from = sanitizeFromParam(searchParams.get("from"));

  const goBack = useCallback(() => {
    router.push(from ?? "/accounting/accounts-receivable?tab=reconciliation");
  }, [from, router]);

  return (
    // Negative margins cancel the tenant shell's page padding — the design is full-bleed.
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      <ArReconciliationRunPage runUuid={reconciliationUuid} onBack={goBack} />
    </div>
  );
}
