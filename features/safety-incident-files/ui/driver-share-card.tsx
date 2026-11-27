"use client";

import { useState, type ReactNode } from "react";

import { SafetyFactRow, SafetyMainPanel } from "@/entities/safety";
import type { ClaimUpdateCoverageKind, CoverageShareRead } from "@/shared/api/generated/models";
import { getErrorMessage } from "@/shared/lib/errors";
import { formatMoney } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import { useSetClaimCoverageMutation } from "../hooks/use-incident-file-mutations";
import { useDriverShareQuery } from "../hooks/use-incident-file-query";
import {
  driverShareCost,
  driverShareCoverageHeading,
  driverShareLimit,
  driverShareOwes,
  driverSharePercent,
  driverShareSubtitle,
} from "../lib/driver-share";

/** The queue's dialog param (`PAY_DECISION_PARAM` in safety-pay-decisions — a feature this one can't import). */
const payDecisionHref = (decisionUuid: string) =>
  `/safety/pay-decisions?decision=${encodeURIComponent(decisionUuid)}`;

const claimHref = (claimUuid: string) => `/safety/claims/${claimUuid}`;

const LINK_CLASS =
  "w-fit text-xs font-medium text-primary underline underline-offset-2 hover:no-underline";

/**
 * "Driver’s share" (handoff 12 §6): what the driver owes for this incident,
 * per coverage — our cost so far (a negative one flagged), the deductible and
 * where it came from, the most you can charge (our cost up to the cap — the
 * claim page's "Charge the driver" words) and what's already approved — plus a prompt to say truck or trailer on any
 * physical damage claim Rooler can't share yet, and links to the file's pay
 * decisions on Safety › Pay decisions. A full-width panel of the file's Main
 * tab. `pay_decision:read`; renders nothing — not even its panel — for anyone
 * without it, or once loaded with nothing to show (no coverage, no prompt, no
 * decision), so it never sits in a row of two.
 */
export function DriverShareCard({ fileUuid }: { fileUuid: string }) {
  const canRead = useCan(PERMISSIONS.PAY_DECISION_READ);
  const query = useDriverShareQuery(fileUuid, canRead);

  if (!canRead) return null;

  if (query.isPending) {
    return (
      <DriverShareSection>
        <Skeleton aria-busy className="h-32 rounded-xl" />
      </DriverShareSection>
    );
  }
  if (query.isError) {
    return (
      <DriverShareSection>
        <p className="text-label-secondary">{getErrorMessage(query.error)}</p>
      </DriverShareSection>
    );
  }

  const data = query.data;
  const missing = data.claims_missing_coverage ?? [];
  const decisions = data.decision_uuids ?? [];
  if (data.coverages.length === 0 && missing.length === 0 && decisions.length === 0) return null;

  const note = driverShareSubtitle(data);

  return (
    <DriverShareSection note={note ?? undefined}>
      <div className="flex flex-col gap-3">
        {data.incident_cap ? (
          <p className="text-label-secondary">
            Capped at {formatMoney(data.incident_cap)} for this incident, all coverages together.
          </p>
        ) : null}
        {data.coverages.length > 0 ? (
          <div className="grid gap-2 @3xl:grid-cols-2">
            {data.coverages.map((coverage) => (
              <CoverageBlock
                key={coverage.coverage_kind}
                coverage={coverage}
                companyFault={data.company_fault}
              />
            ))}
          </div>
        ) : null}
        {missing.map((claimUuid) => (
          <MissingCoverageRow key={claimUuid} claimUuid={claimUuid} />
        ))}
        {decisions.length > 0 ? <DecisionLinks decisionUuids={decisions} /> : null}
      </div>
    </DriverShareSection>
  );
}

/** The panel (18px title, the note under it), shared by the loading, error and loaded states. */
function DriverShareSection({ note, children }: { note?: string; children: ReactNode }) {
  return (
    <SafetyMainPanel name="incident-file-driver-share" title="Driver’s share" grow>
      <div className="flex flex-col gap-3 text-[13px]/5 text-label">
        {note ? <p className="text-label-secondary">{note}</p> : null}
        {children}
      </div>
    </SafetyMainPanel>
  );
}

/** The file's pay decisions, each opening its dialog on Safety › Pay decisions. */
function DecisionLinks({ decisionUuids }: { decisionUuids: string[] }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span className="text-xs text-label-secondary">Decided on Safety › Pay decisions:</span>
      {decisionUuids.map((uuid, index) => (
        <ScopedLink key={uuid} href={payDecisionHref(uuid)} className={LINK_CLASS}>
          {decisionUuids.length === 1 ? "Open the pay decision" : `Pay decision ${index + 1}`}
        </ScopedLink>
      ))}
    </div>
  );
}

function CoverageBlock({
  coverage,
  companyFault,
}: {
  coverage: CoverageShareRead;
  companyFault: string;
}) {
  const owes = driverShareOwes(coverage, companyFault);
  const cost = driverShareCost(coverage.company_cost);
  const limit = driverShareLimit(coverage);
  // The server's note ("Fault not decided"…) shows under the rows unless the "Owes" line already says it.
  const noteText = coverage.note?.trim();
  const noteShown = noteText && noteText !== owes ? noteText : null;
  const claims = coverage.claim_uuids ?? [];

  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-line bg-surface-card px-3 py-2.5">
      <h3 className="text-sm/5 font-semibold text-label">
        {driverShareCoverageHeading(coverage.coverage_label)}
      </h3>
      <dl className="flex flex-col">
        <SafetyFactRow label="Our cost so far">
          {cost.note ? (
            <span className="flex flex-col items-end gap-0.5 text-accent-orange">
              <span>{cost.text}</span>
              <span className="text-xs font-normal">{cost.note}</span>
            </span>
          ) : (
            cost.text
          )}
        </SafetyFactRow>
        <SafetyFactRow label="Deductible">
          <span className="flex flex-col items-end gap-0.5">
            <span>{formatMoney(coverage.deductible)}</span>
            {coverage.deductible_label ? (
              <span className="text-xs font-normal text-label-tertiary">
                {coverage.deductible_label}
              </span>
            ) : null}
          </span>
        </SafetyFactRow>
        <SafetyFactRow label="Most you can charge">
          <span className="flex flex-col items-end gap-0.5">
            <span>{limit.text}</span>
            <span className="text-xs font-normal text-label-tertiary">{limit.caption}</span>
          </span>
        </SafetyFactRow>
        <SafetyFactRow label="Driver’s share">
          {driverSharePercent(coverage.share_percent)}
        </SafetyFactRow>
        <SafetyFactRow label="At fault">{driverSharePercent(coverage.fault_percent)}</SafetyFactRow>
        <SafetyFactRow label="Owes" strong>
          {owes}
        </SafetyFactRow>
        <SafetyFactRow label="Approved" last>
          {formatMoney(coverage.approved)}
        </SafetyFactRow>
      </dl>
      {noteShown ? <p className="text-xs text-label-tertiary">{noteShown}</p> : null}
      {claims.length > 0 ? (
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {claims.map((claimUuid, index) => (
            <ScopedLink key={claimUuid} href={claimHref(claimUuid)} className={LINK_CLASS}>
              {claims.length === 1 ? "Open the claim" : `Claim ${index + 1}`}
            </ScopedLink>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * A physical-damage claim Rooler can't share yet (handoff 12 §6): fix it with
 * `PATCH /safety/claims/{uuid}` `{coverage_kind}` — truck or trailer.
 */
function MissingCoverageRow({ claimUuid }: { claimUuid: string }) {
  const setCoverage = useSetClaimCoverageMutation();
  const [picked, setPicked] = useState<ClaimUpdateCoverageKind | null>(null);

  const fix = (coverageKind: NonNullable<ClaimUpdateCoverageKind>) => {
    setPicked(coverageKind);
    setCoverage.mutate(
      { claimUuid, coverageKind },
      {
        onSuccess: () => showSuccessToast("Saved. Rooler can now figure the driver’s share."),
        onError: (error) => {
          setPicked(null);
          showApiErrorToast(error, "Couldn’t save the coverage.");
        },
      },
    );
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-line px-3 py-2.5">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-label">
          Say whether this physical damage claim is for the truck or the trailer.
        </p>
        <ScopedLink href={claimHref(claimUuid)} className={LINK_CLASS}>
          Open the claim
        </ScopedLink>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button
          type="button"
          variant="outline"
          className="h-8 rounded-[10px] border-line px-3 shadow-none"
          disabled={setCoverage.isPending}
          onClick={() => fix("physical_damage_truck")}
        >
          {setCoverage.isPending && picked === "physical_damage_truck" ? "Saving…" : "Truck"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-8 rounded-[10px] border-line px-3 shadow-none"
          disabled={setCoverage.isPending}
          onClick={() => fix("physical_damage_trailer")}
        >
          {setCoverage.isPending && picked === "physical_damage_trailer" ? "Saving…" : "Trailer"}
        </Button>
      </div>
    </div>
  );
}
