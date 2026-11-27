"use client";

import { useMemo } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type {
  ConfirmedCoverage,
  InsuranceDocumentDetail,
  InsurancePolicyRead,
} from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import {
  insuranceCertificateFormSchema,
  type InsuranceCertificateFormValues,
} from "@/shared/schemas";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";

import { useConfirmCertificateMutation } from "../../hooks/use-certificate";
import {
  certificateFormDefaults,
  certificateFormToBody,
  certificateTargetProblems,
  certificateTitle,
  includedLineCount,
  readCertificateTerms,
  resolveCertificateTargets,
} from "../../lib/certificate";
import { isStillReadingError } from "../../lib/documents";
import { CertificateLineCard } from "./certificate-line-card";
import { CertificateNoticeContact } from "./certificate-notice-contact";

type Values = InsuranceCertificateFormValues;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * The review of a read certificate (`extracted`): one card per coverage line
 * with its "Add this coverage" tick and editable terms, the producer as the
 * notice contact, then "Save coverages" — `POST …/confirm` with only the
 * ticked lines. Errors keep the form as it is; the server's sentence is shown
 * (e.g. the 422 asking which of several coverages a line updates, should the
 * coverages have changed since the screen loaded them).
 */
export function CertificateReviewForm({
  doc,
  coverages,
  canEdit,
  onSaved,
  onStillReading,
}: {
  doc: InsuranceDocumentDetail;
  /** `null` when this member can't read the coverages — the backend matches them on save. */
  coverages: readonly InsurancePolicyRead[] | null;
  canEdit: boolean;
  /** The coverages the save wrote (`confirmed_coverages`). */
  onSaved: (confirmed: ConfirmedCoverage[]) => void;
  onStillReading: () => void;
}) {
  const terms = useMemo(() => readCertificateTerms(doc.extracted_terms), [doc.extracted_terms]);
  const confirm = useConfirmCertificateMutation(doc.uuid);
  const form = useForm<Values>({
    resolver: zodResolver(insuranceCertificateFormSchema) as unknown as Resolver<Values>,
    defaultValues: certificateFormDefaults(terms, coverages),
  });
  const { control, setValue, getValues, setError, formState } = form;

  const watchedLines = useWatch({ control, name: "lines" });
  const targets = useMemo(
    () => resolveCertificateTargets(watchedLines, coverages),
    [watchedLines, coverages],
  );
  const included = watchedLines.filter((line) => line.include).length;
  const creates = targets.filter((target) => target.type === "new").length;
  const updates = targets.filter((target) => target.type === "existing").length;

  const disabled = !canEdit || confirm.isPending;
  const lines = terms.coverages ?? [];
  const linesError =
    (formState.errors.lines as { message?: string } | undefined)?.message ??
    formState.errors.lines?.root?.message;

  const onSubmit = (values: Values) => {
    const finalTargets = resolveCertificateTargets(values.lines, coverages);
    const problems = certificateTargetProblems(finalTargets, values.lines);
    const problemIndexes = Object.keys(problems).map(Number);
    if (problemIndexes.length > 0) {
      for (const index of problemIndexes) {
        setError(`lines.${index}.target`, { type: "manual", message: problems[index] });
      }
      return;
    }
    const count = includedLineCount(values);
    confirm.mutate(certificateFormToBody(values, finalTargets), {
      onSuccess: (detail) => {
        showSuccessToast(`${plural(count, "coverage")} saved`);
        onSaved(detail.confirmed_coverages ?? []);
      },
      onError: (error) => {
        if (isStillReadingError(error)) onStillReading();
        showApiErrorToast(error, "Couldn't save the coverages.");
      },
    });
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex w-full flex-col gap-3"
        noValidate
      >
        <div className="flex flex-col">
          <h2 className="text-lg/7 font-semibold text-label">
            {certificateTitle(terms, formatDate)}
          </h2>
          <p className="text-sm/5 font-medium text-label-tertiary">
            {lines.length === 0
              ? "No coverage lines were read from this certificate."
              : `${plural(lines.length, "coverage line")} read. Check each one — nothing is saved until you press Save.`}
            {terms.policy?.certificate_holder
              ? ` Certificate holder: ${terms.policy.certificate_holder}.`
              : ""}
          </p>
        </div>

        {lines.map((line, index) => (
          <CertificateLineCard
            key={`${line.kind}-${line.policy_number ?? ""}-${index}`}
            index={index}
            line={line}
            control={control}
            setValue={setValue}
            getValues={getValues}
            target={targets[index] ?? { type: "skipped" }}
            coverages={coverages}
            disabled={disabled}
          />
        ))}

        {lines.length > 0 ? (
          <CertificateNoticeContact
            control={control}
            producer={terms.producer}
            disabled={disabled}
          />
        ) : null}

        {linesError ? (
          <p role="alert" className="text-sm/5 font-medium text-accent-red">
            {linesError}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 py-2">
          <p className="text-sm/5 font-medium text-label-tertiary">
            {!canEdit
              ? "Saving coverages needs the insurance manage permission."
              : included === 0
                ? "Tick the coverages to save."
                : coverages === null
                  ? `Saves ${plural(included, "coverage")}.`
                  : `Saves ${plural(included, "coverage")}: ${creates} new, ${updates} updated.`}
          </p>
          <Button
            type="submit"
            className="h-9 min-w-[140px] shrink-0 rounded-xl px-4"
            disabled={disabled || lines.length === 0}
          >
            {confirm.isPending ? <Spinner className="size-4" /> : null}
            Save coverages
          </Button>
        </div>
      </form>
    </Form>
  );
}
