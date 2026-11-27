"use client";

import { useState, type ReactNode } from "react";

import type { FaultRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";

import { FAULT_RECOVERY_LINE, faultActionLabel } from "../../lib/fault-decision";
import { SafetyMainPanel, safetyPanelButtonClass } from "../record/safety-main-panels";
import { FaultDecisionDialog } from "./fault-decision-dialog";
import { FaultDecisionRows } from "./fault-decision-rows";

/**
 * "Our fault decision" on the incident file's Main tab (handoff 11 §1): a
 * Safety record panel — the 18px title with "Decide fault" / "Change
 * decision" for `fault:decide` on its right, the note, the decision rows and,
 * when Rooler suggests it, the recovery-claim line with the caller's action
 * (the file page opens "Add a matter"). Nothing when the file doesn't ask for
 * a decision (driver injury files) — the page leaves its row half to the
 * panel beside it.
 */
export function FaultDecisionCard({
  fileUuid,
  fault,
  recoveryAction,
  grow,
}: {
  fileUuid: string;
  fault: FaultRead | null | undefined;
  /** "Add a recovery claim" — rendered beside the suggestion. */
  recoveryAction?: ReactNode;
  /** Run on to the column's foot when stacked (`SafetyMainPanel grow`). */
  grow?: boolean;
}) {
  const canDecide = useCan(PERMISSIONS.FAULT_DECIDE);
  const [open, setOpen] = useState(false);
  if (!fault?.asked) return null;

  return (
    <SafetyMainPanel
      name="incident-file-fault"
      title="Our fault decision"
      grow={grow}
      chip={
        canDecide ? (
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
      <div className="flex flex-col gap-3 text-[13px]/5 text-label">
        <p className="text-label-secondary">Your company’s call, not FMCSA’s preventability</p>
        <div className="flex flex-col gap-1.5">
          <FaultDecisionRows fault={fault} labelClassName="w-40" />
        </div>
        {fault.suggest_recovery_claim ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-surface-secondary px-3 py-2.5">
            <p className="min-w-0 flex-1 text-label">{FAULT_RECOVERY_LINE}</p>
            {recoveryAction}
          </div>
        ) : null}
      </div>
      {canDecide ? (
        <FaultDecisionDialog open={open} onOpenChange={setOpen} fileUuid={fileUuid} fault={fault} />
      ) : null}
    </SafetyMainPanel>
  );
}
