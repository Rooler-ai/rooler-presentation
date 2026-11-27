"use client";

import { useEffect, useRef } from "react";
import {
  useFieldArray,
  useForm,
  useWatch,
  type Control,
  type FieldPath,
  type Resolver,
  type UseFormSetValue,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { InsuranceDocumentDetail, InsurancePolicyRead } from "@/shared/api/generated/models";
import {
  NEW_COVERAGE_VALUE,
  insuranceDocumentConfirmFormSchema,
  type InsuranceDocumentConfirmFormValues,
} from "@/shared/schemas";
import {
  EditDateField,
  EditFieldRow,
  EditSelectField,
  EditTextField,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { DetailPageSection } from "@/shared/ui/detail";
import { IconPlus, IconTrash01 } from "@/shared/ui/icons";

import { useConfirmDocumentMutation } from "../../hooks/use-documents";
import { isStillReadingError, readExtractedTerms, readSync } from "../../lib/documents";
import {
  confirmFormDefaults,
  confirmFormToBody,
  coverageTermsFor,
  defaultCoverageChoice,
} from "../../lib/documents-form";
import { COVERAGE_KIND_LABEL, coverageKindLabel, type CoverageKind } from "../../model/types";
import { FormCheckboxField } from "../form-checkbox-field";

const FORM_ID = "insurance-document-confirm-form";
type Values = InsuranceDocumentConfirmFormValues;

const COVERAGE_KIND_OPTIONS = (Object.keys(COVERAGE_KIND_LABEL) as CoverageKind[]).map((value) => ({
  value,
  label: COVERAGE_KIND_LABEL[value],
}));
const SCHEDULE_TYPE_OPTIONS = [
  { value: "listed", label: "Listed — the insurer keeps a list" },
  { value: "all_owned", label: "All owned — every owned unit" },
];
const COVERS_UNITS_OPTIONS = [
  { value: "trucks", label: "Trucks" },
  { value: "trailers", label: "Trailers" },
  { value: "both", label: "Trucks and trailers" },
];
const MONTH_OPTIONS = Array.from({ length: 12 }, (_, index) => ({
  value: String(index + 1),
  label: new Date(2000, index, 1).toLocaleString("en-US", { month: "long" }),
}));
const digitsOnly = (raw: string) => raw.replace(/\D/g, "");
const moneyChars = (raw: string) => raw.replace(/[^\d.,]/g, "");

const coverageOptionLabel = (coverage: InsurancePolicyRead) =>
  [coverageKindLabel(coverage.kind), coverage.insurer_name, coverage.policy_number]
    .filter(Boolean)
    .join(" · ");

/**
 * Confirm the document (`POST …/confirm`): the terms per coverage, prefilled
 * from what was read (`extracted_terms`) — kind, insurer, policy number,
 * deductible, schedule type, which units, the newly-acquired window (a listed
 * coverage needs the person's tick every time), audit month, effective dates;
 * the coverage the whole list belongs to when lines name none; and the
 * "VINs checked" tick while anything is still open. The schedule check runs
 * right after — its result shows in "Schedule check result".
 */
export function ConfirmDocumentSection({
  doc,
  coverages,
  canEdit,
  pendingDecisions,
  onStillReading,
}: {
  doc: InsuranceDocumentDetail;
  coverages: readonly InsurancePolicyRead[];
  canEdit: boolean;
  /** Unsaved row decisions — they must go first. */
  pendingDecisions: number;
  onStillReading: () => void;
}) {
  const confirm = useConfirmDocumentMutation(doc.uuid);
  const form = useForm<Values>({
    resolver: zodResolver(insuranceDocumentConfirmFormSchema) as unknown as Resolver<Values>,
    defaultValues: confirmFormDefaults(doc, coverages),
  });
  const { reset, control, setValue, formState } = form;
  const { fields, append, remove } = useFieldArray({ control, name: "coverages" });

  // Re-seed when the review moves under the form (a PATCH, a manual entry) or
  // the coverages arrive — unless the person already started editing.
  const seedKey = `${doc.uuid}:${doc.review.unconfirmed_vins}:${doc.review.vins_without_coverage}:${coverages.length}`;
  const seeded = useRef(seedKey);
  useEffect(() => {
    if (seeded.current === seedKey) return;
    seeded.current = seedKey;
    if (!formState.isDirty) reset(confirmFormDefaults(doc, coverages));
    else {
      const fresh = confirmFormDefaults(doc, coverages);
      setValue("needs_coverage", fresh.needs_coverage);
      setValue("needs_vins_confirmed", fresh.needs_vins_confirmed);
    }
  }, [seedKey, doc, coverages, formState.isDirty, reset, setValue]);

  const needsCoverage = useWatch({ control, name: "needs_coverage" });
  const needsVinsConfirmed = useWatch({ control, name: "needs_vins_confirmed" });
  const clause = readExtractedTerms(doc.extracted_terms).newly_acquired_clause;
  const disabled = !canEdit || confirm.isPending || pendingDecisions > 0;
  const activeCoverages = coverages.filter((coverage) => coverage.active);

  const onSubmit = (values: Values) => {
    confirm.mutate(confirmFormToBody(values), {
      onSuccess: (result) => {
        const sync = readSync(result.sync);
        const notices = sync.reduce((sum, row) => sum + row.notices_opened, 0);
        showSuccessToast(
          notices > 0
            ? `Confirmed. The schedule check opened ${notices} notice${notices === 1 ? "" : "s"}.`
            : "Confirmed. The schedule check ran.",
        );
      },
      onError: (error) => {
        if (isStillReadingError(error)) onStillReading();
        showApiErrorToast(error, "Couldn't confirm the document.");
      },
    });
  };

  return (
    <DetailPageSection title="Confirm">
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
          noValidate
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base/6 font-semibold text-label">Coverage terms</h3>
              <Button
                type="button"
                variant="outline"
                className="h-8 rounded-[10px]"
                disabled={disabled}
                onClick={() => {
                  const kind = (doc.coverage?.kind as CoverageKind | undefined) ?? "auto_liability";
                  append(coverageTermsFor(kind, doc, coverages));
                }}
              >
                <IconPlus className="size-4" aria-hidden="true" />
                Add terms
              </Button>
            </div>
            {fields.length === 0 ? (
              <p className="text-sm/5 font-medium text-label-tertiary">
                No terms were read. Confirm the list as is, or add the terms of a coverage.
              </p>
            ) : null}
            {fields.map((field, index) => (
              <CoverageTermsBlock
                key={field.id}
                index={index}
                control={control}
                setValue={setValue}
                doc={doc}
                coverages={coverages}
                clause={clause}
                disabled={disabled}
                onRemove={() => remove(index)}
              />
            ))}
          </div>

          {needsCoverage ? (
            <div className="flex flex-col gap-1.5">
              <p className="text-sm/5 font-medium text-label-secondary">
                {doc.review.vins_without_coverage} VIN
                {doc.review.vins_without_coverage === 1 ? "" : "s"} on this list name no coverage.
                Which coverage is the list for?
              </p>
              <EditSelectField
                control={control}
                name="coverage_uuid"
                label="The list is for"
                required
                options={activeCoverages.map((coverage) => ({
                  value: coverage.uuid,
                  label: coverageOptionLabel(coverage),
                }))}
                disabled={disabled}
              />
            </div>
          ) : null}

          {needsVinsConfirmed ? (
            <FormCheckboxField
              control={control}
              name="vins_confirmed"
              label="I've checked the VINs, counts and pages"
              hint="Open lines are settled for you: a near match with one suggestion is accepted, a VIN with no match is kept as on the policy but not in the fleet. A VIN matching several units still needs a decision above."
              disabled={disabled}
            />
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm/5 font-medium text-label-tertiary">
              {pendingDecisions > 0
                ? "Save or discard the decisions above first."
                : "Confirming writes the terms to the coverages and runs the schedule check."}
            </p>
            <Button
              type="submit"
              form={FORM_ID}
              className="h-9 shrink-0 rounded-[10px]"
              disabled={disabled}
            >
              {confirm.isPending ? <Spinner className="size-4" /> : null}
              Confirm document
            </Button>
          </div>
        </form>
      </Form>
    </DetailPageSection>
  );
}

function CoverageTermsBlock({
  index,
  control,
  setValue,
  doc,
  coverages,
  clause,
  disabled,
  onRemove,
}: {
  index: number;
  control: Control<Values>;
  setValue: UseFormSetValue<Values>;
  doc: InsuranceDocumentDetail;
  coverages: readonly InsurancePolicyRead[];
  clause: string | null;
  disabled: boolean;
  onRemove: () => void;
}) {
  const kind = useWatch({ control, name: `coverages.${index}.kind` });
  const scheduleType = useWatch({ control, name: `coverages.${index}.schedule_type` });
  const days = useWatch({ control, name: `coverages.${index}.newly_acquired_days` });
  const uuid = useWatch({ control, name: `coverages.${index}.uuid` });

  // A new kind writes to another coverage: pick that kind's default again.
  const previousKind = useRef(kind);
  useEffect(() => {
    if (previousKind.current === kind) return;
    previousKind.current = kind;
    setValue(`coverages.${index}.uuid`, defaultCoverageChoice(kind, doc, coverages), {
      shouldDirty: true,
    });
  }, [kind, index, doc, coverages, setValue]);

  const targetOptions = [
    ...coverages
      .filter((coverage) => coverage.active && coverage.kind === kind)
      .map((coverage) => ({ value: coverage.uuid, label: coverageOptionLabel(coverage) })),
    {
      value: NEW_COVERAGE_VALUE,
      label: `Add as a new ${coverageKindLabel(kind).toLowerCase()} coverage`,
    },
  ];
  const showWindowTick = scheduleType === "listed" || days !== "";
  const name = (field: string) => `coverages.${index}.${field}` as FieldPath<Values>;

  return (
    // The border sits on a wrapper: a `<legend>` must be the fieldset's first
    // child, and inside a bordered fieldset it would cut into the border.
    <div className="rounded-xl border border-line p-3">
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-2 flex w-full items-center justify-between gap-2 text-sm/5 font-semibold text-label">
          {coverageKindLabel(kind)}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 text-label-secondary"
            aria-label="Remove these terms"
            onClick={onRemove}
            disabled={disabled}
          >
            <IconTrash01 className="size-4" aria-hidden="true" />
          </Button>
        </legend>
        <EditFieldRow>
          <EditSelectField
            control={control}
            name={name("kind")}
            label="Coverage kind"
            options={COVERAGE_KIND_OPTIONS}
            required
            disabled={disabled}
          />
          <EditSelectField
            control={control}
            name={name("uuid")}
            label="Write to"
            options={targetOptions}
            required
            disabled={disabled}
          />
        </EditFieldRow>
        <EditFieldRow>
          <EditTextField
            control={control}
            name={name("insurer_name")}
            label="Insurer"
            required={uuid === NEW_COVERAGE_VALUE}
            disabled={disabled}
          />
          <EditTextField
            control={control}
            name={name("policy_number")}
            label="Policy number"
            disabled={disabled}
          />
        </EditFieldRow>
        <EditFieldRow>
          <EditTextField
            control={control}
            name={name("deductible")}
            label="Deductible"
            inputMode="decimal"
            sanitize={moneyChars}
            disabled={disabled}
          />
          <EditSelectField
            control={control}
            name={name("audit_month")}
            label="Audit month"
            options={MONTH_OPTIONS}
            disabled={disabled}
          />
        </EditFieldRow>
        <EditFieldRow>
          <EditSelectField
            control={control}
            name={name("schedule_type")}
            label="Schedule type"
            options={SCHEDULE_TYPE_OPTIONS}
            disabled={disabled}
          />
          <EditSelectField
            control={control}
            name={name("covers_units")}
            label="Covers"
            options={COVERS_UNITS_OPTIONS}
            disabled={disabled}
          />
        </EditFieldRow>
        <EditFieldRow>
          <EditTextField
            control={control}
            name={name("newly_acquired_days")}
            label="Newly-acquired window (days)"
            inputMode="numeric"
            sanitize={digitsOnly}
            required={scheduleType === "listed"}
            disabled={disabled}
          />
          <div className="min-w-0 flex-1" />
        </EditFieldRow>
        {showWindowTick ? (
          <FormCheckboxField
            control={control}
            name={name("newly_acquired_confirmed")}
            label="The newly-acquired window matches the policy"
            hint={
              clause
                ? `Read from the policy: “${clause}”`
                : "How many days a newly bought unit is covered before it must be reported."
            }
            disabled={disabled}
          />
        ) : null}
        <EditFieldRow>
          <EditDateField
            control={control}
            name={name("effective_from")}
            label="Effective from"
            disabled={disabled}
          />
          <EditDateField
            control={control}
            name={name("effective_to")}
            label="Effective to"
            disabled={disabled}
          />
        </EditFieldRow>
      </fieldset>
    </div>
  );
}
