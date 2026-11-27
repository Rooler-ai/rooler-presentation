"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { InsurancePolicyRead } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import {
  insuranceAuditExportFormSchema,
  type InsuranceAuditExportFormValues,
} from "@/shared/schemas";
import { EditSelectField, FormModal, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconDownload01, IconInfoCircle } from "@/shared/ui/icons";

import {
  canAuditExport,
  coverageOptionLabel,
  currentPolicyYear,
  policyYearOptions,
} from "../../lib/reports";
import { downloadAuditExport } from "../../lib/reports-download";
import { coverageKindLabel } from "../../model/types";

const FORM_ID = "insurance-audit-export-form";

const defaultsFor = (
  coverage: InsurancePolicyRead | undefined,
): InsuranceAuditExportFormValues => ({
  coverage_uuid: coverage?.uuid ?? "",
  year: coverage ? String(currentPolicyYear(coverage.effective_from, new Date())) : "",
});

/**
 * "Audit export": every unit on the coverage in one policy year — its dates
 * on and off the coverage, unit-days and miles — as a CSV in the ACORD 129
 * order, for the insurer's premium audit. The policy year starts on the
 * coverage's `effective_from` month and day, else on January 1. A 422 (the
 * coverage has no `covers_units`) is toasted with the server's sentence.
 */
export function AuditExportDialog({
  open,
  onOpenChange,
  coverages,
  initialCoverageUuid,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  coverages: readonly InsurancePolicyRead[];
  initialCoverageUuid: string | null;
}) {
  const [downloading, setDownloading] = useState(false);
  const exportable = useMemo(() => coverages.filter(canAuditExport), [coverages]);
  const options = useMemo(
    () =>
      exportable.map((coverage) => ({
        value: coverage.uuid,
        label: coverageOptionLabel(coverage, coverageKindLabel),
      })),
    [exportable],
  );
  const initialCoverage =
    exportable.find((coverage) => coverage.uuid === initialCoverageUuid) ??
    (exportable.length === 1 ? exportable[0] : undefined);

  const form = useForm<InsuranceAuditExportFormValues>({
    resolver: zodResolver(
      insuranceAuditExportFormSchema,
    ) as unknown as Resolver<InsuranceAuditExportFormValues>,
    defaultValues: defaultsFor(initialCoverage),
  });
  const { reset, setValue, control } = form;

  const initialUuid = initialCoverage?.uuid;
  useEffect(() => {
    if (open) reset(defaultsFor(initialCoverage));
    // The coverage object changes on every refetch; re-seed only on open / another coverage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialUuid]);

  const coverageUuid = useWatch({ control, name: "coverage_uuid" });
  const coverage = exportable.find((item) => item.uuid === coverageUuid);
  const effectiveFrom = coverage?.effective_from ?? null;
  const yearOptions = useMemo(
    () => (coverage ? policyYearOptions(effectiveFrom, new Date()) : []),
    [coverage, effectiveFrom],
  );

  // Another coverage → its current policy year (the years differ by `effective_from`).
  useEffect(() => {
    if (!open || !coverage) return;
    setValue("year", String(currentPolicyYear(effectiveFrom, new Date())));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coverageUuid]);

  const onSubmit = async (values: InsuranceAuditExportFormValues) => {
    const picked = exportable.find((item) => item.uuid === values.coverage_uuid);
    if (!picked) return;
    setDownloading(true);
    try {
      await downloadAuditExport(picked, Number(values.year));
      showSuccessToast("Audit export downloaded.");
      onOpenChange(false);
    } catch (error) {
      // HTTP failures are already reported by the interceptor (a no-op here);
      // this is the only report for a local throw (blob handling).
      logger.captureException(error, { source: "fleet-insurance/reports/audit-export" });
      // 422: the coverage has no units covered.
      showApiErrorToast(error, "Couldn't download the audit export.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!downloading) onOpenChange(next);
      }}
      title="Audit export"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            onClick={() => onOpenChange(false)}
            disabled={downloading}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            className="h-9 rounded-[10px]"
            disabled={downloading || exportable.length === 0}
          >
            {downloading ? (
              <Spinner className="size-4" />
            ) : (
              <IconDownload01 className="size-4" aria-hidden="true" />
            )}
            Download CSV
          </Button>
        </>
      }
    >
      {exportable.length === 0 ? (
        <p className="rounded-2xl bg-surface-secondary p-3 text-sm/5 font-medium text-label-secondary">
          No coverage has its units set yet. Choose which units a coverage takes (trucks, trailers
          or both) in the Policies tab first.
        </p>
      ) : (
        <Form {...form}>
          <form
            id={FORM_ID}
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-3"
            noValidate
          >
            <EditSelectField
              control={control}
              name="coverage_uuid"
              label="Coverage"
              options={options}
              required
              disabled={downloading}
            />
            <EditSelectField
              control={control}
              name="year"
              label="Policy year"
              options={yearOptions}
              required
              disabled={downloading || !coverage}
            />
            <div className="flex items-start gap-2 rounded-2xl bg-surface-secondary p-3 text-sm/5 font-medium text-label-secondary">
              <IconInfoCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p>
                {effectiveFrom
                  ? "The policy year starts on the coverage's effective date."
                  : "The coverage has no effective date, so the policy year is the calendar year."}{" "}
                Every unit on the coverage that year, with its dates on and off, unit-days and
                miles, in the ACORD 129 order.
              </p>
            </div>
          </form>
        </Form>
      )}
    </FormModal>
  );
}
