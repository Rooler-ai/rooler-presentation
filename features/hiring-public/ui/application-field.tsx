"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { Controller, useFormContext, type ControllerRenderProps } from "react-hook-form";

import { cn } from "@/shared/lib/cn";
import { DateField } from "@/shared/ui/date-field";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
import { IconEye, IconEyeOff } from "@/shared/ui/icons";

import { RESTRICTED_KEYS, type ApplicationValues, type FormField } from "../model/application-form";
import { ApplicationMonthField } from "./application-month-field";

/** 16px text below md keeps iOS from zooming into a field; 44px tap targets. */
export const INPUT_CLASS =
  "h-11 rounded-xl border-line bg-surface text-base text-label shadow-none md:h-10 md:text-sm";

/** Grid span of a field in the page's 6-column layout (one column on a phone). */
export const fieldSpan = (type: string): string => {
  if (type === "state" || type === "zip") return "sm:col-span-2";
  if (["text", "date", "month", "number", "tel", "email", "ssn", "license_number"].includes(type)) {
    return "sm:col-span-3";
  }
  return "sm:col-span-6";
};

const asText = (value: unknown): string =>
  typeof value === "string" ? value : typeof value === "number" ? String(value) : "";

/**
 * One answer of the application, by its `type`. `name` is the form path (`first`,
 * or `employers.0.empName` inside a repeat entry). Server errors from autosave are
 * set on the same path and cleared as the driver edits.
 */
export function ApplicationField({
  field,
  name,
  last4,
  restrictedAnswered,
  readOnly,
}: {
  field: FormField;
  name: string;
  /** Last 4 of the stored SSN / license number. */
  last4?: string | null;
  /** The server holds this drug and alcohol answer (its value is never sent back). */
  restrictedAnswered?: boolean;
  readOnly?: boolean;
}) {
  const id = useId();
  const { control, clearErrors } = useFormContext<ApplicationValues>();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field: controller, fieldState }) => {
        const error = fieldState.error?.message;
        const onChange = (value: unknown) => {
          controller.onChange(value);
          if (fieldState.error) clearErrors(name);
        };
        const describedBy = `${id}-hint`;
        const hint = hintFor(field, last4, restrictedAnswered, controller.value);

        if (field.type === "yesno") {
          return (
            <ChoiceShell
              label={field.label}
              required={field.required}
              hint={hint}
              error={error}
              hintId={describedBy}
              inline
            >
              <PillGroup
                label={field.label}
                options={[
                  { value: true, label: "Yes" },
                  { value: false, label: "No" },
                ]}
                selected={(value) => controller.value === value}
                onPick={(value) => onChange(value)}
              />
            </ChoiceShell>
          );
        }

        if (field.type === "choice" || field.type === "chips") {
          const multi = field.type === "chips";
          const picked = Array.isArray(controller.value) ? (controller.value as string[]) : [];
          return (
            <ChoiceShell
              label={field.label}
              required={field.required}
              hint={hint}
              error={error}
              hintId={describedBy}
            >
              <PillGroup
                label={field.label}
                options={field.options ?? []}
                selected={(value) => (multi ? picked.includes(value) : controller.value === value)}
                onPick={(value) =>
                  multi
                    ? onChange(
                        picked.includes(value)
                          ? picked.filter((item) => item !== value)
                          : [...picked, value],
                      )
                    : onChange(controller.value === value && !field.required ? null : value)
                }
              />
            </ChoiceShell>
          );
        }

        const clearable =
          !field.required && (field.type === "date" || field.type === "month") && controller.value;

        return (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor={id} className="text-sm font-medium text-label-secondary">
                {field.label}
                {field.required ? <RequiredMark /> : null}
              </label>
              {clearable ? (
                <button
                  type="button"
                  onClick={() => onChange(null)}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Clear
                </button>
              ) : null}
            </div>
            <FieldInput
              id={id}
              field={field}
              controller={controller}
              onChange={onChange}
              invalid={Boolean(error)}
              describedBy={describedBy}
              readOnly={readOnly}
              last4={last4}
            />
            <FieldFoot id={describedBy} hint={hint} error={error} />
          </div>
        );
      }}
    />
  );
}

function hintFor(
  field: FormField,
  last4: string | null | undefined,
  restrictedAnswered: boolean | undefined,
  value: unknown,
): string | null {
  if (last4 && !asText(value))
    return `On file: ending in ${last4}. Type it again only to change it.`;
  if (RESTRICTED_KEYS.has(field.key) && restrictedAnswered && typeof value !== "boolean") {
    return "You already answered this. Your answer is kept private — pick again only to change it.";
  }
  return field.hint ?? null;
}

function FieldInput({
  id,
  field,
  controller,
  onChange,
  invalid,
  describedBy,
  readOnly,
  last4,
}: {
  id: string;
  field: FormField;
  controller: ControllerRenderProps<ApplicationValues, string>;
  onChange: (value: unknown) => void;
  invalid: boolean;
  describedBy: string;
  readOnly?: boolean;
  last4?: string | null;
}) {
  const value = asText(controller.value);
  const common = {
    id,
    "aria-invalid": invalid || undefined,
    "aria-describedby": describedBy,
  };

  switch (field.type) {
    case "date":
      return (
        <DateField
          {...common}
          value={value}
          onChange={onChange}
          min="1930-01-01"
          max="2100-12-31"
          iconPosition="end"
          placeholder={field.placeholder ?? "Pick a date"}
          className={cn(INPUT_CLASS, "w-full")}
        />
      );
    case "month":
      return (
        <ApplicationMonthField
          id={id}
          value={value}
          onChange={onChange}
          invalid={invalid}
          describedBy={describedBy}
        />
      );
    case "textarea":
      return (
        <Textarea
          {...common}
          name={controller.name}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={controller.onBlur}
          rows={4}
          className="min-h-24 rounded-xl border-line bg-surface text-base text-label shadow-none md:text-sm"
        />
      );
    case "ssn":
    case "license_number":
      return (
        <SecretInput
          {...common}
          name={controller.name}
          value={value}
          onChange={onChange}
          onBlur={controller.onBlur}
          isSsn={field.type === "ssn"}
          placeholder={
            last4
              ? field.type === "ssn"
                ? `•••-••-${last4}`
                : `••••${last4}`
              : (field.placeholder ?? (field.type === "ssn" ? "•••-••-••••" : undefined))
          }
        />
      );
    default:
      return (
        <Input
          {...common}
          name={controller.name}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={controller.onBlur}
          readOnly={readOnly}
          placeholder={field.placeholder ?? undefined}
          {...inputProps(field.type)}
          className={cn(INPUT_CLASS, readOnly && "bg-surface-secondary text-label-secondary")}
        />
      );
  }
}

/** Keyboard and autofill hints per type; everything is sent as typed and cleaned server-side. */
function inputProps(type: string): ComponentProps<"input"> {
  switch (type) {
    case "email":
      return { type: "email", inputMode: "email", autoComplete: "email" };
    case "tel":
      return { type: "tel", inputMode: "tel", autoComplete: "tel" };
    case "number":
      return { inputMode: "decimal" };
    case "zip":
      return { inputMode: "numeric", autoComplete: "postal-code", maxLength: 10 };
    case "state":
      return { autoCapitalize: "characters", maxLength: 20 };
    default:
      return { type: "text" };
  }
}

/** SSN / license number: hidden while typed, with a show toggle; never echoed by the server. */
export function SecretInput({
  isSsn,
  onChange,
  ...props
}: Omit<ComponentProps<"input">, "onChange"> & {
  isSsn: boolean;
  onChange: (value: string) => void;
}) {
  const [shown, setShown] = useState(false);
  const label = isSsn ? "Social Security number" : "license number";

  return (
    <div className="relative">
      <Input
        {...props}
        type={shown ? "text" : "password"}
        inputMode={isSsn ? "numeric" : "text"}
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
        className={cn(INPUT_CLASS, "pr-12")}
      />
      <button
        type="button"
        onClick={() => setShown((value) => !value)}
        aria-label={shown ? `Hide ${label}` : `Show ${label}`}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-label-tertiary hover:text-label"
      >
        {shown ? <IconEyeOff className="size-5" /> : <IconEye className="size-5" />}
      </button>
    </div>
  );
}

function RequiredMark() {
  return (
    <span aria-hidden className="text-accent-red">
      {" "}
      *
    </span>
  );
}

function FieldFoot({ id, hint, error }: { id: string; hint: string | null; error?: string }) {
  if (!hint && !error) return null;
  return (
    <div id={id} className="flex flex-col gap-0.5 text-xs font-medium">
      {error ? (
        <p role="alert" className="text-accent-red">
          {error}
        </p>
      ) : null}
      {hint ? <p className="text-label-tertiary">{hint}</p> : null}
    </div>
  );
}

/** Label + pills: a yes/no sits on one row from sm up (a framed row like the mockup). */
function ChoiceShell({
  label,
  required,
  hint,
  error,
  hintId,
  inline,
  children,
}: {
  label: string;
  required: boolean;
  hint: string | null;
  error?: string;
  hintId: string;
  inline?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      aria-describedby={hintId}
      className={cn(
        "flex flex-col gap-2",
        inline &&
          "rounded-2xl border border-line bg-surface-card p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between",
        inline && error && "border-accent-red",
      )}
    >
      <span
        className={cn(
          "text-sm font-medium text-label-secondary",
          inline && "min-w-0 sm:flex-[1_1_16rem]",
        )}
      >
        {label}
        {required ? <RequiredMark /> : null}
      </span>
      {children}
      {inline ? (
        <div className="sm:basis-full">
          <FieldFoot id={hintId} hint={hint} error={error} />
        </div>
      ) : (
        <FieldFoot id={hintId} hint={hint} error={error} />
      )}
    </div>
  );
}

function PillGroup<T extends string | boolean>({
  label,
  options,
  selected,
  onPick,
}: {
  label: string;
  options: { value: T; label: string }[];
  selected: (value: T) => boolean;
  onPick: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" aria-label={label}>
      {options.map((option) => {
        const on = selected(option.value);
        return (
          <button
            key={String(option.value)}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(option.value)}
            className={cn(
              "min-h-11 min-w-16 rounded-full border px-4 text-sm font-medium transition-colors md:min-h-10",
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
