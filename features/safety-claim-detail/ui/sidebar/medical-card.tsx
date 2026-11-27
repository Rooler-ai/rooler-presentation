"use client";

import { useState, type ReactNode } from "react";

import { SafetyRecordRailCard, safetyPanelButtonClass } from "@/entities/safety";
import type { ClaimDetailRead, InjuryRowsRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DetailSideCard, DetailSideCardRow, OutlineStatusBadge } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";

import { useCanSeeMedical } from "../../hooks/use-claim-page-actions";
import { isClaimClosed } from "../../lib/claim-labels";
import { formatLongDate } from "../../lib/dates";
import { ClaimInjuryFormDialog, type ClaimInjuryFormKind } from "../stage/task-action-forms";

/** "Light duty from Nov 3 to Nov 24 · no lifting over 20 lb" — the doctor's latest status. */
const workStatusLine = (injury: InjuryRowsRead): string | null => {
  const ws = injury.work_status;
  if (!ws) return null;
  const ends = ws.ends_on ?? injury.light_duty_ends_on;
  const span = ends
    ? `from ${formatLongDate(ws.starts_on)} to ${formatLongDate(ends)}`
    : `since ${formatLongDate(ws.starts_on)}`;
  return [`${ws.label} ${span}`, ws.limits].filter(Boolean).join(" · ");
};

const hospitalStay = (injury: InjuryRowsRead): string => {
  if (injury.hospitalized) return "Yes, admitted";
  if (injury.treated_in_er) return "No, treated in the ER";
  return "No";
};

const hasFacts = (injury: InjuryRowsRead | null | undefined): boolean =>
  Boolean(injury?.injury_description || injury?.first_care || injury?.clinic_name);

/**
 * The right panel's Medical card on a driver injury (FRONTEND-320 #18, Part 3
 * S17.9): injury, first care, hospital stay and work status, from the
 * overview's `injury` block. The backend sends that block only to the file
 * owner, the claim owner and `claim:medical_read` holders, and leaves it out
 * as well on an older injury claim that has no injury details yet.
 *
 * Given the `claim`, the card tells the two apart by back-to-driving's
 * `work_status` key (sent exactly to the same medical readers): a medical
 * reader sees the card even when it's empty, with Record (what happened and
 * where the driver was treated), Record work status and Record days away;
 * anyone else sees nothing. Without `claim` it shows exactly when the block
 * is there, read-only.
 */
/**
 * The rail's Medical card with its rail box, for the claim screen: rendered on
 * every claim, it shows (box and all) only on a driver injury the viewer may
 * read medically — with the overview's `injury` block, or without it on an
 * older claim — and is nothing otherwise, so no empty box is left behind.
 */
export function ClaimMedicalRailCard({
  claim,
  injury,
}: {
  claim: ClaimDetailRead;
  injury: InjuryRowsRead | null | undefined;
}) {
  const canSee = useCanSeeMedical(claim);
  if (!medicalCardShows(claim, injury, canSee)) return null;
  return (
    <SafetyRecordRailCard name="claim-medical">
      <MedicalCardWithActions claim={claim} injury={injury} />
    </SafetyRecordRailCard>
  );
}

/** A driver injury with the block, or a known medical reader without it. */
const medicalCardShows = (
  claim: ClaimDetailRead,
  injury: InjuryRowsRead | null | undefined,
  canSee: boolean | null,
): boolean => claim.claim_type === "driver_injury" && (Boolean(injury) || canSee === true);

export function MedicalCard({
  injury,
  claim,
}: {
  injury: InjuryRowsRead | null | undefined;
  claim?: ClaimDetailRead;
}) {
  if (claim) return <MedicalCardWithActions claim={claim} injury={injury} />;
  if (!injury) return null;
  return <MedicalCardBody injury={injury} />;
}

function MedicalCardWithActions({
  claim,
  injury,
}: {
  claim: ClaimDetailRead;
  injury: InjuryRowsRead | null | undefined;
}) {
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);
  const canSee = useCanSeeMedical(claim);
  const [dialog, setDialog] = useState<{ open: boolean; form: ClaimInjuryFormKind; key: number }>({
    open: false,
    form: "injury",
    key: 0,
  });
  const openForm = (form: ClaimInjuryFormKind) =>
    setDialog((state) => ({ open: true, form, key: state.key + 1 }));

  // The block is there only for medical readers; without it, only a known medical reader sees the card.
  if (!medicalCardShows(claim, injury, canSee)) return null;
  const canAct = canUpdate && !isClaimClosed(claim);

  return (
    <MedicalCardBody
      injury={injury}
      footer={
        canAct ? (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className={safetyPanelButtonClass}
              onClick={() => openForm("injury")}
            >
              {hasFacts(injury) ? "Edit" : "Record"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className={safetyPanelButtonClass}
              onClick={() => openForm("work_status")}
            >
              Record work status
            </Button>
            <Button
              type="button"
              variant="outline"
              className={safetyPanelButtonClass}
              onClick={() => openForm("days_away")}
            >
              Record days away
            </Button>
          </div>
        ) : null
      }
    >
      {dialog.key > 0 ? (
        <ClaimInjuryFormDialog
          key={dialog.key}
          claim={claim}
          form={dialog.form}
          open={dialog.open}
          onOpenChange={(open) => setDialog((state) => ({ ...state, open }))}
        />
      ) : null}
    </MedicalCardBody>
  );
}

function MedicalCardBody({
  injury,
  footer,
  children,
}: {
  injury: InjuryRowsRead | null | undefined;
  footer?: ReactNode;
  children?: ReactNode;
}) {
  const firstCare = injury
    ? [injury.first_care, injury.clinic_name].filter(Boolean).join(" · ")
    : "";
  const rows: [string, string | null][] = [
    ["Injury", injury?.injury_description ?? null],
    ["First care", firstCare || null],
    ["Hospital stay", injury ? hospitalStay(injury) : null],
    ["Work status", injury ? workStatusLine(injury) : null],
  ];
  return (
    <DetailSideCard
      title="Medical"
      divider={false}
      action={
        <OutlineStatusBadge
          label="Owner and HR only"
          wide
          className="shrink-0 rounded-md text-accent-violet"
        />
      }
    >
      <div className="flex flex-col gap-1.5">
        {rows.map(([label, value]) => (
          <DetailSideCardRow
            key={label}
            label={label}
            labelClassName="w-[104px]"
            className="items-start"
          >
            {value ?? <span className="text-label-tertiary">Not recorded</span>}
          </DetailSideCardRow>
        ))}
      </div>
      <p className="text-xs/4 font-medium text-label-tertiary">
        Kept on this claim only, never in the driver qualification file. Rooler shows it to the file
        owner and HR.
      </p>
      {footer}
      {children}
    </DetailSideCard>
  );
}
