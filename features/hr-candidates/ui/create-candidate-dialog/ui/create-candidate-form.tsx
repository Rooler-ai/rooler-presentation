"use client";

import { useEffect, useId } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useMe } from "@/entities/user";
import { useCreateCandidateMutation, usePipelineSourcesQuery } from "@/features/hr-candidates";
import { CdlClass, IntakePosition, SendLink, YearsDriving } from "@/shared/api/generated/models";
import { useDebouncedValue, useEntityDetailUrlOpeners } from "@/shared/hooks";
import {
  CompanyField,
  EditEntityField,
  EditPhoneField,
  EditSelectField,
  EditTextareaField,
  EditTextField,
  FormModal,
  FormModalFooter,
  setCompanyChoiceError,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { useTargetCompanyUuid } from "@/shared/tenancy";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Form } from "@/shared/ui/components/form";
import { createCandidateFormSchema, type CreateCandidateFormValues } from "@/shared/schemas";

import { useCandidateMatchQuery, useIntakeFormQuery } from "../hooks/use-add-candidate";
import { createCandidateFormValuesToRequest } from "../lib/create-candidate-form-mapper";
import { CandidateMatchBanner } from "./candidate-match-banner";
import { FieldGroup, PillRow, SectionCaption } from "./candidate-field-group";

const FORM_ID = "create-candidate-form";

const POSITION_OPTIONS = [
  { value: IntakePosition.not_sure, label: "Not sure yet" },
  { value: IntakePosition.company_driver, label: "Company driver" },
  { value: IntakePosition.owner_operator, label: "Owner-operator" },
  { value: IntakePosition.lease_operator, label: "Lease purchase" },
];

const CDL_OPTIONS = [
  { value: CdlClass.A, label: "Class A" },
  { value: CdlClass.B, label: "Class B" },
  { value: CdlClass.none, label: "No CDL yet" },
];

const YEARS_OPTIONS = [
  { value: YearsDriving.under_1, label: "Under 1" },
  { value: YearsDriving["1_2"], label: "1–2" },
  { value: YearsDriving["3_5"], label: "3–5" },
  { value: YearsDriving["5_plus"], label: "5+" },
];

const SEND_LINK_OPTIONS = [
  { value: SendLink.text_and_email, label: "Text and email" },
  { value: SendLink.text, label: "Text" },
  { value: SendLink.email, label: "Email" },
  { value: SendLink.none, label: "Don’t send yet" },
];

const defaultValues = (recruiterUserUuid: string): CreateCandidateFormValues => ({
  company_uuid: "",
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  position: IntakePosition.not_sure,
  cdlClass: "",
  yearsDriving: "",
  homeZip: "",
  recruiterUserUuid,
  sourceUuid: "",
  note: "",
  consentGiven: false,
  sendLink: SendLink.none,
});

export interface CreateCandidateFormProps {
  onCancel: () => void;
  onCreated?: () => void;
}

/**
 * "Add candidate" (2026-11-06 design): for a driver met at a truck stop, a
 * hiring event or on the phone. Name and mobile number are enough to start —
 * `POST /hr/hiring-cases` makes the same New lead as Quick apply, so the
 * driver fills the full application from the link. The duplicate check runs
 * as the recruiter types (`GET /hr/hiring-cases/match`); it only ever flags,
 * never blocks or merges. Under several selected companies the form asks
 * which company the case opens in first (`CompanyField`).
 */
export function CreateCandidateForm({ onCancel, onCreated }: CreateCandidateFormProps) {
  const router = useRouter();
  const { candidatePageHref } = useEntityDetailUrlOpeners();
  const { user: me } = useMe();
  const mutation = useCreateCandidateMutation();
  const { data: sourcesData, isLoading: isSourcesLoading } = usePipelineSourcesQuery();
  const sources = sourcesData ?? [];

  const form = useForm<CreateCandidateFormValues>({
    resolver: zodResolver(
      createCandidateFormSchema,
    ) as unknown as Resolver<CreateCandidateFormValues>,
    defaultValues: defaultValues(""),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const { errors } = form.formState;
  // The company the case opens in: the field's pick, else the one selected
  // company. The intake form (consent words name the carrier) and the
  // duplicate check are asked in it.
  const targetCompanyUuid = useTargetCompanyUuid(form.watch("company_uuid") || null);
  const { data: intakeForm } = useIntakeFormQuery(targetCompanyUuid);

  // Prefills to the current user once their uuid is known — a plain default
  // can't read it (the hook resolves after first render).
  useEffect(() => {
    if (me?.uuid) form.setValue("recruiterUserUuid", me.uuid, { shouldDirty: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when `me` first resolves
  }, [me?.uuid]);

  const phone = form.watch("phone");
  const email = form.watch("email");
  const consentGiven = form.watch("consentGiven");
  const debouncedPhone = useDebouncedValue(phone, 400);
  const debouncedEmail = useDebouncedValue(email, 400);
  const matchQuery = useCandidateMatchQuery(targetCompanyUuid, debouncedPhone, debouncedEmail);
  const matches = (matchQuery.data ?? []).slice(0, 3);

  const isBusy = mutation.isPending;
  const consentHintId = useId();

  const positionOptions = intakeForm?.positions?.length
    ? intakeForm.positions.map((item) => ({ value: item.value ?? "", label: item.label ?? "" }))
    : POSITION_OPTIONS;

  const sendLinkDisabled = new Set<string>([
    ...(consentGiven ? [] : [SendLink.text, SendLink.text_and_email]),
    ...(email.trim() ? [] : [SendLink.email, SendLink.text_and_email]),
  ]);

  const handleValidSubmit = (values: CreateCandidateFormValues) => {
    const data = createCandidateFormValuesToRequest(values);
    mutation.mutate(
      { data, companyUuid: values.company_uuid || targetCompanyUuid },
      {
        onSuccess: (created) => {
          showSuccessToast("Candidate added");
          onCreated?.();
          const href = candidatePageHref(created.uuid);
          if (href !== "#") router.push(href);
        },
        // "Choose a company" lands on the field; the 409 "already has an open
        // hiring case" sentence is user-ready.
        onError: (error) => {
          if (!setCompanyChoiceError(error, form.setError)) {
            showApiErrorToast(error, "Couldn't add the candidate");
          }
        },
      },
    );
  };

  return (
    <FormModal
      open
      onOpenChange={(next) => {
        if (!next) onCancel();
      }}
      title="Add candidate"
      size="md"
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={onCancel}
          submitLabel="Add to New lead"
          pendingLabel="Adding…"
          isPending={isBusy}
        />
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit(handleValidSubmit)}
          noValidate
          className="flex flex-col gap-5"
        >
          <p className="text-sm font-medium text-label-secondary">
            For someone you met or talked to. Name and mobile number are enough to start.
          </p>

          <CompanyField disabled={isBusy} />

          <div className="flex flex-col gap-2.5">
            <SectionCaption>Who</SectionCaption>
            <div className="grid grid-cols-2 gap-2">
              <EditTextField control={form.control} name="firstName" label="First name" required />
              <EditTextField control={form.control} name="lastName" label="Last name" required />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <EditPhoneField control={form.control} name="phone" label="Mobile number" required />
              <EditTextField control={form.control} name="email" label="Email" placeholder="" />
            </div>
            <CandidateMatchBanner matches={matches} onReengaged={onCancel} />
          </div>

          <div className="flex flex-col gap-2.5">
            <SectionCaption>Fit</SectionCaption>
            <EditSelectField
              control={form.control}
              name="position"
              label="Position"
              options={positionOptions}
              disabled={isBusy}
            />
            <div className="grid grid-cols-2 gap-2">
              <EditSelectField
                control={form.control}
                name="cdlClass"
                label="CDL"
                options={CDL_OPTIONS}
                disabled={isBusy}
              />
              <EditSelectField
                control={form.control}
                name="yearsDriving"
                label="Years driving"
                options={YEARS_OPTIONS}
                disabled={isBusy}
              />
            </div>
            <div className="w-40">
              <EditTextField
                control={form.control}
                name="homeZip"
                label="Home ZIP"
                inputMode="numeric"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <SectionCaption>Tracking</SectionCaption>
            <div className="grid grid-cols-2 gap-2">
              <EditSelectField
                control={form.control}
                name="sourceUuid"
                label="Where they came from"
                options={sources.map((source) => ({ value: source.uuid, label: source.name }))}
                disabled={isSourcesLoading}
              />
              <EditEntityField
                control={form.control}
                name="recruiterUserUuid"
                label="Recruiter"
                entityType="user"
              />
            </div>
            <EditTextareaField
              control={form.control}
              name="note"
              label="Note"
              placeholder="For example: met at the Love's in West Memphis, wants regional, home every weekend"
              className="h-20"
            />
          </div>

          <div className="flex flex-col gap-2.5">
            <SectionCaption>Calls and texts</SectionCaption>
            <Controller
              control={form.control}
              name="consentGiven"
              render={({ field }) => (
                <label className="flex items-start gap-2.5 rounded-xl border border-line bg-surface px-3 py-2.5">
                  <Checkbox
                    checked={field.value}
                    disabled={isBusy}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                    aria-describedby={consentHintId}
                    className="mt-0.5"
                  />
                  <span className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium text-label">
                      {intakeForm?.recruiter_consent_words ??
                        "They agreed to calls and texts, including automated ones"}
                    </span>
                    <span id={consentHintId} className="text-xs font-medium text-label-tertiary">
                      Check this only if they said yes. Rooler saves who checked it, when, and how
                      they agreed.
                    </span>
                  </span>
                </label>
              )}
            />
          </div>

          <div className="flex flex-col gap-2.5">
            <SectionCaption>Application link</SectionCaption>
            <Controller
              control={form.control}
              name="sendLink"
              render={({ field }) => (
                <FieldGroup label="Application link" error={errors.sendLink?.message}>
                  <PillRow
                    label="Application link"
                    options={SEND_LINK_OPTIONS}
                    value={field.value}
                    disabled={isBusy}
                    disabledOptions={sendLinkDisabled}
                    onPick={field.onChange}
                  />
                </FieldGroup>
              )}
            />
            <p className="text-xs font-medium text-label-tertiary">
              Text needs their OK under Calls and texts. Email needs an email address.
            </p>
          </div>
        </form>
      </Form>
    </FormModal>
  );
}
