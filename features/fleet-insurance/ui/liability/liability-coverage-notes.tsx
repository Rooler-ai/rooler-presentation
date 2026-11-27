"use client";

import { useState } from "react";

import type {
  LiabilityCoverageMismatch,
  LiabilityCoveragePrefill,
} from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { IconAlertTriangle, IconShieldTick } from "@/shared/ui/icons";

import { useCoveragesQuery } from "../../hooks/use-coverages";
import type { ConfirmableCoverage } from "../../lib/coverages-form";
import { CoverageConfirmDialog } from "../coverages/coverage-confirm-dialog";
import { LiabilityField, LiabilitySection } from "./liability-ui";

/** "Filled in from FMCSA" — the coverage Rooler created from the filing, waiting to be confirmed. */
export function LiabilityPrefillCard({ prefill }: { prefill: LiabilityCoveragePrefill }) {
  const canConfirm = useCan(PERMISSIONS.CLAIM_UPDATE);
  const [confirming, setConfirming] = useState<ConfirmableCoverage | null>(null);
  const { coverage } = prefill;
  // The full coverage (shared cache with the Coverages tab) carries the claims
  // email, deductible and the FMCSA-filled notes the confirm form prefills;
  // the panel's ref is the fallback until it loads.
  const coverages = useCoveragesQuery();
  const full = coverages.data?.find((item) => item.uuid === coverage.uuid);

  return (
    <LiabilitySection title="Filled in from FMCSA" icon={IconShieldTick}>
      <div className="flex flex-col gap-3">
        <p className="text-sm text-label">{prefill.message}</p>
        <dl className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-3">
          <LiabilityField label="Insurer" value={coverage.insurer_name ?? "—"} />
          <LiabilityField label="Policy" value={coverage.policy_number ?? "—"} />
          <LiabilityField label="Effective from" value={formatDate(coverage.effective_from)} />
        </dl>
        {canConfirm ? (
          <div>
            <Button type="button" size="sm" onClick={() => setConfirming(full ?? coverage)}>
              Confirm
            </Button>
            <CoverageConfirmDialog
              coverage={confirming}
              onOpenChange={(next) => {
                if (!next) setConfirming(null);
              }}
            />
          </div>
        ) : (
          <p className="text-xs text-label-tertiary">
            Someone who can edit claims and insurance policies can confirm it.
          </p>
        )}
      </div>
    </LiabilitySection>
  );
}

/** The person's coverage names another policy than the filing in force — Rooler changes nothing. */
export function LiabilityMismatchNote({ mismatch }: { mismatch: LiabilityCoverageMismatch }) {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-accent-orange/40 bg-accent-orange/5 px-4 py-3">
      <IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-accent-orange" aria-hidden />
      <div className="flex min-w-0 flex-col gap-1 text-sm">
        <p className="text-label">{mismatch.message}</p>
        <p className="text-xs text-label-secondary">
          Rooler:{" "}
          {[mismatch.coverage.insurer_name, mismatch.coverage.policy_number]
            .filter(Boolean)
            .join(" · ") || "—"}
          {" · "}FMCSA:{" "}
          {[mismatch.filing.insurer_name, mismatch.filing.policy_number]
            .filter(Boolean)
            .join(" · ") || "—"}
        </p>
      </div>
    </div>
  );
}
