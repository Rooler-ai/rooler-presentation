"use client";

import { useMemo, useState } from "react";
import { useForm, useWatch, type Control, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import { z } from "zod";

import type { PersonRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  EditDateField,
  EditFieldRow,
  EditPhoneField,
  EditTextareaField,
  EditTextField,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Skeleton } from "@/shared/ui/components/skeleton";

import {
  useApplicationFormDefinition,
  useEditApplicationSectionMutation,
} from "../../../hooks/use-candidate-application-edit";
import { useUpdateCandidatePersonMutation } from "../../../hooks/use-candidate-person";
import {
  buildEditPayload,
  editFieldErrors,
  isFormPath,
  maskedHint,
  sectionTopFields,
  toEditValues,
  type ApplicationEditPage,
  type ApplicationEditValues,
  type ApplicationFormDefinition,
} from "../../../lib/application-edit";
import { prefillSection } from "../../../lib/application-edit-prefill";
import { DATE_OF_BIRTH_MIN, dateOfBirthMax } from "../../../lib/date-of-birth-range";
import {
  buildPersonPatch,
  isPhoneLike,
  mainInfoApplicationPages,
  SSN_PATTERN,
  toPersonForm,
  type MainInfoPersonForm,
  type MainInfoValues,
} from "../../../lib/main-info";
import type { CandidateApplication } from "../../../model/candidate-application";
import {
  ApplicationEditField,
  type ApplicationEditFormValues,
} from "./application/application-edit-fields";
import { EDIT_NEEDS_SIGNED_HINT } from "./application/application-edit-button";

const FORM_ID = "candidate-main-info-edit";

/** The backend's reason rule for a staff edit of the application: 10–1000 characters. */
const REASON_MIN = 10;
const REASON_MAX = 1000;

const schema = z.object({
  person: z.object({
    firstName: z.string().trim().max(100, "Keep it under 100 characters"),
    middleName: z.string().trim().max(100, "Keep it under 100 characters"),
    lastName: z.string().trim().max(100, "Keep it under 100 characters"),
    email: z.union([z.literal(""), z.string().trim().email("Enter a valid email address")]),
    phone: z.string().refine(isPhoneLike, "Enter a valid phone number"),
    dateOfBirth: z.string(),
    ssn: z
      .string()
      .trim()
      .refine(
        (value) => value === "" || SSN_PATTERN.test(value),
        "Enter 9 digits, like 123-45-6789",
      ),
  }),
  values: z.record(z.string(), z.unknown()),
  // The 10-character floor applies only when an application answer changed — checked on submit.
  reason: z.string().max(REASON_MAX, `Keep the reason under ${REASON_MAX} characters`),
});

type MainInfoFormValues = {
  person: MainInfoPersonForm;
  values: ApplicationEditValues;
  reason: string;
};

/** Read-only rows of the answers only the application holds, when they can't be edited here. */
const APPLICATION_ROWS: { label: string; pick: (values: MainInfoValues) => string | null }[] = [
  { label: "Secondary phone", pick: (v) => v.secondaryPhone },
  { label: "Preferred contact method", pick: (v) => v.contactPreference },
  { label: "Best time to contact", pick: (v) => v.bestTime },
  { label: "Emergency contact name", pick: (v) => v.emergencyName },
  { label: "Emergency contact phone", pick: (v) => v.emergencyPhone },
  { label: "Emergency contact relationship", pick: (v) => v.emergencyRelationship },
];

export interface CandidateMainInfoEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  caseUuid: string;
  person: PersonRead;
  application: CandidateApplication | null;
  /** What the card shows — the read-only application rows print it. */
  shown: MainInfoValues;
}

/**
 * The Main info pencil's dialog. Identity and contact go to the person
 * (`PATCH /hr/hiring/persons/{uuid}`); the answers only the application holds
 * (secondary phone, contact preference, best time, emergency contact) go to its
 * `details` section as a staff edit (`PATCH …/application`, with a reason) — only
 * once the driver has signed and with `hiring_application:update`, read-only
 * otherwise. The date of birth and SSN need `person:read_pii`.
 */
export function CandidateMainInfoEditDialog(props: CandidateMainInfoEditDialogProps) {
  const { open, onOpenChange, caseUuid, application } = props;
  const canEditApplication =
    useCan(PERMISSIONS.HIRING_APPLICATION_UPDATE) && application?.source === "signed";
  const definition = useApplicationFormDefinition(caseUuid, open && canEditApplication);

  if (canEditApplication && definition.isPending) {
    return (
      <FormModal open={open} onOpenChange={onOpenChange} title="Edit main info" size="md">
        <div className="flex flex-col gap-2" aria-busy>
          <Skeleton className="h-[50px] rounded-xl" />
          <Skeleton className="h-[50px] rounded-xl" />
          <Skeleton className="h-[50px] rounded-xl" />
        </div>
      </FormModal>
    );
  }

  return (
    <MainInfoForm
      {...props}
      // A definition that failed to load leaves the application answers read-only.
      definition={canEditApplication ? (definition.data ?? null) : null}
      applicationLocked={!canEditApplication}
    />
  );
}

function MainInfoForm({
  open,
  onOpenChange,
  caseUuid,
  person,
  application,
  shown,
  definition,
  applicationLocked,
}: CandidateMainInfoEditDialogProps & {
  definition: ApplicationFormDefinition | null;
  applicationLocked: boolean;
}) {
  const canEditPii = useCan(PERMISSIONS.PERSON_READ_PII);
  const personMutation = useUpdateCandidatePersonMutation(caseUuid, person.uuid);
  const applicationMutation = useEditApplicationSectionMutation(caseUuid);

  const pages = useMemo<ApplicationEditPage[]>(
    () => (definition ? mainInfoApplicationPages(definition) : []),
    [definition],
  );
  const appFields = sectionTopFields(pages);
  const [personBaseline] = useState(() => toPersonForm(person));
  // Moves to the saved answers when the application part saves and the person part
  // then fails, so a retry doesn't resend them (the server's "Nothing changed").
  const [appBaseline, setAppBaseline] = useState<ApplicationEditValues>(() =>
    definition
      ? toEditValues(pages, prefillSection("details", application?.values, definition).answers)
      : {},
  );
  const ssnLast4 = /(\d{4})$/.exec(person.ssn ?? "")?.[1] ?? null;

  const form = useForm<MainInfoFormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<MainInfoFormValues>,
    defaultValues: { person: personBaseline, values: appBaseline, reason: "" },
  });
  const watched = useWatch({ control: form.control }) as Partial<MainInfoFormValues>;
  const appChanged =
    pages.length > 0 &&
    Object.keys(buildEditPayload(pages, watched.values ?? appBaseline, appBaseline)).length > 0;
  const personChanged =
    Object.keys(
      buildPersonPatch(
        { ...personBaseline, ...watched.person } as MainInfoPersonForm,
        personBaseline,
        { canEditPii },
      ),
    ).length > 0;
  const pending = personMutation.isPending || applicationMutation.isPending;

  const submit = form.handleSubmit(async ({ person: personValues, values, reason }) => {
    const appPayload = pages.length ? buildEditPayload(pages, values, appBaseline) : {};
    const personPatch = buildPersonPatch(personValues, personBaseline, { canEditPii });
    const hasApp = Object.keys(appPayload).length > 0;
    const hasPerson = Object.keys(personPatch).length > 0;
    if (!hasApp && !hasPerson) return;
    if (hasApp && reason.trim().length < REASON_MIN) {
      form.setError("reason", {
        type: "min",
        message: `Say why you are changing the application (at least ${REASON_MIN} characters)`,
      });
      return;
    }

    // The application first: its staff edit copies the version's name, DOB and phone
    // onto the person, which would undo a person edit saved before it.
    if (hasApp) {
      try {
        await applicationMutation.mutateAsync({
          section: "details",
          values: appPayload,
          reason: reason.trim(),
        });
        setAppBaseline(values);
      } catch (error) {
        const refusal =
          isAxiosError(error) && error.response?.status === 422
            ? editFieldErrors(error.response.data)
            : null;
        let placedAll = Boolean(refusal && Object.keys(refusal.errors).length);
        for (const [key, message] of Object.entries(refusal?.errors ?? {})) {
          if (isFormPath(pages, key)) form.setError(`values.${key}`, { type: "server", message });
          else placedAll = false;
        }
        if (!placedAll) showApiErrorToast(error, "Couldn't save the application answers");
        return;
      }
    }

    if (hasPerson) {
      try {
        await personMutation.mutateAsync(personPatch);
      } catch (error) {
        showApiErrorToast(
          error,
          hasApp
            ? "The application answers were saved, but the driver's details weren't"
            : "Couldn't save the driver's details",
        );
        return;
      }
    }

    showSuccessToast("Main info updated.");
    onOpenChange(false);
  });

  const control = form.control;
  // The shared answer fields are typed for the section dialog's `{values, reason}` form;
  // this form carries the same two keys (plus `person`), so the same paths resolve.
  const answerControl = control as unknown as Control<ApplicationEditFormValues>;

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Edit main info"
      size="md"
      keepOnOutsidePress
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            disabled={(!appChanged && !personChanged) || pending}
          >
            {pending ? "Saving…" : "Save"}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <section className="flex flex-col gap-2">
            <h3 className="text-base/6 font-semibold text-label">Driver</h3>
            <EditFieldRow>
              <EditTextField control={control} name="person.firstName" label="First name" />
              <EditTextField control={control} name="person.lastName" label="Last name" />
            </EditFieldRow>
            <EditTextField control={control} name="person.middleName" label="Middle name" />
            <EditFieldRow>
              <EditTextField control={control} name="person.email" label="Email" />
              <EditPhoneField control={control} name="person.phone" label="Phone" />
            </EditFieldRow>
            {canEditPii ? (
              <EditFieldRow>
                <EditDateField
                  control={control}
                  name="person.dateOfBirth"
                  label="Date of birth"
                  min={DATE_OF_BIRTH_MIN}
                  max={dateOfBirthMax()}
                />
                <EditTextField
                  control={control}
                  name="person.ssn"
                  label="SSN"
                  placeholder={maskedHint(ssnLast4)}
                />
              </EditFieldRow>
            ) : null}
          </section>

          <section className="flex flex-col gap-2 border-t border-line pt-4">
            <h3 className="text-base/6 font-semibold text-label">From the application</h3>
            {appFields.length ? (
              <>
                <p className="text-sm/5 font-medium text-label-secondary">
                  Saved as a new signed version of the application marked as a staff edit, with your
                  reason. The driver&apos;s own signed version stays the legal record.
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {appFields.map((field) => (
                    <ApplicationEditField
                      key={field.key}
                      control={answerControl}
                      field={field}
                      name={`values.${field.key}`}
                    />
                  ))}
                </div>
                {appChanged ? (
                  <EditTextareaField
                    control={control}
                    name="reason"
                    label="Reason for the change *"
                    placeholder={`Why the application is being changed (at least ${REASON_MIN} characters)`}
                  />
                ) : null}
              </>
            ) : (
              <>
                <p className="text-sm/5 font-medium text-label-secondary">
                  {applicationLocked
                    ? application?.source === "signed"
                      ? "Only people who can edit the application can change these."
                      : `${EDIT_NEEDS_SIGNED_HINT}.`
                    : "The application form didn't load, so these can't be changed right now."}
                </p>
                <dl className="flex flex-col gap-1.5 text-sm/5 font-medium">
                  {APPLICATION_ROWS.map((row) => (
                    <div key={row.label} className="flex gap-4">
                      <dt className="w-50 shrink-0 text-label-secondary">{row.label}</dt>
                      <dd className="min-w-0 flex-1 break-words text-label">
                        {row.pick(shown) ?? "--"}
                      </dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </section>
        </form>
      </Form>
    </FormModal>
  );
}
