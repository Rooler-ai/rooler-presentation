"use client";

import { useEffect, useId, useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { DataQsRequestRead } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import {
  dataqsChallengeFormSchema,
  dataqsReasonNeedsViolations,
  type DataqsChallengeFormValues,
} from "@/shared/schemas";
import {
  EditSelectField,
  EditTextareaField,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Form, FormField, FormItem, FormLabel, FormMessage } from "@/shared/ui/components/form";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";

import { useCreateDataQsDraftMutation } from "../../hooks/use-dataqs";
import { useInspectionViolationsQuery } from "../../hooks/use-violations";
import { challengeFormToBody } from "../../lib/dataqs";
import { DATAQS_REASON_OPTIONS, type DataQsReason } from "../../model/matches";
import { MatchDialogFooter } from "../matches/match-dialog-footer";

/** A violation the request can contest. */
export type DataQsViolationOption = {
  uuid: string;
  code: string;
  description?: string | null;
  unit?: string | null;
  out_of_service?: boolean | null;
};

export type DataQsChallengeDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inspectionUuid: string;
  /**
   * The inspection's violations, when the caller already has them (the driver
   * tab's row); otherwise they are read from the inspection.
   */
  violations?: readonly DataQsViolationOption[];
  /** Ticked on open — the violation the challenge was started from. */
  preselectedViolationUuids?: readonly string[];
  /** The reason the form opens on (the "ELD transfer failed" hint presets it). */
  defaultReason?: DataQsReason | "";
  /** The new draft — the caller opens it. */
  onCreated?: (request: DataQsRequestRead) => void;
};

const EMPTY: readonly string[] = [];

/**
 * "Challenge in DataQs" (§33): pick the violations, the reason and what
 * happened → a draft request (`POST …/dataqs-draft` with the board's `reason`).
 * Nothing is filed with FMCSA — staff file the package by hand.
 */
export function DataQsChallengeDialog({
  open,
  onOpenChange,
  inspectionUuid,
  violations: givenViolations,
  preselectedViolationUuids = EMPTY,
  defaultReason = "",
  onCreated,
}: DataQsChallengeDialogProps) {
  const formId = useId();
  const create = useCreateDataQsDraftMutation(inspectionUuid);
  const violationsQuery = useInspectionViolationsQuery(
    open && !givenViolations ? inspectionUuid : null,
  );
  const violations = useMemo<readonly DataQsViolationOption[]>(
    () =>
      givenViolations ?? (violationsQuery.data ?? []).filter((violation) => !violation.removed_at),
    [givenViolations, violationsQuery.data],
  );
  const loadingViolations = !givenViolations && violationsQuery.isLoading;
  const violationsFailed = !givenViolations && violationsQuery.isError && !violationsQuery.data;
  // Nothing to pick: the reasons that contest specific violations can't be sent.
  const noViolations = !loadingViolations && !violationsFailed && violations.length === 0;
  const reasonOptions = useMemo(
    () =>
      noViolations
        ? DATAQS_REASON_OPTIONS.filter((option) => !dataqsReasonNeedsViolations(option.value))
        : DATAQS_REASON_OPTIONS,
    [noViolations],
  );

  const form = useForm<DataqsChallengeFormValues>({
    resolver: zodResolver(dataqsChallengeFormSchema),
    defaultValues: {
      violation_uuids: [...preselectedViolationUuids],
      reason: defaultReason,
      notes: "",
    },
  });

  const preselectedKey = preselectedViolationUuids.join(",");
  useEffect(() => {
    if (!open) return;
    form.reset({
      violation_uuids: preselectedKey ? preselectedKey.split(",") : [],
      reason: defaultReason,
      notes: "",
    });
  }, [open, preselectedKey, defaultReason, form]);

  // The preset reason (the "ELD transfer failed" hint) is left out when there is nothing to contest.
  const reason = useWatch({ control: form.control, name: "reason" });
  useEffect(() => {
    if (open && noViolations && reason !== "" && dataqsReasonNeedsViolations(reason)) {
      form.setValue("reason", "");
    }
  }, [open, noViolations, reason, form]);

  const onSubmit = form.handleSubmit((values) => {
    create.mutate(challengeFormToBody(values), {
      onSuccess: (request) => {
        showSuccessToast("DataQs draft ready. Check it, then download the package to file it.");
        onOpenChange(false);
        onCreated?.(request);
      },
      onError: (error) => {
        logger.captureException(error, { source: "inspection/dataqs/draft" });
        showApiErrorToast(error, "Couldn't draft the DataQs request.");
      },
    });
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!create.isPending) onOpenChange(next);
      }}
      title="Challenge in DataQs"
      keepOnOutsidePress
      footer={
        <MatchDialogFooter
          formId={formId}
          submitLabel="Draft the request"
          isPending={create.isPending}
          onCancel={() => onOpenChange(false)}
        />
      }
    >
      <Form {...form}>
        <form
          id={formId}
          onSubmit={(event) => void onSubmit(event)}
          className="flex flex-col gap-3"
        >
          <p className="text-sm text-label-secondary">
            Rooler drafts the request and packages it with the report. You file it in DataQs
            yourself and record the number here.
          </p>

          <FormField
            control={form.control}
            name="violation_uuids"
            render={({ field }) => (
              <FormItem className="flex flex-col gap-1.5">
                <FormLabel className="text-sm font-medium text-label">
                  Violations to contest
                </FormLabel>
                {loadingViolations ? (
                  <Skeleton className="h-16 w-full rounded-xl" />
                ) : violationsFailed ? (
                  <CompactErrorFallback
                    message="Couldn't load the inspection's violations."
                    onRetry={() => void violationsQuery.refetch()}
                  />
                ) : violations.length === 0 ? (
                  <p className="rounded-xl border border-line px-3 py-2.5 text-sm text-label-secondary">
                    No violations on this inspection. The request is about the whole inspection.
                  </p>
                ) : (
                  <div className="flex flex-col divide-y divide-line rounded-xl border border-line">
                    {violations.map((violation) => {
                      const checked = field.value.includes(violation.uuid);
                      const id = `${formId}-${violation.uuid}`;
                      return (
                        <label
                          key={violation.uuid}
                          htmlFor={id}
                          className="flex cursor-pointer items-start gap-2.5 px-3 py-2.5"
                        >
                          <Checkbox
                            id={id}
                            checked={checked}
                            disabled={create.isPending}
                            className="mt-0.5"
                            onCheckedChange={(next) =>
                              field.onChange(
                                next === true
                                  ? [...field.value, violation.uuid]
                                  : field.value.filter((uuid) => uuid !== violation.uuid),
                              )
                            }
                          />
                          <span className="flex min-w-0 flex-col">
                            <span className="text-sm font-semibold text-label">
                              {violation.code}
                              {violation.unit ? (
                                <span className="ml-2 font-normal text-label-tertiary">
                                  Unit {violation.unit}
                                </span>
                              ) : null}
                              {violation.out_of_service ? (
                                <span className="ml-2 font-medium text-accent-red">
                                  Out of service
                                </span>
                              ) : null}
                            </span>
                            {violation.description ? (
                              <span className="text-sm text-label-secondary">
                                {violation.description}
                              </span>
                            ) : null}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
                <FormMessage />
              </FormItem>
            )}
          />

          <EditSelectField
            control={form.control}
            name="reason"
            label="Reason"
            options={reasonOptions}
            required
            disabled={create.isPending}
          />

          <EditTextareaField
            control={form.control}
            name="notes"
            label="Explain what happened"
            placeholder="A sentence or two. The agency reads this."
            disabled={create.isPending}
            className="h-[140px]"
          />
        </form>
      </Form>
    </FormModal>
  );
}
