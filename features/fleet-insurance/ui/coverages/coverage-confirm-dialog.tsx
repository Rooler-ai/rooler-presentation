"use client";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  insuranceCoverageConfirmFormSchema,
  type InsuranceCoverageConfirmFormValues,
} from "@/shared/schemas";
import {
  EditDateField,
  EditFieldRow,
  EditTextareaField,
  EditTextField,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";

import { useCoverageMutations } from "../../hooks/use-coverages";
import {
  type ConfirmableCoverage,
  confirmFormToRequest,
  coverageToConfirmForm,
} from "../../lib/coverages-form";
import { coverageKindLabel } from "../../model/types";

const FORM_ID = "insurance-coverage-confirm-form";

const moneyChars = (raw: string) => raw.replace(/[^\d.,]/g, "");

/**
 * Confirm a coverage Rooler filled in from FMCSA's records (guide 07, `POST
 * …/insurance-policies/{uuid}/confirm`): add the claims email and deductible,
 * correct what FMCSA had. Only changed fields are sent (an empty one is left
 * as it is); confirming also ticks the "Confirm your auto liability coverage"
 * task done. The one confirm dialog — the Coverages tab and the Liability
 * tab's "Filled in from FMCSA" card both open it.
 */
export function CoverageConfirmDialog({
  coverage,
  onOpenChange,
}: {
  coverage: ConfirmableCoverage | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { confirm } = useCoverageMutations();
  const open = coverage !== null;

  const form = useForm<InsuranceCoverageConfirmFormValues>({
    resolver: zodResolver(
      insuranceCoverageConfirmFormSchema,
    ) as unknown as Resolver<InsuranceCoverageConfirmFormValues>,
    defaultValues: {
      claims_email: "",
      deductible: "",
      insurer_name: "",
      policy_number: "",
      effective_from: "",
      notes: "",
    },
  });

  useEffect(() => {
    if (coverage) form.reset(coverageToConfirmForm(coverage));
  }, [coverage, form]);

  const onSubmit = (values: InsuranceCoverageConfirmFormValues) => {
    if (!coverage) return;
    confirm.mutate(
      { uuid: coverage.uuid, body: confirmFormToRequest(values, coverage) },
      {
        onSuccess: () => {
          showSuccessToast(`${coverageKindLabel(coverage.kind)} coverage confirmed`);
          onOpenChange(false);
        },
        onError: (error) => showApiErrorToast(error, "Couldn't confirm the coverage."),
      },
    );
  };

  const footer = (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-9 rounded-[10px]"
        onClick={() => onOpenChange(false)}
        disabled={confirm.isPending}
      >
        Cancel
      </Button>
      <Button
        type="submit"
        form={FORM_ID}
        className="h-9 rounded-[10px]"
        disabled={confirm.isPending}
      >
        {confirm.isPending ? <Spinner className="size-4" /> : null}
        Confirm
      </Button>
    </>
  );

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={coverage ? `Confirm ${coverageKindLabel(coverage.kind)} coverage` : "Confirm coverage"}
      footer={footer}
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-1.5">
          <p className="pb-1 text-sm/5 font-medium text-label-secondary">
            Rooler filled this in from FMCSA&apos;s records. Add the claims email and deductible,
            and correct anything that&apos;s off.
          </p>
          <EditTextField
            control={form.control}
            name="claims_email"
            label="Claims email"
            placeholder="claims@insurer.com"
          />
          <EditTextField
            control={form.control}
            name="deductible"
            label="Deductible ($)"
            inputMode="decimal"
            sanitize={moneyChars}
          />
          <EditFieldRow>
            <EditTextField control={form.control} name="insurer_name" label="Insurer" />
            <EditTextField control={form.control} name="policy_number" label="Policy number" />
          </EditFieldRow>
          <EditDateField control={form.control} name="effective_from" label="Effective from" />
          <EditTextareaField control={form.control} name="notes" label="Notes" />
        </form>
      </Form>
    </FormModal>
  );
}
