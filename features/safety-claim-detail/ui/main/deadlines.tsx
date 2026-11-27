"use client";

import { useId, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import {
  SafetyDotList,
  SafetyMainPanel,
  SafetyPanelEmpty,
  SafetyToneChip,
  safetyPanelButtonClass,
} from "@/entities/safety";
import type { ClaimDetailRead, DeadlineRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { EditDateField, FormModal, FormModalFooter, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { IconPlus } from "@/shared/ui/icons";

import { useClaimIncidentFileQuery } from "../../hooks/use-claim-detail-queries";
import { usePatchClaim } from "../../hooks/use-claim-mutation";
import { useCanSeeMedical } from "../../hooks/use-claim-page-actions";
import { isClaimClosed } from "../../lib/claim-labels";
import { claimDeadlines, hasNoFollowUp, type DeadlineRow } from "../../lib/claim-main";
import { reportWriteError } from "../../lib/write-errors";
import { AddActivityDialog } from "../activity/add-activity-dialog";
import { FormErrors } from "../primitives";
import { ClaimInjuryFormDialog, type ClaimInjuryFormKind } from "../stage/task-action-forms";
import { suitDeadlineFormSchema, tomorrowIso, type SuitDeadlineFormValues } from "./main-forms";

const ROW_BUTTON = "h-7 rounded-lg px-2 text-xs text-primary shadow-none";

/**
 * Deadlines (Figma 5949:97268): the chip (On time / Due soon / Late), a dot
 * row per deadline — what, then when and the detail under it — sized to its
 * rows. The follow-up row has "Mark done" (logs "Follow-up done") and
 * "Change" (the follow-up composer); the suit deadline has "Enter the date"
 * (amber "Suit deadline not entered" until then) or "Change the date". No
 * follow-up: "No follow-up scheduled" and "Schedule one". A driver injury's
 * open OSHA 300 log row has "Enter it on the log" (`PUT …/osha-entry`) and
 * its light duty end "Record work status" (`POST …/work-status`), for the
 * medical readers who may write them. The fault
 * decision's row reads the claim's incident file (one cached fetch with Fault
 * and coverage); the suit and OSHA rows come from the overview.
 */
export function Deadlines({
  claim,
  overview,
}: {
  claim: ClaimDetailRead;
  /** `GET …/overview` `deadlines`; null while it loads. */
  overview: readonly DeadlineRead[] | null;
}) {
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);
  const fileUuid = claim.incident_file_uuid ?? claim.incident?.file_uuid ?? null;
  const file = useClaimIncidentFileQuery(fileUuid);
  const { rows, chip } = useMemo(
    () => claimDeadlines(claim, { file: file.data ?? null, overview }),
    [claim, file.data, overview],
  );
  // A new key per open remounts each dialog, so it starts from the claim's data.
  const [suit, setSuit] = useState({ open: false, key: 0 });
  const [composer, setComposer] = useState({ open: false, key: 0 });
  const [injuryForm, setInjuryForm] = useState<{
    open: boolean;
    form: ClaimInjuryFormKind;
    key: number;
  }>({ open: false, form: "osha_log", key: 0 });
  const canSeeMedical = useCanSeeMedical(claim) === true;
  const markDone = usePatchClaim(claim.uuid);
  const closed = isClaimClosed(claim);
  const canAct = canUpdate && !closed;

  const openSuit = () => setSuit((state) => ({ open: true, key: state.key + 1 }));
  const openComposer = () => setComposer((state) => ({ open: true, key: state.key + 1 }));

  const actions = (row: DeadlineRow) => {
    if (!canAct || !row.action) return null;
    if (row.action === "suit")
      return (
        <Button variant="outline" className={ROW_BUTTON} onClick={openSuit}>
          {claim.suit_deadline ? "Change the date" : "Enter the date"}
        </Button>
      );
    if (row.action === "osha_log" || row.action === "work_status") {
      if (!canSeeMedical) return null;
      const form = row.action;
      return (
        <Button
          variant="outline"
          className={ROW_BUTTON}
          onClick={() => setInjuryForm((state) => ({ open: true, form, key: state.key + 1 }))}
        >
          {form === "osha_log" ? "Enter it on the log" : "Record work status"}
        </Button>
      );
    }
    return (
      <span className="flex gap-1">
        <Button
          variant="outline"
          className={ROW_BUTTON}
          disabled={markDone.isPending}
          onClick={() =>
            markDone.mutate(
              { next_action_date: null },
              {
                onSuccess: () => showSuccessToast("Follow-up done"),
                onError: (e) => reportWriteError(e, "Couldn't mark the follow-up done"),
              },
            )
          }
        >
          Mark done
        </Button>
        <Button variant="outline" className={ROW_BUTTON} onClick={openComposer}>
          Change
        </Button>
      </span>
    );
  };

  const showNoFollowUp = !closed && hasNoFollowUp(claim);

  return (
    <>
      <SafetyMainPanel
        name="claim-main-deadlines"
        title="Deadlines"
        chip={chip ? <SafetyToneChip label={chip.label} tone={chip.tone} /> : null}
      >
        <div className="flex flex-col gap-3">
          {rows.length > 0 ? (
            <SafetyDotList
              label="Deadlines"
              items={rows.map((row) => {
                const trailing = actions(row);
                return {
                  key: row.key,
                  title: row.title,
                  sub: row.sub,
                  tone: row.dot ?? (row.state === "late" ? "danger" : "warning"),
                  // Read after the title; no leading comma (the old ", late").
                  srNote: row.state === "late" && !row.dot ? " (late)" : undefined,
                  trailing:
                    trailing || row.pill ? (
                      <span className="flex items-center gap-1.5">
                        {row.pill ? (
                          <SafetyToneChip label={row.pill.label} tone={row.pill.tone} />
                        ) : null}
                        {trailing}
                      </span>
                    ) : null,
                };
              })}
            />
          ) : closed ? (
            <SafetyPanelEmpty>No deadlines.</SafetyPanelEmpty>
          ) : null}
          {showNoFollowUp ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SafetyPanelEmpty>No follow-up scheduled</SafetyPanelEmpty>
              {canAct ? (
                <Button variant="outline" className={safetyPanelButtonClass} onClick={openComposer}>
                  <IconPlus aria-hidden />
                  Schedule one
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      </SafetyMainPanel>
      <SuitDeadlineDialog
        key={`suit-${suit.key}`}
        claim={claim}
        open={suit.open}
        onOpenChange={(open) => setSuit((state) => ({ ...state, open }))}
      />
      {injuryForm.key > 0 ? (
        <ClaimInjuryFormDialog
          key={`injury-${injuryForm.key}`}
          claim={claim}
          form={injuryForm.form}
          open={injuryForm.open}
          onOpenChange={(open) => setInjuryForm((state) => ({ ...state, open }))}
        />
      ) : null}
      {composer.key > 0 ? (
        <AddActivityDialog
          key={`composer-${composer.key}`}
          claim={claim}
          open={composer.open}
          onOpenChange={(open) => setComposer((state) => ({ ...state, open }))}
          initialCategory="follow_up"
        />
      ) : null}
    </>
  );
}

/** "Suit deadline": the one date field, after today, saved on the claim (`suit_deadline`). */
function SuitDeadlineDialog({
  claim,
  open,
  onOpenChange,
}: {
  claim: ClaimDetailRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = useId();
  const [error, setError] = useState<string | null>(null);
  const patch = usePatchClaim(claim.uuid);
  const form = useForm<SuitDeadlineFormValues>({
    resolver: zodResolver(suitDeadlineFormSchema),
    defaultValues: { suit_deadline: claim.suit_deadline ?? "" },
  });

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.stopPropagation();
    void form.handleSubmit((values) => {
      if (values.suit_deadline === (claim.suit_deadline ?? "")) {
        onOpenChange(false);
        return;
      }
      patch.mutate(
        { suit_deadline: values.suit_deadline },
        {
          onSuccess: () => {
            showSuccessToast("Suit deadline saved");
            onOpenChange(false);
          },
          onError: (e) => reportWriteError(e, "Couldn't save the suit deadline", setError),
        },
      );
    })(event);
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!patch.isPending) onOpenChange(next);
      }}
      title="Suit deadline"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          isPending={patch.isPending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-2">
          <p className="text-sm/5 text-label-secondary">
            The last day to file a lawsuit, as counsel gives it. Rooler doesn’t work it out.
          </p>
          <EditDateField
            control={form.control}
            name="suit_deadline"
            label="Date"
            min={tomorrowIso()}
            required
          />
          <FormErrors errors={[error]} />
        </form>
      </Form>
    </FormModal>
  );
}
