"use client";

import { useEffect } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  INSURANCE_COVERAGE_UNSET,
  insurancePolicyCoverageFormSchema,
  type InsurancePolicyCoverageFormValues,
} from "@/shared/schemas";
import {
  EditFieldRow,
  EditSelectField,
  EditSwitchField,
  EditTextareaField,
  EditTextField,
  FormModal,
  FormModalFooter,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { SCHEDULE_TYPE_LABEL } from "../../lib/coverages";
import { isLiabilityKind } from "../../lib/policies";
import { emptyPolicyCoverageForm } from "../../lib/policies-form";
import { COVERAGE_KIND_LABEL } from "../../model/types";

const FORM_ID = "insurance-policy-coverage-form";

const KIND_OPTIONS = Object.entries(COVERAGE_KIND_LABEL).map(([value, label]) => ({
  value,
  label,
}));
const NOT_SET = { value: INSURANCE_COVERAGE_UNSET, label: "Not set" };
const LIMIT_STYLE_OPTIONS = [
  { value: "combined_single_limit", label: "One combined limit" },
  { value: "each_occurrence", label: "Per occurrence" },
  { value: "split", label: "Split: bodily injury + property damage" },
];
const SCHEDULE_OPTIONS = [
  NOT_SET,
  { value: "listed", label: `${SCHEDULE_TYPE_LABEL.listed}: only the units on the policy` },
  { value: "all_owned", label: `${SCHEDULE_TYPE_LABEL.all_owned}: every unit, no notices` },
];
const COVERS_OPTIONS = [
  NOT_SET,
  { value: "trucks", label: "Trucks" },
  { value: "trailers", label: "Trailers" },
  { value: "both", label: "Trucks and trailers" },
];

const moneyChars = (raw: string) => raw.replace(/[^\d.,]/g, "");

/**
 * Add or edit one coverage. The dialog only collects the values: the create
 * page keeps them in its form, the detail page writes them. `initial` set =
 * open, on those values; null = closed.
 */
export function PolicyCoverageDialog({
  initial,
  isNew,
  isPending,
  onOpenChange,
  onSubmit,
}: {
  initial: InsurancePolicyCoverageFormValues | null;
  isNew: boolean;
  isPending?: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: InsurancePolicyCoverageFormValues) => void;
}) {
  const form = useForm<InsurancePolicyCoverageFormValues>({
    resolver: zodResolver(
      insurancePolicyCoverageFormSchema,
    ) as unknown as Resolver<InsurancePolicyCoverageFormValues>,
    defaultValues: emptyPolicyCoverageForm(),
  });
  const { control } = form;

  useEffect(() => {
    if (initial) form.reset(initial);
  }, [initial, form]);

  const kind = useWatch({ control, name: "kind" });
  const limitStyle = useWatch({ control, name: "limit_style" });
  const liability = isLiabilityKind(kind);

  return (
    <FormModal
      open={initial !== null}
      onOpenChange={onOpenChange}
      title={isNew ? "Add coverage" : "Edit coverage"}
      size="md"
      footer={
        <FormModalFooter
          formId={FORM_ID}
          submitLabel={isNew ? "Add" : "Save"}
          pendingLabel="Saving…"
          isPending={isPending}
          onCancel={() => onOpenChange(false)}
        />
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          // Rendered inside the create page's form tree: keep this submit from reaching it.
          onSubmit={(event) => {
            event.stopPropagation();
            void form.handleSubmit(onSubmit)(event);
          }}
          className="flex flex-col gap-1.5"
        >
          <EditSelectField
            control={control}
            name="kind"
            label="Coverage"
            options={KIND_OPTIONS}
            required
          />
          {liability ? (
            <EditSelectField
              control={control}
              name="limit_style"
              label="How the limit is stated"
              options={LIMIT_STYLE_OPTIONS}
            />
          ) : null}
          {liability && limitStyle === "split" ? (
            <EditFieldRow>
              <EditTextField
                control={control}
                name="bodily_injury"
                label="Bodily injury, per accident ($)"
                inputMode="decimal"
                sanitize={moneyChars}
              />
              <EditTextField
                control={control}
                name="property_damage"
                label="Property damage ($)"
                inputMode="decimal"
                sanitize={moneyChars}
              />
            </EditFieldRow>
          ) : (
            <EditTextField
              control={control}
              name="limit"
              label="Limit ($)"
              inputMode="decimal"
              sanitize={moneyChars}
            />
          )}
          <EditFieldRow>
            <EditTextField
              control={control}
              name="deductible"
              label="Deductible ($)"
              inputMode="decimal"
              sanitize={moneyChars}
            />
            <EditTextField
              control={control}
              name="claims_email"
              label="Claims email"
              placeholder="claims@insurer.com"
            />
          </EditFieldRow>
          <EditFieldRow>
            <EditSelectField
              control={control}
              name="schedule_type"
              label="Which units"
              options={SCHEDULE_OPTIONS}
            />
            <EditSelectField
              control={control}
              name="covers_units"
              label="Covers"
              options={COVERS_OPTIONS}
            />
          </EditFieldRow>
          <EditSwitchField control={control} name="active" label="Active" />
          <EditTextareaField control={control} name="notes" label="Notes" />
        </form>
      </Form>
    </FormModal>
  );
}
