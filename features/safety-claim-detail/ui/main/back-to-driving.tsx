"use client";

import { useId, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import {
  SafetyMainPanel,
  SafetyPanelLinesSkeleton,
  safetyPanelButtonClass,
} from "@/entities/safety";
import type { BackToDrivingRead, ClaimDetailRead } from "@/shared/api/generated/models";
import { useUploadFiles } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  DetailSideCardRow,
  EditDateField,
  EditFieldRow,
  EditTextareaField,
  EditTextField,
  FormModal,
  FormModalFooter,
  showSuccessToast,
  UploadDropzone,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";

import {
  useBackToDrivingQuery,
  usePutInjuryAbility,
  useRecordMedicalCertificate,
} from "../../hooks/use-claim-main-queries";
import { isClaimClosed } from "../../lib/claim-labels";
import { dayLabel } from "../../lib/claim-main";
import { todayIso } from "../../lib/dates";
import { reportWriteError } from "../../lib/write-errors";
import { FormErrors } from "../primitives";
import { ClaimInjuryFormDialog } from "../stage/task-action-forms";
import { medicalCertificateSchema, type MedicalCertificateValues } from "./main-forms";

const ROW = "gap-2";
const LABEL = "w-30";

/** "Light duty since Nov 3, until Nov 17" — the doctor's current work status. */
const workStatusLine = (card: BackToDrivingRead): string => {
  // Left out (not null) without medical access.
  if (!("work_status" in card)) return "Owner and HR only";
  const status = card.work_status;
  if (!status) return "Not recorded yet";
  const since = dayLabel(status.starts_on);
  const until = dayLabel(status.ends_on);
  return `${status.label}${since ? ` since ${since}` : ""}${until ? `, until ${until}` : ""}`;
};

const abilityLine = (card: BackToDrivingRead): string => {
  if (card.ability_affected === true)
    return card.certificate_pending
      ? "Yes · new DOT medical certificate not in yet"
      : "Yes · new certificate in";
  if (card.ability_affected === false) return "No";
  return "Not answered yet";
};

/**
 * "Back to driving" (S17.9, FRONTEND-320 #18), a driver injury's card in
 * Fault and coverage's place: Work status, Affects driving?, Dispatch,
 * the 49 CFR 391.45(g) rule under them. Unanswered: "Yes, it affects
 * driving" / "No" (`PUT …/injury/ability`; yes raises the medical exam block
 * on Compliance). Yes and the certificate not in: "Record the new
 * certificate". "Change the answer" once the backend allows it (after No, or
 * once a certificate is in). A medical reader (the card carries
 * `work_status`) also gets "Record work status" (`POST …/work-status`), the
 * form the stage task opens — older claims' tasks don't carry it.
 */
export function BackToDriving({ claim }: { claim: ClaimDetailRead }) {
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);
  const card = useBackToDrivingQuery(claim.uuid, true);
  const ability = usePutInjuryAbility(claim.uuid);
  const [certificate, setCertificate] = useState({ open: false, key: 0 });
  const data = card.data;
  // `POST …/injury/medical-certificate` (handoff 37) needs claim:update and the
  // medical gate — the card carries `work_status` exactly for medical readers.
  const canRecordCertificate = canUpdate && Boolean(data && "work_status" in data);
  const canAct = canUpdate && !isClaimClosed(claim);
  const [workStatus, setWorkStatus] = useState({ open: false, key: 0 });
  // Left out (not null) for viewers without medical access.
  const canRecordStatus = Boolean(data && "work_status" in data) && canAct;
  const recordStatusButton = canRecordStatus ? (
    <Button
      variant="outline"
      className={safetyPanelButtonClass}
      onClick={() => setWorkStatus((s) => ({ open: true, key: s.key + 1 }))}
    >
      Record work status
    </Button>
  ) : null;

  const answer = (value: boolean | null, toast: string) =>
    ability.mutate(value, {
      onSuccess: () => showSuccessToast(toast),
      onError: (e) => reportWriteError(e, "Couldn't save the answer"),
    });

  const footer =
    data && canAct ? (
      data.ability_affected === null || data.ability_affected === undefined ? (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className={safetyPanelButtonClass}
            disabled={ability.isPending}
            onClick={() => answer(true, "Answer saved")}
          >
            Yes, it affects driving
          </Button>
          <Button
            variant="outline"
            className={safetyPanelButtonClass}
            disabled={ability.isPending}
            onClick={() => answer(false, "Answer saved")}
          >
            No
          </Button>
          {recordStatusButton}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {data.ability_affected &&
          data.certificate_pending &&
          claim.first_driver &&
          canRecordCertificate ? (
            <Button
              variant="outline"
              className={safetyPanelButtonClass}
              onClick={() => setCertificate((s) => ({ open: true, key: s.key + 1 }))}
            >
              Record the new certificate
            </Button>
          ) : null}
          {data.can_change_answer ? (
            <Button
              variant="outline"
              className={safetyPanelButtonClass}
              disabled={ability.isPending}
              onClick={() => answer(null, "Answer cleared")}
            >
              Change the answer
            </Button>
          ) : null}
          {recordStatusButton}
        </div>
      )
    ) : null;

  return (
    <SafetyMainPanel name="claim-main-back-to-driving" title="Back to driving" footer={footer}>
      {card.isPending ? (
        <SafetyPanelLinesSkeleton />
      ) : !data ? (
        <p className="text-sm/5 font-medium text-label-tertiary">Couldn’t load the answer.</p>
      ) : (
        <div className="flex flex-col gap-1.5">
          <DetailSideCardRow label="Work status" className={ROW} labelClassName={LABEL}>
            {workStatusLine(data)}
          </DetailSideCardRow>
          <DetailSideCardRow label="Affects driving?" className={ROW} labelClassName={LABEL}>
            {abilityLine(data)}
          </DetailSideCardRow>
          <DetailSideCardRow label="Dispatch" className={ROW} labelClassName={LABEL}>
            {data.dispatch}
          </DetailSideCardRow>
          {data.rule ? <p className="pt-1 text-xs/4 text-label-tertiary">{data.rule}</p> : null}
        </div>
      )}
      {workStatus.key > 0 ? (
        <ClaimInjuryFormDialog
          key={`work-status-${workStatus.key}`}
          claim={claim}
          form="work_status"
          open={workStatus.open}
          onOpenChange={(open) => setWorkStatus((s) => ({ ...s, open }))}
        />
      ) : null}
      {certificate.key > 0 && claim.first_driver ? (
        <CertificateDialog
          key={certificate.key}
          claim={claim}
          open={certificate.open}
          onOpenChange={(open) => setCertificate((s) => ({ ...s, open }))}
        />
      ) : null}
    </SafetyMainPanel>
  );
}

/**
 * "Record the new certificate" (handoff 37): the examiner's certificate file,
 * the examiner and their National Registry number, the exam and expiry dates,
 * a note. Saved, it's in the driver's file and the post-injury block clears;
 * the backend's message is the toast.
 */
function CertificateDialog({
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
  const files = useUploadFiles({ onFilesChange: () => setError(null) });
  const record = useRecordMedicalCertificate(claim.uuid);
  const form = useForm<MedicalCertificateValues>({
    resolver: zodResolver(medicalCertificateSchema),
    defaultValues: {
      examiner_name: "",
      registry_number: "",
      examined_on: "",
      expires_on: "",
      note: "",
    },
  });

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.stopPropagation();
    void form.handleSubmit((values) => {
      const file = files.getValidFiles()[0];
      if (!file) {
        setError("Choose the certificate file.");
        return;
      }
      record.mutate(
        {
          file,
          examiner_name: values.examiner_name.trim(),
          registry_number: values.registry_number.trim(),
          examined_on: values.examined_on,
          expires_on: values.expires_on,
          note: values.note.trim() || null,
        },
        {
          onSuccess: (result) => {
            showSuccessToast(result.message);
            onOpenChange(false);
          },
          onError: (e) => reportWriteError(e, "Couldn't save the certificate", setError),
        },
      );
    })(event);
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!record.isPending) onOpenChange(next);
      }}
      title="Record the new certificate"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          isPending={record.isPending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-3">
          <UploadDropzone files={files} />
          <EditFieldRow>
            <EditTextField
              control={form.control}
              name="examiner_name"
              label="Medical examiner"
              required
            />
            <EditTextField
              control={form.control}
              name="registry_number"
              label="National Registry number"
              required
            />
          </EditFieldRow>
          <EditFieldRow>
            <EditDateField
              control={form.control}
              name="examined_on"
              label="Exam date"
              max={todayIso()}
              required
            />
            <EditDateField
              control={form.control}
              name="expires_on"
              label="Expires on"
              min={todayIso()}
              required
            />
          </EditFieldRow>
          <EditTextareaField control={form.control} name="note" label="Note" />
          <FormErrors errors={[error]} />
        </form>
      </Form>
    </FormModal>
  );
}
