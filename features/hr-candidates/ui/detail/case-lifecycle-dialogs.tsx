"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { AssigneeSelect } from "@/entities/member";
import type { AppCoreSchemasFileManagementUserSummary as UserSummary } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  EditSelectField,
  EditTextareaField,
  FormModal,
  showApiErrorToast,
  showInfoToast,
  showSuccessToast,
  showWarningToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";

import {
  useArchiveCaseMutation,
  useArchivedCaseErrorToast,
  useAssignCaseRecruiterMutation,
  useReengageCaseMutation,
  useRestoreCaseMutation,
} from "../../hooks/use-candidate-case-lifecycle";
import { useArchivePreviewQuery } from "../../hooks/use-candidate-resurface";
import { reengageToastOf } from "../../lib/reengage";
import { CLEARINGHOUSE_QUERY_NOTE, previewForViewer } from "../../lib/resurface";
import { EligibleAgainFields } from "./eligible-again-fields";
import {
  archiveCaseSchema,
  toArchiveRequest,
  type ArchiveCaseInput,
  type ArchiveCaseValues,
} from "../../lib/archive-case.schema";
import { hiringStageLabel } from "@/entities/hr-pipeline";

import {
  archiveReasonGroups,
  NOTE_REQUIRED_REASONS,
  type ArchiveDialogMode,
} from "../../model/archive-reasons";

const ARCHIVE_DIALOG_COPY: Record<ArchiveDialogMode, { title: string; confirm: string }> = {
  archive: { title: "Archive candidate", confirm: "Archive" },
  reject: { title: "Reject candidate", confirm: "Reject" },
  withdraw: { title: "Mark withdrawn", confirm: "Mark withdrawn" },
};

const EMPTY_ARCHIVE_VALUES: ArchiveCaseInput = {
  reason: "",
  note: "",
  eligibleAgainOn: "",
  resurface: true,
};

const CANCEL_CLASS = "h-9 min-w-20 rounded-xl border-line shadow-none";
const CONFIRM_CLASS = "h-9 min-w-20 gap-1.5 rounded-xl px-4 shadow-none";

interface CaseDialogProps {
  caseUuid: string;
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/* --------------------------------------------------------------- Archive */

/**
 * The one archive dialog — the candidate page's "Archive" / "Mark withdrawn"
 * and a board card's "Reject" / "Withdraw": why the case leaves the pipeline,
 * from the fixed reasons in their groups (`archiveReasonGroups(mode)`), and a
 * note — required for "Other" and Do not rehire. MVR, PSP and Background check
 * are shown disabled: they go through the adverse action notices. The backend
 * also cancels queued messages to the person and revokes their links.
 */
export function ArchiveCaseDialog({
  caseUuid,
  name,
  open,
  onOpenChange,
  mode = "archive",
}: CaseDialogProps & {
  /** `archive` every group, `reject` We declined + Closed, `withdraw` They declined. */
  mode?: ArchiveDialogMode;
}) {
  const copy = ARCHIVE_DIALOG_COPY[mode];
  const formId = useId();
  const archive = useArchiveCaseMutation(caseUuid);
  const form = useForm<ArchiveCaseInput, unknown, ArchiveCaseValues>({
    resolver: zodResolver(archiveCaseSchema),
    defaultValues: EMPTY_ARCHIVE_VALUES,
  });

  // A fresh form each time it opens.
  useEffect(() => {
    if (open) form.reset(EMPTY_ARCHIVE_VALUES);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset on open only
  }, [open]);

  const reason = form.watch("reason");
  const resurfaceOff = form.watch("resurface") === false;
  const pending = archive.isPending;

  // When they come back as Eligible again, for the picked reason — masked as
  // the case will read for a viewer without the drug-and-alcohol permission.
  const canReadDrugTests = useCan(PERMISSIONS.DRUG_TEST_READ);
  const previewQuery = useArchivePreviewQuery(caseUuid, reason, { enabled: open });
  const preview = useMemo(
    () => (previewQuery.data ? previewForViewer(previewQuery.data, canReadDrugTests) : undefined),
    [previewQuery.data, canReadDrugTests],
  );

  const submit = form.handleSubmit(async (values) => {
    try {
      await archive.mutateAsync(toArchiveRequest(values, previewQuery.data));
      showSuccessToast(`${name} archived.`);
      onOpenChange(false);
    } catch (error) {
      // 422 "Pick an eligible-again date after today" belongs to the date.
      if (
        httpStatusOf(error) === 422 &&
        /eligible-again date/i.test(getApiErrorMessage(error, ""))
      ) {
        form.setError("eligibleAgainOn", {
          type: "server",
          message: getApiErrorMessage(error, "Pick an eligible-again date after today."),
        });
        return;
      }
      showApiErrorToast(error, "Could not archive the case.");
    }
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title={copy.title}
      keepOnOutsidePress
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className={CANCEL_CLASS}
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="destructive"
            className={CONFIRM_CLASS}
            disabled={pending}
          >
            {pending ? <Spinner className="size-4" /> : null}
            {copy.confirm}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form
          id={formId}
          onSubmit={(event) => void submit(event)}
          className="flex flex-col gap-1.5"
        >
          <p className="pb-1.5 text-sm/5 font-medium text-label-secondary">
            {name} leaves the pipeline: messages waiting to go out are cancelled and their links
            stop working. You can restore or re-engage the case later.
          </p>
          <EditSelectField
            control={form.control}
            name="reason"
            label="Reason"
            groups={archiveReasonGroups(mode)}
            required
            disabled={pending}
          />
          <EligibleAgainFields
            control={form.control}
            reason={reason}
            preview={preview}
            isLoading={previewQuery.isFetching}
            isError={previewQuery.isError}
            resurfaceOff={resurfaceOff}
            disabled={pending}
          />
          <EditTextareaField
            control={form.control}
            name="note"
            label={
              reason === "do_not_rehire"
                ? "Why never again"
                : NOTE_REQUIRED_REASONS.has(reason)
                  ? "Note (required)"
                  : "Note"
            }
            disabled={pending}
          />
        </form>
      </Form>
    </FormModal>
  );
}

/* --------------------------------------------------------------- Restore */

/** "Restore": the case stays in the stage it was archived in; time in stage starts over. */
export function RestoreCaseDialog({
  caseUuid,
  name,
  open,
  onOpenChange,
  stage,
}: CaseDialogProps & { stage: string | null | undefined }) {
  const restore = useRestoreCaseMutation(caseUuid);
  const errorToast = useArchivedCaseErrorToast();
  const stageLabel = hiringStageLabel(stage) || "Lead";

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Restore candidate?"
      description={`${name} goes back to ${stageLabel}, where the case was archived; time in stage starts over.`}
      variant="default"
      confirmLabel="Restore"
      isPending={restore.isPending}
      onConfirm={() =>
        restore.mutate(undefined, {
          onSuccess: () => {
            showSuccessToast(`${name} restored.`);
            onOpenChange(false);
          },
          onError: (error) =>
            void errorToast(error, { caseUuid, fallback: "Could not restore the case." }),
        })
      }
    />
  );
}

/* ------------------------------------------------------------- Re-engage */

/**
 * "Re-engage": opens a NEW case for an archived person in Lead, with fresh
 * steps — the archived case stays as it is, linked to the new one — and, with
 * their consent, tells them about the openings by text or email (the backend
 * picks; quiet hours queue it). Offered after any reason but Duplicate and Do
 * not rehire, once. On success the new case opens; whatever happened to the
 * message, the case exists, so no outcome is an error. A refusal toasts the
 * backend's sentence ("already has an open hiring case", "Already
 * re-engaged" — then with "Open the new case").
 */
export function ReengageCaseDialog({
  caseUuid,
  name,
  open,
  onOpenChange,
  needsClearinghouseQuery = false,
  onReengaged,
}: CaseDialogProps & {
  /** The archived case needs a new full Clearinghouse query once re-engaged (masked to false without `drug_test:read`). */
  needsClearinghouseQuery?: boolean;
  /** Runs before the new case opens — e.g. Add candidate closes. */
  onReengaged?: (newCaseUuid: string | null) => void;
}) {
  const reengage = useReengageCaseMutation(caseUuid);
  const errorToast = useArchivedCaseErrorToast();
  const { onOpenCandidate } = useEntityDetailUrlOpeners();
  const pending = reengage.isPending;

  const confirm = () =>
    reengage.mutate(undefined, {
      onSuccess: (result) => {
        const toast = reengageToastOf(result, name);
        if (toast.tone === "info") showInfoToast(toast.message, toast.description);
        else if (toast.tone === "warning") showWarningToast(toast.message);
        else showSuccessToast(toast.message);
        onOpenChange(false);
        const newCase = result.new_case_uuid ?? null;
        onReengaged?.(newCase);
        if (newCase) onOpenCandidate(newCase);
      },
      onError: (error) =>
        void errorToast(error, { caseUuid, fallback: "Could not re-engage the candidate." }),
    });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="Re-engage candidate"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className={CANCEL_CLASS}
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button className={CONFIRM_CLASS} disabled={pending} onClick={confirm}>
            {pending ? <Spinner className="size-4" /> : null}
            Re-engage
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2 text-sm/5 font-medium text-label-secondary">
        <p>
          Re-engage opens a new case for {name} in Lead, with fresh steps. The archived case stays
          as it is.
        </p>
        <p>With their consent, we also tell them about your openings by text or email.</p>
        {needsClearinghouseQuery ? <p className="text-label">{CLEARINGHOUSE_QUERY_NOTE}</p> : null}
      </div>
    </FormModal>
  );
}

/* ------------------------------------------------------- Assign recruiter */

/** "Assign recruiter": an active member of the company, or nobody. */
export function AssignRecruiterDialog({
  caseUuid,
  name,
  open,
  onOpenChange,
  current,
}: CaseDialogProps & { current: UserSummary | null | undefined }) {
  const assign = useAssignCaseRecruiterMutation(caseUuid);
  const [recruiterUuid, setRecruiterUuid] = useState<string | null>(current?.uuid ?? null);
  const pending = assign.isPending;

  useEffect(() => {
    if (open) setRecruiterUuid(current?.uuid ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset on open only
  }, [open]);

  const save = () => {
    if (recruiterUuid === (current?.uuid ?? null)) {
      onOpenChange(false);
      return;
    }
    assign.mutate(recruiterUuid, {
      onSuccess: () => {
        showSuccessToast(recruiterUuid ? "Recruiter assigned." : "Recruiter unassigned.");
        onOpenChange(false);
      },
      onError: (error) => showApiErrorToast(error, "Could not assign the recruiter."),
    });
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="Assign recruiter"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className={CANCEL_CLASS}
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button className={CONFIRM_CLASS} disabled={pending} onClick={save}>
            {pending ? <Spinner className="size-4" /> : null}
            Save
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <p className="text-sm/5 font-medium text-label-secondary">Who works {name}&apos;s case.</p>
        <AssigneeSelect
          value={recruiterUuid}
          onChange={setRecruiterUuid}
          placeholder="Assign recruiter"
          noneLabel="Unassigned"
          disabled={pending}
          variant="outline"
        />
      </div>
    </FormModal>
  );
}
