"use client";

import { useMemo, useState } from "react";

import {
  SafetyDotList,
  SafetyMainPanel,
  SafetyPanelEmpty,
  SafetyProgress,
  SafetyToneChip,
  safetyPanelButtonClass,
} from "@/entities/safety";
import type { CloseOutRead, ViolationRepairRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { FormModal } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconCheck, IconFile06, IconSend01, IconTool01 } from "@/shared/ui/icons";

import { canRecordRepair } from "../../../lib/close-out";
import { closeOutStanding } from "../../../lib/inspection-main";
import { CloseOutCertifyDialog } from "../../close-out/close-out-certify-dialog";
import { CloseOutRepairDialog } from "../../close-out/close-out-repair-dialog";
import { CloseOutStateReturnCard } from "../../close-out/close-out-state-return-card";
import { useOpenCloseOutFile } from "../../close-out/use-open-close-out-file";

/** Items listed before "+N more"; the table has the rest. */
const SHOWN_ITEMS = 4;

/**
 * Where it stands (Figma 5985:72359, plan Q1) on the record kit's panel: the
 * §36 close-out as three steps — "Step 1 of 3" (or Closed out), the step,
 * "1 of 3 steps done" over a bar, what is done since signing, then what is
 * left (each defect to repair, the signature, the state's copy). The foot
 * action is the step's: Record repair (the first defect left), Sign the
 * repairs, Answer / Send for the state (the state-return forms in a modal),
 * and Signed report once there is one.
 */
export function InspectionStanding({
  inspectionUuid,
  closeOut,
}: {
  inspectionUuid: string;
  closeOut: CloseOutRead | undefined;
}) {
  const canUpdate = useCan(PERMISSIONS.INSPECTION_UPDATE);
  const canCertify = useCan(PERMISSIONS.INSPECTION_CERTIFY_REPAIRS);
  const { open: openFile, openingUuid } = useOpenCloseOutFile();
  const standing = useMemo(() => closeOutStanding(closeOut), [closeOut]);
  // The dialogs keep their target while they fade out.
  const [repair, setRepair] = useState<{ open: boolean; row: ViolationRepairRead | null }>({
    open: false,
    row: null,
  });
  const [certifyOpen, setCertifyOpen] = useState(false);
  const [stateOpen, setStateOpen] = useState(false);

  const nextRepair =
    closeOut && canUpdate
      ? ((closeOut.violations ?? []).find((v) => canRecordRepair(closeOut, v)) ?? null)
      : null;
  const signedReport = closeOut?.certification?.signed_report_file ?? null;
  const more = standing.items.length - SHOWN_ITEMS;
  const stateName = "stateName" in standing.stateView ? standing.stateView.stateName : "the state";

  const footer =
    standing.step === "repairs" && nextRepair ? (
      <Button
        variant="outline"
        className={safetyPanelButtonClass}
        onClick={() => setRepair({ open: true, row: nextRepair })}
      >
        <IconTool01 aria-hidden />
        Record repair
      </Button>
    ) : standing.step === "sign" && canCertify ? (
      <Button
        variant="outline"
        className={safetyPanelButtonClass}
        onClick={() => setCertifyOpen(true)}
      >
        <IconCheck aria-hidden />
        Sign the repairs
      </Button>
    ) : standing.step === "state" && canUpdate ? (
      <Button
        variant="outline"
        className={safetyPanelButtonClass}
        onClick={() => setStateOpen(true)}
      >
        <IconSend01 aria-hidden />
        {standing.stateView.kind === "ask_policy"
          ? `Answer for ${stateName}`
          : `Send to ${stateName}`}
      </Button>
    ) : null;

  return (
    <SafetyMainPanel
      name="inspection-main-standing"
      title="Where it stands"
      chip={
        standing.chip ? (
          <SafetyToneChip label={standing.chip.label} tone={standing.chip.tone} />
        ) : null
      }
      footer={
        footer || signedReport ? (
          <div className="flex flex-wrap gap-2">
            {footer}
            {signedReport ? (
              <Button
                variant="outline"
                className={safetyPanelButtonClass}
                disabled={openingUuid === signedReport.uuid}
                onClick={() =>
                  void openFile(
                    signedReport.uuid,
                    signedReport.original_filename || "the signed report",
                  )
                }
              >
                <IconFile06 aria-hidden />
                Signed report
              </Button>
            ) : null}
          </div>
        ) : null
      }
    >
      {standing.step === null ? (
        <SafetyPanelEmpty>{standing.line}.</SafetyPanelEmpty>
      ) : (
        <div className="flex flex-col gap-3">
          <SafetyProgress line={standing.line} done={standing.stepsDone} total={3} noun="steps" />
          {standing.doneLines.length > 0 ? (
            <ul aria-label="Done" className="flex flex-col gap-0.5">
              {standing.doneLines.map((line) => (
                <li key={line} className="text-xs/4 font-medium text-label-secondary">
                  {line}
                </li>
              ))}
            </ul>
          ) : null}
          {standing.items.length > 0 ? (
            <>
              <hr className="border-line" />
              <SafetyDotList
                label="Left to do"
                items={standing.items.slice(0, SHOWN_ITEMS).map((item) => ({
                  ...item,
                  srNote: item.tone === "danger" ? ", overdue" : undefined,
                }))}
              />
              {more > 0 ? (
                <p className="pl-4 text-xs/4 font-medium text-label-secondary">
                  {more} more in the violations table
                </p>
              ) : null}
            </>
          ) : null}
        </div>
      )}

      {closeOut ? (
        <>
          <CloseOutRepairDialog
            closeOut={closeOut}
            violation={repair.row}
            open={repair.open}
            onOpenChange={(open) => setRepair((state) => ({ ...state, open }))}
          />
          {canCertify ? (
            <CloseOutCertifyDialog
              inspectionUuid={inspectionUuid}
              closeOut={closeOut}
              open={certifyOpen}
              onOpenChange={setCertifyOpen}
            />
          ) : null}
          <FormModal open={stateOpen} onOpenChange={setStateOpen} title={`Return to ${stateName}`}>
            <CloseOutStateReturnCard inspectionUuid={inspectionUuid} closeOut={closeOut} />
          </FormModal>
        </>
      ) : null}
    </SafetyMainPanel>
  );
}
