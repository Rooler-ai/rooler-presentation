"use client";

import { useId, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, type Control, type FieldValues, type Path } from "react-hook-form";

import type { PublicInfoAnswer } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { toIsoDate } from "@/shared/lib/format";
import { US_STATE_OPTIONS } from "@/shared/lib/us-state-options";
import { DateField } from "@/shared/ui/date-field";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconLock01, IconSend01 } from "@/shared/ui/icons";

import { useAnswerRequestedInfoMutation } from "../hooks/use-document-requests";
import {
  dateOfBirthSchema,
  formatSsnInput,
  licenseInfoSchema,
  ssnSchema,
  type DateOfBirthValues,
  type DocumentRequestItem,
  type InfoKind,
  type LicenseInfoValues,
  type SsnValues,
} from "../model/document-requests";
import { INPUT_CLASS, SecretInput } from "./application-field";
import { DocumentRequestCardHead } from "./document-request-card-head";

/** A request answered by typing: license number + state, SSN or date of birth. */
export function DocumentRequestInfoCard({
  token,
  request,
  kind,
}: {
  token: string;
  request: DocumentRequestItem;
  kind: InfoKind;
}) {
  return (
    <DocumentRequestCardHead request={request}>
      {kind === "license_info" ? (
        <LicenseInfoForm token={token} requestUuid={request.uuid} />
      ) : kind === "ssn" ? (
        <SsnForm token={token} requestUuid={request.uuid} />
      ) : (
        <DateOfBirthForm token={token} requestUuid={request.uuid} />
      )}
    </DocumentRequestCardHead>
  );
}

/**
 * Send the answer; on success clear the form and the mutation, so a typed SSN
 * stays nowhere in the page once it has gone.
 */
function useSendAnswer<T extends FieldValues>(
  token: string,
  requestUuid: string,
  toBody: (values: T) => PublicInfoAnswer,
  reset: () => void,
) {
  const answer = useAnswerRequestedInfoMutation(token, requestUuid);
  const submit = (values: T) =>
    answer.mutate(toBody(values), {
      onSuccess: () => {
        reset();
        answer.reset();
      },
    });
  return { submit, pending: answer.isPending };
}

function LicenseInfoForm({ token, requestUuid }: { token: string; requestUuid: string }) {
  const form = useForm<LicenseInfoValues>({
    resolver: zodResolver(licenseInfoSchema),
    defaultValues: { license_number: "", license_state: "" },
  });
  const { submit, pending } = useSendAnswer<LicenseInfoValues>(
    token,
    requestUuid,
    (values) => ({
      license_number: values.license_number.trim(),
      license_state: values.license_state,
    }),
    () => form.reset(),
  );

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(submit)}
      className="grid grid-cols-1 gap-3 sm:grid-cols-6"
    >
      <Field
        control={form.control}
        name="license_number"
        label="License number"
        className="sm:col-span-4"
      >
        {({ id, value, onChange, onBlur, invalid, describedBy }) => (
          <Input
            id={id}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onBlur={onBlur}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={40}
            className={INPUT_CLASS}
          />
        )}
      </Field>
      <Field control={form.control} name="license_state" label="State" className="sm:col-span-2">
        {({ id, value, onChange, invalid, describedBy }) => (
          <Select value={value} onValueChange={onChange}>
            <SelectTrigger
              id={id}
              aria-invalid={invalid || undefined}
              aria-describedby={describedBy}
              className={cn(INPUT_CLASS, "w-full")}
            >
              <SelectValue placeholder="Pick a state" />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {US_STATE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Field>
      <SendRow pending={pending} className="sm:col-span-6" />
    </form>
  );
}

function SsnForm({ token, requestUuid }: { token: string; requestUuid: string }) {
  const form = useForm<SsnValues>({
    resolver: zodResolver(ssnSchema),
    defaultValues: { ssn: "" },
  });
  const { submit, pending } = useSendAnswer<SsnValues>(
    token,
    requestUuid,
    (values) => ({ ssn: values.ssn.replace(/\D/g, "") }),
    () => form.reset(),
  );

  return (
    <form noValidate onSubmit={form.handleSubmit(submit)} className="flex flex-col gap-3">
      <Field
        control={form.control}
        name="ssn"
        label="Social Security number"
        hint="Sent securely and kept private. It is never shown on this page again."
      >
        {({ id, value, onChange, onBlur, invalid, describedBy }) => (
          <SecretInput
            id={id}
            name="ssn"
            value={value}
            onChange={(next) => onChange(formatSsnInput(next))}
            onBlur={onBlur}
            isSsn
            placeholder="•••-••-••••"
            maxLength={11}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
          />
        )}
      </Field>
      <SendRow pending={pending} />
    </form>
  );
}

function DateOfBirthForm({ token, requestUuid }: { token: string; requestUuid: string }) {
  const form = useForm<DateOfBirthValues>({
    resolver: zodResolver(dateOfBirthSchema),
    defaultValues: { date_of_birth: "" },
  });
  const { submit, pending } = useSendAnswer<DateOfBirthValues>(
    token,
    requestUuid,
    (values) => ({ date_of_birth: values.date_of_birth }),
    () => form.reset(),
  );

  return (
    <form noValidate onSubmit={form.handleSubmit(submit)} className="flex flex-col gap-3">
      <Field control={form.control} name="date_of_birth" label="Date of birth">
        {({ id, value, onChange, invalid, describedBy }) => (
          <DateField
            id={id}
            value={value}
            onChange={onChange}
            min="1920-01-01"
            max={toIsoDate(new Date())}
            iconPosition="end"
            placeholder="Pick a date"
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            className={cn(INPUT_CLASS, "w-full")}
          />
        )}
      </Field>
      <SendRow pending={pending} />
    </form>
  );
}

/** Label, the input (render prop), and the error / hint under it — the application page's look. */
function Field<T extends FieldValues>({
  control,
  name,
  label,
  hint,
  className,
  children,
}: {
  control: Control<T>;
  name: Path<T>;
  label: string;
  hint?: string;
  className?: string;
  children: (props: {
    id: string;
    value: string;
    onChange: (value: string) => void;
    onBlur: () => void;
    invalid: boolean;
    describedBy: string;
  }) => ReactNode;
}) {
  const id = useId();
  const describedBy = `${id}-foot`;

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const error = fieldState.error?.message;
        return (
          <div className={cn("flex flex-col gap-1.5", className)}>
            <label htmlFor={id} className="text-sm font-medium text-label-secondary">
              {label}
            </label>
            {children({
              id,
              value: typeof field.value === "string" ? field.value : "",
              onChange: field.onChange,
              onBlur: field.onBlur,
              invalid: Boolean(error),
              describedBy,
            })}
            {error || hint ? (
              <div id={describedBy} className="flex flex-col gap-0.5 text-xs font-medium">
                {error ? (
                  <p role="alert" className="text-accent-red">
                    {error}
                  </p>
                ) : null}
                {hint ? (
                  <p className="flex items-center gap-1 text-label-tertiary">
                    <IconLock01 className="size-3.5 shrink-0" />
                    {hint}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      }}
    />
  );
}

function SendRow({ pending, className }: { pending: boolean; className?: string }) {
  return (
    <div className={cn("flex sm:justify-end", className)}>
      <Button
        type="submit"
        disabled={pending}
        className="h-11 w-full rounded-xl px-3 sm:w-auto md:h-9"
      >
        {pending ? <Spinner className="size-4" /> : <IconSend01 className="size-5" />}
        {pending ? "Sending…" : "Send"}
      </Button>
    </div>
  );
}
