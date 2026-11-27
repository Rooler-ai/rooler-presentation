"use client";

import { useState } from "react";

import {
  FAULT_RECOVERY_LINE,
  FaultDecisionDialog,
  FaultDecisionRows,
  SafetyMainPanel,
  SafetySkeletonLine,
  faultActionLabel,
  safetyPanelButtonClass,
} from "@/entities/safety";
import type {
  ClaimDetailRead,
  ClaimUpdateCoverageKind,
  FaultCoverageRead,
} from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DetailSideCardRow, ScopedLink, showSuccessToast, TruncatedText } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";

import { useClaimIncidentFileQuery } from "../../hooks/use-claim-detail-queries";
import { useClaimFileDriverShareQuery } from "../../hooks/use-claim-main-queries";
import { usePatchClaim } from "../../hooks/use-claim-mutation";
import { chargeCapShareLine } from "../../lib/charge-retry";
import { COVERAGE_KIND_LABELS, coverageKindLabel } from "../../lib/claim-labels";
import { coverageLine, driverShareLine, fileShareLine } from "../../lib/claim-main";
import { reportWriteError } from "../../lib/write-errors";
import { ChoiceSelect } from "../primitives";

const ROW = "gap-2";
const LABEL = "w-30";

/**
 * Fault and coverage (Figma 5949:97374): 120px labels, the value 8px after.
 * The fault rows (Our fault decision, Based on, Decided by) are the claim's
 * incident file's decision — every claim of the file shows the same one —
 * and "Change decision" opens the shared dialog for `fault:decide` ("Fault
 * not decided" until then). Coverage comes from the claim. Driver's share is
 * the claim detail's `charge_cap` line first — every claim write refreshes
 * it, while the overview's `driver_share_line` can be stale — with "None:
 * money in is more than money out" when our cost is negative
 * (`chargeCapShareLine`), else the overview's; the incident file's own numbers for the
 * claim's coverage under it (the file page's `…/driver-share`). Under the
 * rows, the file's fault note and what the decision does (`fault_note`,
 * `decision_line`). Sized to its rows. A driver injury shows Back to driving
 * instead.
 */
export function FaultAndCoverage({
  claim,
  overview,
}: {
  claim: ClaimDetailRead;
  /** `GET …/overview` `fault_and_coverage`; null while it loads. */
  overview: FaultCoverageRead | null;
}) {
  const fileUuid = claim.incident_file_uuid ?? claim.incident?.file_uuid ?? null;
  const file = useClaimIncidentFileQuery(fileUuid);
  const share = useClaimFileDriverShareQuery(fileUuid);
  const fileShare = fileShareLine(claim, share.data);
  const faultNote = overview?.fault_note?.trim();
  const decisionLine = overview?.decision_line?.trim();
  const canDecide = useCan(PERMISSIONS.FAULT_DECIDE);
  const [open, setOpen] = useState(false);
  const fault = file.data?.fault?.asked ? file.data.fault : null;

  return (
    <SafetyMainPanel
      name="claim-main-fault"
      title="Fault and coverage"
      footer={
        fault && fileUuid && canDecide ? (
          <Button
            type="button"
            variant="outline"
            className={safetyPanelButtonClass}
            onClick={() => setOpen(true)}
          >
            {faultActionLabel(fault)}
          </Button>
        ) : null
      }
    >
      <div className="flex flex-col gap-1.5">
        {file.isLoading ? (
          <SafetySkeletonLine box="h-5" bar="h-3.5 w-2/3 rounded-md" />
        ) : fault?.decision === "undetermined" ? (
          // The empty line; "Decide fault" is the panel's foot button.
          <p className="text-sm/5 font-medium text-label-tertiary">Fault not decided</p>
        ) : fault ? (
          <FaultDecisionRows
            fault={fault}
            showNote={false}
            rowClassName={ROW}
            labelClassName={LABEL}
          />
        ) : null}
        <DetailSideCardRow label="Coverage" className={ROW} labelClassName={LABEL}>
          {/* A typed not-filed reason can run long: two lines, the rest on hover. */}
          <TruncatedText lines={2}>{coverageLine(claim)}</TruncatedText>
        </DetailSideCardRow>
        <CoverageKindRow claim={claim} />
        {claim.insurer_offer?.line ? (
          // Handoff 36: the insurer's offer from the Negotiation task, as the backend words it.
          <DetailSideCardRow label="Insurer’s offer" className={ROW} labelClassName={LABEL}>
            <TruncatedText lines={2}>{claim.insurer_offer.line}</TruncatedText>
          </DetailSideCardRow>
        ) : null}
        <DetailSideCardRow label="Driver’s share" className={ROW} labelClassName={LABEL}>
          <span className="flex flex-col gap-0.5">
            <span>
              {driverShareLine(
                claim,
                chargeCapShareLine(claim.charge_cap) ?? overview?.driver_share_line,
              )}
            </span>
            {fileShare ? <span className="text-xs/4 text-label-tertiary">{fileShare}</span> : null}
          </span>
        </DetailSideCardRow>
        {faultNote ? (
          <p className="pt-1 text-sm/5 break-words whitespace-pre-line text-label-secondary">
            {faultNote}
          </p>
        ) : null}
        {decisionLine ? <p className="text-sm/5 text-label-secondary">{decisionLine}</p> : null}
        {fault?.suggest_recovery_claim && fileUuid ? (
          <p className="pt-1 text-sm/5 text-label-secondary">
            {FAULT_RECOVERY_LINE}{" "}
            <ScopedLink
              href={`/safety/incident-files/${fileUuid}`}
              className="font-medium text-primary hover:underline"
            >
              Add a recovery claim
            </ScopedLink>
          </p>
        ) : null}
      </div>
      {fault && fileUuid && canDecide ? (
        <FaultDecisionDialog open={open} onOpenChange={setOpen} fileUuid={fileUuid} fault={fault} />
      ) : null}
    </SafetyMainPanel>
  );
}

/** A physical damage claim's only question: the truck or the trailer (handoff 12 §6–7). */
const PHYSICAL_DAMAGE_OPTIONS = (["physical_damage_truck", "physical_damage_trailer"] as const).map(
  (value) => ({ value, label: COVERAGE_KIND_LABELS[value] ?? value }),
);

const isPhysicalDamageClaim = (claim: ClaimDetailRead): boolean =>
  claim.claim_type === "physical_damage" ||
  (claim.coverage_kind ?? "").startsWith("physical_damage_");

/**
 * Part 3 S3's coverage kind (handoff 12 §6–7). Rooler derives it from the
 * claim's type; the only one a person answers is a physical damage claim's
 * truck-or-trailer (an old claim added before Rooler asked has none, and the
 * driver's share waits on it). With `claim:update` that answer is a select —
 * shown while unset and kept to change it later. Other claims show the kind
 * read-only, or nothing when it isn't set (a driver injury).
 */
function CoverageKindRow({ claim }: { claim: ClaimDetailRead }) {
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);
  // The driver's share is figured per coverage: the file and its decisions move too.
  const patch = usePatchClaim(claim.uuid, ["incident_files", "pay_decisions"]);
  const label = coverageKindLabel(claim.coverage_kind);

  if (!isPhysicalDamageClaim(claim)) {
    return label ? (
      <DetailSideCardRow label="Coverage kind" className={ROW} labelClassName={LABEL}>
        {label}
      </DetailSideCardRow>
    ) : null;
  }
  if (!canUpdate) {
    return (
      <DetailSideCardRow label="Damage to" className={ROW} labelClassName={LABEL}>
        {label ?? "Not set"}
      </DetailSideCardRow>
    );
  }
  return (
    <DetailSideCardRow label="Damage to" className={ROW} labelClassName={LABEL}>
      <ChoiceSelect
        ariaLabel="Damage to the truck or the trailer"
        value={claim.coverage_kind ?? ""}
        placeholder="Not set — truck or trailer?"
        options={PHYSICAL_DAMAGE_OPTIONS}
        onChange={(value) => {
          if (value === claim.coverage_kind) return;
          patch.mutate(
            { coverage_kind: value as ClaimUpdateCoverageKind },
            {
              onSuccess: () => showSuccessToast("Coverage saved"),
              onError: (error) => reportWriteError(error, "Couldn’t save the coverage"),
            },
          );
        }}
      />
    </DetailSideCardRow>
  );
}
