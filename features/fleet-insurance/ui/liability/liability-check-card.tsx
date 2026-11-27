"use client";

import { useState } from "react";

import type { LiabilityCheckRead } from "@/shared/api/generated/models";
import { formatDateTime } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconClipboardCheck, IconInfoCircle } from "@/shared/ui/icons";

import { useAnswerLiabilityCheckMutation } from "../../hooks/use-liability";
import {
  CHECK_STATUS_LABEL,
  CHECK_STATUS_TONE,
  checkReasonLabel,
  checkStatus,
  parseSecondCheck,
  secondCheckLine,
} from "../../lib/liability";
import { LiabilityActiveDialog } from "./liability-active-dialog";
import { LiabilityField, LiabilityPill, LiabilitySection } from "./liability-ui";

/** The open check a person answers: "It's active" or "It lapsed" — changeable while it's live. */
export function LiabilityCheckCard({ check }: { check: LiabilityCheckRead }) {
  const canManage = useCan(PERMISSIONS.FLEET_INSURANCE_MANAGE);
  const answer = useAnswerLiabilityCheckMutation();
  const [activeOpen, setActiveOpen] = useState(false);
  const [lapsedOpen, setLapsedOpen] = useState(false);

  const status = checkStatus(check.status);
  const second = parseSecondCheck(check.second_check);
  const coverage = check.coverage
    ? [check.coverage.insurer_name, check.coverage.policy_number].filter(Boolean).join(" · ")
    : null;

  const confirmLapsed = () => {
    answer.mutate(
      { checkUuid: check.uuid, data: { answer: "lapsed" } },
      {
        onSuccess: () => {
          showSuccessToast("Recorded: the liability insurance lapsed. Every unit is blocked.");
          setLapsedOpen(false);
        },
      },
    );
  };

  return (
    <LiabilitySection
      title="Check the liability filing"
      icon={IconClipboardCheck}
      aside={
        <LiabilityPill tone={CHECK_STATUS_TONE[status]}>{CHECK_STATUS_LABEL[status]}</LiabilityPill>
      }
    >
      <div className="flex flex-col gap-4">
        <dl className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-3">
          <LiabilityField label="Why" value={checkReasonLabel(check.reason)} />
          <LiabilityField label="Opened" value={formatDateTime(check.created_at)} />
          {check.answered_at ? (
            <LiabilityField
              label="Answered"
              value={`${check.answered_by?.name ?? "Someone"}, ${formatDateTime(check.answered_at)}`}
            />
          ) : null}
          {status === "active" && coverage ? (
            <LiabilityField label="Coverage" value={coverage} />
          ) : null}
          {check.note ? <LiabilityField label="Note" value={check.note} /> : null}
        </dl>

        {second ? (
          <p className="flex items-start gap-1.5 rounded-lg bg-surface-secondary px-3 py-2 text-xs text-label-secondary">
            <IconInfoCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>
              {secondCheckLine(second)}
              {second.checked_at ? ` (asked ${formatDateTime(second.checked_at)})` : ""}. Advice
              only — check with the insurer or agent before you answer.
            </span>
          </p>
        ) : null}

        {status === "lapsed" ? (
          <p className="text-sm text-accent-red">
            Every unit is blocked until FMCSA’s files show a filing, or someone records the coverage
            as active.
          </p>
        ) : null}

        {canManage ? (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setActiveOpen(true)}
              disabled={answer.isPending}
            >
              {status === "active" ? "Change the coverage" : "It's active"}
            </Button>
            {status !== "lapsed" ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="text-accent-red"
                onClick={() => setLapsedOpen(true)}
                disabled={answer.isPending}
              >
                It lapsed
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {canManage ? (
        <>
          <LiabilityActiveDialog check={check} open={activeOpen} onOpenChange={setActiveOpen} />
          <ConfirmDialog
            open={lapsedOpen}
            onOpenChange={setLapsedOpen}
            title="Record that the liability insurance lapsed?"
            description="Every truck, trailer and driver is blocked from dispatch at once — even when compliance blocks are off — until FMCSA's files show a liability filing or someone records the coverage as active."
            confirmLabel="It lapsed — block every unit"
            pendingLabel="Recording…"
            isPending={answer.isPending}
            onConfirm={confirmLapsed}
          />
        </>
      ) : null}
    </LiabilitySection>
  );
}
