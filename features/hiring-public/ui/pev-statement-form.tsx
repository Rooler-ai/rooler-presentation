"use client";

import { useId, useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";

import { useUploadFiles } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { UploadDropzone } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";
import { IconCheckCircle, IconUploadCloud01 } from "@/shared/ui/icons";

import { useAddPevStatementMutation } from "../hooks/use-pev-review";
import {
  PEV_STATEMENT_ACCEPT,
  PEV_STATEMENT_KIND_LABELS,
  PEV_STATEMENT_KINDS,
  PEV_STATEMENT_MAX_BYTES,
  pevStatementSchema,
  type PevPublicAnswer,
  type PevStatementKind,
  type PevStatementValues,
} from "../model/pev-review";
import { PublicCard } from "@/shared/ui/public-page";

/**
 * "Ask for a correction or add a statement" (`POST …/statements`, multipart):
 * the kind, which answer it is about (optional), the text and an optional
 * PDF / JPG / PNG. A sent one is replaced by a confirmation with "Send another".
 */
export function PevStatementForm({
  token,
  companyName,
  answers,
}: {
  token: string;
  companyName: string;
  answers: PevPublicAnswer[];
}) {
  const [sentKind, setSentKind] = useState<PevStatementKind | null>(null);

  if (sentKind) {
    return (
      <PublicCard className="flex flex-col items-center gap-4 px-6 py-10 text-center">
        <span className="flex size-12 items-center justify-center rounded-full border border-line bg-surface-card text-accent-green">
          <IconCheckCircle className="size-6" />
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="text-xl leading-6.5 font-semibold text-label">
            {sentKind === "correction_request" ? "Correction request sent" : "Statement sent"}
          </h2>
          <p className="text-sm font-medium text-label-tertiary">
            {sentKind === "correction_request"
              ? `${companyName}'s safety team will review it and ask the employer to correct their answer if it holds up.`
              : `${companyName}'s safety team will review it. It is kept with the employer's answer.`}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => setSentKind(null)}
          className="rounded-xl px-3"
        >
          Send another
        </Button>
      </PublicCard>
    );
  }

  return <StatementForm token={token} answers={answers} onSent={setSentKind} />;
}

function StatementForm({
  token,
  answers,
  onSent,
}: {
  token: string;
  answers: PevPublicAnswer[];
  onSent: (kind: PevStatementKind) => void;
}) {
  const bodyId = useId();
  const add = useAddPevStatementMutation(token);
  const files = useUploadFiles({
    multiple: false,
    maxFiles: 1,
    maxSize: PEV_STATEMENT_MAX_BYTES,
    accept: PEV_STATEMENT_ACCEPT,
  });
  const form = useForm<PevStatementValues>({
    resolver: zodResolver(pevStatementSchema),
    defaultValues: { kind: undefined, pevRequestUuid: "", body: "" },
  });
  const { errors } = form.formState;

  const submit = form.handleSubmit(({ kind, pevRequestUuid, body }) =>
    add.mutate(
      { kind, body, pevRequestUuid: pevRequestUuid || undefined, file: files.getValidFiles()[0] },
      { onSuccess: () => onSent(kind) },
    ),
  );

  return (
    <PublicCard className="flex flex-col gap-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-base leading-5.5 font-semibold text-label md:text-xl md:leading-6.5">
          Something wrong or missing?
        </h2>
        <p className="text-[13px] leading-4.5 font-medium text-label-tertiary md:text-sm md:leading-5">
          Ask for an answer to be corrected, or add your own statement to keep with it.
        </p>
      </div>

      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Controller
          control={form.control}
          name="kind"
          render={({ field }) => (
            <FieldGroup label="What do you want to do?" error={errors.kind?.message}>
              <PillRow
                label="What do you want to do?"
                options={PEV_STATEMENT_KINDS.map((value) => ({
                  value,
                  label: PEV_STATEMENT_KIND_LABELS[value],
                }))}
                value={field.value}
                disabled={add.isPending}
                onPick={field.onChange}
              />
            </FieldGroup>
          )}
        />

        {answers.length > 0 ? (
          <Controller
            control={form.control}
            name="pevRequestUuid"
            render={({ field }) => (
              <FieldGroup label="Which employer is it about?" hint="Optional">
                <PillRow
                  label="Which employer is it about?"
                  options={[
                    { value: "", label: "Not one employer" },
                    ...answers.map((answer) => ({
                      value: answer.uuid,
                      label: answer.employer_name,
                    })),
                  ]}
                  value={field.value}
                  disabled={add.isPending}
                  onPick={field.onChange}
                />
              </FieldGroup>
            )}
          />
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor={bodyId} className="text-sm font-medium text-label-secondary">
            What should we know?
          </label>
          <Textarea
            id={bodyId}
            rows={5}
            disabled={add.isPending}
            aria-invalid={Boolean(errors.body) || undefined}
            placeholder="For example: I worked there until March 2024, not January."
            {...form.register("body")}
            className="min-h-28 rounded-xl border-line bg-surface text-base text-label shadow-none md:text-sm"
          />
          {errors.body?.message ? (
            <p role="alert" className="text-xs font-medium text-accent-red">
              {errors.body.message}
            </p>
          ) : null}
        </div>

        <FieldGroup label="Attach a document" hint="Optional">
          <UploadDropzone
            files={files}
            title="Add a file"
            caption="PDF, JPG or PNG, up to 20 MB"
            captionClassName="text-label-tertiary"
            icon={<IconUploadCloud01 className="mb-1 size-6 text-label-tertiary" />}
            disabled={add.isPending}
            zoneClassName="h-auto min-h-28 px-4 py-5 text-center"
          />
        </FieldGroup>

        <Button
          type="submit"
          disabled={add.isPending}
          className="h-12 w-full rounded-full px-6 text-base font-semibold shadow-none sm:w-auto sm:self-end"
        >
          {add.isPending ? <Spinner className="size-4" /> : null}
          Send
        </Button>
      </form>
    </PublicCard>
  );
}

function FieldGroup({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-label-secondary">
        {label}
        {hint ? <span className="text-label-tertiary"> · {hint}</span> : null}
      </span>
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-accent-red">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Single-choice pills, the application form's choice style (44px tap targets). */
function PillRow<T extends string>({
  label,
  options,
  value,
  disabled,
  onPick,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | undefined;
  disabled?: boolean;
  onPick: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const on = value === option.value;
        return (
          <button
            key={option.value || "none"}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onPick(option.value)}
            className={cn(
              "min-h-11 max-w-full truncate rounded-full border px-4 text-sm font-medium transition-colors disabled:opacity-60 md:min-h-10",
              on
                ? "border-primary bg-primary/10 text-label"
                : "border-line bg-surface text-label-secondary hover:bg-surface-secondary",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
