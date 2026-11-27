"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { InsurancePolicyRead, ReportRead } from "@/shared/api/generated/models";
import { getErrorMessage, httpStatusOf } from "@/shared/lib";
import { formatDateTime } from "@/shared/lib/format";
import {
  insuranceReportGenerateFormSchema,
  type InsuranceReportGenerateFormValues,
} from "@/shared/schemas";
import {
  EditDateField,
  EditFieldRow,
  EditSelectField,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconAlertTriangle, IconInfoCircle } from "@/shared/ui/icons";

import {
  useGenerateInsuranceReportMutation,
  useReportsForPeriodQuery,
} from "../../hooks/use-reports";
import {
  canReportOn,
  coverageOptionLabel,
  findReportForPeriod,
  isReportBilled,
  lastClosedPeriod,
  REPORT_ALREADY_BILLED_MESSAGE,
  reportPeriodLabel,
} from "../../lib/reports";
import { coverageKindLabel } from "../../model/types";

const FORM_ID = "insurance-report-generate-form";

const FREQUENCY_HINT: Record<string, string> = {
  monthly: "Monthly coverage — starts from last month.",
  quarterly: "Quarterly coverage — starts from last quarter.",
};

function defaultsFor(
  coverage: InsurancePolicyRead | undefined,
  today: Date,
): InsuranceReportGenerateFormValues {
  const period = lastClosedPeriod(coverage?.report_frequency, today);
  return {
    coverage_uuid: coverage?.uuid ?? "",
    period_start: period.start,
    period_end: period.end,
  };
}

/**
 * "Generate report": a coverage that reports usage (`report_basis` and
 * `covers_units` set), and the period — prefilled with the last closed month
 * or quarter by the coverage's frequency. Generating a period that already
 * has a report replaces it (the old one is soft-deleted), so the form says
 * so before it's sent. A 422 (no basis, backwards period) is toasted with
 * the server's sentence and the modal stays open.
 */
export function GenerateReportDialog({
  open,
  onOpenChange,
  coverages,
  initialCoverageUuid,
  onGenerated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  coverages: readonly InsurancePolicyRead[];
  /** The list's coverage filter, when it is one that reports. */
  initialCoverageUuid: string | null;
  onGenerated: (report: ReportRead) => void;
}) {
  const generate = useGenerateInsuranceReportMutation();
  /** The backend's refusal of a rebuild (409), shown in the form until the period changes. */
  const [refusal, setRefusal] = useState<string | null>(null);
  const reportable = useMemo(() => coverages.filter(canReportOn), [coverages]);
  const options = useMemo(
    () =>
      reportable.map((coverage) => ({
        value: coverage.uuid,
        label: coverageOptionLabel(coverage, coverageKindLabel),
      })),
    [reportable],
  );

  const initialCoverage =
    reportable.find((coverage) => coverage.uuid === initialCoverageUuid) ??
    (reportable.length === 1 ? reportable[0] : undefined);

  const form = useForm<InsuranceReportGenerateFormValues>({
    resolver: zodResolver(
      insuranceReportGenerateFormSchema,
    ) as unknown as Resolver<InsuranceReportGenerateFormValues>,
    defaultValues: defaultsFor(initialCoverage, new Date()),
  });
  const { reset, setValue, control } = form;

  // Every opening starts from the list's coverage and the last closed period.
  const initialUuid = initialCoverage?.uuid;
  useEffect(() => {
    if (!open) return;
    reset(defaultsFor(initialCoverage, new Date()));
    // The coverage object changes on every refetch; re-seed only on open / another coverage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialUuid]);

  const [coverageUuid, periodStart, periodEnd] = useWatch({
    control,
    name: ["coverage_uuid", "period_start", "period_end"],
  });
  const coverage = reportable.find((item) => item.uuid === coverageUuid);

  // Picking another coverage moves the period to its frequency's last closed one.
  const frequency = coverage?.report_frequency;
  useEffect(() => {
    if (!open || !coverageUuid) return;
    const period = lastClosedPeriod(frequency, new Date());
    setValue("period_start", period.start);
    setValue("period_end", period.end);
    // Only a coverage change re-seeds the dates; typed-in dates stay otherwise.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coverageUuid]);

  useEffect(() => {
    setRefusal(null);
  }, [open, coverageUuid, periodStart, periodEnd]);

  const existingReports = useReportsForPeriodQuery(
    open ? (coverage?.company?.uuid ?? null) : null,
    periodStart,
    periodEnd,
  );
  const existing = coverage
    ? findReportForPeriod(existingReports.data ?? [], coverage, periodStart, periodEnd)
    : null;
  const alreadyBilled = existing !== null && isReportBilled(existing.status);
  const blockedMessage = refusal ?? (alreadyBilled ? REPORT_ALREADY_BILLED_MESSAGE : null);

  const onSubmit = (values: InsuranceReportGenerateFormValues) => {
    generate.mutate(values, {
      onSuccess: (report) => {
        showSuccessToast(
          `Usage report for ${reportPeriodLabel(report.period_start, report.period_end)} generated.`,
        );
        onOpenChange(false);
        onGenerated(report);
      },
      onError: (error) => {
        // 409: the insurer already billed this period. The form says why, in place.
        if (httpStatusOf(error) === 409) {
          setRefusal(getErrorMessage(error));
          return;
        }
        // 422: no report basis / units covered, or the period ends before it starts.
        showApiErrorToast(error, "Couldn't generate the report.");
      },
    });
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!generate.isPending) onOpenChange(next);
      }}
      title="Generate usage report"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            onClick={() => onOpenChange(false)}
            disabled={generate.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            className="h-9 rounded-[10px]"
            disabled={generate.isPending || reportable.length === 0 || blockedMessage !== null}
          >
            {generate.isPending ? <Spinner className="size-4" /> : null}
            {existing ? "Replace report" : "Generate"}
          </Button>
        </>
      }
    >
      {reportable.length === 0 ? (
        <p className="rounded-2xl bg-surface-secondary p-3 text-sm/5 font-medium text-label-secondary">
          No coverage reports usage yet. Set a report frequency and a report basis (units, miles or
          both) on a policy in the Policies tab, along with the units it covers.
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
              disabled={generate.isPending}
            />
            <EditFieldRow>
              <EditDateField
                control={control}
                name="period_start"
                label="Period start"
                required
                disabled={generate.isPending}
              />
              <EditDateField
                control={control}
                name="period_end"
                label="Period end"
                min={periodStart || undefined}
                required
                disabled={generate.isPending}
              />
            </EditFieldRow>

            {blockedMessage ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-2xl bg-surface-secondary p-3 text-sm/5 font-medium text-accent-red"
              >
                <IconAlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <p>{blockedMessage}</p>
              </div>
            ) : existing ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-2xl bg-surface-secondary p-3 text-sm/5 font-medium text-accent-orange"
              >
                <IconAlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <p>
                  {`This period already has a report (generated ${formatDateTime(
                    existing.created_at,
                  )}). Generating replaces it.`}
                  {existing.sent_at
                    ? ` The old one was already sent${
                        existing.sent_to?.length ? ` to ${existing.sent_to.join(", ")}` : ""
                      } — send the new one again if the insurer needs it.`
                    : null}
                </p>
              </div>
            ) : (
              <div className="flex items-start gap-2 rounded-2xl bg-surface-secondary p-3 text-sm/5 font-medium text-label-secondary">
                <IconInfoCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <p>
                  {frequency && FREQUENCY_HINT[frequency] ? `${FREQUENCY_HINT[frequency]} ` : null}
                  Generating a period that already has a report replaces that report.
                </p>
              </div>
            )}
          </form>
        </Form>
      )}
    </FormModal>
  );
}
