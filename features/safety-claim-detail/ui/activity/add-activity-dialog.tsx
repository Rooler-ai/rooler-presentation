"use client";

import { useEffect, useId, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import type {
  AppSafetyClaimsSchemasDetailsPartyCreate as PartyCreate,
  ClaimDetailRead,
} from "@/shared/api/generated/models";
import { useUploadFiles } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  EditDateField,
  EditSelectField,
  EditTextareaField,
  FormModal,
  FormModalFooter,
  showSuccessToast,
  UploadDropzone,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useAddClaimActivity } from "../../hooks/use-claim-page-actions";
import { useUploadClaimFiles } from "../../hooks/use-upload-claim-files";
import { partyRoleLabel } from "../../lib/claim-labels";
import { todayIso } from "../../lib/dates";
import { reportWriteError } from "../../lib/write-errors";
import { addActivitySchema, type AddActivityValues, type ComposerKind } from "../../model/schemas";
import { useClaimPageActions } from "../claim-page-actions";
import { FormErrors, linkButtonClass } from "../primitives";

/** The Category select, its body label and the toast once saved. */
const CATEGORIES: Record<ComposerKind, { label: string; textLabel: string; toast: string }> = {
  call: { label: "Log call", textLabel: "What was said", toast: "Call logged" },
  email: { label: "Log email", textLabel: "Summary", toast: "Email logged" },
  note: { label: "Add note", textLabel: "Note", toast: "Note added" },
  document: {
    label: "Upload document",
    textLabel: "What is it (optional)",
    toast: "Document added",
  },
  follow_up: {
    label: "Schedule follow-up",
    textLabel: "What needs to happen",
    toast: "Follow-up scheduled",
  },
};

const CATEGORY_OPTIONS = (Object.keys(CATEGORIES) as ComposerKind[]).map((value) => ({
  value,
  label: CATEGORIES[value].label,
}));

const EMPTY: AddActivityValues = {
  kind: "",
  title: "",
  with_party_uuid: "",
  body: "",
  follow_up_on: "",
  has_file: false,
};

/** A "With" choice: a party, or someone the claim names who becomes a party on save. */
export interface WithOption {
  value: string;
  label: string;
  /** Set for the claim's driver or claimant not added as a party yet. */
  newParty?: PartyCreate;
}

/**
 * Log call / Log email's "With" (FRONTEND-320 #5): the claim's stakeholders as
 * the Stakeholders card lists them — every party with a name or a company,
 * then the claim's own driver and claimant when they aren't parties yet
 * (`with_party_uuid` must be a party, so picking one adds them first). The
 * claim owner is left out: a call is logged by the claim's own people.
 */
export const activityWithOptions = (
  claim: Pick<ClaimDetailRead, "parties" | "first_driver" | "owed_to_org_contact">,
): WithOption[] => {
  const parties = claim.parties ?? [];
  const options: WithOption[] = parties
    .filter((p) => p.name || p.organization)
    .map((p) => ({
      value: p.uuid,
      label: p.name
        ? `${p.name}, ${p.organization ?? partyRoleLabel(p.role).toLowerCase()}`
        : (p.organization ?? ""),
    }));
  const driver = claim.first_driver;
  if (driver && !parties.some((p) => p.role === "driver" || p.driver_uuid === driver.uuid))
    options.push({
      value: "new:driver",
      label: `${driver.full_name}, driver`,
      newParty: { role: "driver", driver_uuid: driver.uuid, name: driver.full_name },
    });
  const claimant = claim.owed_to_org_contact;
  if (
    claimant &&
    !parties.some((p) => p.role === "claimant" || p.org_contact_uuid === claimant.uuid)
  )
    options.push({
      value: "new:claimant",
      label: `${claimant.name}, claimant`,
      newParty: { role: "claimant", org_contact_uuid: claimant.uuid, organization: claimant.name },
    });
  return options;
};

export interface AddActivityDialogProps {
  claim: ClaimDetailRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * The Category it opens on — the Main tab's Deadlines "Change" opens it on
   * "follow_up". Read once: the host remounts the dialog (a new `key`) per open.
   */
  initialCategory?: ComposerKind;
}

/**
 * "Add activity" (Figma 5882:94040): pick a Category and the form follows it
 * (FRONTEND-320 #8) — Log call / Log email: With (the claim's stakeholders,
 * see `activityWithOptions`; none yet: "Add a stakeholder first") and What
 * was said / Summary; Add note: Note; Upload document: the file and
 * What is it (optional); Schedule follow-up: Date and What needs to happen.
 * The entry's title is Rooler's (the backend names it by kind).
 * The host remounts it (a new `key`) on every open, so each starts empty.
 */
export function AddActivityDialog({
  claim,
  open,
  onOpenChange,
  initialCategory,
}: AddActivityDialogProps) {
  const formId = useId();
  const { requestAddPerson } = useClaimPageActions();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<AddActivityValues>({
    resolver: zodResolver(addActivitySchema),
    defaultValues: { ...EMPTY, kind: initialCategory ?? "" },
  });
  const files = useUploadFiles({
    multiple: false,
    onFilesChange: (picked) =>
      form.setValue("has_file", picked.length > 0, {
        shouldValidate: form.formState.isSubmitted,
      }),
  });
  const { upload, isUploading } = useUploadClaimFiles(claim.uuid);
  const add = useAddClaimActivity(claim.uuid);
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);
  const kind = form.watch("kind");
  const pending = add.isPending || isUploading;

  // A follow-up starts on today, as the old composer did.
  useEffect(() => {
    if (kind === "follow_up" && !form.getValues("follow_up_on"))
      form.setValue("follow_up_on", todayIso());
  }, [kind, form]);

  const withOptions = activityWithOptions(claim);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.stopPropagation();
    void form.handleSubmit(async (values) => {
      if (values.kind === "") return;
      const type = values.kind;
      const uuids = type === "document" ? await upload(files.getValidFiles()) : [];
      if (uuids === null) return;
      const contact = type === "call" || type === "email";
      const picked = contact
        ? withOptions.find((o) => o.value === values.with_party_uuid)
        : undefined;
      add.mutate(
        {
          body: {
            type,
            title: null,
            with_party_uuid: picked && !picked.newParty ? picked.value : null,
            body: values.body.trim() || null,
            file_uuids: uuids,
            follow_up_on: type === "follow_up" ? values.follow_up_on : null,
          },
          newParty: picked?.newParty ?? null,
        },
        {
          onSuccess: () => {
            showSuccessToast(CATEGORIES[type].toast);
            onOpenChange(false);
          },
          onError: (e) => reportWriteError(e, "Couldn't add the activity", setError),
        },
      );
    })(event);
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="Add activity"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          submitLabel="Add activity"
          pendingLabel="Adding…"
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-2">
          <EditSelectField
            control={form.control}
            name="kind"
            label="Category"
            options={CATEGORY_OPTIONS}
            required
          />
          {kind === "call" || kind === "email" ? (
            withOptions.length > 0 ? (
              <EditSelectField
                control={form.control}
                name="with_party_uuid"
                label="With"
                options={withOptions}
              />
            ) : (
              <div className="flex flex-col gap-1">
                <span className="text-sm/5 font-medium text-label-secondary">With</span>
                <p className="flex flex-wrap items-center gap-x-2 text-sm/5 text-label-tertiary">
                  Add a stakeholder first.
                  {canUpdate ? (
                    <button
                      type="button"
                      className={linkButtonClass}
                      onClick={() => {
                        onOpenChange(false);
                        requestAddPerson();
                      }}
                    >
                      Add a person
                    </button>
                  ) : null}
                </p>
              </div>
            )
          ) : null}
          {kind === "follow_up" ? (
            <EditDateField
              control={form.control}
              name="follow_up_on"
              label="Date"
              min={todayIso()}
              required
            />
          ) : null}
          {kind === "document" ? <UploadDropzone files={files} /> : null}
          {kind ? (
            <EditTextareaField
              control={form.control}
              name="body"
              label={CATEGORIES[kind].textLabel}
            />
          ) : null}
          <FormErrors errors={[form.formState.errors.has_file?.message, error]} />
        </form>
      </Form>
    </FormModal>
  );
}
