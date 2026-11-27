"use client";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { InsuranceDocumentDetail } from "@/shared/api/generated/models";
import {
  insuranceManualEntryFormSchema,
  normalizeVin,
  type InsuranceManualEntryFormValues,
} from "@/shared/schemas";
import {
  EditDateField,
  EditFieldRow,
  EditSelectField,
  EditTextField,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";

import { useAddEntryMutation } from "../../hooks/use-documents";
import { isStillReadingError } from "../../lib/documents";
import { manualEntryDefaults, manualEntryToBody } from "../../lib/documents-form";
import { COVERAGE_KIND_LABEL, type CoverageKind } from "../../model/types";

const FORM_ID = "insurance-manual-entry-form";
const digitsOnly = (raw: string) => raw.replace(/\D/g, "");
const moneyChars = (raw: string) => raw.replace(/[^\d.,]/g, "");

const COVERAGE_KIND_OPTIONS = (Object.keys(COVERAGE_KIND_LABEL) as CoverageKind[]).map((value) => ({
  value,
  label: COVERAGE_KIND_LABEL[value],
}));

/**
 * "Add a VIN by hand" (`POST …/entries`) — for an unreadable upload or a line
 * the reading missed. An exact valid match is accepted on the spot; anything
 * else lands in the table to decide like a read line. Stays open after a
 * save so the next VIN can be typed straight away.
 */
export function AddEntryDialog({
  doc,
  open,
  onOpenChange,
  onStillReading,
}: {
  doc: InsuranceDocumentDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStillReading: () => void;
}) {
  const add = useAddEntryMutation(doc.uuid);
  const form = useForm<InsuranceManualEntryFormValues>({
    resolver: zodResolver(
      insuranceManualEntryFormSchema,
    ) as unknown as Resolver<InsuranceManualEntryFormValues>,
    defaultValues: manualEntryDefaults(doc),
  });
  const { reset } = form;
  const docKind = doc.kind;

  useEffect(() => {
    if (open) reset(manualEntryDefaults({ kind: docKind }));
  }, [open, docKind, reset]);

  const onSubmit = (values: InsuranceManualEntryFormValues) => {
    add.mutate(manualEntryToBody(values), {
      onSuccess: () => {
        showSuccessToast(`Added ${normalizeVin(values.vin)}.`);
        reset({ ...manualEntryDefaults({ kind: docKind }), page: values.page });
      },
      onError: (error) => {
        if (isStillReadingError(error)) onStillReading();
        showApiErrorToast(error, "Couldn't add the VIN.");
      },
    });
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!add.isPending) onOpenChange(next);
      }}
      title="Add a VIN by hand"
      size="sm"
      keepOnOutsidePress
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            onClick={() => onOpenChange(false)}
            disabled={add.isPending}
          >
            Done
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            className="h-9 rounded-[10px]"
            disabled={add.isPending}
          >
            {add.isPending ? <Spinner className="size-4" /> : null}
            Add VIN
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-3"
          noValidate
        >
          <EditTextField
            control={form.control}
            name="vin"
            label="VIN"
            required
            sanitize={(raw) => normalizeVin(raw).slice(0, 17)}
            disabled={add.isPending}
          />
          <EditFieldRow>
            <EditTextField
              control={form.control}
              name="page"
              label="Page"
              inputMode="numeric"
              sanitize={digitsOnly}
              disabled={add.isPending}
            />
            <EditSelectField
              control={form.control}
              name="coverage_kind"
              label="Coverage"
              options={COVERAGE_KIND_OPTIONS}
              disabled={add.isPending}
            />
          </EditFieldRow>
          <EditFieldRow>
            <EditTextField
              control={form.control}
              name="stated_value"
              label="Stated value"
              inputMode="decimal"
              sanitize={moneyChars}
              disabled={add.isPending}
            />
            <EditTextField
              control={form.control}
              name="deductible"
              label="Deductible"
              inputMode="decimal"
              sanitize={moneyChars}
              disabled={add.isPending}
            />
          </EditFieldRow>
          <EditFieldRow>
            <EditDateField
              control={form.control}
              name="effective_on"
              label="Effective on"
              disabled={add.isPending}
            />
            {doc.kind === "endorsement" ? (
              <EditSelectField
                control={form.control}
                name="change"
                label="Change"
                options={[
                  { value: "add", label: "Adds the vehicle" },
                  { value: "delete", label: "Deletes the vehicle" },
                ]}
                disabled={add.isPending}
              />
            ) : null}
          </EditFieldRow>
          <p className="text-sm/5 font-medium text-label-tertiary">
            Leave the coverage empty to use the document&apos;s.
          </p>
        </form>
      </Form>
    </FormModal>
  );
}
